import React, {useCallback, useEffect, useState} from 'react';
import {View, Text, ActivityIndicator, Platform, ScrollView, StyleSheet, TouchableOpacity, LayoutAnimation, UIManager} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {DeviceTree} from '../components/Tree';
import {enumerateHosts, getLocalSubnet} from '../utils/ip';
import {scanSubnetHosts} from '../scanner/hostScan';
import {guessOsFromServices} from '../scanner/osFingerprint';
import type {HostInfo, ScanProgress} from '../types';
import {discoverMdns, discoverSsdp, MdnsRecord} from '../scanner/mdns_ssdp';

// Оптимизированные настройки производительности для разных платформ
const SCAN_CONCURRENCY = Platform.OS === 'ios' ? 48 : 32; // iOS может больше параллельных соединений
const HOST_TIMEOUT_MS = 200; // Быстрая проверка доступности
const PORT_TIMEOUT_MS = Platform.OS === 'ios' ? 600 : 800; // Android нужно чуть больше времени
const MDNS_TIMEOUT_MS = 3000;
const SSDP_TIMEOUT_MS = 2000;
const SCAN_MAX_MS = 90000; // Общий таймаут для защиты от зависания
const QUICK_HOST_LIMIT = 64; // Лимит для быстрого сканирования

async function ensurePermissions() {
  // Безопасность: проверяем только разрешения для локальной сети
  // Не запрашиваем дополнительные разрешения для обеспечения приватности
  if (Platform.OS === 'android') {
    // На Android все необходимые разрешения объявлены в манифесте:
    // - INTERNET (для TCP соединений)
    // - ACCESS_NETWORK_STATE (для получения информации о сети)
    // - ACCESS_WIFI_STATE (для получения информации о Wi-Fi)
    return true;
  }
  
  // На iOS разрешения выдаются автоматически для локальной сети
  return true;
}

export default function ScannerScreen(): React.JSX.Element {
  const [hosts, setHosts] = useState<HostInfo[]>([]);
  const [filteredHosts, setFilteredHosts] = useState<HostInfo[]>([]);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [progress, setProgress] = useState<{totalHosts:number; scannedHosts:number; activeHosts:number} | undefined>();
  const [permissionsReady, setPermissionsReady] = useState(false);
  const [filterOS, setFilterOS] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'ip' | 'services' | 'os'>('ip');
  const cancelRef = React.useRef<{cancelled:boolean}>({cancelled:false});
  const lastProgressAtRef = React.useRef<number>(0);

  useEffect(() => {
    if (Platform.OS === 'android' && (UIManager as any)?.setLayoutAnimationEnabledExperimental) {
      try { (UIManager as any).setLayoutAnimationEnabledExperimental(true); } catch {}
    }
    
    // На всех платформах разрешения считаем готовыми сразу
    setPermissionsReady(true);
  }, []);

  const scan = useCallback(async (fast = false) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setError(undefined);
    setScanning(true);
    
    try {
      cancelRef.current.cancelled = false;
      lastProgressAtRef.current = Date.now();
      
      console.log(`Запуск ${fast ? 'быстрого' : 'полного'} сканирования сети...`);
      
      // Защита от слишком долгого сканирования
      const scanTimeoutId = setTimeout(() => {
        if (!cancelRef.current.cancelled) {
          console.warn('Сканирование превысило максимальное время, отмена...');
          cancelRef.current.cancelled = true;
        }
      }, SCAN_MAX_MS);
      
      // 1. Определяем локальную подсеть
      setProgress({ totalHosts: 1, scannedHosts: 0, activeHosts: 0 });
      const subnet = await getLocalSubnet();
      console.log(`[Android Debug] Subnet result:`, subnet);
      if (!subnet) {
        console.log('[Android Debug] Failed to get subnet');
        throw new Error('Не удалось определить локальную подсеть. Проверьте подключение к Wi-Fi.');
      }
      
      console.log(`Найдена подсеть: ${subnet.cidr}`);
      
      // 2. Перечисляем все возможные хосты в подсети
      const allHosts = enumerateHosts(subnet);
      const hostsToScan = fast ? allHosts.slice(0, QUICK_HOST_LIMIT) : allHosts;
      console.log(`[Android Debug] Total IPs to scan: ${hostsToScan.length}`);
      console.log(`[Android Debug] First 10 IPs:`, hostsToScan.slice(0, 10));
      console.log(`[Android Debug] Last 10 IPs:`, hostsToScan.slice(-10));
      console.log(`[Android Debug] Current device IP should be in list:`, hostsToScan.includes(subnet.baseIp.replace(/\d+$/, '16')));
      
      setProgress({ 
        totalHosts: hostsToScan.length, 
        scannedHosts: 0, 
        activeHosts: 0 
      });
      
      console.log(`Будет просканировано ${hostsToScan.length} хостов`);
      
      // 3. Параллельный поиск устройств через mDNS и SSDP
      console.log('Запуск mDNS/SSDP обнаружения...');
      const [mdnsRecords, ssdpDevices] = await Promise.allSettled([
        discoverMdns(MDNS_TIMEOUT_MS),
        discoverSsdp(SSDP_TIMEOUT_MS)
      ]);
      
      const mdnsData: MdnsRecord[] = mdnsRecords.status === 'fulfilled' ? mdnsRecords.value : [];
      console.log(`mDNS найдено устройств: ${mdnsData.length}`);
      
      if (mdnsRecords.status === 'rejected') {
        console.warn('mDNS обнаружение не удалось:', mdnsRecords.reason);
      }
      
      if (ssdpDevices.status === 'rejected') {
        console.warn('SSDP обнаружение не удалось:', ssdpDevices.reason);
      }
      
      if (mdnsData.length > 0) {
        console.log('mDNS устройства:', mdnsData.map(d => ({
          name: d.name,
          addresses: d.addresses,
          type: d.type,
          port: d.port
        })));
        
        // Добавляем IP адреса из mDNS в список для сканирования, если их там нет
        const mdnsIps = mdnsData.flatMap(d => d.addresses || [])
          .filter(ip => ip && !hostsToScan.includes(ip));
        
        if (mdnsIps.length > 0) {
          console.log(`Добавляем ${mdnsIps.length} IP из mDNS:`, mdnsIps);
          hostsToScan.push(...mdnsIps);
          
          // Обновляем прогресс с новым количеством хостов
          setProgress({ 
            totalHosts: hostsToScan.length, 
            scannedHosts: 0, 
            activeHosts: 0 
          });
          console.log(`Итого будет просканировано ${hostsToScan.length} хостов (включая mDNS)`);
        }
      }
      
      // 4. Сканируем хосты
      const foundHosts = await scanSubnetHosts(hostsToScan, {
        concurrency: SCAN_CONCURRENCY,
        hostTimeoutMs: HOST_TIMEOUT_MS,
        portTimeoutMs: PORT_TIMEOUT_MS,
        onProgress: (p) => {
          lastProgressAtRef.current = Date.now();
          setProgress(p);
        },
        cancelRef: cancelRef.current,
      });
      console.log(`[Android Debug] Found hosts: ${foundHosts.length}`, foundHosts.map(h => ({ ip: h.ip, services: h.services.length })));
      
      if (cancelRef.current.cancelled) {
        console.log('Сканирование отменено пользователем');
        return;
      }
      
      // 5. Обогащаем данные информацией об ОС
      const enrichedHosts = foundHosts.map(host => {
        const os = guessOsFromServices(host, mdnsData);
        const mdnsInfo = mdnsData.find(record => 
          record.addresses?.includes(host.ip)
        );
        
        return {
          ...host,
          hostname: mdnsInfo?.host || host.hostname,
          os,
        };
      });
      
      clearTimeout(scanTimeoutId);
      console.log(`Сканирование завершено. Найдено активных хостов: ${enrichedHosts.length}`);
      console.log('Определение ОС для хостов:', enrichedHosts.map(h => ({ ip: h.ip, os: h.os })));
      setHosts(enrichedHosts);
      
      // 6. Сохраняем результаты в кэш
      try {
        await AsyncStorage.setItem('lastScan', JSON.stringify({
          timestamp: Date.now(),
          subnet: subnet.cidr,
          hosts: enrichedHosts,
        }));
      } catch (e) {
        // Игнорируем ошибки кэширования - не критично
      }
      
    } catch (e: any) {
      setError('Ошибка при сканировании: ' + String(e?.message || e));
    } finally {
      setScanning(false);
      setProgress(undefined);
    }
  }, [permissionsReady]);

  useEffect(() => {
    // Загружаем кэшированные результаты при запуске
    (async () => {
      try {
        const cached = await AsyncStorage.getItem('lastScan');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed?.hosts) && parsed.hosts.length > 0) { 
            console.log(`Загружены кэшированные результаты: ${parsed.hosts.length} хостов из подсети ${parsed.subnet}`);
            setHosts(parsed.hosts); 
          }
        }
      } catch (e) {
        // Игнорируем ошибки загрузки кэша - не критично
      }
    })();
  }, []);

  // Фильтрация и сортировка хостов
  useEffect(() => {
    let filtered = [...hosts];
    
    // Фильтрация по ОС
    if (filterOS !== 'all') {
      filtered = filtered.filter(host => {
        if (filterOS === 'unknown') return !host.os;
        return host.os?.family?.toLowerCase().includes(filterOS.toLowerCase());
      });
    }
    
    // Сортировка
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'services':
          return b.services.length - a.services.length;
        case 'os':
          const osA = a.os?.family || 'Unknown';
          const osB = b.os?.family || 'Unknown';
          return osA.localeCompare(osB);
        case 'ip':
        default:
          return a.ip.localeCompare(b.ip, undefined, { numeric: true });
      }
    });
    
    setFilteredHosts(filtered);
  }, [hosts, filterOS, sortBy]);

  const uniqueOSList = Array.from(new Set(
    hosts.map(h => h.os?.family).filter((family): family is string => Boolean(family))
  )).sort();

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>NetScanner</Text>
      <Text style={styles.subtitle}>Сканер локальной сети</Text>
      
      <View style={styles.controls}>
        <View style={styles.scanButtons}>
          <TouchableOpacity 
            style={[styles.btnMedium, styles.btnPrimary, scanning && styles.btnDisabled]} 
            onPress={() => scan(true)} 
            disabled={scanning}
          >
            <Text style={styles.btnText}>Быстрое сканирование</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.btnMedium, styles.btnSecondary, scanning && styles.btnDisabled]} 
            onPress={() => scan(false)} 
            disabled={scanning}
          >
            <Text style={styles.btnText}>Полное сканирование</Text>
          </TouchableOpacity>
        </View>
        
        {scanning && (
          <TouchableOpacity 
            style={styles.btnGhost} 
            onPress={() => { cancelRef.current.cancelled = true; }}
          >
            <Text style={styles.btnText}>Отмена</Text>
          </TouchableOpacity>
        )}
      </View>
      
      {hosts.length > 0 && !scanning && (
        <View style={styles.filters}>
          <View style={styles.filterRow}>
            <Text style={styles.filterLabel}>ОС:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScrollView}>
              <TouchableOpacity 
                style={[styles.filterButton, filterOS === 'all' && styles.filterButtonActive]}
                onPress={() => setFilterOS('all')}
              >
                <Text style={[styles.filterButtonText, filterOS === 'all' && styles.filterButtonTextActive]}>
                  Все ({hosts.length})
                </Text>
              </TouchableOpacity>
              {uniqueOSList.map(os => {
                const count = hosts.filter(h => h.os?.family === os).length;
                return (
                  <TouchableOpacity 
                    key={os}
                    style={[styles.filterButton, filterOS === os && styles.filterButtonActive]}
                    onPress={() => setFilterOS(os)}
                  >
                    <Text style={[styles.filterButtonText, filterOS === os && styles.filterButtonTextActive]}>
                      {os} ({count})
                    </Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity 
                style={[styles.filterButton, filterOS === 'unknown' && styles.filterButtonActive]}
                onPress={() => setFilterOS('unknown')}
              >
                <Text style={[styles.filterButtonText, filterOS === 'unknown' && styles.filterButtonTextActive]}>
                  Неизвестные ({hosts.filter(h => !h.os).length})
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
          
          <View style={styles.filterRow}>
            <Text style={styles.filterLabel}>Сортировка:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScrollView}>
              {[
                { key: 'ip', label: 'По IP' },
                { key: 'services', label: 'По кол-ву сервисов' },
                { key: 'os', label: 'По ОС' },
              ].map(option => (
                <TouchableOpacity 
                  key={option.key}
                  style={[styles.filterButton, sortBy === option.key && styles.filterButtonActive]}
                  onPress={() => setSortBy(option.key as 'ip' | 'services' | 'os')}
                >
                  <Text style={[styles.filterButtonText, sortBy === option.key && styles.filterButtonTextActive]}>
                    {option.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      )}
      {scanning && <ActivityIndicator style={styles.spinner} color={'#6BA4FF'} />}
      {error && <Text style={styles.error}>{error}</Text>}
      
      {scanning && progress && (
        <View style={styles.progressContainer}>
          <Text style={styles.progressText}>
            Прогресс: {progress.scannedHosts}/{progress.totalHosts}
          </Text>
          <Text style={styles.progressText}>
            Найдено активных устройств: {progress.activeHosts}
          </Text>
          <View style={styles.progressBar}>
            <View 
              style={[
                styles.progressFill, 
                { width: `${Math.round((progress.scannedHosts / progress.totalHosts) * 100)}%` }
              ]} 
            />
          </View>
        </View>
      )}
      
      {!scanning && (
        <Text style={styles.resultsCount}>
          Показано устройств: {filteredHosts.length} из {hosts.length}
        </Text>
      )}
      
      <DeviceTree hosts={filteredHosts} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16 },
  title: { fontSize: 28, fontWeight: '800', color: '#F3F7FD', marginBottom: 4 },
  subtitle: { fontSize: 16, color: '#A9B4C0', marginBottom: 20 },
  controls: { gap: 12, marginBottom: 20 },
  scanButtons: { flexDirection: 'row', gap: 12 },
  btnMedium: { flex: 1, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 12, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  btnPrimary: { backgroundColor: '#4F8EF7' },
  btnSecondary: { backgroundColor: '#6BA4FF' },
  btnGhost: { backgroundColor: 'rgba(255,255,255,0.08)', paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: '#1E2633', alignItems: 'center' },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#F3F7FD', fontWeight: '600', fontSize: 16 },
  
  filters: { gap: 12, marginBottom: 16 },
  filterRow: { gap: 8 },
  filterLabel: { fontSize: 14, fontWeight: '600', color: '#F3F7FD', marginBottom: 6 },
  filterScrollView: { flexGrow: 0 },
  filterButton: { backgroundColor: 'rgba(255,255,255,0.06)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, marginRight: 8, borderWidth: 1, borderColor: 'transparent' },
  filterButtonActive: { backgroundColor: '#4F8EF7', borderColor: '#6BA4FF' },
  filterButtonText: { color: '#A9B4C0', fontSize: 14, fontWeight: '500' },
  filterButtonTextActive: { color: '#F3F7FD', fontWeight: '600' },
  
  progressContainer: { backgroundColor: 'rgba(18,24,33,0.8)', padding: 16, borderRadius: 12, marginBottom: 16, borderWidth: 1, borderColor: '#1E2633' },
  progressText: { color: '#F3F7FD', fontSize: 14, marginBottom: 8, textAlign: 'center' },
  progressBar: { height: 4, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#4F8EF7', borderRadius: 2 },
  
  spinner: { marginVertical: 12 },
  error: { color: '#FF6B6B', marginTop: 8, padding: 12, backgroundColor: 'rgba(255,107,107,0.1)', borderRadius: 8, textAlign: 'center' },
  resultsCount: { fontSize: 14, color: '#A9B4C0', marginBottom: 16, textAlign: 'center' },
});



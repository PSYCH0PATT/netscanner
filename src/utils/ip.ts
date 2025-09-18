import NetInfo from '@react-native-community/netinfo';
import {Platform} from 'react-native';
import type {SubnetInfo} from '../types';

export function ipToInt(ip: string): number {
  return ip.split('.').reduce((acc, octet) => (acc << 8) + Number(octet), 0) >>> 0;
}

export function intToIp(int: number): string {
  return [24, 16, 8, 0].map(shift => ((int >>> shift) & 255)).join('.');
}

export function cidrToSubnetInfo(ip: string, prefix: number): SubnetInfo {
  const ipInt = ipToInt(ip);
  const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
  const base = ipInt & mask;
  const broadcast = base | (~mask >>> 0);
  const rangeStart = base + 1;
  const rangeEnd = broadcast - 1;
  return {
    cidr: `${intToIp(base)}/${prefix}`,
    baseIp: intToIp(base),
    mask: prefix,
    rangeStart: intToIp(rangeStart >>> 0),
    rangeEnd: intToIp(rangeEnd >>> 0),
  };
}

export async function getLocalSubnet(): Promise<SubnetInfo | undefined> {
  try {
    console.log(`[Android Debug] Platform: ${Platform.OS}, starting network detection...`);
    
    // На Android добавляем небольшую задержку для инициализации нативных модулей
    if (Platform.OS === 'android') {
      console.log('[Android Debug] Waiting 500ms for NetInfo initialization...');
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    
    const state = await NetInfo.fetch();
    console.log(`[Android Debug] NetInfo result:`, JSON.stringify(state, null, 2));
    
    // Проверка безопасности: работаем только с Wi-Fi сетями
    console.log(`[Android Debug] Network type: ${state.type}, isConnected: ${state.isConnected}`);
    if (state.type !== 'wifi') {
      console.log(`[Android Debug] Not on WiFi, type is: ${state.type}`);
      throw new Error('Сканирование доступно только для Wi-Fi сетей');
    }
    
    // @ts-expect-error: ipAddress and subnet are available on React Native platforms
    const ip: string | undefined = state.details?.ipAddress ?? state.details?.ipAddressV4;
    // @ts-expect-error: subnet is available on RN
    const subnet: string | number | undefined = state.details?.subnet;
    
    console.log(`[Android Debug] IP: ${ip}, subnet: ${subnet}`);
    console.log(`[Android Debug] state.details:`, JSON.stringify(state.details, null, 2));
    
    if (!ip || subnet == null) {
      console.log(`[Android Debug] Missing network info - IP: ${ip}, subnet: ${subnet}`);
      throw new Error('Не удалось получить информацию о сети');
    }
    
    // Проверка безопасности: разрешаем сканирование только локальных сетей (RFC 1918)
    const ipInt = ipToInt(ip);
    const isPrivateNetwork = 
      // 10.0.0.0/8
      (ipInt >= ipToInt('10.0.0.0') && ipInt <= ipToInt('10.255.255.255')) ||
      // 172.16.0.0/12
      (ipInt >= ipToInt('172.16.0.0') && ipInt <= ipToInt('172.31.255.255')) ||
      // 192.168.0.0/16
      (ipInt >= ipToInt('192.168.0.0') && ipInt <= ipToInt('192.168.255.255'));
    
    if (!isPrivateNetwork) {
      throw new Error('Сканирование разрешено только в локальных сетях');
    }
    
    const prefix = typeof subnet === 'number' ? subnet : maskToPrefix(subnet);
    
    // Ограничиваем размер сканируемой сети для производительности
    if (prefix < 16) {
      throw new Error('Слишком большая сеть для сканирования (максимум /16)');
    }
    
    return cidrToSubnetInfo(ip, prefix);
  } catch (error) {
    console.warn('Ошибка при определении локальной подсети:', error);
    throw error;
  }
}

export function maskToPrefix(mask: string): number {
  const intMask = ipToInt(mask);
  let count = 0;
  for (let i = 31; i >= 0; i--) {
    if ((intMask >>> i) & 1) count++; else break;
  }
  return count;
}

export function enumerateHosts(subnet: SubnetInfo): string[] {
  const start = ipToInt(subnet.rangeStart);
  const end = ipToInt(subnet.rangeEnd);
  const result: string[] = [];
  for (let i = start; i <= end; i++) {
    result.push(intToIp(i >>> 0));
  }
  return result;
}




import React, {useState} from 'react';
import {View, Text, TouchableOpacity, StyleSheet, LayoutAnimation} from 'react-native';
import type {HostInfo, ServiceInfo} from '../types';

export function DeviceTree({hosts}: {hosts: HostInfo[]}): React.JSX.Element {
  if (hosts.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>Устройства не найдены</Text>
        <Text style={styles.emptySubtext}>Запустите сканирование для поиска устройств в локальной сети</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {hosts.map(h => (
        <DeviceNode key={h.ip} host={h} />
      ))}
    </View>
  );
}

function DeviceNode({host}: {host: HostInfo}) {
  const [open, setOpen] = useState(false);
  
  const toggleOpen = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpen(v => !v);
  };

  const getDeviceTypeIcon = () => {
    if (!host.os) return '🖥️';
    const family = host.os.family?.toLowerCase() || '';
    if (family.includes('windows')) return '🖥️';
    if (family.includes('macos') || family.includes('ios')) return '🍎';
    if (family.includes('linux')) return '🐧';
    if (family.includes('android')) return '📱';
    if (family.includes('network') || family.includes('router')) return '📡';
    return '🖥️';
  };

  return (
    <View style={styles.node}>
      <TouchableOpacity onPress={toggleOpen} activeOpacity={0.7}>
        <View style={styles.header}>
          <View style={styles.deviceInfo}>
            <Text style={styles.deviceIcon}>{getDeviceTypeIcon()}</Text>
            <View style={styles.deviceDetails}>
              <Text style={styles.hostTitle}>
                {host.hostname || host.ip}
                {host.hostname && (
                  <Text style={styles.hostSubtitle}> ({host.ip})</Text>
                )}
              </Text>
              
              <View style={styles.quickInfo}>
                {host.os && (
                  <Text style={styles.osTag}>
                    {host.os.family}{host.os.version ? ` ${host.os.version}` : ''}
                  </Text>
                )}
                {host.services.length > 0 && (
                  <Text style={styles.servicesTag}>
                    {host.services.length} сервис{host.services.length > 1 ? (host.services.length > 4 ? 'ов' : 'а') : ''}
                  </Text>
                )}
                {host.latencyMs !== undefined && (
                  <Text style={styles.latencyTag}>{host.latencyMs}ms</Text>
                )}
              </View>
            </View>
          </View>
          <Text style={styles.chevron}>{open ? '▾' : '▸'}</Text>
        </View>
      </TouchableOpacity>
      
      {open && (
        <View style={styles.children}>
          {host.os && (
            <View style={styles.osSection}>
              <Text style={styles.sectionTitle}>Операционная система</Text>
              <Text style={styles.osDetails}>
                {host.os.family}{host.os.version ? ` ${host.os.version}` : ''}
              </Text>
              {host.os.evidence && (
                <Text style={styles.evidence}>
                  Источник: {host.os.evidence} (точность: {Math.round(host.os.confidence * 100)}%)
                </Text>
              )}
            </View>
          )}
          
          {host.services.length > 0 && (
            <View style={styles.servicesSection}>
              <Text style={styles.sectionTitle}>
                Сервисы ({host.services.length})
              </Text>
              {host.services.map((s, index) => (
                <ServiceRow key={`${host.ip}:${s.port}:${s.protocol}:${s.name}:${index}`} service={s} />
              ))}
            </View>
          )}
          
          {host.services.length === 0 && (
            <Text style={styles.noServices}>Активные сервисы не обнаружены</Text>
          )}
        </View>
      )}
    </View>
  );
}

function ServiceRow({service}: {service: ServiceInfo}) {
  const getServiceIcon = () => {
    const name = service.name.toLowerCase();
    if (name.includes('http')) return '🌐';
    if (name.includes('ssh')) return '🔐';
    if (name.includes('ftp')) return '📁';
    if (name.includes('telnet')) return '💻';
    if (name.includes('smtp') || name.includes('pop') || name.includes('imap')) return '📧';
    if (name.includes('mysql') || name.includes('postgresql') || name.includes('mongodb')) return '🗄️';
    if (name.includes('smb') || name.includes('netbios')) return '📂';
    if (name.includes('rdp') || name.includes('vnc')) return '🖥️';
    if (name.includes('dns')) return '🌐';
    return '🔌';
  };

  return (
    <View style={styles.serviceRow}>
      <View style={styles.serviceHeader}>
        <Text style={styles.serviceIcon}>{getServiceIcon()}</Text>
        <View style={styles.serviceInfo}>
          <View style={styles.serviceNameRow}>
            <Text style={styles.serviceName}>{service.name}</Text>
            <Text style={styles.servicePort}>:{service.port}</Text>
            {service.latencyMs !== undefined && (
              <Text style={styles.serviceLatency}>{service.latencyMs}ms</Text>
            )}
          </View>
          
          {service.httpFingerprint?.serverHeader && (
            <Text style={styles.serviceDetail}>
              Server: {service.httpFingerprint.serverHeader}
            </Text>
          )}
          {service.httpFingerprint?.xPoweredBy && (
            <Text style={styles.serviceDetail}>
              X-Powered-By: {service.httpFingerprint.xPoweredBy}
            </Text>
          )}
          {service.banner && !service.httpFingerprint && (
            <Text style={styles.serviceDetail} numberOfLines={2}>
              {service.banner.trim()}
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 16 },
  emptyContainer: { 
    padding: 32, 
    alignItems: 'center', 
    backgroundColor: 'rgba(18,24,33,0.4)', 
    borderRadius: 16, 
    marginHorizontal: 16,
    borderWidth: 1, 
    borderColor: '#1E2633',
    borderStyle: 'dashed'
  },
  emptyText: { fontSize: 18, fontWeight: '600', color: '#A9B4C0', marginBottom: 8 },
  emptySubtext: { fontSize: 14, color: '#6B7280', textAlign: 'center' },
  
  node: { 
    marginBottom: 12, 
    backgroundColor: 'rgba(18,24,33,0.8)', 
    borderRadius: 16, 
    borderWidth: 1, 
    borderColor: '#1E2633',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2
  },
  
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between',
    padding: 16
  },
  deviceInfo: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  deviceIcon: { fontSize: 20, marginRight: 12 },
  deviceDetails: { flex: 1 },
  hostTitle: { fontSize: 16, fontWeight: '600', color: '#F3F7FD', marginBottom: 4 },
  hostSubtitle: { fontSize: 14, fontWeight: '400', color: '#A9B4C0' },
  
  quickInfo: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  osTag: { 
    fontSize: 12, 
    color: '#4F8EF7', 
    backgroundColor: 'rgba(79,142,247,0.1)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden'
  },
  servicesTag: { 
    fontSize: 12, 
    color: '#33D17A', 
    backgroundColor: 'rgba(51,209,122,0.1)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden'
  },
  latencyTag: { 
    fontSize: 12, 
    color: '#A9B4C0', 
    backgroundColor: 'rgba(169,180,192,0.1)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden'
  },
  
  chevron: { color: '#A9B4C0', fontSize: 18, marginLeft: 12 },
  
  children: { 
    paddingHorizontal: 16, 
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: '#1E2633'
  },
  
  osSection: { marginBottom: 16 },
  servicesSection: {},
  sectionTitle: { 
    fontSize: 14, 
    fontWeight: '600', 
    color: '#F3F7FD', 
    marginBottom: 8,
    marginTop: 8
  },
  osDetails: { fontSize: 16, color: '#4F8EF7', marginBottom: 4 },
  evidence: { fontSize: 12, color: '#A9B4C0', fontStyle: 'italic' },
  noServices: { 
    fontSize: 14, 
    color: '#A9B4C0', 
    fontStyle: 'italic', 
    textAlign: 'center',
    marginTop: 8
  },
  
  serviceRow: { 
    marginBottom: 12,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)'
  },
  serviceHeader: { flexDirection: 'row', alignItems: 'flex-start' },
  serviceIcon: { fontSize: 16, marginRight: 10, marginTop: 2 },
  serviceInfo: { flex: 1 },
  serviceNameRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  serviceName: { fontSize: 15, fontWeight: '500', color: '#F3F7FD' },
  servicePort: { fontSize: 14, color: '#6BA4FF', marginLeft: 6, fontWeight: '500' },
  serviceLatency: { 
    fontSize: 12, 
    color: '#A9B4C0', 
    marginLeft: 8,
    backgroundColor: 'rgba(169,180,192,0.1)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4
  },
  serviceDetail: { fontSize: 12, color: '#A9B4C0', lineHeight: 16 },
});




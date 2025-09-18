import Zeroconf from 'react-native-zeroconf';

export interface MdnsRecord {
  name: string;
  type: string;
  domain?: string;
  host?: string;
  addresses?: string[];
  port?: number;
  txt?: Record<string, string>;
}

export function discoverMdns(timeoutMs: number): Promise<MdnsRecord[]> {
  return new Promise((resolve) => {
    const records: MdnsRecord[] = [];
    const zeroconf = new Zeroconf();

    console.log(`[mDNS] Starting discovery for ${timeoutMs}ms...`);

    // Timeout protection
    const timer = setTimeout(() => {
      console.log(`[mDNS] Discovery timeout, found ${records.length} services`);
      try {
        zeroconf.stop();
      } catch (e) {
        console.warn('[mDNS] Error stopping zeroconf:', e);
      }
      resolve(records);
    }, timeoutMs);

    // Handle service resolution
    zeroconf.on('resolved', (service: any) => {
      console.log('[mDNS] Resolved service:', service.name, service.addresses);

      const record: MdnsRecord = {
        name: service.name || 'Unknown',
        type: service.type || '_http._tcp',
        domain: service.domain || 'local',
        host: service.host,
        addresses: service.addresses || [],
        port: service.port,
        txt: service.txt || {},
      };

      // Avoid duplicates
      if (!records.find(r => r.name === record.name && r.addresses?.join(',') === record.addresses?.join(','))) {
        records.push(record);
      }
    });

    // Handle errors
    zeroconf.on('error', (err: any) => {
      console.warn('[mDNS] Discovery error:', err);

      // iOS Network permissions error
      if (err?.NSNetServicesErrorCode === '-72008') {
        console.warn('[mDNS] Local network permissions denied. Check Settings > Privacy & Security > Local Network');
        clearTimeout(timer);
        resolve([]); // Return empty results instead of hanging
      }
    });

    // Start scanning for common services
    try {
      const servicesToScan = [
        '_http._tcp',      // Web servers
        '_https._tcp',     // HTTPS servers
        '_ssh._tcp',       // SSH servers
        '_ftp._tcp',       // FTP servers
        '_smb._tcp',       // SMB shares
        '_printer._tcp',   // Printers
        '_airplay._tcp',   // AirPlay devices
        '_googlecast._tcp', // Chromecast
        '_device-info._tcp', // Device info
      ];

      for (const serviceType of servicesToScan) {
        zeroconf.scan(serviceType, 'local');
      }

    } catch (error) {
      console.warn('[mDNS] Failed to start discovery:', error);
      clearTimeout(timer);
      resolve([]);
    }
  });
}

// SSDP (UPnP) discovery - simplified implementation
export function discoverSsdp(timeoutMs: number): Promise<any[]> {
  return new Promise((resolve) => {
    console.log(`[SSDP] Starting UPnP discovery for ${timeoutMs}ms...`);

    // SSDP более сложен для React Native, пока возвращаем пустой массив
    // В production можно добавить react-native-udp для полноценного SSDP
    setTimeout(() => {
      console.log('[SSDP] Discovery completed (stub)');
      resolve([]);
    }, Math.min(timeoutMs, 1000));
  });
}

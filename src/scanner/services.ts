import {isTcpPortOpen} from './tcp';
import {httpHeadProbe} from './http';
import type {ServiceInfo} from '../types';

export const WELL_KNOWN_PORTS: Array<{port: number; name: string; protocol: 'tcp' | 'udp'; description?: string}> = [
  // Веб-сервисы
  { port: 80, name: 'HTTP', protocol: 'tcp', description: 'Hypertext Transfer Protocol' },
  { port: 443, name: 'HTTPS', protocol: 'tcp', description: 'HTTP Secure' },
  { port: 8080, name: 'HTTP Proxy', protocol: 'tcp', description: 'HTTP альтернативный порт' },
  { port: 8000, name: 'HTTP Alt', protocol: 'tcp', description: 'HTTP альтернативный порт' },
  { port: 8443, name: 'HTTPS Alt', protocol: 'tcp', description: 'HTTPS альтернативный порт' },
  { port: 8088, name: 'HTTP Alt 2', protocol: 'tcp', description: 'HTTP альтернативный порт' },
  { port: 9000, name: 'HTTP Alt 3', protocol: 'tcp', description: 'HTTP альтернативный порт' },
  { port: 3001, name: 'React Dev', protocol: 'tcp', description: 'React development server' },
  { port: 4200, name: 'Angular Dev', protocol: 'tcp', description: 'Angular development server' },
  { port: 5000, name: 'Flask/Express', protocol: 'tcp', description: 'Flask/Express development server' },
  
  // Удалённый доступ и администрирование
  { port: 22, name: 'SSH', protocol: 'tcp', description: 'Secure Shell' },
  { port: 23, name: 'Telnet', protocol: 'tcp', description: 'Telnet протокол' },
  { port: 3389, name: 'RDP', protocol: 'tcp', description: 'Remote Desktop Protocol' },
  { port: 5900, name: 'VNC', protocol: 'tcp', description: 'Virtual Network Computing' },
  { port: 5901, name: 'VNC-1', protocol: 'tcp', description: 'VNC display :1' },
  { port: 5902, name: 'VNC-2', protocol: 'tcp', description: 'VNC display :2' },
  
  // Файловые сервисы
  { port: 21, name: 'FTP', protocol: 'tcp', description: 'File Transfer Protocol' },
  { port: 20, name: 'FTP Data', protocol: 'tcp', description: 'FTP Data Transfer' },
  { port: 990, name: 'FTPS', protocol: 'tcp', description: 'FTP over SSL' },
  { port: 22, name: 'SFTP', protocol: 'tcp', description: 'SSH File Transfer Protocol' },
  { port: 445, name: 'SMB', protocol: 'tcp', description: 'Server Message Block' },
  { port: 139, name: 'NetBIOS', protocol: 'tcp', description: 'NetBIOS Session Service' },
  { port: 137, name: 'NetBIOS-NS', protocol: 'udp', description: 'NetBIOS Name Service' },
  { port: 138, name: 'NetBIOS-DGM', protocol: 'udp', description: 'NetBIOS Datagram Service' },
  { port: 2049, name: 'NFS', protocol: 'tcp', description: 'Network File System' },
  { port: 548, name: 'AFP', protocol: 'tcp', description: 'Apple Filing Protocol' },
  
  // Базы данных
  { port: 3306, name: 'MySQL', protocol: 'tcp', description: 'MySQL Database' },
  { port: 5432, name: 'PostgreSQL', protocol: 'tcp', description: 'PostgreSQL Database' },
  { port: 1433, name: 'MSSQL', protocol: 'tcp', description: 'Microsoft SQL Server' },
  { port: 1521, name: 'Oracle DB', protocol: 'tcp', description: 'Oracle Database' },
  { port: 27017, name: 'MongoDB', protocol: 'tcp', description: 'MongoDB Database' },
  { port: 6379, name: 'Redis', protocol: 'tcp', description: 'Redis Database' },
  { port: 11211, name: 'Memcached', protocol: 'tcp', description: 'Memcached' },
  { port: 9200, name: 'Elasticsearch', protocol: 'tcp', description: 'Elasticsearch HTTP' },
  { port: 9300, name: 'Elasticsearch Transport', protocol: 'tcp', description: 'Elasticsearch Transport' },
  
  // Почтовые сервисы
  { port: 25, name: 'SMTP', protocol: 'tcp', description: 'Simple Mail Transfer Protocol' },
  { port: 465, name: 'SMTPS', protocol: 'tcp', description: 'SMTP over SSL' },
  { port: 587, name: 'SMTP-MSA', protocol: 'tcp', description: 'SMTP Mail Submission' },
  { port: 110, name: 'POP3', protocol: 'tcp', description: 'Post Office Protocol v3' },
  { port: 995, name: 'POP3S', protocol: 'tcp', description: 'POP3 over SSL' },
  { port: 143, name: 'IMAP', protocol: 'tcp', description: 'Internet Message Access Protocol' },
  { port: 993, name: 'IMAPS', protocol: 'tcp', description: 'IMAP over SSL' },
  
  // Контейнеры и оркестрация
  { port: 2375, name: 'Docker', protocol: 'tcp', description: 'Docker daemon (insecure)' },
  { port: 2376, name: 'Docker TLS', protocol: 'tcp', description: 'Docker daemon (secure)' },
  { port: 6443, name: 'Kubernetes API', protocol: 'tcp', description: 'Kubernetes API Server' },
  { port: 10250, name: 'Kubelet', protocol: 'tcp', description: 'Kubernetes Kubelet API' },
  { port: 2379, name: 'etcd Client', protocol: 'tcp', description: 'etcd client communication' },
  { port: 2380, name: 'etcd Peer', protocol: 'tcp', description: 'etcd peer communication' },
  
  // Мониторинг и метрики  
  { port: 9090, name: 'Prometheus', protocol: 'tcp', description: 'Prometheus metrics server' },
  { port: 3000, name: 'Grafana', protocol: 'tcp', description: 'Grafana dashboard' },
  { port: 9100, name: 'Node Exporter', protocol: 'tcp', description: 'Prometheus Node Exporter' },
  { port: 9113, name: 'Nginx Exporter', protocol: 'tcp', description: 'Prometheus Nginx Exporter' },
  
  // Прочие важные сервисы
  { port: 53, name: 'DNS', protocol: 'udp', description: 'Domain Name System (UDP)' },
  { port: 53, name: 'DNS', protocol: 'tcp', description: 'Domain Name System (TCP)' },
  { port: 67, name: 'DHCP Server', protocol: 'udp', description: 'DHCP Server' },
  { port: 68, name: 'DHCP Client', protocol: 'udp', description: 'DHCP Client' },
  { port: 123, name: 'NTP', protocol: 'udp', description: 'Network Time Protocol' },
  { port: 161, name: 'SNMP', protocol: 'udp', description: 'Simple Network Management Protocol' },
  { port: 162, name: 'SNMP Trap', protocol: 'udp', description: 'SNMP Trap' },
  { port: 1900, name: 'SSDP', protocol: 'udp', description: 'Simple Service Discovery Protocol' },
  { port: 5353, name: 'mDNS', protocol: 'udp', description: 'Multicast DNS' },
];

export async function detectServices(host: string, ports: number[], timeoutMs: number, concurrency: number): Promise<ServiceInfo[]> {
  // Scan в приоритетном порядке: самые вероятные сначала
  const priorityOrder = [80, 443, 22, 445];
  const ordered = [...ports].sort((a, b) => {
    const ia = priorityOrder.indexOf(a);
    const ib = priorityOrder.indexOf(b);
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib) || a - b;
  });
  const queue = [...ordered];
  const results: ServiceInfo[] = [];

  async function worker() {
    while (queue.length) {
      const port = queue.shift();
      if (port == null) break;
      let banner: string | undefined;
      // Таймаут зависит от порта: HTTP/HTTPS короче, SSH/SMB чуть длиннее
      const portTimeout = port === 80 || port === 443 || port === 8080 || port === 8000
        ? Math.max(300, Math.floor(timeoutMs * 0.8))
        : (port === 22 || port === 445 ? Math.max(500, timeoutMs) : timeoutMs);
      const {open, latencyMs, banner: tcpBanner} = await isTcpPortOpen(host, port, portTimeout);
      banner = tcpBanner;
      const known = WELL_KNOWN_PORTS.find(p => p.port === port);
      const info: ServiceInfo = {
        port,
        protocol: 'tcp',
        name: known?.name ?? `tcp/${port}`,
        isOpen: open,
        latencyMs,
        banner,
      };
      if (open) {
        // Try to extract http headers fingerprints with HEAD probe
        if (port === 80 || port === 443 || port === 8080 || port === 8000) {
          const headers = await httpHeadProbe(host, port, Math.max(350, portTimeout));
          info.httpFingerprint = parseHttpBanner(headers || banner);
          if (headers) {
            info.banner = headers;
          }
        }
        results.push(info);
      }
    }
  }

  const workers = Array.from({length: concurrency}, () => worker());
  await Promise.all(workers);
  return results;
}

function parseHttpBanner(banner?: string) {
  if (!banner) return undefined;
  const serverMatch = /Server:\s*([^\r\n]+)/i.exec(banner);
  const xpbMatch = /X-Powered-By:\s*([^\r\n]+)/i.exec(banner);
  return {
    serverHeader: serverMatch?.[1]?.trim(),
    xPoweredBy: xpbMatch?.[1]?.trim(),
  };
}




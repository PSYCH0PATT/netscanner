export type IpAddress = string;

export interface ServiceInfo {
  port: number;
  protocol: 'tcp' | 'udp';
  name: string;
  banner?: string;
  httpFingerprint?: {
    serverHeader?: string;
    xPoweredBy?: string;
  };
  isOpen: boolean;
  latencyMs?: number;
}

export interface OsFingerprint {
  family?: string; // e.g., 'Windows', 'Linux', 'macOS', 'iOS', 'Android'
  version?: string; // e.g., '10', '11', 'Ubuntu 22.04', 'Ventura'
  method: 'http-headers' | 'service-banners' | 'mdns' | 'heuristics';
  confidence: number; // 0..1
  evidence?: string;
}

export interface HostInfo {
  ip: IpAddress;
  hostname?: string;
  macAddress?: string;
  vendor?: string;
  isReachable: boolean;
  latencyMs?: number;
  services: ServiceInfo[];
  os?: OsFingerprint;
}

export interface SubnetInfo {
  cidr: string; // e.g. 192.168.1.0/24
  baseIp: string;
  mask: number; // 24
  rangeStart: string;
  rangeEnd: string;
}

export interface ScanProgress {
  totalHosts: number;
  scannedHosts: number;
  activeHosts: number;
  totalPorts: number;
  checkedPorts: number;
}

export interface ScanOptions {
  ports?: number[];
  concurrency?: number; // sockets in parallel per phase
  hostTimeoutMs?: number; // timeout for reachability check
  portTimeoutMs?: number; // timeout for service checks
  onProgress?: (p: ScanProgress) => void; // optional progress callback
  cancelRef?: { cancelled: boolean }; // cooperative cancellation flag
}




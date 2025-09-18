import {enumerateHosts} from '../utils/ip';
import {detectServices, WELL_KNOWN_PORTS} from './services';
import type {HostInfo, ScanOptions, ScanProgress} from '../types';
import {isAnyTcpPortOpen} from './tcp';

export async function scanSubnetHosts(subnetHosts: string[], options: ScanOptions): Promise<HostInfo[]> {
  const concurrency = options.concurrency ?? 128;
  const hostTimeoutMs = options.hostTimeoutMs ?? 350; // faster reachability
  const portTimeoutMs = options.portTimeoutMs ?? 600; // slightly faster services
  const ports = options.ports ?? WELL_KNOWN_PORTS.map(p => p.port);
  const quickReachPorts = [80, 443, 22, 445, 8080, 8000, 5555, 8081]; // include ADB and Metro ports for emulator
  const cancelRef = options.cancelRef;
  const onProgress = options.onProgress;

  console.log(`[Android Debug] scanSubnetHosts: ${subnetHosts.length} hosts, concurrency: ${concurrency}, ports to check: ${ports.length}`);
  console.log(`[Android Debug] First 10 hosts to scan:`, subnetHosts.slice(0, 10));

  const queue = [...subnetHosts];
  const results: HostInfo[] = [];
  const progress: ScanProgress = {
    totalHosts: subnetHosts.length,
    scannedHosts: 0,
    activeHosts: 0,
    totalPorts: ports.length * subnetHosts.length,
    checkedPorts: 0,
  };

  async function worker() {
    while (queue.length) {
      if (cancelRef?.cancelled) break;
      const ip = queue.shift();
      if (!ip) break;
      const reach = await isAnyTcpPortOpen(ip, quickReachPorts, hostTimeoutMs);
      const reachable = reach.open; // quick check via several typical ports
      console.log(`[Android Debug] Host ${ip}: reachable=${reachable}, latency=${reach.latencyMs || 'N/A'}ms`);
      if (!reachable) {
        progress.scannedHosts++;
        onProgress?.({...progress});
        continue;
      }
      const services = await detectServices(ip, ports, portTimeoutMs, 16);
      console.log(`[Android Debug] Host ${ip}: found ${services.length} services`);
      results.push({
        ip,
        isReachable: true,
        services,
        latencyMs: reach.latencyMs,
      });
      progress.activeHosts++;
      progress.scannedHosts++;
      progress.checkedPorts += ports.length;
      onProgress?.({...progress});
    }
  }

  const workers = Array.from({length: Math.min(concurrency, subnetHosts.length || 1)}, () => worker());
  await Promise.all(workers);
  return results.sort((a, b) => (a.ip > b.ip ? 1 : -1));
}

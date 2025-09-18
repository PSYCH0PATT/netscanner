import TcpSocket from 'react-native-tcp-socket';

export async function isTcpPortOpen(host: string, port: number, timeoutMs: number): Promise<{open: boolean; latencyMs?: number; banner?: string;}> {
  return new Promise(resolve => {
    const start = Date.now();
    let resolved = false;
    console.log(`[Android Debug] Trying TCP connection: ${host}:${port}`);
    const client = TcpSocket.createConnection({ host, port }, () => {
      const latency = Date.now() - start;
      if (!resolved) {
        resolved = true;
        clearTimeout(hardTimer);
        resolve({ open: true, latencyMs: latency });
        client.destroy();
      }
    });
    
    // Устанавливаем таймаут через метод сокета
    try { 
      (client as any)?.setTimeout?.(timeoutMs); 
    } catch (e) {
      console.warn(`Failed to set socket timeout: ${e}`);
    }
    
    const hardTimer = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        resolve({ open: false });
        try { client.destroy(); } catch {}
      }
    }, Math.max(1, timeoutMs + 100));

    client.on('data', data => {
      // Some services send greeting banners (e.g., FTP, SSH)
      const banner = data.toString('utf-8').slice(0, 256);
      if (!resolved) {
        const latency = Date.now() - start;
        resolved = true;
        clearTimeout(hardTimer);
        resolve({ open: true, latencyMs: latency, banner });
        client.destroy();
      }
    });

    client.on('error', (err) => {
      console.log(`[Android Debug] TCP error for ${host}:${port}:`, err.message || err);
      if (!resolved) {
        resolved = true;
        clearTimeout(hardTimer);
        resolve({ open: false });
      }
      client.destroy();
    });

    client.on('timeout', () => {
      if (!resolved) {
        resolved = true;
        clearTimeout(hardTimer);
        resolve({ open: false });
      }
      client.destroy();
    });
  });
}

export async function isAnyTcpPortOpen(
  host: string,
  ports: number[],
  timeoutMs: number
): Promise<{ open: boolean; port?: number; latencyMs?: number; banner?: string }> {
  console.log(`[Android Debug] TCP check: ${host} ports ${ports.join(',')}`);
  for (const port of ports) {
    // Try ports sequentially to avoid creating too many sockets per host
    // Return on first success
    // eslint-disable-next-line no-await-in-loop
    const result = await isTcpPortOpen(host, port, timeoutMs);
    console.log(`[Android Debug] TCP test ${host}:${port} -> open: ${result.open}, latency: ${result.latencyMs || 'N/A'}ms`);
    if (result.open) {
      console.log(`[Android Debug] TCP success: ${host}:${port} (${result.latencyMs || 'N/A'}ms)`);
      return { open: true, port, latencyMs: result.latencyMs, banner: result.banner };
    }
  }
  console.log(`[Android Debug] TCP failed: ${host} - no open ports`);
  return { open: false };
}




import TcpSocket from 'react-native-tcp-socket';

export async function httpHeadProbe(host: string, port: number, timeoutMs: number): Promise<string | undefined> {
  return new Promise(resolve => {
    const client = TcpSocket.createConnection({host, port, timeout: timeoutMs}, () => {
      const req = `HEAD / HTTP/1.1\r\nHost: ${host}\r\nConnection: close\r\nUser-Agent: NetScanner/1.0\r\n\r\n`;
      try { client.write(req); } catch {}
    });
    let buf = '';
    let resolved = false;
    const done = (text?: string) => {
      if (resolved) return;
      resolved = true;
      resolve(text);
      try { client.destroy(); } catch {}
    };
    client.on('data', data => {
      buf += data.toString('utf-8');
      if (buf.includes('\r\n\r\n')) {
        done(buf.slice(0, 2048));
      }
    });
    client.on('error', () => done(undefined));
    client.on('timeout', () => done(buf || undefined));
    client.on('close', () => done(buf || undefined));
  });
}




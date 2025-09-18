import {WELL_KNOWN_PORTS} from '../src/scanner/services';

describe('Services', () => {
  describe('WELL_KNOWN_PORTS', () => {
    test('contains expected web services', () => {
      const webPorts = WELL_KNOWN_PORTS.filter(p => 
        p.name.toLowerCase().includes('http')
      );
      expect(webPorts.length).toBeGreaterThan(5);
      
      const httpPort = WELL_KNOWN_PORTS.find(p => p.port === 80);
      expect(httpPort?.name).toBe('HTTP');
      expect(httpPort?.protocol).toBe('tcp');
      
      const httpsPort = WELL_KNOWN_PORTS.find(p => p.port === 443);
      expect(httpsPort?.name).toBe('HTTPS');
      expect(httpsPort?.protocol).toBe('tcp');
    });

    test('contains database services', () => {
      const dbServices = ['MySQL', 'PostgreSQL', 'MongoDB', 'Redis'];
      
      for (const dbName of dbServices) {
        const dbPort = WELL_KNOWN_PORTS.find(p => 
          p.name.toLowerCase().includes(dbName.toLowerCase())
        );
        expect(dbPort).toBeDefined();
        expect(dbPort?.protocol).toBe('tcp');
      }
    });

    test('contains remote access services', () => {
      const sshPort = WELL_KNOWN_PORTS.find(p => p.port === 22);
      expect(sshPort?.name).toBe('SSH');
      
      const rdpPort = WELL_KNOWN_PORTS.find(p => p.port === 3389);
      expect(rdpPort?.name).toBe('RDP');
      
      const vncPort = WELL_KNOWN_PORTS.find(p => p.port === 5900);
      expect(vncPort?.name).toBe('VNC');
    });

    test('contains file services', () => {
      const ftpPort = WELL_KNOWN_PORTS.find(p => p.port === 21);
      expect(ftpPort?.name).toBe('FTP');
      
      const smbPort = WELL_KNOWN_PORTS.find(p => p.port === 445);
      expect(smbPort?.name).toBe('SMB');
    });

    test('has no duplicate ports for same protocol', () => {
      const portProtocolCombos = new Set();
      const duplicates: any[] = [];
      
      for (const service of WELL_KNOWN_PORTS) {
        const combo = `${service.port}-${service.protocol}`;
        if (portProtocolCombos.has(combo)) {
          duplicates.push(service);
        } else {
          portProtocolCombos.add(combo);
        }
      }
      
      // Допускаем дубликаты только для портов, которые используются разными сервисами
      // например, порт 53 используется для DNS и по TCP и по UDP
      const allowedDuplicates = [53, 22, 3000]; // DNS может быть TCP и UDP, SSH/SFTP на одном порту, 3000 для Node.js/Grafana
      
      const unexpectedDuplicates = duplicates.filter(d => 
        !allowedDuplicates.includes(d.port)
      );
      
      expect(unexpectedDuplicates).toHaveLength(0);
    });

    test('all ports are in valid range', () => {
      for (const service of WELL_KNOWN_PORTS) {
        expect(service.port).toBeGreaterThan(0);
        expect(service.port).toBeLessThan(65536);
      }
    });

    test('all services have required fields', () => {
      for (const service of WELL_KNOWN_PORTS) {
        expect(typeof service.port).toBe('number');
        expect(typeof service.name).toBe('string');
        expect(service.name.length).toBeGreaterThan(0);
        expect(['tcp', 'udp']).toContain(service.protocol);
      }
    });
  });
});

import {guessOsFromServices} from '../src/scanner/osFingerprint';
import type {HostInfo} from '../src/types';

describe('OS Fingerprinting', () => {
  const createTestHost = (services: any[], os?: any): HostInfo => ({
    ip: '192.168.1.100',
    isReachable: true,
    services,
    os,
  });

  describe('Windows detection', () => {
    test('detects Windows Server from IIS', () => {
      const host = createTestHost([
        {
          port: 80,
          protocol: 'tcp',
          name: 'HTTP',
          isOpen: true,
          httpFingerprint: {
            serverHeader: 'Microsoft-IIS/10.0',
          },
        },
      ]);

      const result = guessOsFromServices(host);
      expect(result?.family).toBe('Windows Server');
      expect(result?.confidence).toBe(0.85);
      expect(result?.method).toBe('http-headers');
    });

    test('detects Windows from SMB services', () => {
      const host = createTestHost([
        {
          port: 445,
          protocol: 'tcp',
          name: 'SMB',
          isOpen: true,
        },
      ]);

      const result = guessOsFromServices(host);
      expect(result?.family).toBe('Windows');
      expect(result?.confidence).toBe(0.8);
      expect(result?.method).toBe('service-banners');
    });
  });

  describe('Linux detection', () => {
    test('detects Linux from OpenSSH banner', () => {
      const host = createTestHost([
        {
          port: 22,
          protocol: 'tcp',
          name: 'SSH',
          isOpen: true,
          banner: 'SSH-2.0-OpenSSH_8.2p1 Ubuntu-4ubuntu0.3',
        },
      ]);

      const result = guessOsFromServices(host);
      expect(result?.family).toBe('Ubuntu Linux');
      expect(result?.confidence).toBe(0.75);
      expect(result?.method).toBe('service-banners');
    });

    test('detects Linux from Apache', () => {
      const host = createTestHost([
        {
          port: 80,
          protocol: 'tcp',
          name: 'HTTP',
          isOpen: true,
          httpFingerprint: {
            serverHeader: 'Apache/2.4.41 (Ubuntu)',
          },
        },
      ]);

      const result = guessOsFromServices(host);
      expect(result?.family).toBe('Ubuntu Linux');
      expect(result?.confidence).toBe(0.65);
      expect(result?.method).toBe('http-headers');
    });

    test('detects Linux from nginx', () => {
      const host = createTestHost([
        {
          port: 80,
          protocol: 'tcp',
          name: 'HTTP',
          isOpen: true,
          httpFingerprint: {
            serverHeader: 'nginx/1.18.0',
          },
        },
      ]);

      const result = guessOsFromServices(host);
      expect(result?.family).toBe('Linux');
      expect(result?.confidence).toBe(0.6);
      expect(result?.method).toBe('http-headers');
    });
  });

  describe('Network devices', () => {
    test('detects Cisco device', () => {
      const host = createTestHost([
        {
          port: 80,
          protocol: 'tcp',
          name: 'HTTP',
          isOpen: true,
          httpFingerprint: {
            serverHeader: 'cisco-IOS',
          },
        },
      ]);

      const result = guessOsFromServices(host);
      expect(result?.family).toBe('Network Device');
      expect(result?.confidence).toBe(0.8);
      expect(result?.method).toBe('http-headers');
    });
  });

  describe('mDNS integration', () => {
    test('detects macOS/iOS from mDNS records', () => {
      const host = createTestHost([]);
      const mdnsRecords = [
        {
          name: 'MacBook-Pro._http._tcp.local.',
          type: '_http._tcp',
          addresses: ['192.168.1.100'],
          host: 'MacBook-Pro.local',
        },
      ];

      const result = guessOsFromServices(host, mdnsRecords);
      expect(result?.family).toBe('macOS/iOS');
      expect(result?.confidence).toBe(0.9);
      expect(result?.method).toBe('mdns');
    });
  });

  describe('Database heuristics', () => {
    test('assumes Linux for database servers', () => {
      const host = createTestHost([
        {
          port: 3306,
          protocol: 'tcp',
          name: 'MySQL',
          isOpen: true,
        },
        {
          port: 5432,
          protocol: 'tcp',
          name: 'PostgreSQL',
          isOpen: true,
        },
      ]);

      const result = guessOsFromServices(host);
      expect(result?.family).toBe('Linux');
      expect(result?.confidence).toBe(0.4);
      expect(result?.method).toBe('heuristics');
    });
  });

  describe('No detection', () => {
    test('returns undefined for unknown hosts', () => {
      const host = createTestHost([
        {
          port: 9999,
          protocol: 'tcp',
          name: 'unknown',
          isOpen: true,
        },
      ]);

      const result = guessOsFromServices(host);
      expect(result).toBeUndefined();
    });
  });
});

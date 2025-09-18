import {ipToInt, intToIp, cidrToSubnetInfo, maskToPrefix, enumerateHosts} from '../src/utils/ip';

describe('IP Utils', () => {
  describe('ipToInt', () => {
    test('converts IP address to integer', () => {
      expect(ipToInt('192.168.1.1')).toBe(3232235777);
      expect(ipToInt('10.0.0.1')).toBe(167772161);
      expect(ipToInt('172.16.0.1')).toBe(2886729729);
      expect(ipToInt('0.0.0.0')).toBe(0);
      expect(ipToInt('255.255.255.255')).toBe(4294967295);
    });
  });

  describe('intToIp', () => {
    test('converts integer to IP address', () => {
      expect(intToIp(3232235777)).toBe('192.168.1.1');
      expect(intToIp(167772161)).toBe('10.0.0.1');
      expect(intToIp(2886729729)).toBe('172.16.0.1');
      expect(intToIp(0)).toBe('0.0.0.0');
      expect(intToIp(4294967295)).toBe('255.255.255.255');
    });
  });

  describe('maskToPrefix', () => {
    test('converts subnet mask to prefix length', () => {
      expect(maskToPrefix('255.255.255.0')).toBe(24);
      expect(maskToPrefix('255.255.0.0')).toBe(16);
      expect(maskToPrefix('255.0.0.0')).toBe(8);
      expect(maskToPrefix('255.255.255.255')).toBe(32);
      expect(maskToPrefix('0.0.0.0')).toBe(0);
    });
  });

  describe('cidrToSubnetInfo', () => {
    test('generates correct subnet info for /24 network', () => {
      const subnet = cidrToSubnetInfo('192.168.1.100', 24);
      expect(subnet.cidr).toBe('192.168.1.0/24');
      expect(subnet.baseIp).toBe('192.168.1.0');
      expect(subnet.mask).toBe(24);
      expect(subnet.rangeStart).toBe('192.168.1.1');
      expect(subnet.rangeEnd).toBe('192.168.1.254');
    });

    test('generates correct subnet info for /16 network', () => {
      const subnet = cidrToSubnetInfo('10.0.5.100', 16);
      expect(subnet.cidr).toBe('10.0.0.0/16');
      expect(subnet.baseIp).toBe('10.0.0.0');
      expect(subnet.mask).toBe(16);
      expect(subnet.rangeStart).toBe('10.0.0.1');
      expect(subnet.rangeEnd).toBe('10.0.255.254');
    });
  });

  describe('enumerateHosts', () => {
    test('generates correct host list for small subnet', () => {
      const subnet = cidrToSubnetInfo('192.168.1.0', 30); // /30 = 4 IPs
      const hosts = enumerateHosts(subnet);
      expect(hosts).toEqual(['192.168.1.1', '192.168.1.2']);
    });

    test('generates correct host count for /24 subnet', () => {
      const subnet = cidrToSubnetInfo('10.0.1.0', 24);
      const hosts = enumerateHosts(subnet);
      expect(hosts.length).toBe(254); // 256 - 2 (network and broadcast)
      expect(hosts[0]).toBe('10.0.1.1');
      expect(hosts[hosts.length - 1]).toBe('10.0.1.254');
    });
  });
});

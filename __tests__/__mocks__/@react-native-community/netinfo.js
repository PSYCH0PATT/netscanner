export default {
  fetch: jest.fn(() => Promise.resolve({
    type: 'wifi',
    isConnected: true,
    details: {
      ipAddress: '192.168.1.100',
      subnet: '255.255.255.0'
    }
  })),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
};

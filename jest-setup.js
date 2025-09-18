// Mock console.warn to avoid warnings during tests
global.console = {
  ...console,
  warn: jest.fn(),
};

// Mock LayoutAnimation
jest.mock('react-native', () => ({
  ...jest.requireActual('react-native'),
  LayoutAnimation: {
    configureNext: jest.fn(),
    Presets: {
      easeInEaseOut: jest.fn(),
    },
  },
  Platform: {
    OS: 'android',
  },
}));

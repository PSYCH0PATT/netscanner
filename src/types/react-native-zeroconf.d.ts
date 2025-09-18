declare module 'react-native-zeroconf' {
  export interface ZeroconfService {
    name: string;
    type: string;
    domain: string;
    host: string;
    addresses: string[];
    port: number;
    txt: Record<string, any>;
  }

  export default class Zeroconf {
    constructor();
    
    scan(type?: string, protocol?: string, domain?: string): void;
    stop(): void;
    
    on(event: 'start', listener: () => void): void;
    on(event: 'stop', listener: () => void): void;
    on(event: 'found', listener: (service: string) => void): void;
    on(event: 'resolved', listener: (service: ZeroconfService) => void): void;
    on(event: 'remove', listener: (service: string) => void): void;
    on(event: 'error', listener: (error: any) => void): void;
  }
}

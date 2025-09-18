import type {HostInfo, OsFingerprint} from '../types';
import type {MdnsRecord} from './mdns_ssdp';

export function guessOsFromServices(host: HostInfo, mdnsRecords?: MdnsRecord[]): OsFingerprint | undefined {
  const banners = host.services.map(s => s.banner?.toLowerCase() || '').join('\n');
  const httpServers = host.services.flatMap(s => s.httpFingerprint?.serverHeader ? [s.httpFingerprint.serverHeader.toLowerCase()] : []);
  const evidence: string[] = [];
  let bestGuess: OsFingerprint | undefined;
  let maxConfidence = 0;

  // Отладка - покажем что мы анализируем
  console.log(`[OS Detection] ${host.ip}: banners=${banners}, servers=${httpServers.join('|')}`);

  // mDNS анализ (самый точный)
  if (mdnsRecords && mdnsRecords.length > 0) {
    for (const record of mdnsRecords) {
      if (record.addresses?.includes(host.ip)) {
        // Apple устройства
        if (record.name.includes('apple') || record.name.includes('macbook') || record.name.includes('imac') || 
            record.name.includes('iphone') || record.name.includes('ipad') || record.host?.includes('.local')) {
          const osGuess: OsFingerprint = { 
            family: 'macOS/iOS', 
            method: 'mdns', 
            confidence: 0.9, 
            evidence: `mDNS record: ${record.name}` 
          };
          if (osGuess.confidence > maxConfidence) {
            bestGuess = osGuess;
            maxConfidence = osGuess.confidence;
          }
        }
      }
    }
  }

  // Анализ HTTP заголовков (высокая точность)
  const fromServer = httpServers.join(' | ');
  
  // Windows Server детекция
  if (httpServers.some(h => h.includes('microsoft-iis'))) {
    evidence.push('IIS в Server заголовке');
    const ver = /microsoft-iis\/([\d\.]+)/i.exec(fromServer)?.[1];
    const osGuess: OsFingerprint = { 
      family: 'Windows Server', 
      version: ver, 
      method: 'http-headers', 
      confidence: 0.85, 
      evidence: evidence.join('; ') 
    };
    if (osGuess.confidence > maxConfidence) {
      bestGuess = osGuess;
      maxConfidence = osGuess.confidence;
    }
  }
  
  // Windows клиент детекция
  if (httpServers.some(h => h.includes('winhttp') || h.includes('microsoft-httppapi'))) {
    const osGuess: OsFingerprint = { 
      family: 'Windows', 
      method: 'http-headers', 
      confidence: 0.75, 
      evidence: 'WinHTTP в заголовках' 
    };
    if (osGuess.confidence > maxConfidence) {
      bestGuess = osGuess;
      maxConfidence = osGuess.confidence;
    }
  }

  // Apache детекция (обычно Linux)
  if (httpServers.some(h => h.includes('apache'))) {
    const ver = /apache\/([\d\.]+)/i.exec(fromServer)?.[1];
    let osType = 'Linux';
    
    // Определяем ОС по дополнительным признакам в Apache
    if (fromServer.includes('ubuntu')) {
      osType = 'Ubuntu Linux';
    } else if (fromServer.includes('debian')) {
      osType = 'Debian Linux';
    } else if (fromServer.includes('centos')) {
      osType = 'CentOS Linux';  
    } else if (fromServer.includes('red hat')) {
      osType = 'Red Hat Linux';
    }
    
    const osGuess: OsFingerprint = { 
      family: osType, 
      version: ver, 
      method: 'http-headers', 
      confidence: 0.65, 
      evidence: `Apache ${ver}` 
    };
    if (osGuess.confidence > maxConfidence) {
      bestGuess = osGuess;
      maxConfidence = osGuess.confidence;
    }
  }

  // Nginx детекция (обычно Linux)
  if (httpServers.some(h => h.includes('nginx'))) {
    const ver = /nginx\/([\d\.]+)/i.exec(fromServer)?.[1];
    const osGuess: OsFingerprint = { 
      family: 'Linux', 
      version: ver, 
      method: 'http-headers', 
      confidence: 0.6, 
      evidence: `nginx ${ver}` 
    };
    if (osGuess.confidence > maxConfidence) {
      bestGuess = osGuess;
      maxConfidence = osGuess.confidence;
    }
  }

  // Lighttpd детекция (обычно Linux)
  if (httpServers.some(h => h.includes('lighttpd'))) {
    const ver = /lighttpd\/([\d\.]+)/i.exec(fromServer)?.[1];
    const osGuess: OsFingerprint = { 
      family: 'Linux', 
      version: ver, 
      method: 'http-headers', 
      confidence: 0.6, 
      evidence: `lighttpd ${ver}` 
    };
    if (osGuess.confidence > maxConfidence) {
      bestGuess = osGuess;
      maxConfidence = osGuess.confidence;
    }
  }

  // SHIP сервер детекция (встроенное устройство)
  if (httpServers.some(h => h.includes('ship'))) {
    const ver = /ship\s+([\d\.]+)/i.exec(fromServer)?.[1];
    const osGuess: OsFingerprint = { 
      family: 'Embedded Device', 
      version: ver, 
      method: 'http-headers', 
      confidence: 0.7, 
      evidence: `SHIP ${ver}` 
    };
    if (osGuess.confidence > maxConfidence) {
      bestGuess = osGuess;
      maxConfidence = osGuess.confidence;
    }
  }

  // Анализ SSH баннеров (высокая точность для Linux/Unix)
  const sshMatch = /openssh[_\-]([\d\.]+)/i.exec(banners);
  if (sshMatch) {
    evidence.push('OpenSSH баннер');
    const ver = sshMatch[1];
    
    // Попытка определить дистрибутив Linux по SSH баннеру
    let osType = 'Linux';
    if (banners.includes('ubuntu')) {
      osType = 'Ubuntu Linux';
    } else if (banners.includes('debian')) {
      osType = 'Debian Linux';
    } else if (banners.includes('centos')) {
      osType = 'CentOS Linux';
    } else if (banners.includes('protocol 2.0')) {
      // Современный OpenSSH обычно Linux
      osType = 'Linux';
    }
    
    const osGuess: OsFingerprint = { 
      family: osType, 
      version: ver, 
      method: 'service-banners', 
      confidence: 0.75, 
      evidence: `OpenSSH ${ver}` 
    };
    if (osGuess.confidence > maxConfidence) {
      bestGuess = osGuess;
      maxConfidence = osGuess.confidence;
    }
  }

  // Анализ FTP баннеров
  const ftpMatch = /(?:vsftpd|proftpd|pureftpd|filezilla|microsoft ftpd)/i.exec(banners);
  if (ftpMatch) {
    let osType = 'Linux';
    let confidence = 0.5;
    
    if (ftpMatch[0].toLowerCase().includes('microsoft')) {
      osType = 'Windows Server';
      confidence = 0.7;
    } else if (ftpMatch[0].toLowerCase().includes('filezilla')) {
      osType = 'Windows'; // FilezillaServer обычно Windows
      confidence = 0.6;
    }
    
    const osGuess: OsFingerprint = { 
      family: osType, 
      method: 'service-banners', 
      confidence, 
      evidence: `FTP: ${ftpMatch[0]}` 
    };
    if (osGuess.confidence > maxConfidence) {
      bestGuess = osGuess;
      maxConfidence = osGuess.confidence;
    }
  }

  // Анализ SMB/NetBIOS (Windows)
  const hasSmb = host.services.some(s => s.port === 445 || s.port === 139);
  if (hasSmb) {
    const osGuess: OsFingerprint = { 
      family: 'Windows', 
      method: 'service-banners', 
      confidence: 0.8, 
      evidence: 'SMB/NetBIOS сервисы' 
    };
    if (osGuess.confidence > maxConfidence) {
      bestGuess = osGuess;
      maxConfidence = osGuess.confidence;
    }
  }

  // Анализ роутеров/сетевого оборудования (DNS + HTTP)
  const hasDns = host.services.some(s => s.port === 53);
  const hasHttp = host.services.some(s => s.port === 80 || s.port === 443);
  
  if (hasDns && hasHttp && !bestGuess) {
    const osGuess: OsFingerprint = { 
      family: 'Router/Gateway', 
      method: 'heuristics', 
      confidence: 0.7, 
      evidence: 'DNS + HTTP сервисы (типичный роутер)' 
    };
    if (osGuess.confidence > maxConfidence) {
      bestGuess = osGuess;
      maxConfidence = osGuess.confidence;
    }
  }

  // Анализ портов баз данных для определения типичного окружения
  const hasMySQL = host.services.some(s => s.port === 3306);
  const hasPostgreSQL = host.services.some(s => s.port === 5432);
  const hasMongoDB = host.services.some(s => s.port === 27017);
  const hasRedis = host.services.some(s => s.port === 6379);
  
  if ((hasMySQL || hasPostgreSQL || hasMongoDB || hasRedis) && !bestGuess) {
    const osGuess: OsFingerprint = { 
      family: 'Linux Server', 
      method: 'heuristics', 
      confidence: 0.4, 
      evidence: 'Типичный стек LAMP/LEMP сервер' 
    };
    if (osGuess.confidence > maxConfidence) {
      bestGuess = osGuess;
      maxConfidence = osGuess.confidence;
    }
  }

  // Сетевое оборудование
  if (httpServers.some(h => h.includes('cisco') || h.includes('ubiquiti') || h.includes('mikrotik') || h.includes('dd-wrt'))) {
    const vendor = httpServers.find(h => h.includes('cisco') || h.includes('ubiquiti') || h.includes('mikrotik'))?.split(' ')[0] || 'Unknown';
    const osGuess: OsFingerprint = { 
      family: 'Network Device', 
      version: vendor, 
      method: 'http-headers', 
      confidence: 0.8, 
      evidence: `${vendor} в заголовках` 
    };
    if (osGuess.confidence > maxConfidence) {
      bestGuess = osGuess;
      maxConfidence = osGuess.confidence;
    }
  }

  console.log(`[OS Detection] ${host.ip}: result=${bestGuess?.family || 'none'}, confidence=${bestGuess?.confidence || 0}`);
  return bestGuess;
}




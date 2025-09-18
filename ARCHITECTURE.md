# Архитектура NetScanner

## Обзор

NetScanner - это мобильное приложение на React Native для сканирования локальных сетей. Приложение использует модульную архитектуру с четким разделением обязанностей.

## Архитектурные принципы

1. **Модульность** - каждый модуль отвечает за конкретную функциональность
2. **Безопасность** - ограничение сканирования только локальными сетями
3. **Производительность** - оптимизированное параллельное сканирование
4. **Кросс-платформенность** - одинаковое поведение на iOS и Android

## Структура компонентов

### Основные модули

```
src/
├── screens/           # Экраны приложения
├── components/        # Переиспользуемые компоненты
├── scanner/          # Модули сканирования
├── utils/            # Утилиты
└── types/            # TypeScript типы
```

### Модуль сканирования (scanner/)

#### hostScan.ts
- **Назначение**: Главный оркестратор сканирования
- **Функции**:
  - Управление очередью хостов
  - Параллельное сканирование
  - Агрегация результатов

#### tcp.ts  
- **Назначение**: TCP сканирование портов
- **Функции**:
  - Проверка доступности портов
  - Получение баннеров сервисов
  - Измерение задержки

#### services.ts
- **Назначение**: Определение сервисов
- **Функции**:
  - База данных well-known портов
  - Приоритизация сканирования
  - Извлечение метаданных

#### osFingerprint.ts
- **Назначение**: Определение операционных систем
- **Методы**:
  - Анализ HTTP заголовков
  - Разбор SSH баннеров
  - mDNS эвристика
  - Анализ паттернов сервисов

#### http.ts
- **Назначение**: HTTP проверки
- **Функции**:
  - HEAD запросы
  - Извлечение заголовков
  - Парсинг Server/X-Powered-By

#### mdns_ssdp.ts
- **Назначение**: Обнаружение через протоколы
- **Функции**:
  - mDNS/Bonjour поиск
  - SSDP UPnP обнаружение

## Поток данных

```
1. Пользователь → ScannerScreen → scan()
2. scan() → getLocalSubnet() → определение подсети
3. scan() → enumerateHosts() → список IP адресов  
4. scan() → scanSubnetHosts() → параллельное сканирование
5. scanSubnetHosts() → isAnyTcpPortOpen() → проверка доступности
6. scanSubnetHosts() → detectServices() → сканирование портов
7. detectServices() → isTcpPortOpen() → TCP соединения
8. detectServices() → httpHeadProbe() → HTTP заголовки
9. scan() → discoverMdns/SSDP() → протоколы обнаружения
10. scan() → guessOsFromServices() → определение ОС
11. Результаты → DeviceTree → отображение
```

## Алгоритмы сканирования

### Параллельное сканирование
- Worker pool pattern
- Настраиваемый concurrency
- Cooperative cancellation

### Приоритизация портов
```typescript
const priorityOrder = [80, 443, 22, 445]; // HTTP, HTTPS, SSH, SMB
```

### Таймауты
- Host reachability: 200ms
- Port scanning: 600-800ms  
- mDNS/SSDP: 2-3 секунды

## Безопасность

### Ограничения сети
```typescript
// Только частные сети (RFC 1918)
const isPrivateNetwork = 
  (10.0.0.0/8) || (172.16.0.0/12) || (192.168.0.0/16);
```

### Ограничения сканирования
- Максимум /16 подсеть
- Только Wi-Fi сети
- Таймаут защита (90 секунд)
- Cooperative cancellation

### Разрешения
**Android:**
- INTERNET
- ACCESS_NETWORK_STATE  
- ACCESS_WIFI_STATE
- CHANGE_WIFI_MULTICAST_STATE

**iOS:**
- Автоматические разрешения для локальной сети

## Оптимизации производительности

### Platform-specific настройки
```typescript
const SCAN_CONCURRENCY = Platform.OS === 'ios' ? 48 : 32;
const PORT_TIMEOUT_MS = Platform.OS === 'ios' ? 600 : 800;
```

### Кэширование
- AsyncStorage для результатов сканирования
- Избежание повторных запросов

### Memory management
- Streaming results
- Bounded queues
- Cleanup на cancellation

## Типизация

### Основные интерфейсы
```typescript
interface HostInfo {
  ip: string;
  hostname?: string;
  isReachable: boolean;
  services: ServiceInfo[];
  os?: OsFingerprint;
  latencyMs?: number;
}

interface ServiceInfo {
  port: number;
  protocol: 'tcp' | 'udp';
  name: string;
  banner?: string;
  isOpen: boolean;
  httpFingerprint?: HttpFingerprint;
}

interface OsFingerprint {
  family?: string;
  version?: string;
  method: string;
  confidence: number;
  evidence?: string;
}
```

## Тестирование

### Юнит-тесты
- IP утилиты (cidr, masks)
- OS fingerprinting логика
- Services database

### Интеграционные тесты
- Сканирование в тестовой среде
- Mocked network calls

### E2E тестирование
- Домашние сети
- Корпоративные сети
- Различные устройства

## Мониторинг и логирование

### Console logging
```typescript
console.log(`Сканирование завершено. Найдено: ${hosts.length}`);
console.warn('mDNS temporarily disabled');
```

### Progress tracking  
```typescript
onProgress?.({
  totalHosts: hostsToScan.length,
  scannedHosts: completedCount,
  activeHosts: foundCount
});
```

## Расширяемость

### Добавление новых сервисов
1. Добавить в `WELL_KNOWN_PORTS`
2. Обновить `getServiceIcon()` 
3. Добавить OS detection правила

### Новые методы определения ОС
1. Расширить `guessOsFromServices()`
2. Добавить новые evidence types
3. Настроить confidence scores

### Дополнительные протоколы
1. Создать новый модуль в scanner/
2. Интегрировать в главный scan flow
3. Добавить соответствующие типы

## Ограничения и компромиссы

### Технические ограничения
- React Native TCP socket limitations
- Platform-specific networking
- Mobile battery/performance constraints

### Архитектурные компромиссы
- Simplified OS detection vs accuracy
- Performance vs completeness
- Battery life vs scan depth

## Будущие улучшения

1. **Advanced fingerprinting**
   - Passive OS detection
   - Service version detection
   - Network topology mapping

2. **Enhanced UI**
   - Network visualization
   - Real-time updates
   - Custom scan profiles

3. **Data persistence**
   - Scan history
   - Device tracking
   - Change notifications

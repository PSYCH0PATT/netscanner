# Установка и запуск NetScanner

## Требования к системе

### Обязательные требования
- **Node.js** 18.0+  
- **React Native CLI** (последняя версия)
- **Git** для клонирования репозитория

### Для разработки под iOS
- **macOS** 10.15+
- **Xcode** 14.0+
- **CocoaPods** установленный через Homebrew

### Для разработки под Android
- **Android Studio** с Android SDK
- **Java JDK** 11+
- **Android SDK Build-tools** 33+

## Установка

### 1. Клонирование репозитория
```bash
git clone <repository-url>
cd NetScanner
```

### 2. Установка зависимостей
```bash
npm install
```

### 3. Настройка для iOS (только для macOS)
```bash
cd ios
pod install
cd ..
```

### 4. Настройка для Android

#### Проверка переменных окружения
```bash
# Убедитесь, что ANDROID_HOME установлен
echo $ANDROID_HOME

# Или добавьте в ~/.zshrc / ~/.bash_profile
export ANDROID_HOME=$HOME/Android/Sdk
export PATH=$PATH:$ANDROID_HOME/emulator
export PATH=$PATH:$ANDROID_HOME/tools
export PATH=$PATH:$ANDROID_HOME/platform-tools
```

#### Создание keystore для debug сборок
```bash
# Keystore уже создан в android/app/debug.keystore
# Если нужно создать новый:
keytool -genkey -v -keystore debug.keystore -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000
```

## Запуск приложения

### Запуск Metro bundler
```bash
npm start
```

### Запуск на iOS
```bash
# В отдельном терминале
npm run ios

# Или для конкретного симулятора
npx react-native run-ios --simulator="iPhone 15"
```

### Запуск на Android
```bash
# Убедитесь, что эмулятор запущен или устройство подключено
# Проверить устройства:
adb devices

# Запуск приложения
npm run android
```

## Разрешения

### Android
Приложению требуются следующие разрешения (уже настроены в `AndroidManifest.xml`):
- `INTERNET` - для сетевых соединений
- `ACCESS_NETWORK_STATE` - для получения информации о сети
- `ACCESS_WIFI_STATE` - для получения информации о Wi-Fi
- `CHANGE_WIFI_MULTICAST_STATE` - для mDNS функциональности

### iOS
- Разрешения выдаются автоматически для локальной сети
- Приложение использует только приватные API для сканирования

## Тестирование

### Запуск юнит-тестов
```bash
npm test
```

### Запуск тестов с покрытием
```bash
npm run test:coverage
```

### Запуск тестов в watch режиме
```bash
npm run test:watch
```

## Сборка Release версий

### Android Release APK
```bash
cd android
./gradlew assembleRelease
```

APK будет создан в: `android/app/build/outputs/apk/release/app-release.apk`

### iOS Release (требует Apple Developer аккаунт)
1. Откройте проект в Xcode: `ios/NetScanner.xcworkspace`
2. Выберите схему сборки "Release"
3. Product → Archive
4. Следуйте инструкциям Xcode Organizer

## Устранение проблем

### iOS

#### Проблема: "Could not find iPhone simulator"
```bash
# Переустановить iOS Simulator
sudo xcode-select --install

# Сбросить симулятор
xcrun simctl erase all
```

#### Проблема: "No bundle URL present"
```bash
# Очистить кеш Metro
npx react-native start --reset-cache

# Переустановить pods
cd ios && rm -rf Pods/ Podfile.lock && pod install
```

### Android

#### Проблема: "SDK location not found"
```bash
# Создать local.properties в android/
echo "sdk.dir=/Users/$(whoami)/Library/Android/sdk" > android/local.properties
```

#### Проблема: "INSTALL_FAILED_INSUFFICIENT_STORAGE"
```bash
# Очистить место на эмуляторе
adb shell pm clear com.netscanner
```

#### Проблема: Metro bundler не запускается
```bash
# Убить все процессы Node
killall node

# Очистить кеш npm
npm start -- --reset-cache
```

### Общие проблемы

#### Проблема: "Unable to resolve module"
```bash
# Переустановить node_modules
rm -rf node_modules
npm install

# Очистить кеш Watchman (если установлен)
watchman watch-del-all
```

#### Проблема: "Task :app:installDebug FAILED"
```bash
# Убедитесь что только одно устройство/эмулятор подключен
adb devices

# Перезапустить ADB
adb kill-server
adb start-server
```

## Настройка разработки

### Включить Hot Reload
1. Запустите приложение в debug режиме
2. Встряхните устройство или нажмите Cmd+D (iOS) / Cmd+M (Android)
3. Выберите "Enable Hot Reloading"

### Отладка сети
```javascript
// Включить сетевую отладку в console
console.log('Debugging network requests...');
```

### React DevTools
```bash
# Установить React DevTools глобально
npm install -g react-devtools

# Запустить
react-devtools
```

## Конфигурация

### Настройка сканирования
Измените параметры в `src/screens/ScannerScreen.tsx`:
```typescript
const SCAN_CONCURRENCY = 32;        // Количество параллельных соединений
const HOST_TIMEOUT_MS = 200;        // Таймаут проверки хоста (мс)
const PORT_TIMEOUT_MS = 600;        // Таймаут проверки порта (мс)
const QUICK_HOST_LIMIT = 64;        // Лимит для быстрого сканирования
```

### Добавление новых сервисов
Обновите `src/scanner/services.ts`:
```typescript
{ 
  port: 1234, 
  name: 'My Service', 
  protocol: 'tcp', 
  description: 'Custom service description' 
}
```

## Мониторинг и логи

### Просмотр логов
```bash
# iOS
npx react-native log-ios

# Android
npx react-native log-android

# Или через adb
adb logcat | grep NetScanner
```

### Performance мониторинг
Используйте React Native Performance Monitor:
1. Debug меню → "Perf Monitor"
2. Отслеживайте RAM, JS heap, Views

## Развертывание

### Подготовка к продакшену

1. **Обновить версию**
   ```bash
   # В package.json изменить version
   npm version patch
   ```

2. **Создать changelog**
   ```bash
   # Документировать изменения в CHANGELOG.md
   ```

3. **Тестирование на разных сетях**
   - Домашняя Wi-Fi сеть
   - Корпоративная сеть
   - Гостевая сеть
   - Различные подсети (/24, /16)

4. **Проверка производительности**
   - Время сканирования < 60 сек
   - Потребление памяти < 100MB
   - CPU нагрузка умеренная

## Поддержка

### Документация
- `README.md` - общий обзор
- `ARCHITECTURE.md` - техническая архитектура
- API документация в коде

### Issue Tracking
При возникновении проблем приложите:
- Версия React Native
- Платформа (iOS/Android)
- Версия ОС устройства
- Логи ошибок
- Шаги для воспроизведения

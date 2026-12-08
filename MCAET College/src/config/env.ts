import { Platform } from 'react-native';

// Configurable backend URL (Android emulator reaches host localhost via 10.0.2.2)
const DEFAULT_DEV_API_URL =
  Platform.OS === 'android'
    ? 'http://10.0.2.2:8000/api/v1'
    : 'http://localhost:8000/api/v1';

export const ENV = {
  API_BASE_URL: DEFAULT_DEV_API_URL,
  APP_ENV: 'development',
  REQUEST_TIMEOUT_MS: 20000,
};

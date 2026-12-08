import { createApiService } from './ApiService';

export const apiOrigin = process.env.EXPO_PUBLIC_API_URL || 'https://ozanfikrilagi.stei.fun';

export const catalog = createApiService(apiOrigin, fetch, __DEV__);

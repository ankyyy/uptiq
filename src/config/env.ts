import dotenv from 'dotenv';

dotenv.config();

const readEnv = (key: string, defaultValue?: string): string => {
  const value = process.env[key];
  if (value === undefined || value === '') {
    if (defaultValue !== undefined) {
      return defaultValue;
    }
    throw new Error(`Environment variable "${key}" is required`);
  }
  return value;
};

const parseNumber = (value: string, fallback: number): number => {
  const result = Number(value);
  return Number.isFinite(result) ? result : fallback;
};

export const env = {
  nodeEnv: readEnv('NODE_ENV', 'development'),
  port: parseNumber(readEnv('PORT', '4000'), 4000),
  corsOrigin: readEnv('CORS_ORIGIN', '*'),
  fathomApiBaseUrl: readEnv('FATHOM_API_BASE_URL', 'https://api.fathom.video/v1'),
  internalApiKey: readEnv('FATHOM_INTERNAL_API_KEY', 'change-me'),
  fathomWebhookSecret: readEnv('FATHOM_WEBHOOK_SECRET', 'super-secret'),
  fathomClientId: readEnv('FATHOM_CLIENT_ID', 'client-id'),
  fathomClientSecret: readEnv('FATHOM_CLIENT_SECRET', 'client-secret'),
  fathomOAuthTokenUrl: readEnv('FATHOM_OAUTH_TOKEN_URL', 'https://app.fathom.video/oauth/token')
};

export type Env = typeof env;

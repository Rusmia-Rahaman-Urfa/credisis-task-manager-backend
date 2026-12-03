import dotenv from 'dotenv';

dotenv.config();

const requiredEnvVars = ['MONGODB_URL'] as const;

for (const key of requiredEnvVars) {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

export interface EnvConfig {
  NODE_ENV: string;
  PORT: number;
  MONGODB_URL: string;
  CORS_ORIGIN: string;
}

export const env: EnvConfig = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 5000,
  MONGODB_URL: process.env.MONGODB_URL as string,
  CORS_ORIGIN: process.env.CORS_ORIGIN || '*',
};

export default env;

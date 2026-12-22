import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const rawJwtSecret = process.env.JWT_SECRET || '';

if (
  nodeEnv === 'production' &&
  (rawJwtSecret.length < 32 || rawJwtSecret.includes('change-me'))
) {
  throw new Error(
    '[Security] Fatal: JWT_SECRET must be explicitly set to a strong secret (>= 32 characters) in production.'
  );
}

export const env = {
  nodeEnv,
  port: Number(process.env.PORT || 4000),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  databaseUrl:
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@localhost:5432/krikbuzz_live?schema=public',
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  jwtSecret: rawJwtSecret || 'dev-only-ephemeral-secret-not-for-production-32chars',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  simulatorIntervalMs: Number(process.env.SIMULATOR_INTERVAL_MS || 3000),
  simulatorAutoStart: process.env.SIMULATOR_AUTO_START !== 'false',
};

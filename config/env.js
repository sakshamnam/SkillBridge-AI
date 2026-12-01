import dotenv from 'dotenv';

dotenv.config();

const parseCorsOrigins = (raw) => {
  if (!raw || typeof raw !== 'string') {
    return ['http://localhost:5001', 'http://127.0.0.1:5001', 'http://localhost:3000', 'http://localhost:5500'];
  }
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

export const env = {
  port: Number(process.env.PORT) || 5001,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongodbUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGIN),
};

export const getConfigStatus = () => ({
  mongodbConfigured: Boolean(env.mongodbUri),
  jwtConfigured: Boolean(env.jwtSecret),
  geminiConfigured: Boolean(env.geminiApiKey),
  geminiModel: env.geminiModel,
  port: env.port,
});

import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

import { env, getConfigStatus } from './config/env.js';
import { connectDB, isDbConnected } from './config/db.js';
import { requireDatabase } from './middleware/dbCheckMiddleware.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';

import authRoutes from './routes/authRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import analysisRoutes from './routes/analysisRoutes.js';
import roadmapRoutes from './routes/roadmapRoutes.js';
import progressRoutes from './routes/progressRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import mentorRoutes from './routes/mentorRoutes.js';
import portfolioRoutes from './routes/portfolioRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (env.corsOrigins.includes('*') || env.corsOrigins.includes(origin)) {
        return callback(null, true);
      }
      if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS policy blocked origin: ${origin}`));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'RATE_LIMIT_EXCEEDED',
    message: 'Too many requests from this IP. Please slow down and try again shortly.',
  },
});

app.use('/api', apiLimiter);

app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    service: 'SkillBridge AI Backend',
    environment: env.nodeEnv,
    dbConnected: isDbConnected(),
    config: getConfigStatus(),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', requireDatabase, authRoutes);
app.use('/api/dashboard', requireDatabase, dashboardRoutes);
app.use('/api/analysis', requireDatabase, analysisRoutes);
app.use('/api/roadmap', requireDatabase, roadmapRoutes);
app.use('/api/progress', requireDatabase, progressRoutes);
app.use('/api/projects', requireDatabase, projectRoutes);
app.use('/api/mentor', requireDatabase, mentorRoutes);
app.use('/api/portfolio', requireDatabase, portfolioRoutes);

const frontendPath = path.join(__dirname, 'frontend');
app.use(express.static(frontendPath));

app.use('/api/*', notFoundHandler);

app.get('*', (req, res) => {
  res.sendFile(path.join(frontendPath, 'index.html'));
});

app.use(errorHandler);

const startServer = async () => {
  await connectDB();

  const status = getConfigStatus();
  if (!status.jwtConfigured) {
    console.warn('[Config] WARNING: JWT_SECRET is not set in .env');
  }
  if (!status.geminiConfigured) {
    console.warn('[Config] WARNING: GEMINI_API_KEY is not set in .env');
  }

  app.listen(env.port, () => {
    console.log(`[Server] SkillBridge AI running on http://localhost:${env.port}`);
  });
};

startServer();

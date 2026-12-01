import { isDbConnected } from '../config/db.js';
import { env } from '../config/env.js';

export const requireDatabase = (req, res, next) => {
  if (!env.mongodbUri) {
    return res.status(503).json({
      success: false,
      code: 'MONGODB_NOT_CONFIGURED',
      message:
        'Database is not configured. Please set MONGODB_URI in the backend .env file and restart the server.',
    });
  }

  if (!isDbConnected()) {
    return res.status(503).json({
      success: false,
      code: 'MONGODB_DISCONNECTED',
      message:
        'MongoDB is currently disconnected. Verify MONGODB_URI and Atlas network access, then try again.',
    });
  }

  next();
};

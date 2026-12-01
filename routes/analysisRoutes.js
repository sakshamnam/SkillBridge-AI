import express from 'express';
import {
  analyzeSkills,
  getLatestAnalysis,
  getAnalysisHistory,
} from '../controllers/analysisController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);
router.post('/analyze', analyzeSkills);
router.get('/latest', getLatestAnalysis);
router.get('/history', getAnalysisHistory);

export default router;

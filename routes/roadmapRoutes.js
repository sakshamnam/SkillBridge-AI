import express from 'express';
import {
  generateRoadmap,
  getCurrentRoadmap,
  updateRoadmapStep,
} from '../controllers/roadmapController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);
router.post('/generate', generateRoadmap);
router.get('/current', getCurrentRoadmap);
router.patch('/:roadmapId/steps/:stepId', updateRoadmapStep);

export default router;

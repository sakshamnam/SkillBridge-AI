import express from 'express';
import {
  generateProjectRecommendations,
  getProjectRecommendations,
  updateProjectStatus,
} from '../controllers/projectController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);
router.post('/recommend', generateProjectRecommendations);
router.get('/', getProjectRecommendations);
router.patch('/:recId/items/:projectId', updateProjectStatus);

export default router;

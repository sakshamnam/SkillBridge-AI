import express from 'express';
import {
  sendMentorMessage,
  getMentorHistory,
  clearMentorHistory,
} from '../controllers/mentorController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);
router.post('/chat', sendMentorMessage);
router.get('/history', getMentorHistory);
router.delete('/history', clearMentorHistory);

export default router;

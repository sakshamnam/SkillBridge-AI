import { MentorChat } from '../models/MentorChat.js';
import { SkillAnalysis } from '../models/SkillAnalysis.js';
import { Roadmap } from '../models/Roadmap.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { chatWithCareerMentor } from '../services/geminiService.js';

const VALID_LANGUAGES = ['English', 'Hindi'];

export const sendMentorMessage = async (req, res, next) => {
  try {
    const { message, language } = req.body;
    const cleanMessage = String(message || '').trim();

    if (!cleanMessage) {
      throw new AppError('Please enter a message for the AI Career Mentor.', 400, 'VALIDATION_ERROR');
    }

    const resolvedLanguage = VALID_LANGUAGES.includes(language)
      ? language
      : req.user.preferredLanguage || 'English';

    let chatDoc = await MentorChat.findOne({ userId: req.user._id });
    if (!chatDoc) {
      chatDoc = new MentorChat({
        userId: req.user._id,
        language: resolvedLanguage,
        messages: [],
      });
    }

    const [latestAnalysis, currentRoadmap] = await Promise.all([
      SkillAnalysis.findOne({ userId: req.user._id }).sort({ createdAt: -1 }),
      Roadmap.findOne({ userId: req.user._id }).sort({ createdAt: -1 }),
    ]);

    const { reply } = await chatWithCareerMentor({
      user: req.user,
      latestAnalysis,
      roadmap: currentRoadmap,
      history: chatDoc.messages,
      message: cleanMessage,
      language: resolvedLanguage,
    });

    chatDoc.language = resolvedLanguage;
    chatDoc.messages.push(
      { role: 'user', content: cleanMessage, language: resolvedLanguage },
      { role: 'model', content: reply, language: resolvedLanguage }
    );

    if (chatDoc.messages.length > 60) {
      chatDoc.messages = chatDoc.messages.slice(-60);
    }

    await chatDoc.save();

    res.status(200).json({
      success: true,
      reply,
      language: resolvedLanguage,
      messages: chatDoc.messages,
    });
  } catch (error) {
    next(error);
  }
};

export const getMentorHistory = async (req, res, next) => {
  try {
    const chatDoc = await MentorChat.findOne({ userId: req.user._id });
    res.status(200).json({
      success: true,
      language: chatDoc?.language || req.user.preferredLanguage || 'English',
      messages: chatDoc?.messages || [],
    });
  } catch (error) {
    next(error);
  }
};

export const clearMentorHistory = async (req, res, next) => {
  try {
    await MentorChat.findOneAndUpdate(
      { userId: req.user._id },
      { $set: { messages: [] } },
      { upsert: true }
    );
    res.status(200).json({
      success: true,
      message: 'Mentor conversation cleared.',
      messages: [],
    });
  } catch (error) {
    next(error);
  }
};

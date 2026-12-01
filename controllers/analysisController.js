import { SkillAnalysis } from '../models/SkillAnalysis.js';
import { User } from '../models/User.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { analyzeSkillGap } from '../services/geminiService.js';
import { normalizeSkillsList } from '../utils/helpers.js';

const VALID_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

export const analyzeSkills = async (req, res, next) => {
  try {
    const { careerGoal, existingSkills, experienceLevel } = req.body;

    const cleanGoal = String(careerGoal || '').trim();
    if (!cleanGoal) {
      throw new AppError('Please select or enter a target career goal.', 400, 'VALIDATION_ERROR');
    }

    const cleanLevel = VALID_LEVELS.includes(experienceLevel) ? experienceLevel : 'Beginner';
    const cleanSkills = normalizeSkillsList(existingSkills);

    const aiResult = await analyzeSkillGap({
      careerGoal: cleanGoal,
      existingSkills: cleanSkills,
      experienceLevel: cleanLevel,
    });

    const savedAnalysis = await SkillAnalysis.create({
      userId: req.user._id,
      careerGoal: cleanGoal,
      experienceLevel: cleanLevel,
      existingSkills: cleanSkills,
      ...aiResult,
    });

    await User.findByIdAndUpdate(req.user._id, {
      $set: {
        careerGoal: cleanGoal,
        experienceLevel: cleanLevel,
        currentSkills: cleanSkills,
      },
    });

    res.status(201).json({
      success: true,
      message: 'Skill gap analysis completed via Gemini AI.',
      analysis: savedAnalysis,
    });
  } catch (error) {
    next(error);
  }
};

export const getLatestAnalysis = async (req, res, next) => {
  try {
    const analysis = await SkillAnalysis.findOne({ userId: req.user._id }).sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      analysis: analysis || null,
    });
  } catch (error) {
    next(error);
  }
};

export const getAnalysisHistory = async (req, res, next) => {
  try {
    const history = await SkillAnalysis.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(10)
      .select('careerGoal experienceLevel matchPercentage existingSkills missingSkills createdAt');

    res.status(200).json({
      success: true,
      history,
    });
  } catch (error) {
    next(error);
  }
};

import { Roadmap } from '../models/Roadmap.js';
import { SkillAnalysis } from '../models/SkillAnalysis.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { generateLearningRoadmap } from '../services/geminiService.js';
import { computeRoadmapProgress, normalizeSkillsList } from '../utils/helpers.js';

const VALID_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const VALID_STEP_STATUS = ['pending', 'in_progress', 'completed'];

export const generateRoadmap = async (req, res, next) => {
  try {
    const { careerGoal, currentSkills, missingSkills, experienceLevel, analysisId } = req.body || {};

    let latestAnalysis = null;
    if (analysisId) {
      latestAnalysis = await SkillAnalysis.findOne({ _id: analysisId, userId: req.user._id });
    } else {
      latestAnalysis = await SkillAnalysis.findOne({ userId: req.user._id }).sort({ createdAt: -1 });
    }

    const resolvedGoal = String(
      careerGoal || latestAnalysis?.careerGoal || req.user.careerGoal || ''
    ).trim();

    if (!resolvedGoal) {
      throw new AppError(
        'Please specify a career goal or run a Skill Gap Analysis first.',
        400,
        'VALIDATION_ERROR'
      );
    }

    const resolvedLevel = VALID_LEVELS.includes(experienceLevel)
      ? experienceLevel
      : latestAnalysis?.experienceLevel || req.user.experienceLevel || 'Beginner';

    const resolvedCurrentSkills =
      currentSkills !== undefined
        ? normalizeSkillsList(currentSkills)
        : latestAnalysis?.existingSkills?.length
          ? latestAnalysis.existingSkills
          : req.user.currentSkills || [];

    const resolvedMissingSkills =
      missingSkills !== undefined
        ? normalizeSkillsList(missingSkills)
        : latestAnalysis?.missingSkills?.map((m) => m.name) || [];

    const aiRoadmap = await generateLearningRoadmap({
      careerGoal: resolvedGoal,
      currentSkills: resolvedCurrentSkills,
      missingSkills: resolvedMissingSkills,
      experienceLevel: resolvedLevel,
    });

    const roadmap = await Roadmap.create({
      userId: req.user._id,
      analysisId: latestAnalysis?._id || null,
      careerGoal: resolvedGoal,
      experienceLevel: resolvedLevel,
      ...aiRoadmap,
    });

    res.status(201).json({
      success: true,
      message: 'Personalized learning roadmap generated.',
      roadmap,
      progress: computeRoadmapProgress(roadmap),
    });
  } catch (error) {
    next(error);
  }
};

export const getCurrentRoadmap = async (req, res, next) => {
  try {
    const roadmap = await Roadmap.findOne({ userId: req.user._id }).sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      roadmap: roadmap || null,
      progress: computeRoadmapProgress(roadmap),
    });
  } catch (error) {
    next(error);
  }
};

export const updateRoadmapStep = async (req, res, next) => {
  try {
    const { roadmapId, stepId } = req.params;
    const { status, notes } = req.body;

    if (status !== undefined && !VALID_STEP_STATUS.includes(status)) {
      throw new AppError(
        'Status must be pending, in_progress, or completed.',
        400,
        'VALIDATION_ERROR'
      );
    }

    const roadmap = await Roadmap.findOne({ _id: roadmapId, userId: req.user._id });
    if (!roadmap) {
      throw new AppError('Roadmap not found.', 404, 'NOT_FOUND');
    }

    const step = roadmap.steps.id(stepId);
    if (!step) {
      throw new AppError('Roadmap step not found.', 404, 'NOT_FOUND');
    }

    if (status !== undefined) {
      step.status = status;
      step.completedAt = status === 'completed' ? new Date() : null;
    }

    if (notes !== undefined) {
      step.notes = String(notes).trim();
    }

    await roadmap.save();

    res.status(200).json({
      success: true,
      message: `Updated "${step.skillName}" to ${step.status.replace('_', ' ')}.`,
      roadmap,
      progress: computeRoadmapProgress(roadmap),
    });
  } catch (error) {
    next(error);
  }
};

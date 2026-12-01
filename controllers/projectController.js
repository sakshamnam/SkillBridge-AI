import { ProjectRecommendation } from '../models/ProjectRecommendation.js';
import { SkillAnalysis } from '../models/SkillAnalysis.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { recommendPortfolioProjects } from '../services/geminiService.js';
import { normalizeSkillsList } from '../utils/helpers.js';

const VALID_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const VALID_PROJECT_STATUS = ['saved', 'in_progress', 'completed'];

export const generateProjectRecommendations = async (req, res, next) => {
  try {
    const { careerGoal, experienceLevel, currentSkills, missingSkills } = req.body || {};
    const latestAnalysis = await SkillAnalysis.findOne({ userId: req.user._id }).sort({ createdAt: -1 });

    const resolvedGoal = String(
      careerGoal || latestAnalysis?.careerGoal || req.user.careerGoal || ''
    ).trim();

    if (!resolvedGoal) {
      throw new AppError(
        'Please set a career goal or run a Skill Gap Analysis before generating projects.',
        400,
        'VALIDATION_ERROR'
      );
    }

    const resolvedLevel = VALID_LEVELS.includes(experienceLevel)
      ? experienceLevel
      : latestAnalysis?.experienceLevel || req.user.experienceLevel || 'Beginner';

    const resolvedCurrent =
      currentSkills !== undefined
        ? normalizeSkillsList(currentSkills)
        : latestAnalysis?.existingSkills || req.user.currentSkills || [];

    const resolvedMissing =
      missingSkills !== undefined
        ? normalizeSkillsList(missingSkills)
        : latestAnalysis?.missingSkills?.map((m) => m.name) || [];

    const aiProjects = await recommendPortfolioProjects({
      careerGoal: resolvedGoal,
      experienceLevel: resolvedLevel,
      currentSkills: resolvedCurrent,
      missingSkills: resolvedMissing,
    });

    const recommendation = await ProjectRecommendation.create({
      userId: req.user._id,
      careerGoal: resolvedGoal,
      experienceLevel: resolvedLevel,
      targetSkillGaps: resolvedMissing,
      ...aiProjects,
    });

    res.status(201).json({
      success: true,
      message: 'Portfolio project recommendations generated.',
      recommendation,
    });
  } catch (error) {
    next(error);
  }
};

export const getProjectRecommendations = async (req, res, next) => {
  try {
    const recommendation = await ProjectRecommendation.findOne({ userId: req.user._id }).sort({
      createdAt: -1,
    });
    res.status(200).json({
      success: true,
      recommendation: recommendation || null,
    });
  } catch (error) {
    next(error);
  }
};

export const updateProjectStatus = async (req, res, next) => {
  try {
    const { recId, projectId } = req.params;
    const { status } = req.body;

    if (!VALID_PROJECT_STATUS.includes(status)) {
      throw new AppError('Status must be saved, in_progress, or completed.', 400, 'VALIDATION_ERROR');
    }

    const doc = await ProjectRecommendation.findOne({ _id: recId, userId: req.user._id });
    if (!doc) {
      throw new AppError('Project recommendation set not found.', 404, 'NOT_FOUND');
    }

    const item = doc.projects.id(projectId);
    if (!item) {
      throw new AppError('Project item not found.', 404, 'NOT_FOUND');
    }

    item.status = status;
    await doc.save();

    res.status(200).json({
      success: true,
      message: `Project "${item.title}" marked as ${status.replace('_', ' ')}.`,
      recommendation: doc,
    });
  } catch (error) {
    next(error);
  }
};

import { SkillAnalysis } from '../models/SkillAnalysis.js';
import { Roadmap } from '../models/Roadmap.js';
import { ProjectRecommendation } from '../models/ProjectRecommendation.js';
import { computeRoadmapProgress, sanitizeUser } from '../utils/helpers.js';

export const getDashboardSummary = async (req, res, next) => {
  try {
    const [latestAnalysis, currentRoadmap, latestProjects, analysisCount] = await Promise.all([
      SkillAnalysis.findOne({ userId: req.user._id }).sort({ createdAt: -1 }),
      Roadmap.findOne({ userId: req.user._id }).sort({ createdAt: -1 }),
      ProjectRecommendation.findOne({ userId: req.user._id }).sort({ createdAt: -1 }),
      SkillAnalysis.countDocuments({ userId: req.user._id }),
    ]);

    const roadmapProgress = computeRoadmapProgress(currentRoadmap);

    const projectStats = latestProjects
      ? {
          total: latestProjects.projects.length,
          completed: latestProjects.projects.filter((p) => p.status === 'completed').length,
          inProgress: latestProjects.projects.filter((p) => p.status === 'in_progress').length,
        }
      : { total: 0, completed: 0, inProgress: 0 };

    res.status(200).json({
      success: true,
      dashboard: {
        user: sanitizeUser(req.user),
        careerGoal: latestAnalysis?.careerGoal || currentRoadmap?.careerGoal || req.user.careerGoal || '',
        skillMatchPercentage: latestAnalysis?.matchPercentage ?? null,
        scoreBreakdown: latestAnalysis?.scoreBreakdown || null,
        matchedSkillsCount: latestAnalysis?.matchedSkills?.length ?? req.user.currentSkills?.length ?? 0,
        missingSkillsCount: latestAnalysis?.missingSkills?.length ?? 0,
        skillsToImproveCount: latestAnalysis?.skillsToImprove?.length ?? 0,
        recentRecommendations: latestAnalysis?.recommendations || [],
        missingSkillsPreview: latestAnalysis?.missingSkills?.slice(0, 5) || [],
        roadmapProgress,
        activeRoadmapTitle: currentRoadmap?.title || null,
        projectStats,
        analysisCount,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getProgressStats = async (req, res, next) => {
  try {
    const [currentRoadmap, analysisHistory, latestAnalysis] = await Promise.all([
      Roadmap.findOne({ userId: req.user._id }).sort({ createdAt: -1 }),
      SkillAnalysis.find({ userId: req.user._id })
        .sort({ createdAt: 1 })
        .limit(10)
        .select('careerGoal matchPercentage createdAt'),
      SkillAnalysis.findOne({ userId: req.user._id }).sort({ createdAt: -1 }),
    ]);

    const roadmapProgress = computeRoadmapProgress(currentRoadmap);

    res.status(200).json({
      success: true,
      progress: {
        roadmapId: currentRoadmap?._id || null,
        roadmapTitle: currentRoadmap?.title || null,
        careerGoal: currentRoadmap?.careerGoal || latestAnalysis?.careerGoal || req.user.careerGoal || '',
        ...roadmapProgress,
        steps: currentRoadmap?.steps || [],
        matchTrend: analysisHistory.map((item) => ({
          id: item._id,
          careerGoal: item.careerGoal,
          matchPercentage: item.matchPercentage,
          date: item.createdAt,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
};

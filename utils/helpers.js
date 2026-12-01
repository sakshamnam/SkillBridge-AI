import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorMiddleware.js';

export const normalizeSkillsList = (input) => {
  if (!input) return [];
  const raw = Array.isArray(input) ? input : String(input).split(',');
  const seen = new Set();
  const cleaned = [];

  for (const item of raw) {
    const trimmed = String(item).trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push(trimmed);
    }
  }
  return cleaned;
};

export const signAuthToken = (userId) => {
  if (!env.jwtSecret) {
    throw new AppError(
      'JWT_SECRET is not configured in backend .env. Please configure it to issue auth tokens.',
      500,
      'JWT_NOT_CONFIGURED'
    );
  }
  return jwt.sign({ userId }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
};

export const sanitizeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  college: user.college || '',
  careerGoal: user.careerGoal || '',
  experienceLevel: user.experienceLevel || 'Beginner',
  currentSkills: user.currentSkills || [],
  preferredLanguage: user.preferredLanguage || 'English',
  createdAt: user.createdAt,
});

export const computeRoadmapProgress = (roadmap) => {
  if (!roadmap || !Array.isArray(roadmap.steps) || roadmap.steps.length === 0) {
    return {
      totalSteps: 0,
      completedSteps: 0,
      inProgressSteps: 0,
      pendingSteps: 0,
      completionPercentage: 0,
      completedHours: 0,
      totalHours: 0,
      remainingHours: 0,
      completedSkills: [],
      inProgressSkills: [],
      pendingSkills: [],
      phaseBreakdown: [],
    };
  }

  let completedSteps = 0;
  let inProgressSteps = 0;
  let pendingSteps = 0;
  let completedHours = 0;
  let totalHours = 0;

  const completedSkills = [];
  const inProgressSkills = [];
  const pendingSkills = [];
  const phaseMap = new Map();

  for (const step of roadmap.steps) {
    const hours = Number(step.estimatedHours) || 10;
    totalHours += hours;

    if (!phaseMap.has(step.phase)) {
      phaseMap.set(step.phase, {
        phase: step.phase,
        total: 0,
        completed: 0,
        inProgress: 0,
        pending: 0,
      });
    }
    const phaseStats = phaseMap.get(step.phase);
    phaseStats.total += 1;

    if (step.status === 'completed') {
      completedSteps += 1;
      completedHours += hours;
      completedSkills.push(step.skillName);
      phaseStats.completed += 1;
    } else if (step.status === 'in_progress') {
      inProgressSteps += 1;
      inProgressSkills.push(step.skillName);
      phaseStats.inProgress += 1;
    } else {
      pendingSteps += 1;
      pendingSkills.push(step.skillName);
      phaseStats.pending += 1;
    }
  }

  const totalSteps = roadmap.steps.length;
  const completionPercentage = Math.round((completedSteps / totalSteps) * 100);

  const phaseBreakdown = Array.from(phaseMap.values()).map((p) => ({
    ...p,
    percentage: p.total > 0 ? Math.round((p.completed / p.total) * 100) : 0,
  }));

  return {
    totalSteps,
    completedSteps,
    inProgressSteps,
    pendingSteps,
    completionPercentage,
    completedHours,
    totalHours,
    remainingHours: Math.max(0, totalHours - completedHours),
    completedSkills,
    inProgressSkills,
    pendingSkills,
    phaseBreakdown,
  };
};

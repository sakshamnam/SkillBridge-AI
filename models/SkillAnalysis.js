import mongoose from 'mongoose';

const missingSkillSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    priority: { type: String, enum: ['High', 'Medium', 'Low'], required: true },
    category: { type: String, default: 'Core Technical' },
    reason: { type: String, required: true },
  },
  { _id: false }
);

const skillToImproveSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    currentLevel: { type: String, default: 'Basic' },
    targetLevel: { type: String, default: 'Production-Ready' },
    priority: { type: String, enum: ['High', 'Medium', 'Low'], required: true },
    guidance: { type: String, required: true },
  },
  { _id: false }
);

const skillAnalysisSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    careerGoal: { type: String, required: true, trim: true },
    experienceLevel: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced'],
      required: true,
    },
    existingSkills: { type: [String], default: [] },
    matchPercentage: { type: Number, required: true, min: 0, max: 100 },
    scoringExplanation: { type: String, required: true },
    scoreBreakdown: {
      coreSkillsScore: { type: Number, min: 0, max: 100, default: 0 },
      toolsAndEcosystemScore: { type: Number, min: 0, max: 100, default: 0 },
      experienceAlignmentScore: { type: Number, min: 0, max: 100, default: 0 },
      formulaSummary: { type: String, default: '' },
    },
    matchedSkills: { type: [String], default: [] },
    missingSkills: { type: [missingSkillSchema], default: [] },
    skillsToImprove: { type: [skillToImproveSchema], default: [] },
    recommendations: { type: [String], default: [] },
    aiModel: { type: String, default: '' },
  },
  { timestamps: true }
);

export const SkillAnalysis = mongoose.model('SkillAnalysis', skillAnalysisSchema);

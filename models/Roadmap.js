import mongoose from 'mongoose';

const roadmapResourceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    type: { type: String, default: 'Documentation' },
    searchQuery: { type: String, default: '' },
  },
  { _id: false }
);

const roadmapStepSchema = new mongoose.Schema(
  {
    stepNumber: { type: Number, required: true },
    phase: { type: String, required: true },
    skillName: { type: String, required: true, trim: true },
    whyItMatters: { type: String, required: true },
    learningObjectives: { type: [String], default: [] },
    suggestedProjects: { type: [String], default: [] },
    resources: { type: [roadmapResourceSchema], default: [] },
    estimatedDuration: { type: String, required: true },
    estimatedHours: { type: Number, default: 12 },
    priority: { type: String, enum: ['High', 'Medium', 'Low'], default: 'High' },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'completed'],
      default: 'pending',
    },
    completedAt: { type: Date, default: null },
    notes: { type: String, default: '' },
  },
  { _id: true }
);

const roadmapSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    analysisId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SkillAnalysis',
      default: null,
    },
    careerGoal: { type: String, required: true, trim: true },
    experienceLevel: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced'],
      required: true,
    },
    title: { type: String, required: true },
    summary: { type: String, default: '' },
    totalEstimatedWeeks: { type: Number, default: 8 },
    steps: { type: [roadmapStepSchema], default: [] },
    aiModel: { type: String, default: '' },
  },
  { timestamps: true }
);

export const Roadmap = mongoose.model('Roadmap', roadmapSchema);

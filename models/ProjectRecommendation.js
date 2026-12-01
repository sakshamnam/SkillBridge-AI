import mongoose from 'mongoose';

const recommendedProjectItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    tagline: { type: String, default: '' },
    difficulty: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced'],
      required: true,
    },
    estimatedHours: { type: Number, default: 20 },
    requiredSkills: { type: [String], default: [] },
    skillsClosed: { type: [String], default: [] },
    description: { type: String, required: true },
    keyFeatures: { type: [String], default: [] },
    projectOutcomes: { type: [String], default: [] },
    resumeBulletExample: { type: String, default: '' },
    status: {
      type: String,
      enum: ['saved', 'in_progress', 'completed'],
      default: 'saved',
    },
  },
  { _id: true }
);

const projectRecommendationSchema = new mongoose.Schema(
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
    targetSkillGaps: { type: [String], default: [] },
    projects: { type: [recommendedProjectItemSchema], default: [] },
    aiModel: { type: String, default: '' },
  },
  { timestamps: true }
);

export const ProjectRecommendation = mongoose.model(
  'ProjectRecommendation',
  projectRecommendationSchema
);

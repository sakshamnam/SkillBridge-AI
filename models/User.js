import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    college: {
      type: String,
      trim: true,
      maxlength: [120, 'College/institution cannot exceed 120 characters'],
      default: '',
    },
    careerGoal: {
      type: String,
      trim: true,
      maxlength: [100, 'Career goal cannot exceed 100 characters'],
      default: '',
    },
    experienceLevel: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced'],
      default: 'Beginner',
    },
    currentSkills: {
      type: [String],
      default: [],
    },
    preferredLanguage: {
      type: String,
      enum: ['English', 'Hindi'],
      default: 'English',
    },
  },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);

import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { normalizeSkillsList, sanitizeUser, signAuthToken } from '../utils/helpers.js';

const VALID_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const VALID_LANGUAGES = ['English', 'Hindi'];

export const register = async (req, res, next) => {
  try {
    const { name, email, password, college, careerGoal, experienceLevel, currentSkills } = req.body;

    if (!name || String(name).trim().length < 2) {
      throw new AppError('Full name must be at least 2 characters.', 400, 'VALIDATION_ERROR');
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
      throw new AppError('Please provide a valid email address.', 400, 'VALIDATION_ERROR');
    }
    if (!password || String(password).length < 6) {
      throw new AppError('Password must be at least 6 characters long.', 400, 'VALIDATION_ERROR');
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      throw new AppError('An account with this email already exists. Please log in.', 409, 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const level = VALID_LEVELS.includes(experienceLevel) ? experienceLevel : 'Beginner';

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      passwordHash,
      college: college ? String(college).trim() : '',
      careerGoal: careerGoal ? String(careerGoal).trim() : '',
      experienceLevel: level,
      currentSkills: normalizeSkillsList(currentSkills),
    });

    const token = signAuthToken(user._id);

    res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      throw new AppError('Email and password are required.', 400, 'VALIDATION_ERROR');
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

    if (!user) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const isMatch = await bcrypt.compare(String(password), user.passwordHash);
    if (!isMatch) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const token = signAuthToken(user._id);

    res.status(200).json({
      success: true,
      message: 'Logged in successfully.',
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res) => {
  res.status(200).json({
    success: true,
    user: sanitizeUser(req.user),
  });
};

export const updateProfile = async (req, res, next) => {
  try {
    const { name, college, careerGoal, experienceLevel, currentSkills, preferredLanguage } = req.body;
    const updates = {};

    if (name !== undefined) {
      const trimmed = String(name).trim();
      if (trimmed.length < 2) {
        throw new AppError('Name must be at least 2 characters.', 400, 'VALIDATION_ERROR');
      }
      updates.name = trimmed;
    }

    if (college !== undefined) updates.college = String(college).trim();
    if (careerGoal !== undefined) updates.careerGoal = String(careerGoal).trim();

    if (experienceLevel !== undefined) {
      if (!VALID_LEVELS.includes(experienceLevel)) {
        throw new AppError('Experience level must be Beginner, Intermediate, or Advanced.', 400, 'VALIDATION_ERROR');
      }
      updates.experienceLevel = experienceLevel;
    }

    if (currentSkills !== undefined) {
      updates.currentSkills = normalizeSkillsList(currentSkills);
    }

    if (preferredLanguage !== undefined) {
      if (!VALID_LANGUAGES.includes(preferredLanguage)) {
        throw new AppError('Preferred language must be English or Hindi.', 400, 'VALIDATION_ERROR');
      }
      updates.preferredLanguage = preferredLanguage;
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select('-passwordHash');

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      user: sanitizeUser(updatedUser),
    });
  } catch (error) {
    next(error);
  }
};

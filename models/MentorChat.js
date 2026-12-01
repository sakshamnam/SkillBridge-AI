import mongoose from 'mongoose';

const mentorMessageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['user', 'model'],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    language: {
      type: String,
      enum: ['English', 'Hindi'],
      default: 'English',
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const mentorChatSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    language: {
      type: String,
      enum: ['English', 'Hindi'],
      default: 'English',
    },
    messages: {
      type: [mentorMessageSchema],
      default: [],
    },
  },
  { timestamps: true }
);

export const MentorChat = mongoose.model('MentorChat', mentorChatSchema);

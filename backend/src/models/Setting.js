import mongoose from 'mongoose';
import { DEFAULT_GRADE_SCALE } from '../config/constants.js';

const gradeSchema = new mongoose.Schema(
  {
    grade: { type: String, required: true, maxlength: 4 },
    minPercent: { type: Number, required: true, min: 0, max: 100 },
    gradePoint: { type: Number, required: true, min: 0, max: 10 },
  },
  { _id: false },
);

// Singleton document holding institution-wide configuration.
const settingSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'global', unique: true },
    institutionName: { type: String, default: 'Smart Campus University', maxlength: 150 },
    gradeScale: { type: [gradeSchema], default: () => DEFAULT_GRADE_SCALE.map((g) => ({ ...g })) },
    // Whether a "late" mark counts as attended when calculating attendance percentage.
    lateCountsAsPresent: { type: Boolean, default: true },
    minAttendancePercent: { type: Number, default: 75, min: 0, max: 100 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export const Setting = mongoose.model('Setting', settingSchema);

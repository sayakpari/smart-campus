import mongoose from 'mongoose';
import { ATTENDANCE_STATUS } from '../config/constants.js';

const correctionSchema = new mongoose.Schema(
  {
    previousStatus: { type: String, enum: ATTENDANCE_STATUS },
    newStatus: { type: String, enum: ATTENDANCE_STATUS },
    reason: { type: String, required: true, maxlength: 500 },
    correctedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    correctedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const attendanceSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    semester: { type: mongoose.Schema.Types.ObjectId, ref: 'Semester', required: true },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher', required: true },
    date: { type: Date, required: true }, // normalised to 00:00 UTC
    status: { type: String, enum: ATTENDANCE_STATUS, required: true },
    remarks: { type: String, trim: true, maxlength: 300, default: '' },
    markedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    corrections: { type: [correctionSchema], default: [] },
  },
  { timestamps: true },
);

// One record per student, course and day.
attendanceSchema.index({ student: 1, course: 1, date: 1 }, { unique: true });
attendanceSchema.index({ course: 1, date: -1 });
attendanceSchema.index({ student: 1, semester: 1 });

export const Attendance = mongoose.model('Attendance', attendanceSchema, 'attendance');

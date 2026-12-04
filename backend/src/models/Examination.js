import mongoose from 'mongoose';
import { EXAM_STATUS, EXAM_TYPES } from '../config/constants.js';

const examinationSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    type: { type: String, enum: EXAM_TYPES, default: 'other' },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    semester: { type: mongoose.Schema.Types.ObjectId, ref: 'Semester', required: true },
    examDate: { type: Date, required: true },
    totalMarks: { type: Number, required: true, min: 1, max: 1000 },
    passingMarks: { type: Number, required: true, min: 0 },
    status: { type: String, enum: EXAM_STATUS, default: 'scheduled' },
    instructions: { type: String, trim: true, maxlength: 2000, default: '' },
    isPublished: { type: Boolean, default: false },
    publishedAt: Date,
    publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

examinationSchema.index({ course: 1, semester: 1, examDate: -1 });
examinationSchema.index({ isPublished: 1 });

examinationSchema.pre('validate', function checkMarks() {
  if (this.passingMarks > this.totalMarks) {
    this.invalidate('passingMarks', 'Passing marks cannot exceed total marks');
  }
});

export const Examination = mongoose.model('Examination', examinationSchema);

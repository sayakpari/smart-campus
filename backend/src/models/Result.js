import mongoose from 'mongoose';

const correctionSchema = new mongoose.Schema(
  {
    previousMarks: Number,
    newMarks: Number,
    reason: { type: String, required: true, maxlength: 500 },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    requestedAt: Date,
    status: { type: String, enum: ['pending', 'approved', 'rejected', 'applied'], default: 'pending' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    reviewNote: { type: String, maxlength: 500 },
  },
  { timestamps: false },
);

const resultSchema = new mongoose.Schema(
  {
    examination: { type: mongoose.Schema.Types.ObjectId, ref: 'Examination', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    marksObtained: { type: Number, required: true, min: 0 },
    percentage: { type: Number, min: 0, max: 100 },
    grade: { type: String, maxlength: 4 },
    gradePoint: Number,
    isPass: Boolean,
    isAbsent: { type: Boolean, default: false },
    remarks: { type: String, trim: true, maxlength: 300, default: '' },
    // Mirrors the examination's publication state so student queries stay simple and indexed.
    isPublished: { type: Boolean, default: false },
    enteredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    corrections: { type: [correctionSchema], default: [] },
  },
  { timestamps: true },
);

resultSchema.index({ examination: 1, student: 1 }, { unique: true });
resultSchema.index({ student: 1, isPublished: 1 });
resultSchema.index({ course: 1 });

export const Result = mongoose.model('Result', resultSchema);

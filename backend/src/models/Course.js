import mongoose from 'mongoose';

const courseSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 15 },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    credits: { type: Number, required: true, min: 0, max: 10 },
    // Programme semester level at which the course is offered (1..12).
    semesterLevel: { type: Number, required: true, min: 1, max: 12 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

courseSchema.index({ department: 1, semesterLevel: 1, isActive: 1 });
courseSchema.index({ title: 1 });

export const Course = mongoose.model('Course', courseSchema);

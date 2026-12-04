import mongoose from 'mongoose';

const enrollmentSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    semester: { type: mongoose.Schema.Types.ObjectId, ref: 'Semester', required: true },
    status: { type: String, enum: ['enrolled', 'withdrawn', 'completed'], default: 'enrolled' },
    enrolledAt: { type: Date, default: Date.now },
    withdrawnAt: Date,
    enrolledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

// Prevents duplicate enrollment of a student in the same course for the same semester.
enrollmentSchema.index({ student: 1, course: 1, semester: 1 }, { unique: true });
enrollmentSchema.index({ course: 1, semester: 1, status: 1 });

export const Enrollment = mongoose.model('Enrollment', enrollmentSchema);

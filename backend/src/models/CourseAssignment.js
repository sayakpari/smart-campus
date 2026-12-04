import mongoose from 'mongoose';

// Assigns a teacher to teach a course during a given academic semester.
const courseAssignmentSchema = new mongoose.Schema(
  {
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher', required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    semester: { type: mongoose.Schema.Types.ObjectId, ref: 'Semester', required: true },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

courseAssignmentSchema.index({ course: 1, semester: 1, teacher: 1 }, { unique: true });
courseAssignmentSchema.index({ teacher: 1, semester: 1 });

export const CourseAssignment = mongoose.model('CourseAssignment', courseAssignmentSchema, 'courseAssignments');

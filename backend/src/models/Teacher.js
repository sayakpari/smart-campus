import mongoose from 'mongoose';

const teacherSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    employeeId: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 20 },
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, trim: true, maxlength: 20, default: '' },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    designation: { type: String, trim: true, maxlength: 80, default: 'Lecturer' },
    qualification: { type: String, trim: true, maxlength: 120, default: '' },
    joiningDate: { type: Date, required: true },
    isArchived: { type: Boolean, default: false },
    archivedAt: Date,
  },
  { timestamps: true },
);

teacherSchema.index({ department: 1, isArchived: 1 });
teacherSchema.index({ fullName: 1 });

export const Teacher = mongoose.model('Teacher', teacherSchema);

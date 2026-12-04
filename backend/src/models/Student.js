import mongoose from 'mongoose';

const studentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    studentId: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 20 },
    // Denormalised copy of the user's name purely for search/sort performance; kept in sync by the service layer.
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, trim: true, maxlength: 20, default: '' },
    dateOfBirth: { type: Date, required: true },
    gender: { type: String, enum: ['male', 'female', 'other', 'prefer_not_to_say', null], default: null },
    address: { type: String, trim: true, maxlength: 300, default: '' },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    semester: { type: Number, required: true, min: 1, max: 12 },
    admissionDate: { type: Date, required: true },
    isArchived: { type: Boolean, default: false },
    archivedAt: Date,
  },
  { timestamps: true },
);

studentSchema.index({ department: 1, semester: 1, isArchived: 1 });
studentSchema.index({ fullName: 1 });

export const Student = mongoose.model('Student', studentSchema);

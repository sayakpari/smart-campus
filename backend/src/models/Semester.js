import mongoose from 'mongoose';

// An academic term, e.g. "Fall 2026" in academic year "2026-2027".
const semesterSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    academicYear: { type: String, required: true, trim: true, match: /^\d{4}-\d{4}$/ },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    isCurrent: { type: Boolean, default: false },
    status: { type: String, enum: ['upcoming', 'active', 'completed'], default: 'upcoming' },
  },
  { timestamps: true },
);

semesterSchema.index({ name: 1, academicYear: 1 }, { unique: true });
semesterSchema.index({ isCurrent: 1 });

semesterSchema.pre('validate', function checkDates() {
  if (this.startDate && this.endDate && this.endDate <= this.startDate) {
    this.invalidate('endDate', 'End date must be after start date');
  }
});

export const Semester = mongoose.model('Semester', semesterSchema);

import mongoose from 'mongoose';
import { ANNOUNCEMENT_AUDIENCE } from '../config/constants.js';

const announcementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    body: { type: String, required: true, trim: true, maxlength: 5000 },
    audience: { type: String, enum: ANNOUNCEMENT_AUDIENCE, default: 'all' },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', default: null },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null },
    priority: { type: String, enum: ['normal', 'important', 'urgent'], default: 'normal' },
    publishAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: null },
    isArchived: { type: Boolean, default: false },
    // Whether users still have to be notified. Set by the service, with no default on purpose:
    // a default would turn older announcements into "pending" ones when they are edited.
    notifyStatus: { type: String, enum: ['pending', 'done'], select: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

announcementSchema.index({ isArchived: 1, publishAt: -1 });
announcementSchema.index({ notifyStatus: 1, publishAt: 1 });
announcementSchema.index({ audience: 1, course: 1, department: 1 });

announcementSchema.pre('validate', function checkTarget() {
  if (this.audience === 'course' && !this.course) this.invalidate('course', 'Course is required for course announcements');
  if (this.audience === 'department' && !this.department) this.invalidate('department', 'Department is required for department announcements');
  if (this.expiresAt && this.publishAt && this.expiresAt <= this.publishAt) this.invalidate('expiresAt', 'Expiry date must be after publish date');
});

export const Announcement = mongoose.model('Announcement', announcementSchema);

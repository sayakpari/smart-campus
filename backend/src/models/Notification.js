import mongoose from 'mongoose';
import { NOTIFICATION_TYPES } from '../config/constants.js';

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, default: 'system' },
    title: { type: String, required: true, maxlength: 200 },
    message: { type: String, required: true, maxlength: 1000 },
    // Only set for announcement notifications.
    announcement: { type: mongoose.Schema.Types.ObjectId, ref: 'Announcement' },
    link: { type: String, maxlength: 300, default: '' },
    isRead: { type: Boolean, default: false },
    readAt: Date,
  },
  { timestamps: true },
);

notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });
// One notification per user and announcement. Partial, because other notifications have no announcement.
notificationSchema.index({ user: 1, announcement: 1 }, { unique: true, partialFilterExpression: { announcement: { $type: 'objectId' } } });

export const Notification = mongoose.model('Notification', notificationSchema);

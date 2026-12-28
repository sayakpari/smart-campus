import { Notification } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';

/** Creates one notification per user id. */
export async function notifyUsers(userIds, { type = 'system', title, message, link = '', announcement }, session) {
  const unique = [...new Set(userIds.map(String))];
  if (!unique.length) return 0;
  const docs = unique.map((user) => ({ user, type, title, message, link, announcement }));
  await Notification.insertMany(docs, { session });
  return docs.length;
}

export async function listNotifications(userId, { limit, skip }, unread) {
  const filter = { user: userId };
  if (unread !== undefined) filter.isRead = !unread;
  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: userId, isRead: false }),
  ]);
  return { items, total, unreadCount };
}

export const unreadCount = (userId) => Notification.countDocuments({ user: userId, isRead: false });

export async function markRead(userId, id) {
  const n = await Notification.findOneAndUpdate(
    { _id: id, user: userId }, // ownership enforced in the query
    { isRead: true, readAt: new Date() },
    { returnDocument: 'after' },
  );
  if (!n) throw ApiError.notFound('Notification not found');
  return n;
}

export async function markAllRead(userId) {
  const r = await Notification.updateMany({ user: userId, isRead: false }, { isRead: true, readAt: new Date() });
  return r.modifiedCount;
}

export async function deleteNotification(userId, id) {
  const r = await Notification.deleteOne({ _id: id, user: userId });
  if (!r.deletedCount) throw ApiError.notFound('Notification not found');
}

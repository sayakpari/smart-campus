import { AuditLog } from '../models/index.js';
import { logger } from '../utils/logger.js';

/** Records an administrative action. Never throws: auditing must not break the main operation. */
export async function audit(actor, action, entity, entityId, details = {}, session) {
  try {
    await AuditLog.create([{ actor: actor?.id, action, entity, entityId, details }], { session });
  } catch (err) {
    logger.warn(`Audit log failed for ${action}: ${err.message}`);
    if (session) throw err; // inside a transaction the whole unit must fail consistently
  }
}

export async function listAuditLogs({ page, limit, skip }, filter = {}) {
  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('actor', 'name email role').lean(),
    AuditLog.countDocuments(filter),
  ]);
  return { items, total };
}

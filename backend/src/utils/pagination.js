import { PAGINATION } from '../config/constants.js';

export function getPagination(query = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(PAGINATION.MAX_LIMIT, Math.max(1, parseInt(query.limit, 10) || PAGINATION.DEFAULT_LIMIT));
  return { page, limit, skip: (page - 1) * limit };
}

export function buildMeta({ page, limit }, total) {
  return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

/** Builds a mongoose sort object from "field" / "-field", restricted to an allow-list. */
export function getSort(sortParam, allowed, fallback = { createdAt: -1 }) {
  if (typeof sortParam !== 'string' || !sortParam) return fallback;
  const desc = sortParam.startsWith('-');
  const field = desc ? sortParam.slice(1) : sortParam;
  if (!allowed.includes(field)) return fallback;
  return { [field]: desc ? -1 : 1 };
}

/** Escapes user input for safe use inside a RegExp (prevents ReDoS / regex injection). */
export function escapeRegex(str = '') {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 100);
}

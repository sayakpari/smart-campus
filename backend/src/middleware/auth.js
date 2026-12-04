import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User, Student, Teacher } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../config/constants.js';

/**
 * Verifies the Bearer access token, re-checks the account in the database
 * (so deactivation takes effect immediately) and attaches `req.user`.
 * For students/teachers `req.user.profileId` holds the Student/Teacher _id.
 */
export async function authenticate(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw ApiError.unauthorized();

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
  } catch (err) {
    throw ApiError.unauthorized(err.name === 'TokenExpiredError' ? 'Access token expired' : 'Invalid access token');
  }

  const user = await User.findById(payload.sub).select('name email role isActive passwordChangedAt').lean();
  if (!user) throw ApiError.unauthorized('Account no longer exists');
  if (!user.isActive) throw ApiError.forbidden('Account is deactivated');
  if (user.passwordChangedAt && payload.iat * 1000 < user.passwordChangedAt.getTime() - 1000) {
    throw ApiError.unauthorized('Password changed, please log in again');
  }

  req.user = { id: String(user._id), role: user.role, name: user.name, email: user.email, profileId: null };
  if (user.role === ROLES.STUDENT) {
    const s = await Student.findOne({ user: user._id }).select('_id isArchived').lean();
    if (!s || s.isArchived) throw ApiError.forbidden('Student profile is not active');
    req.user.profileId = String(s._id);
  } else if (user.role === ROLES.TEACHER) {
    const t = await Teacher.findOne({ user: user._id }).select('_id isArchived').lean();
    if (!t || t.isArchived) throw ApiError.forbidden('Teacher profile is not active');
    req.user.profileId = String(t._id);
  }
  next();
}

/** Restricts a route to the given roles. Must run after `authenticate`. */
export const authorize = (...roles) => (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!roles.includes(req.user.role)) return next(ApiError.forbidden());
  next();
};

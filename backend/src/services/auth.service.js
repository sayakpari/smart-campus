import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { User, Student, Teacher } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../config/constants.js';

const MAX_SESSIONS = 10;
const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');

export function signAccessToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    algorithm: 'HS256',
  });
}

function signRefreshToken(userId) {
  const jti = crypto.randomUUID();
  const token = jwt.sign({ sub: String(userId), jti }, env.JWT_REFRESH_SECRET, {
    expiresIn: `${env.JWT_REFRESH_EXPIRES_DAYS}d`,
    algorithm: 'HS256',
  });
  return { token, jti, expiresAt: new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 86400000) };
}

async function issueSession(user, userAgent) {
  const { token, jti, expiresAt } = signRefreshToken(user._id);
  const now = new Date();
  // Drop expired sessions and cap the number of concurrent sessions.
  await User.updateOne({ _id: user._id }, { $pull: { sessions: { expiresAt: { $lte: now } } } });
  await User.updateOne(
    { _id: user._id },
    {
      $push: {
        sessions: {
          $each: [{ tokenId: jti, tokenHash: sha256(token), expiresAt, userAgent: (userAgent || '').slice(0, 300), createdAt: now }],
          $slice: -MAX_SESSIONS,
        },
      },
    },
  );
  return { refreshToken: token, refreshExpiresAt: expiresAt };
}

export async function buildProfile(user) {
  const base = { id: String(user._id), name: user.name, email: user.email, role: user.role, isActive: user.isActive, lastLoginAt: user.lastLoginAt };
  if (user.role === ROLES.STUDENT) {
    const s = await Student.findOne({ user: user._id }).populate('department', 'code name').lean();
    if (s) base.profile = { ...s, _id: String(s._id) };
  } else if (user.role === ROLES.TEACHER) {
    const t = await Teacher.findOne({ user: user._id }).populate('department', 'code name').lean();
    if (t) base.profile = { ...t, _id: String(t._id) };
  }
  return base;
}

// Pre-computed hash used to spend equal bcrypt time for unknown emails (prevents timing-based enumeration).
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser-not-a-real-password', 12);

export async function login({ email, password }, userAgent) {
  const user = await User.findOne({ email }).select('+password');
  const valid = user ? await user.comparePassword(password) : await bcrypt.compare(password, DUMMY_HASH).then(() => false);
  // Same generic message for unknown email and wrong password (no account enumeration).
  if (!user || !valid) throw ApiError.unauthorized('Invalid email or password');
  if (!user.isActive) throw ApiError.forbidden('Your account has been deactivated. Contact the administrator.');

  if (user.role !== ROLES.ADMIN) {
    const Profile = user.role === ROLES.STUDENT ? Student : Teacher;
    const profile = await Profile.findOne({ user: user._id }).select('isArchived').lean();
    if (!profile || profile.isArchived) throw ApiError.forbidden('Your account is archived. Contact the administrator.');
  }

  user.lastLoginAt = new Date();
  await user.save();
  const accessToken = signAccessToken(user);
  const session = await issueSession(user, userAgent);
  return { accessToken, ...session, user: await buildProfile(user) };
}

/** Rotates the refresh token. Re-use of an already-rotated token revokes every session of the user. */
export async function refresh(oldToken, userAgent) {
  if (!oldToken) throw ApiError.unauthorized('No refresh token');
  let payload;
  try {
    payload = jwt.verify(oldToken, env.JWT_REFRESH_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw ApiError.unauthorized('Invalid or expired refresh token');
  }

  // Atomically remove the matching session; only one concurrent request can win.
  const user = await User.findOneAndUpdate(
    { _id: payload.sub, sessions: { $elemMatch: { tokenId: payload.jti, tokenHash: sha256(oldToken) } } },
    { $pull: { sessions: { tokenId: payload.jti } } },
    { returnDocument: 'after' },
  );

  if (!user) {
    // Valid signature but unknown session: token reuse (possible theft) -> revoke everything.
    await User.updateOne({ _id: payload.sub }, { $set: { sessions: [] } });
    throw ApiError.unauthorized('Refresh token reuse detected. Please log in again.');
  }
  if (!user.isActive) throw ApiError.forbidden('Account is deactivated');

  const accessToken = signAccessToken(user);
  const session = await issueSession(user, userAgent);
  return { accessToken, ...session, user: await buildProfile(user) };
}

export async function logout(token) {
  if (!token) return;
  try {
    const payload = jwt.verify(token, env.JWT_REFRESH_SECRET, { algorithms: ['HS256'], ignoreExpiration: true });
    await User.updateOne({ _id: payload.sub }, { $pull: { sessions: { tokenId: payload.jti } } });
  } catch {
    /* invalid token: nothing to revoke */
  }
}

export async function revokeAllSessions(userId, session) {
  await User.updateOne({ _id: userId }, { $set: { sessions: [] } }, { session });
}

export async function getMe(userId) {
  const user = await User.findById(userId).lean();
  if (!user) throw ApiError.notFound('User not found');
  return buildProfile(user);
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+password');
  if (!user) throw ApiError.notFound('User not found');
  if (!(await user.comparePassword(currentPassword))) throw ApiError.badRequest('Current password is incorrect', [{ field: 'body.currentPassword', message: 'Incorrect password' }]);
  user.password = newPassword;
  user.sessions = [];
  await user.save();
}

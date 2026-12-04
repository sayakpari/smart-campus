import { env } from '../config/env.js';
import * as authService from '../services/auth.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const REFRESH_COOKIE = 'sc_refresh';

const cookieOptions = (expires) => ({
  httpOnly: true,
  // SameSite=None requires Secure. In production the cookie is always Secure (HTTPS only).
  secure: env.isProduction || env.cookieSameSite === 'none',
  // Cross-site deployments (Vercel frontend -> Render API) need 'none'; a same-origin proxy can use 'lax'.
  sameSite: env.cookieSameSite,
  path: '/api/v1/auth',
  signed: true,
  expires,
});

const getRefreshCookie = (req) => req.signedCookies?.[REFRESH_COOKIE] || null;

export async function login(req, res) {
  const { accessToken, refreshToken, refreshExpiresAt, user } = await authService.login(req.body, req.get('User-Agent'));
  res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions(refreshExpiresAt));
  sendSuccess(res, { message: 'Logged in successfully', data: { accessToken, user } });
}

export async function refresh(req, res) {
  try {
    const { accessToken, refreshToken, refreshExpiresAt, user } = await authService.refresh(getRefreshCookie(req), req.get('User-Agent'));
    res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions(refreshExpiresAt));
    sendSuccess(res, { message: 'Token refreshed', data: { accessToken, user } });
  } catch (err) {
    res.clearCookie(REFRESH_COOKIE, { ...cookieOptions(), expires: undefined });
    throw err;
  }
}

export async function logout(req, res) {
  await authService.logout(getRefreshCookie(req));
  res.clearCookie(REFRESH_COOKIE, { ...cookieOptions(), expires: undefined });
  sendSuccess(res, { message: 'Logged out successfully' });
}

export async function me(req, res) {
  sendSuccess(res, { data: await authService.getMe(req.user.id) });
}

export async function changePassword(req, res) {
  await authService.changePassword(req.user.id, req.body);
  res.clearCookie(REFRESH_COOKIE, { ...cookieOptions(), expires: undefined });
  sendSuccess(res, { message: 'Password changed. Please log in again.' });
}

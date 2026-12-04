import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

export function notFound(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl.split('?')[0]}`));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  let error = err;

  if (err instanceof mongoose.Error.ValidationError) {
    error = ApiError.badRequest(
      'Validation failed',
      Object.values(err.errors).map((e) => ({ field: e.path, message: e.message })),
    );
  } else if (err instanceof mongoose.Error.CastError) {
    error = ApiError.badRequest(`Invalid value for ${err.path}`);
  } else if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'field';
    error = ApiError.conflict(`A record with this ${field} already exists`, [{ field, message: 'Must be unique' }]);
  } else if (err?.type === 'entity.parse.failed') {
    error = ApiError.badRequest('Malformed JSON body');
  } else if (err?.type === 'entity.too.large') {
    error = new ApiError(413, 'Request body too large');
  } else if (!(err instanceof ApiError)) {
    logger.error(`${req.method} ${req.originalUrl} -> ${err?.stack || err}`);
    error = new ApiError(500, env.isProduction ? 'Internal server error' : err?.message || 'Internal server error');
  }

  const body = { success: false, message: error.message, errors: error.errors || [] };
  if (!env.isProduction && !env.isTest && error.statusCode === 500 && err?.stack) body.stack = err.stack;
  res.status(error.statusCode || 500).json(body);
}

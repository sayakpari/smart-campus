import { ApiError } from '../utils/ApiError.js';

const formatIssues = (issues, location) =>
  issues.map((i) => ({ field: [location, ...i.path].join('.'), message: i.message }));

/**
 * Validates request parts against zod schemas.
 * Parsed body replaces req.body; parsed query/params are exposed on req.validated.
 * (Express 5's req.query is read-only, so it cannot be reassigned.)
 */
export const validate = (schemas) => (req, _res, next) => {
  const errors = [];
  req.validated = req.validated || {};
  for (const location of ['params', 'query', 'body']) {
    if (!schemas[location]) continue;
    const result = schemas[location].safeParse(req[location] ?? {});
    if (!result.success) errors.push(...formatIssues(result.error.issues, location));
    else {
      req.validated[location] = result.data;
      if (location === 'body') req.body = result.data;
    }
  }
  if (errors.length) return next(ApiError.badRequest('Validation failed', errors));
  next();
};

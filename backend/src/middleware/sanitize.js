// Prevents NoSQL operator injection by stripping keys that start with "$" or contain ".".
function clean(value, depth = 0) {
  if (depth > 10 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((v) => clean(v, depth + 1));
  for (const key of Object.keys(value)) {
    if (key.startsWith('$') || key.includes('.') || key === '__proto__' || key === 'constructor' || key === 'prototype') {
      delete value[key];
    } else {
      value[key] = clean(value[key], depth + 1);
    }
  }
  return value;
}

export function sanitizeRequest(req, _res, next) {
  if (req.body) clean(req.body);
  if (req.params) clean(req.params);
  // Express 5 uses the "simple" query parser (no nested objects) and re-parses req.query on access;
  // all query values are additionally validated as plain strings by zod schemas.
  if (req.query && typeof req.query === 'object') clean(req.query);
  next();
}

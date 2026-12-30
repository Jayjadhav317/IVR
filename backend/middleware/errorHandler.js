import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';

export function notFound(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.path}`));
}

export function errorHandler(err, _req, res, next) {
  if (res.headersSent) return next(err);

  const invalid = err instanceof mongoose.Error.ValidationError;
  const status = invalid ? 400 : err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);

  const message = status === 500 ? 'Internal server error' : err.message;
  return res.status(status).json({ error: message });
}

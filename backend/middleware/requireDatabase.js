import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';

/** Fails fast with 503 when MongoDB is down, instead of leaving requests hanging. */
export function requireDatabase(_req, _res, next) {
  const connected = mongoose.connection.readyState === mongoose.ConnectionStates.connected;
  next(connected ? undefined : new ApiError(503, 'Database is unavailable'));
}

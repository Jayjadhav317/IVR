import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';

/** Router param handler: rejects ids that are not MongoDB ObjectIds. */
export function validateObjectId(_req, _res, next, id) {
  next(mongoose.isObjectIdOrHexString(id) ? undefined : new ApiError(400, 'Invalid id'));
}

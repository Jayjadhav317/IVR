import { ApiError } from '../utils/ApiError.js';
import { hashSecret, matchesHash } from '../utils/secrets.js';

const MIN_LENGTH = 12;

/**
 * Protects the settings: the X-Admin-Password header must match ADMIN_PASSWORD.
 * It is sent URI-encoded, because headers cannot carry every character.
 */
export function requireAdmin(req, _res, next) {
  const expected = process.env.ADMIN_PASSWORD || '';
  if (expected.length < MIN_LENGTH) {
    throw new ApiError(503, `Set ADMIN_PASSWORD (at least ${MIN_LENGTH} characters) on the server to use settings`);
  }
  if (!matchesHash(req.get('X-Admin-Password') || '', hashSecret(encodeURIComponent(expected)))) {
    throw new ApiError(401, 'Wrong admin password');
  }
  next();
}

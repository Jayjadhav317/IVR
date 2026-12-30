import DeviceSetting from '../models/DeviceSetting.js';
import { ApiError } from '../utils/ApiError.js';
import { hashSecret, matchesHash } from '../utils/secrets.js';

/**
 * Allows a request only if its X-Device-Key header holds the device key. A key
 * saved on the Settings page replaces the DEVICE_API_KEY environment variable.
 */
export async function requireDeviceKey(req, _res, next) {
  const setting = await DeviceSetting.load();
  const expected =
    setting?.keyHash ?? (process.env.DEVICE_API_KEY && hashSecret(process.env.DEVICE_API_KEY));
  if (!expected) throw new ApiError(503, 'No device API key is set. Add one on the Settings page.');
  if (!matchesHash(req.get('X-Device-Key') || '', expected)) {
    throw new ApiError(401, 'Invalid device key');
  }
  next();
}

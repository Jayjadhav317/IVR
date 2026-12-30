import CallLog from '../models/CallLog.js';
import DeviceSetting from '../models/DeviceSetting.js';
import { ApiError } from '../utils/ApiError.js';
import { hashSecret } from '../utils/secrets.js';

async function describeSettings() {
  const [setting, lastCall] = await Promise.all([
    DeviceSetting.load(),
    CallLog.findOne().sort({ createdAt: -1 }),
  ]);
  const envKey = process.env.DEVICE_API_KEY;
  return {
    deviceKey: {
      source: setting ? 'website' : envKey ? 'server' : null,
      hint: setting?.keyHint ?? envKey?.slice(-4) ?? null,
      updatedAt: setting?.updatedAt ?? null,
    },
    lastCallSavedAt: lastCall?.createdAt ?? null,
  };
}

export async function getSettings(_req, res) {
  res.json({ data: await describeSettings() });
}

export async function updateDeviceKey(req, res) {
  const key = req.body?.key;
  if (typeof key !== 'string' || !/^[\w-]{32,128}$/.test(key)) {
    throw new ApiError(400, 'The key must be 32 to 128 letters, digits, "-" or "_"');
  }
  await DeviceSetting.saveKey(hashSecret(key), key.slice(-4));
  res.json({ data: await describeSettings() });
}

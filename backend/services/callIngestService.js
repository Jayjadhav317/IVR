/**
 * Saves data that comes from the IVR hardware.
 * saveCall is used by POST /api/calls. attachRecording has no route yet, because
 * the hardware does not record calls (see "Hardware integration" in the README).
 */
import { stat } from 'node:fs/promises';
import CallLog from '../models/CallLog.js';
import Recording from '../models/Recording.js';
import { ApiError } from '../utils/ApiError.js';
import { resolveRecordingPath } from '../utils/recordingFiles.js';

function toLocalDateAndTime(date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: process.env.IVR_TIMEZONE || 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const p = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    callDate: `${p.year}-${p.month}-${p.day}`,
    callTime: `${p.hour}:${p.minute}:${p.second}`,
  };
}

function toDate(value, name) {
  const date = new Date(value ?? NaN);
  if (Number.isNaN(date.getTime())) throw new ApiError(400, `"${name}" must be a valid date`);
  return date;
}

/**
 * Saves one finished call. `startedAt` is a Date or ISO string, `duration` is in seconds.
 * `id` is an optional id chosen by the sender: sending the same call again, for
 * example after a lost reply, then returns the saved call instead of a duplicate.
 */
export async function saveCall({ id, callerNumber, startedAt, status, duration = 0 }) {
  if (id !== undefined && !/^[0-9a-f]{24}$/.test(id)) {
    throw new ApiError(400, '"id" must be 24 lowercase hexadecimal characters');
  }
  const { callDate, callTime } = toLocalDateAndTime(toDate(startedAt, 'startedAt'));
  try {
    const call = await CallLog.create({
      ...(id && { _id: id }), callerNumber, callDate, callTime, status, duration,
    });
    return { call, created: true };
  } catch (err) {
    const existing = id && err.code === 11000 && (await CallLog.findById(id));
    if (!existing) throw err;
    return { call: existing, created: false };
  }
}

/** Links an audio file that is already in the recordings folder to its call. */
export async function attachRecording(
  callLogId,
  { fileName, filePath, mimeType, duration, recordingDate },
) {
  const call = await CallLog.findById(callLogId);
  if (!call) throw new ApiError(404, 'Call not found');

  const absolute = resolveRecordingPath(filePath);
  const file = absolute && (await stat(absolute).catch(() => null));
  if (!file?.isFile()) throw new ApiError(400, 'The recording file is not in the recordings folder');

  const recording = await Recording.create({
    callLogId: call._id,
    callerNumber: call.callerNumber,
    fileName,
    filePath,
    mimeType,
    duration,
    recordingDate: toDate(recordingDate, 'recordingDate'),
  });

  try {
    await CallLog.updateOne({ _id: call._id }, { recordingId: recording._id });
  } catch (err) {
    await Recording.deleteOne({ _id: recording._id });
    throw err;
  }
  return recording;
}

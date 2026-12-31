/**
 * Saves data that comes from the IVR hardware: finished calls, and their recordings,
 * which arrive in chunks because the mobile connection is slow and often interrupted.
 */
import CallLog from '../models/CallLog.js';
import Recording from '../models/Recording.js';
import RecordingAudio from '../models/RecordingAudio.js';
import RecordingChunk from '../models/RecordingChunk.js';
import { amrDuration, amrToMp3 } from '../utils/amr.js';
import { ApiError } from '../utils/ApiError.js';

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

/** Saves the audio of a call and links it to the call. */
export async function attachRecording(
  callLogId,
  { fileName, mimeType, duration, recordingDate, audio },
) {
  const call = await CallLog.findById(callLogId);
  if (!call) throw new ApiError(404, 'Call not found');

  const recording = new Recording({
    callLogId: call._id,
    callerNumber: call.callerNumber,
    fileName,
    mimeType,
    duration,
    recordingDate: toDate(recordingDate, 'recordingDate'),
  });
  await recording.validate();

  // The audio goes first, so that a listed recording can always be played.
  await RecordingAudio.create({ _id: recording._id, data: audio });
  try {
    await recording.save();
    await CallLog.updateOne({ _id: call._id }, { recordingId: recording._id });
  } catch (err) {
    await Recording.deleteOne({ _id: recording._id });
    await RecordingAudio.deleteOne({ _id: recording._id });
    throw err;
  }
  return recording;
}

/**
 * Saves one part of a call's AMR recording. Parts may be sent again, for example after
 * a lost reply. The part that ends at `total` completes the recording.
 */
export async function saveRecordingChunk(callLogId, { offset, total, startedAt, data }) {
  const call = await CallLog.findById(callLogId);
  if (!call) throw new ApiError(404, 'Call not found');
  if (call.recordingId) return; // already complete

  await RecordingChunk.updateOne({ callLogId, offset }, { data }, { upsert: true });
  if (offset + data.length < total) return;

  const chunks = await RecordingChunk.find({ callLogId, offset: { $lt: total } }).sort({ offset: 1 });
  let length = 0;
  for (const chunk of chunks) {
    if (chunk.offset !== length) break;
    length += chunk.data.length;
  }
  if (length !== total) {
    await RecordingChunk.deleteMany({ callLogId });
    throw new ApiError(409, 'Parts of the recording are missing. Send it again from the start.');
  }

  const amr = Buffer.concat(chunks.map((chunk) => chunk.data));
  const duration = amrDuration(amr);
  await attachRecording(callLogId, {
    fileName: `call-${call.callerNumber.replace('+', '')}-${call.callDate}-${call.callTime.replaceAll(':', '')}.mp3`,
    mimeType: 'audio/mpeg',
    duration,
    recordingDate: startedAt,
    audio: await amrToMp3(amr),
  });
  await RecordingChunk.deleteMany({ callLogId });
}

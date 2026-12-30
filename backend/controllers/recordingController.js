import { stat } from 'node:fs/promises';
import Recording from '../models/Recording.js';
import { ApiError } from '../utils/ApiError.js';
import { paginationMeta, parseNumberSearch, parsePagination } from '../utils/queryParams.js';
import { recordingsDir, resolveRecordingPath } from '../utils/recordingFiles.js';

export async function listRecordings(req, res) {
  const pagination = parsePagination(req.query);
  const number = parseNumberSearch(req.query);
  const filter = number ? { callerNumber: number } : {};

  const [recordings, total] = await Promise.all([
    Recording.find(filter)
      .sort({ recordingDate: -1, _id: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit),
    Recording.countDocuments(filter),
  ]);
  res.json({ data: recordings, pagination: paginationMeta(pagination, total) });
}

async function findRecording(id) {
  const recording = await Recording.findById(id);
  if (!recording) throw new ApiError(404, 'Recording not found');
  return recording;
}

async function findRecordingWithFile(id) {
  const recording = await findRecording(id);
  const absolute = resolveRecordingPath(recording.filePath);
  const file = absolute && (await stat(absolute).catch(() => null));
  if (!file?.isFile()) throw new ApiError(404, 'The recording file is missing from storage');
  return recording;
}

export async function getRecording(req, res) {
  res.json({ data: await findRecording(req.params.id) });
}

// sendFile and download handle Range requests, which browsers need for seeking.
function sendOptions(recording) {
  return {
    root: recordingsDir(),
    cacheControl: false,
    headers: {
      'Content-Type': recording.mimeType,
      'Cache-Control': 'private, no-cache',
      'X-Content-Type-Options': 'nosniff',
    },
  };
}

function onSent(req, next) {
  return (err) => {
    // Browsers routinely abort audio requests while seeking; that is not a failure.
    if (err && err.code !== 'ECONNABORTED' && !req.destroyed) next(err);
  };
}

export async function streamRecording(req, res, next) {
  const recording = await findRecordingWithFile(req.params.id);
  res.sendFile(recording.filePath, sendOptions(recording), onSent(req, next));
}

export async function downloadRecording(req, res, next) {
  const recording = await findRecordingWithFile(req.params.id);
  res.download(recording.filePath, recording.fileName, sendOptions(recording), onSent(req, next));
}

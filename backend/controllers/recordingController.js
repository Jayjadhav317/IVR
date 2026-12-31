import Recording from '../models/Recording.js';
import RecordingAudio from '../models/RecordingAudio.js';
import { ApiError } from '../utils/ApiError.js';
import { paginationMeta, parseNumberSearch, parsePagination } from '../utils/queryParams.js';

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

export async function getRecording(req, res) {
  res.json({ data: await findRecording(req.params.id) });
}

// Answers Range requests too, which browsers need for seeking.
async function sendAudio(req, res, recording) {
  const audio = await RecordingAudio.findById(recording._id);
  if (!audio) throw new ApiError(404, 'The recording audio is missing from storage');
  const { data } = audio;

  res.set({
    'Content-Type': recording.mimeType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  const ranges = req.range(data.length);
  if (ranges === -1) {
    res.set('Content-Range', `bytes */${data.length}`);
    throw new ApiError(416, 'The requested range is outside the recording');
  }
  if (Array.isArray(ranges) && ranges.type === 'bytes' && ranges.length === 1) {
    const [{ start, end }] = ranges;
    res.status(206).set('Content-Range', `bytes ${start}-${end}/${data.length}`);
    res.end(data.subarray(start, end + 1));
    return;
  }
  res.set('Content-Length', data.length);
  res.end(data);
}

export async function streamRecording(req, res) {
  await sendAudio(req, res, await findRecording(req.params.id));
}

export async function downloadRecording(req, res) {
  const recording = await findRecording(req.params.id);
  res.attachment(recording.fileName);
  await sendAudio(req, res, recording);
}

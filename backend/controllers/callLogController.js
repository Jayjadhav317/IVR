import CallLog, { CALL_STATUSES } from '../models/CallLog.js';
import Recording from '../models/Recording.js';
import { saveCall } from '../services/callIngestService.js';
import { ApiError } from '../utils/ApiError.js';
import {
  paginationMeta,
  parseDate,
  parseEnum,
  parseNumberSearch,
  parsePagination,
} from '../utils/queryParams.js';

const MAX_SECONDS_AGO = 30 * 24 * 60 * 60;

const SORT_FIELDS = {
  callDate: ['callDate', 'callTime'],
  callTime: ['callTime', 'callDate'],
  callerNumber: ['callerNumber'],
  status: ['status'],
  duration: ['duration'],
};

function buildFilter(query) {
  const filter = {};

  const number = parseNumberSearch(query);
  if (number) filter.callerNumber = number;

  const status = parseEnum(query, 'status', CALL_STATUSES);
  if (status) filter.status = status;

  const from = parseDate(query, 'dateFrom');
  const to = parseDate(query, 'dateTo');
  if (from && to && from > to) {
    throw new ApiError(400, 'The start date must not be after the end date');
  }
  if (from || to) {
    filter.callDate = { ...(from && { $gte: from }), ...(to && { $lte: to }) };
  }

  return filter;
}

function buildSort(query) {
  const field = parseEnum(query, 'sortBy', Object.keys(SORT_FIELDS), 'callDate');
  const direction = parseEnum(query, 'order', ['asc', 'desc'], 'desc') === 'asc' ? 1 : -1;
  const sort = Object.fromEntries(SORT_FIELDS[field].map((name) => [name, direction]));
  // _id breaks ties, so a row never repeats or disappears between pages.
  return { ...sort, _id: direction };
}

export async function listCalls(req, res) {
  const pagination = parsePagination(req.query);
  const filter = buildFilter(req.query);
  const sort = buildSort(req.query);

  const [calls, total] = await Promise.all([
    CallLog.find(filter).sort(sort).skip(pagination.skip).limit(pagination.limit),
    CallLog.countDocuments(filter),
  ]);
  res.json({ data: calls, pagination: paginationMeta(pagination, total) });
}

/** Saves a finished call reported by the IVR device. */
export async function createCall(req, res) {
  const { id, callerNumber, startedSecondsAgo, status, duration } = req.body ?? {};
  let { startedAt } = req.body ?? {};
  // For devices without a clock.
  if (startedSecondsAgo !== undefined) {
    if (!Number.isFinite(startedSecondsAgo) || startedSecondsAgo < 0 || startedSecondsAgo > MAX_SECONDS_AGO) {
      throw new ApiError(400, '"startedSecondsAgo" must be a number of seconds up to 30 days');
    }
    startedAt = Date.now() - startedSecondsAgo * 1000;
  }
  const { call, created } = await saveCall({ id, callerNumber, startedAt, status, duration });
  res.status(created ? 201 : 200).json({ data: call });
}

export async function getCall(req, res) {
  const call = await CallLog.findById(req.params.id);
  if (!call) throw new ApiError(404, 'Call not found');
  res.json({ data: call });
}

export async function getCallRecording(req, res) {
  const call = await CallLog.findById(req.params.id);
  if (!call) throw new ApiError(404, 'Call not found');

  const recording = call.recordingId && (await Recording.findById(call.recordingId));
  if (!recording) throw new ApiError(404, 'No recording is available for this call');
  res.json({ data: recording });
}

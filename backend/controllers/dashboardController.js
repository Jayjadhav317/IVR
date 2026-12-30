import CallLog from '../models/CallLog.js';
import Recording from '../models/Recording.js';
import { parseLimit } from '../utils/queryParams.js';

export async function getStats(_req, res) {
  const [totalCalls, answeredCalls, missedCalls, totalRecordings] = await Promise.all([
    CallLog.countDocuments(),
    CallLog.countDocuments({ status: 'Answered' }),
    CallLog.countDocuments({ status: 'Missed' }),
    Recording.countDocuments(),
  ]);
  res.json({ totalCalls, answeredCalls, missedCalls, totalRecordings });
}

export async function getRecentCalls(req, res) {
  const limit = parseLimit(req.query, 5);
  const calls = await CallLog.find().sort({ callDate: -1, callTime: -1, _id: -1 }).limit(limit);
  res.json({ data: calls });
}

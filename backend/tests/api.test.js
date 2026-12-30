/**
 * API tests. They use a throwaway database and a temporary recordings folder,
 * never the ones configured in .env.
 * Override the database with TEST_MONGODB_URI (its name must end in "_test").
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

const uri = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/ivr_management_test';
const dir = await mkdtemp(path.join(os.tmpdir(), 'ivr-test-'));
process.env.RECORDINGS_DIR = dir;
process.env.CORS_ORIGIN = 'https://site.example/, http://localhost:5174'; // trailing slash on purpose
process.env.DEVICE_API_KEY = 'test-device-key';
process.env.ADMIN_PASSWORD = ''; // set here so that .env cannot supply it
process.env.IVR_TIMEZONE = 'Asia/Kolkata';

const { app } = await import('../server.js');
const { attachRecording, saveCall } = await import('../services/callIngestService.js');
const { default: CallLog } = await import('../models/CallLog.js');
const { default: Recording } = await import('../models/Recording.js');

const audio = Buffer.from(Array.from({ length: 2000 }, (_, i) => i % 256));
const missingId = '000000000000000000000000';
let server;
let base;
let recordedCall;
let recording;

const get = (url, options) => fetch(base + url, options);
async function json(url, status = 200) {
  const res = await get(url);
  const body = await res.json();
  assert.equal(res.status, status, `${url}: ${JSON.stringify(body)}`);
  return body;
}

before(async () => {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  assert.match(mongoose.connection.name, /_test$/, 'Refusing to use a non-test database');
  await mongoose.connection.dropDatabase();
  await Promise.all([CallLog.syncIndexes(), Recording.syncIndexes()]);

  await writeFile(path.join(dir, 'call.wav'), audio);
  // 20:00 UTC is already the next day in India.
  ({ call: recordedCall } = await saveCall({
    callerNumber: '+910000000001', startedAt: '2026-01-10T20:00:00Z', status: 'Answered', duration: 90,
  }));
  recording = await attachRecording(recordedCall._id, {
    fileName: 'caller one.wav', filePath: 'call.wav', mimeType: 'audio/wav', duration: 90,
    recordingDate: '2026-01-10T20:00:00Z',
  });
  for (let i = 2; i <= 12; i += 1) {
    await saveCall({
      callerNumber: `+9100000000${String(i).padStart(2, '0')}`,
      startedAt: `2026-01-${String(i + 10).padStart(2, '0')}T06:00:00Z`,
      status: i % 4 === 0 ? 'Failed' : i % 2 === 0 ? 'Missed' : 'Answered',
      duration: i,
    });
  }

  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1', resolve); });
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  server?.closeAllConnections();
  server?.close();
  if (mongoose.connection.name?.endsWith('_test')) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  await rm(dir, { recursive: true, force: true });
});

test('dashboard stats and recent calls', async () => {
  assert.deepEqual(await json('/dashboard/stats'), {
    totalCalls: 12, answeredCalls: 6, missedCalls: 3, totalRecordings: 1,
  });
  const { data } = await json('/dashboard/recent-calls');
  assert.equal(data.length, 5);
  assert.equal(data[0].callDate, '2026-01-22');
});

test('call date and time use the IVR time zone', async () => {
  const { data } = await json(`/calls/${recordedCall._id}`);
  assert.equal(data.callDate, '2026-01-11');
  assert.equal(data.callTime, '01:30:00');
  assert.equal(data.recordingAvailable, true);
});

test('call list paginates without gaps or repeats', async () => {
  const first = await json('/calls?limit=5&page=1&sortBy=status');
  const second = await json('/calls?limit=5&page=2&sortBy=status');
  const third = await json('/calls?limit=5&page=3&sortBy=status');
  assert.deepEqual(first.pagination, { page: 1, limit: 5, total: 12, totalPages: 3 });
  const ids = [first, second, third].flatMap(({ data }) => data.map((c) => c._id));
  assert.equal(new Set(ids).size, 12);
});

test('call list searches, filters and sorts', async () => {
  assert.equal((await json('/calls?search=%2B91%2000000%2000012')).pagination.total, 1);
  assert.equal((await json('/calls?search=99999')).pagination.total, 0);
  assert.equal((await json('/calls?status=Missed')).pagination.total, 3);
  assert.equal((await json('/calls?dateFrom=2026-01-12&dateTo=2026-01-13')).pagination.total, 2);
  assert.equal((await json('/calls?status=Failed&dateFrom=2026-01-20')).pagination.total, 1);
  const { data } = await json('/calls?sortBy=duration&order=asc&limit=100');
  const durations = data.map((c) => c.duration);
  assert.deepEqual(durations, durations.toSorted((a, b) => a - b));
});

test('invalid input is rejected with 400', async () => {
  for (const url of [
    '/calls?page=0', '/calls?limit=101', '/calls?limit=abc', '/calls?status=Busy',
    '/calls?search=.*', '/calls?dateFrom=2026-02-31', '/calls?dateFrom=2026-02-02&dateTo=2026-02-01',
    '/calls?sortBy=__proto__', '/calls?order=up', '/calls?status=Missed&status=Failed',
    '/calls/not-an-id', '/calls/not-an-id/recording', '/recordings?search=abc', '/recordings/not-an-id',
    '/dashboard/recent-calls?limit=-1',
  ]) {
    assert.ok((await json(url, 400)).error, url);
  }
});

test('missing resources return 404', async () => {
  const { data } = await json('/calls?status=Missed&limit=1');
  for (const url of [
    `/calls/${missingId}`, `/calls/${missingId}/recording`, `/calls/${data[0]._id}/recording`,
    `/recordings/${missingId}`, `/recordings/${missingId}/stream`, `/recordings/${missingId}/download`,
    '/unknown',
  ]) {
    assert.ok((await json(url, 404)).error, url);
  }
});

test('recording details never expose the file path', async () => {
  const bodies = [
    (await json('/recordings')).data[0],
    (await json(`/recordings/${recording._id}`)).data,
    (await json(`/calls/${recordedCall._id}/recording`)).data,
  ];
  for (const body of bodies) {
    assert.equal(body._id, String(recording._id));
    assert.equal(body.callLogId, String(recordedCall._id));
    assert.equal('filePath' in body, false);
  }
  assert.equal((await json('/recordings?search=0001')).pagination.total, 1);
  assert.equal((await json('/recordings?search=0002')).pagination.total, 0);
});

test('stream serves whole files and byte ranges', async () => {
  const url = `/recordings/${recording._id}/stream`;
  const full = await get(url);
  assert.equal(full.status, 200);
  assert.equal(full.headers.get('content-type'), 'audio/wav');
  assert.equal(full.headers.get('accept-ranges'), 'bytes');
  assert.deepEqual(Buffer.from(await full.arrayBuffer()), audio);

  const part = await get(url, { headers: { Range: 'bytes=100-199' } });
  assert.equal(part.status, 206);
  assert.equal(part.headers.get('content-range'), 'bytes 100-199/2000');
  assert.deepEqual(Buffer.from(await part.arrayBuffer()), audio.subarray(100, 200));

  const invalid = await get(url, { headers: { Range: 'bytes=9999-' } });
  assert.equal(invalid.status, 416);
});

test('download sends an attachment with the original name', async () => {
  const res = await get(`/recordings/${recording._id}/download`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-disposition'), 'attachment; filename="caller one.wav"');
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), audio);
});

test('missing files and paths outside the recordings folder return 404', async () => {
  for (const filePath of ['gone.wav', '../../../../etc/hosts', '/etc/hosts']) {
    const bad = await Recording.create({
      callLogId: new mongoose.Types.ObjectId(), callerNumber: '+910000000001', fileName: 'x.wav',
      filePath, mimeType: 'audio/wav', duration: 1, recordingDate: new Date(),
    });
    await json(`/recordings/${bad._id}/stream`, 404);
    await json(`/recordings/${bad._id}/download`, 404);
    await bad.deleteOne();
  }
});

test('ingest service rejects bad data', async () => {
  const call = { callerNumber: '+910000000099', startedAt: new Date(), status: 'Answered' };
  await assert.rejects(saveCall({ ...call, callerNumber: 'abc' }), /callerNumber/);
  await assert.rejects(saveCall({ ...call, status: 'Busy' }), /status/);
  await assert.rejects(saveCall({ ...call, startedAt: undefined }), /startedAt/);
  await assert.rejects(saveCall({ ...call, duration: -1 }), /duration/);

  const file = { fileName: 'a.wav', filePath: 'call.wav', mimeType: 'audio/wav', duration: 1, recordingDate: new Date() };
  await assert.rejects(attachRecording(recordedCall._id, { ...file, filePath: '../a.wav' }), /recordings folder/);
  await assert.rejects(attachRecording(recordedCall._id, file), /duplicate key/);
});

test('the device can save a call once, and only with its key', async () => {
  const call = {
    id: 'aaaaaaaaaaaaaaaaaaaaaaaa', callerNumber: 'Unknown', startedAt: '2026-01-05T06:00:00Z',
    status: 'Missed', duration: 12,
  };
  const post = (body, key = 'test-device-key') => get('/calls', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(key && { 'X-Device-Key': key }) },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  const before = (await json('/calls')).pagination.total;

  assert.equal((await post(call, null)).status, 401);
  assert.equal((await post(call, 'wrong')).status, 401);
  for (const bad of [
    '{', {}, [], { ...call, id: 'x' }, { ...call, id: { $ne: 1 } }, { ...call, callerNumber: { $gt: '' } },
    { ...call, status: 'Busy' }, { ...call, duration: -5 }, { ...call, startedAt: 'yesterday' },
  ]) {
    assert.equal((await post(bad)).status, 400, JSON.stringify(bad));
  }
  assert.equal((await json('/calls')).pagination.total, before);

  const first = await post(call);
  assert.equal(first.status, 201);
  assert.equal((await first.json()).data.callTime, '11:30:00');
  assert.equal((await post(call)).status, 200);
  assert.equal((await json('/calls')).pagination.total, before + 1);

  const { startedAt, ...noClock } = { ...call, id: 'cccccccccccccccccccccccc' };
  for (const startedSecondsAgo of [-1, '60', null, 1e9]) {
    assert.equal((await post({ ...noClock, startedSecondsAgo })).status, 400);
  }
  const ago = await post({ ...noClock, startedSecondsAgo: 86400 });
  assert.equal(ago.status, 201);
  const saved = (await ago.json()).data;
  const expected = Date.now() - 86400_000;
  const actual = Date.parse(`${saved.callDate}T${saved.callTime}+05:30`);
  assert.ok(Math.abs(actual - expected) < 5000);

  delete process.env.DEVICE_API_KEY;
  assert.equal((await post(call, '')).status, 503);
  process.env.DEVICE_API_KEY = 'test-device-key';
});

test('settings need the admin password, and a saved key replaces the old one', async () => {
  const password = 'pässword-1234';
  const call = (url, { method = 'GET', body, admin = password } = {}) => get(url, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Admin-Password': encodeURIComponent(admin) },
    body: body && JSON.stringify(body),
  });
  const save = (key, admin) => call('/settings/device-key', { method: 'PUT', body: { key }, admin });
  const saveCallWith = async (key) => (await get('/calls', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Device-Key': key },
    body: JSON.stringify({
      id: 'bbbbbbbbbbbbbbbbbbbbbbbb', callerNumber: '1234', startedAt: '2026-01-05T06:00:00Z', status: 'Missed',
    }),
  })).status;
  const key = 'k'.repeat(28) + 'WXYZ';

  assert.equal((await call('/settings')).status, 503); // no password configured
  process.env.ADMIN_PASSWORD = 'short';
  assert.equal((await call('/settings', { admin: 'short' })).status, 503);
  process.env.ADMIN_PASSWORD = password;

  assert.equal((await call('/settings', { admin: 'wrong' })).status, 401);
  assert.equal((await save(key, 'wrong')).status, 401);
  assert.equal((await get('/settings')).status, 401);
  for (const bad of ['short', `${key} `, { $ne: 1 }, undefined]) {
    assert.equal((await save(bad)).status, 400);
  }
  const initial = (await (await call('/settings')).json()).data;
  assert.equal(initial.deviceKey.source, 'server');
  assert.equal(await saveCallWith('test-device-key'), 201);

  const res = await save(key);
  assert.equal(res.status, 200);
  const text = await res.text();
  const { data } = JSON.parse(text);
  assert.equal(data.deviceKey.source, 'website');
  assert.equal(data.deviceKey.hint, 'WXYZ');
  assert.ok(data.lastCallSavedAt);
  assert.ok(!text.includes(key) && !text.includes('keyHash'));
  assert.equal(await saveCallWith('test-device-key'), 401);
  assert.equal(await saveCallWith(key), 200);
  assert.equal((await save('n'.repeat(40))).status, 200);
  assert.equal(await saveCallWith(key), 401);
});

test('only the configured origin is allowed by CORS', async () => {
  const allowed = await get('/dashboard/stats', { headers: { Origin: 'http://localhost:5174' } });
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://localhost:5174');
  const slash = await get('/dashboard/stats', { headers: { Origin: 'https://site.example' } });
  assert.equal(slash.headers.get('access-control-allow-origin'), 'https://site.example');
  const other = await get('/dashboard/stats', { headers: { Origin: 'http://evil.example' } });
  assert.equal(other.headers.get('access-control-allow-origin'), null);
});

test('a lost database connection returns 503', async () => {
  await mongoose.disconnect();
  await json('/dashboard/stats', 503);
  await mongoose.connect(uri);
  await json('/dashboard/stats');
});

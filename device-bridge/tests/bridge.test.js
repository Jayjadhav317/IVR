/**
 * The fixtures are the serial output of the real IVR sketch, compiled on a
 * computer and run against a simulated SIM800L. Phone numbers are replaced.
 * Each line is "<milliseconds since start>\t<text>".
 */
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { CallQueue } from '../src/callQueue.js';
import { CallTracker } from '../src/callTracker.js';

const CALLER = '+919999900001';

function track() {
  const calls = [];
  return { calls, tracker: new CallTracker((call) => calls.push(call)) };
}

async function replay(name, tracker) {
  const text = await readFile(new URL(`fixtures/${name}.txt`, import.meta.url), 'utf8');
  for (const row of text.split('\n')) {
    const tab = row.indexOf('\t');
    if (tab > 0) tracker.line(row.slice(tab + 1), new Date(Number(row.slice(0, tab))));
  }
}

// The caller rings at 11.5 s; the expected durations are measured by the simulator.
for (const [name, number, status, seconds] of [
  ['early', CALLER, 'Missed', 0], // hangs up before the IVR answers
  ['greeting', CALLER, 'Missed', 8], // hangs up during the greeting
  ['hidden', 'Unknown', 'Missed', 8], // hides their number
  ['nopickup', CALLER, 'Missed', 38], // no department picks up
  ['connected', CALLER, 'Answered', 38], // talks, then the caller hangs up
  ['deptfirst', CALLER, 'Answered', 38], // talks, then the department hangs up
  ['reject', CALLER, 'Failed', 38], // the calls cannot be joined
]) {
  test(`sketch output: ${name}`, async () => {
    const { calls, tracker } = track();
    await replay(name, tracker);
    assert.equal(calls.length, 1);
    const [call] = calls;
    assert.equal(call.callerNumber, number);
    assert.equal(call.status, status);
    assert.equal(call.startedAt, '1970-01-01T00:00:11.528Z');
    assert.ok(Math.abs(call.duration - seconds) <= 3, `duration ${call.duration}`);
  });
}

test('the number is recovered when the +CLIP line is garbled', () => {
  const { calls, tracker } = track();
  tracker.line('RING');
  tracker.line('+CLIP: "+9199');
  tracker.line(`+CLCC: 1,1,0,0,0,"${CALLER}",145,""`);
  tracker.line('+CLCC: 2,1,5,0,0,"+918888800002",145,""'); // a second, waiting caller
  tracker.finish();
  assert.equal(calls[0].callerNumber, CALLER);
});

test('a restart or disconnect ends the call once, and idle output makes no calls', async () => {
  const { calls, tracker } = track();
  tracker.line('IVR READY FOR NEXT CUSTOMER');
  tracker.finish();
  assert.equal(calls.length, 0);
  tracker.line('RING');
  tracker.line('ESP32 SIM800L CUSTOM VOICE IVR');
  tracker.finish();
  assert.equal(calls.length, 1);
});

test('calls wait on disk until the backend saves them', async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ivr-bridge-'));
  const received = [];
  let status = 503;
  const server = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    received.push({ url: req.url, key: req.headers['x-device-key'], ...JSON.parse(body) });
    res.writeHead(status).end('{}');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const options = { dir, apiUrl: `http://127.0.0.1:${server.address().port}/api/`, key: 'k' };
  const waiting = () => readdir(path.join(dir, 'pending'));
  t.mock.method(console, 'log', () => {});
  t.mock.method(console, 'error', () => {});

  const queue = new CallQueue(options);
  const afterRestart = new CallQueue(options);
  try {
    await queue.open();
    await queue.add({ callerNumber: '1001' });
    await queue.flush();
    queue.close();
    assert.equal((await waiting()).length, 1);

    status = 201;
    await afterRestart.add({ callerNumber: '1002' });
    await Promise.all([afterRestart.flush(), afterRestart.flush()]);
    assert.equal((await waiting()).length, 0);
    assert.deepEqual(received.map((r) => r.callerNumber), ['1001', '1001', '1002']);
    assert.equal(received[0].id, received[1].id);
    assert.equal(received[0].url, '/api/calls');
    assert.equal(received[0].key, 'k');

    status = 400;
    await afterRestart.add({ callerNumber: 'bad' });
    await afterRestart.flush();
    assert.equal((await waiting()).length, 0);
    assert.equal((await readdir(path.join(dir, 'rejected'))).length, 1);
  } finally {
    queue.close();
    afterRestart.close();
    server.closeAllConnections();
    server.close();
    await rm(dir, { recursive: true, force: true });
  }
});

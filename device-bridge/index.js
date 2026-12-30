import { fileURLToPath } from 'node:url';
import { ReadlineParser, SerialPort } from 'serialport';
import { CallQueue } from './src/callQueue.js';
import { CallTracker } from './src/callTracker.js';

const RECONNECT_MS = 5000;
const ESPRESSIF_USB_ID = '303a';

const dryRun = process.argv.includes('--dry-run');
const { API_URL, DEVICE_API_KEY, SERIAL_PORT } = process.env;

if (!dryRun && (!API_URL || !DEVICE_API_KEY)) {
  console.error('Set API_URL and DEVICE_API_KEY in device-bridge/.env');
  process.exit(1);
}

const queue = dryRun
  ? null
  : new CallQueue({
      dir: fileURLToPath(new URL('data', import.meta.url)),
      apiUrl: API_URL,
      key: DEVICE_API_KEY,
    });

let saving = Promise.resolve();
const tracker = new CallTracker((call) => {
  console.log(`Call ended: ${call.callerNumber}, ${call.status}, ${call.duration}s`);
  if (!queue) return;
  saving = saving
    .then(() => queue.add(call))
    .catch((err) => console.error(`Could not store the call on disk: ${err.message}`));
  saving.then(() => queue.flush());
});

let port = null;
let lastProblem = '';

function reportOnce(problem) {
  if (problem !== lastProblem) console.log(problem);
  lastProblem = problem;
}

async function findPort() {
  if (SERIAL_PORT) return SERIAL_PORT;
  const ports = await SerialPort.list();
  return ports.find((p) => p.vendorId?.toLowerCase() === ESPRESSIF_USB_ID)?.path;
}

async function connect() {
  const retry = () => setTimeout(connect, RECONNECT_MS);
  const path = await findPort().catch(() => undefined);
  if (!path) {
    reportOnce('IVR device not found. Connect it by USB. Waiting...');
    retry();
    return;
  }

  // hupcl: false avoids restarting the device when this program stops.
  port = new SerialPort({ path, baudRate: 115200, hupcl: false, autoOpen: false });
  port.on('error', (err) => reportOnce(`Serial port error: ${err.message}`));
  port.on('close', () => {
    tracker.finish();
    reportOnce('IVR device disconnected. Waiting...');
    retry();
  });
  port.pipe(new ReadlineParser({ delimiter: '\n', encoding: 'latin1' })).on('data', (line) => {
    if (dryRun) console.log(`  ${line.trimEnd()}`);
    tracker.line(line);
  });
  port.open((err) => {
    if (err) {
      reportOnce(`Could not open ${path}: ${err.message}. Is the Arduino Serial Monitor open?`);
      retry();
      return;
    }
    lastProblem = '';
    console.log(`Listening to the IVR device on ${path}${dryRun ? ' (dry run, nothing is sent)' : ''}`);
  });
}

async function stop() {
  tracker.finish();
  await saving; // the call is on disk; it is sent now or at the next start
  process.exit(0);
}
process.once('SIGINT', stop);
process.once('SIGTERM', stop);

if (queue) {
  await queue.open();
  queue.flush();
}
connect();

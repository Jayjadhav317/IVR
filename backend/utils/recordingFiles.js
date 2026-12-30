import path from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultDir = fileURLToPath(new URL('../uploads/recordings', import.meta.url));

export function recordingsDir() {
  return path.resolve(process.env.RECORDINGS_DIR || defaultDir);
}

/** Absolute path of a stored recording, or null if it would leave the recordings folder. */
export function resolveRecordingPath(filePath) {
  const root = recordingsDir();
  const absolute = path.resolve(root, filePath);
  return absolute.startsWith(root + path.sep) ? absolute : null;
}

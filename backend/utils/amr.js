/** Reading and converting AMR, the format in which the SIM800L records. */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import ffmpegPath from 'ffmpeg-static';
import { ApiError } from './ApiError.js';

const HEADER = Buffer.from('#!AMR\n');
const FRAME_SECONDS = 0.02;
// Bytes per frame, including its header, by frame type. 0 means not valid.
const FRAME_SIZES = [13, 14, 16, 18, 20, 21, 27, 32, 6, 0, 0, 0, 0, 0, 0, 1];
const CONVERT_TIMEOUT_MS = 60_000;

/** Length in seconds. Throws a 400 error if the data is not AMR audio. */
export function amrDuration(amr) {
  if (!amr.subarray(0, HEADER.length).equals(HEADER)) {
    throw new ApiError(400, 'The recording is not an AMR file');
  }
  let frames = 0;
  let position = HEADER.length;
  while (position < amr.length) {
    const size = FRAME_SIZES[(amr[position] >> 3) & 15];
    if (!size) throw new ApiError(400, 'The recording is damaged');
    position += size;
    if (position <= amr.length) frames += 1; // the last frame may be cut off
  }
  if (frames === 0) throw new ApiError(400, 'The recording is empty');
  return frames * FRAME_SECONDS;
}

/** Converts AMR to MP3, because browsers cannot play AMR. */
export function amrToMp3(amr) {
  const command = ffmpegPath && existsSync(ffmpegPath) ? ffmpegPath : 'ffmpeg';
  return new Promise((resolve, reject) => {
    const ffmpeg = spawn(
      command,
      ['-v', 'error', '-f', 'amr', '-i', 'pipe:0', '-ac', '1', '-ar', '16000', '-b:a', '24k', '-f', 'mp3', 'pipe:1'],
      { timeout: CONVERT_TIMEOUT_MS },
    );
    const output = [];
    let errors = '';
    ffmpeg.stdout.on('data', (part) => output.push(part));
    ffmpeg.stderr.on('data', (part) => { errors += part; });
    ffmpeg.stdin.on('error', () => {}); // ffmpeg stopped early; "close" reports why
    ffmpeg.on('error', reject);
    ffmpeg.on('close', (code) => {
      if (code === 0 && output.length > 0) resolve(Buffer.concat(output));
      else reject(new Error(`ffmpeg could not convert the recording (${code}): ${errors.trim()}`));
    });
    ffmpeg.stdin.end(amr);
  });
}

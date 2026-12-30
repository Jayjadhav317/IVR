import { randomBytes } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const RETRY_MS = 30_000;
const TIMEOUT_MS = 90_000; // a sleeping free-plan server can take a minute to wake

/**
 * Keeps each call in a file until the backend has saved it, so calls survive
 * internet outages and restarts of this program.
 */
export class CallQueue {
  #pending;
  #rejected;
  #apiUrl;
  #key;
  #timer = null;
  #sending = null;

  constructor({ dir, apiUrl, key }) {
    this.#pending = path.join(dir, 'pending');
    this.#rejected = path.join(dir, 'rejected');
    this.#apiUrl = apiUrl.replace(/\/+$/, '');
    this.#key = key;
  }

  async open() {
    await mkdir(this.#pending, { recursive: true });
    await mkdir(this.#rejected, { recursive: true });
  }

  async add(call) {
    // The id lets the backend recognise a call that is sent twice.
    const id = randomBytes(12).toString('hex');
    const file = path.join(this.#pending, `${Date.now()}-${id}.json`);
    await writeFile(`${file}.tmp`, JSON.stringify({ id, ...call }));
    await rename(`${file}.tmp`, file);
  }

  /** Sends all waiting calls, oldest first. Retries by itself after a failure. */
  async flush() {
    while (this.#sending) await this.#sending;
    clearTimeout(this.#timer);
    this.#sending = this.#sendAll()
      .catch((err) => {
        console.error(`Calls are waiting to be sent: ${err.message}. Retrying in ${RETRY_MS / 1000}s.`);
        this.#timer = setTimeout(() => this.flush(), RETRY_MS);
      })
      .finally(() => {
        this.#sending = null;
      });
    await this.#sending;
  }

  close() {
    clearTimeout(this.#timer);
  }

  async #sendAll() {
    const files = (await readdir(this.#pending)).filter((name) => name.endsWith('.json')).sort();
    for (const name of files) {
      const file = path.join(this.#pending, name);
      const response = await fetch(`${this.#apiUrl}/calls`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Device-Key': this.#key },
        body: await readFile(file, 'utf8'),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const message = (await response.json().catch(() => null))?.error ?? '';
      if (response.ok) {
        await rm(file);
        console.log('Call saved to the website.');
      } else if (response.status === 400) {
        // Sending it again cannot help, so keep it aside and continue.
        await rename(file, path.join(this.#rejected, name));
        console.error(`The backend refused a call (${message}). Kept in ${this.#rejected}.`);
      } else {
        throw new Error(`the backend answered ${response.status} ${message}`.trim());
      }
    }
  }
}

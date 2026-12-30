/**
 * Turns the serial output of the IVR sketch into finished calls.
 *
 * The texts below must match what the sketch prints. Status rules:
 *   Answered - the caller was connected to a department
 *   Failed   - a department picked up, but joining the two calls was never confirmed
 *   Missed   - the call ended in any other way
 */
export class CallTracker {
  #call = null;
  #onCall;

  constructor(onCall) {
    this.#onCall = onCall;
  }

  /** Handles one line. `now` is when it arrived, because the device has no clock. */
  line(text, now = new Date()) {
    if (text.includes('ESP32 SIM800L CUSTOM VOICE IVR')) {
      this.finish(now); // the device restarted
      return;
    }
    if (/^\s*RING\s*$/.test(text) || text.includes('INCOMING CALL DETECTED')) {
      this.#call ??= {
        startedAt: now,
        answeredAt: null,
        endedAt: null,
        number: null,
        lineId: null,
        seen: false,
        connected: false,
        joining: false,
      };
      return;
    }

    const call = this.#call;
    if (!call) return;

    const callerId = text.match(/\+CLIP: ?"([^"]*)"/);
    const listed = text.match(/\+CLCC: ?(\d+),(\d),\d,\d,\d(?:,"([^"]*)")?/);

    if (callerId) {
      call.number = cleanNumber(callerId[1]) ?? call.number;
    } else if (listed) {
      // The sketch lists active calls every 2 seconds. Direction 1 is incoming;
      // the first incoming line is the caller. This also gives the number when
      // the +CLIP line was garbled by other output.
      const [, lineId, direction, number] = listed;
      if (direction === '1' && (call.lineId ?? lineId) === lineId) {
        call.lineId = lineId;
        call.seen = true;
        call.number ??= cleanNumber(number);
      }
    } else if (text.includes('Checking GSM call status')) {
      call.seen = false;
    } else if (text.includes('Total calls:')) {
      // End of a list: the caller hung up if they are no longer in it.
      call.endedAt = call.seen ? null : (call.endedAt ?? now);
    } else if (text.includes('CUSTOMER CALL ANSWERED')) {
      call.answeredAt ??= now;
    } else if (text.includes('CONFERENCE VERIFIED')) {
      call.connected = true;
    } else if (text.includes('STARTING CONFERENCE')) {
      // Not "Conference command accepted": the sketch prints that even on failure.
      call.joining = true;
    } else if (text.includes('IVR READY FOR NEXT CUSTOMER')) {
      this.finish(now);
    }
  }

  /** Reports the current call, if any. Also used when the device disconnects. */
  finish(now = new Date()) {
    const call = this.#call;
    if (!call) return;
    this.#call = null;

    const seconds = call.answeredAt ? ((call.endedAt ?? now) - call.answeredAt) / 1000 : 0;
    this.#onCall({
      callerNumber: call.number ?? 'Unknown',
      startedAt: call.startedAt.toISOString(),
      status: call.connected ? 'Answered' : call.joining ? 'Failed' : 'Missed',
      duration: Math.max(0, Math.round(seconds)),
    });
  }
}

function cleanNumber(text = '') {
  const number = text.replace(/[\s()-]/g, '');
  return /^\+?\d{3,15}$/.test(number) ? number : null;
}

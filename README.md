# IVR Management

A small MERN website for an ESP32-C3 + SIM800L IVR, with three pages: Dashboard, Call Logs and Call Recordings.

**Current status:** the website and API work, but the IVR hardware is not connected to them. The pages stay empty until calls are saved to the database. See [Hardware integration](#hardware-integration).

## Requirements

- Node.js 22 or newer
- MongoDB, running locally or on a server you can reach

## Setup

Run these once, from the project folder:

```bash
cd backend
npm install
cp .env.example .env

cd ../frontend
npm install
cp .env.example .env
```

Skip the `cp` commands if the `.env` files already exist. They are ignored by Git, so keep credentials there and nowhere else.

| File | Variable | Meaning |
| --- | --- | --- |
| `backend/.env` | `MONGODB_URI` | MongoDB connection string |
| | `HOST`, `PORT` | Address of the API (default `127.0.0.1:5001`) |
| | `CORS_ORIGIN` | Frontend address allowed to call the API |
| | `IVR_TIMEZONE` | Time zone used for call dates and times |
| | `RECORDINGS_DIR` | Optional folder for audio files (default `backend/uploads/recordings`) |
| `frontend/.env` | `VITE_API_URL` | Address of the API |
| | `VITE_IVR_TIMEZONE` | Same value as `IVR_TIMEZONE` |

## Run

Use two terminals:

```bash
cd backend && npm run dev
```

```bash
cd frontend && npm run dev
```

Open <http://localhost:5174>.

`npm run build` in `frontend` creates a production build in `frontend/dist`. In `backend`, use `npm start` for production.

> **There is no login.** Anyone who can reach the API can read phone numbers and listen to recordings. It therefore listens only on this computer by default. Add authentication and HTTPS before putting it on a network you do not fully trust.

## Test

```bash
cd backend && npm test
```

The tests use a separate database, `ivr_management_test`, which is **erased** on every run, and a temporary recordings folder. Set `TEST_MONGODB_URI` to use another server; the database name must end in `_test`.

## Structure

```text
├── backend/
│   ├── config/        MongoDB connection
│   ├── controllers/   Request handling for each module
│   ├── middleware/    Id validation, database check, error handling
│   ├── models/        CallLog and Recording
│   ├── routes/        API routes
│   ├── services/      callIngestService.js, for the future hardware integration
│   ├── tests/         API tests
│   ├── uploads/       Recording files (not in Git)
│   ├── utils/         Query validation and file paths
│   └── server.js
└── frontend/
    └── src/
        ├── assets/      Icons and images
        ├── components/  Reusable components
        ├── hooks/       useApi: loading, error and retry state
        ├── pages/       Dashboard, CallLogs, CallRecordings
        ├── services/    API addresses and requests
        ├── styles/
        └── utils/       Date, time and duration formatting
```

## API

All routes are read-only. Errors are returned as `{ "error": "message" }`.

| Route | Returns |
| --- | --- |
| `GET /api/dashboard/stats` | Totals for calls, answered, missed and recordings |
| `GET /api/dashboard/recent-calls` | Latest calls (`limit`, default 5) |
| `GET /api/calls` | Call list |
| `GET /api/calls/:id` | One call |
| `GET /api/calls/:id/recording` | Details of the call's recording |
| `GET /api/recordings` | Recording list (`search`, `page`, `limit`) |
| `GET /api/recordings/:id` | Details of one recording |
| `GET /api/recordings/:id/stream` | Audio, with support for seeking |
| `GET /api/recordings/:id/download` | Audio as a file download |

Parameters for `GET /api/calls`:

- `search`: full or partial mobile number
- `dateFrom`, `dateTo`: `YYYY-MM-DD`, inclusive
- `status`: `Answered`, `Missed` or `Failed`
- `sortBy`: `callDate` (default), `callTime`, `callerNumber`, `status` or `duration`
- `order`: `asc` or `desc` (default)
- `page`, `limit`: limit is 10 by default and 100 at most

## Hardware integration

### What the current firmware does

This comes from reading `sketch_dec24a.ino`. The sketch was not changed, and nothing was tested on the hardware.

- It answers every incoming call, plays the greeting, reads the pressed key, dials the department and joins the calls in a conference.
- It keeps no call history. The call state is cleared after each call.
- It has no Wi-Fi, GPRS or HTTP code, so it sends nothing to any server.
- It has no clock, so it does not know the date or time of a call.
- It does not store the caller's number. The number only appears in the `+CLIP:` line that is copied to the USB serial port (115200 baud).
- It does not record calls. `audio_data.h` is the greeting that callers hear, not a recording.

### What call logs need

For each finished call, something must provide the caller's number, start time, status and duration in seconds, and save them with `saveCall()` in `backend/services/callIngestService.js`.

There are two ways to do this:

1. **Read the USB serial port (no firmware change).** Connect the ESP32 to an always-on computer running a small program that reads the serial messages, adds the computer's time and saves each call. Useful messages are:

   | Serial message | Meaning |
   | --- | --- |
   | `RING` | A call is coming in |
   | `+CLIP: "<number>",...` | Caller's number |
   | `CUSTOMER CALL ANSWERED.` | The IVR answered |
   | `CONFERENCE VERIFIED` | The caller was connected to a department |
   | `IVR READY FOR NEXT CUSTOMER` | The call is over |

   The firmware checks for active calls every 2 seconds and needs two empty checks, so the end time will be a few seconds late.

2. **Send calls over Wi-Fi (firmware change required).** The ESP32-C3 has Wi-Fi, but the sketch would need new code for Wi-Fi, network time, reading the number from `+CLIP:` and sending an HTTP request. The API would also need a `POST` route protected by a device key, and `HOST` must be changed so that the ESP32 can reach it.

**Decide first what "Missed" means.** The IVR answers automatically, so almost every call would count as Answered. You may prefer to count a call as Missed when no department picks up.

### What recordings need

Recordings need a way to capture the call audio, which the current setup does not have. Options to investigate:

- Extra hardware that captures the SIM800L audio output and saves it as a file.
- The SIM800L's own recording commands (`AT+CREC`). Support, storage space and quality depend on the module's firmware, so test this on your board first.
- A telephony provider that records calls on its side.

The finished file must be:

1. In a format that browsers play, such as WAV (PCM) or MP3. AMR files must be converted first.
2. Copied to the recordings folder.
3. Linked to its call with `attachRecording()` in `backend/services/callIngestService.js`.

Call recording usually has legal conditions, such as telling callers about it. Check the rules that apply to you before turning it on.

# IVR Management

A small MERN website for an ESP32-C3 + SIM800L IVR, with four pages: Dashboard, Call Logs, Call Recordings and Settings.

**Current status:** the updated IVR sketch sends each finished call over the SIM800L's mobile data. This has been tested with a simulated SIM800L, not yet with the real one. Call recording is not available, because the hardware does not record. See [Hardware integration](#hardware-integration).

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
| | `ADMIN_PASSWORD` | Password for the Settings page, at least 12 characters |
| | `DEVICE_API_KEY` | Optional device key, used until one is saved on the Settings page |
| `frontend/.env` | `VITE_API_URL` | Address of the API |
| | `VITE_IVR_TIMEZONE` | Same value as `IVR_TIMEZONE` |
| `device-bridge/.env` | `API_URL` | Address of the API that receives the calls |
| | `DEVICE_API_KEY` | The device key set on the Settings page or in the backend |
| | `SERIAL_PORT` | Optional; the device is normally found automatically |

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

> **Only the Settings page has a password.** Anyone who can reach the API can read phone numbers and listen to recordings. It therefore listens only on this computer by default. Add authentication and HTTPS before putting it on a network you do not fully trust.

## Test

```bash
cd backend && npm test
cd device-bridge && npm test
```

The backend tests use a separate database, `ivr_management_test`, which is **erased** on every run, and a temporary recordings folder. Set `TEST_MONGODB_URI` to use another server; the database name must end in `_test`.

## Structure

```text
├── backend/
│   ├── config/        MongoDB connection
│   ├── controllers/   Request handling for each module
│   ├── middleware/    Id validation, database check, error handling
│   ├── models/        CallLog and Recording
│   ├── routes/        API routes
│   ├── services/      callIngestService.js, for the device data
│   ├── tests/         API tests
│   ├── uploads/       Recording files (not in Git)
│   ├── utils/         Query validation and file paths
│   └── server.js
├── device-bridge/     Reads the IVR over USB and sends calls to the API
└── frontend/
    └── src/
        ├── assets/      Icons and images
        ├── components/  Reusable components
        ├── hooks/       useApi: loading, error and retry state
        ├── pages/       Dashboard, CallLogs, CallRecordings, Settings
        ├── services/    API addresses and requests
        ├── styles/
        └── utils/       Date, time and duration formatting
```

## API

The settings routes need the `X-Admin-Password` header (URI-encoded). All other `GET` routes are open. Errors are returned as `{ "error": "message" }`.

| Route | Returns |
| --- | --- |
| `GET /api/dashboard/stats` | Totals for calls, answered, missed and recordings |
| `GET /api/dashboard/recent-calls` | Latest calls (`limit`, default 5) |
| `GET /api/calls` | Call list |
| `POST /api/calls` | Saves a finished call; needs the `X-Device-Key` header |
| `GET /api/calls/:id` | One call |
| `GET /api/settings` | Device key status (never the key) and when the last call was saved |
| `PUT /api/settings/device-key` | Replaces the device key |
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

### Sending calls over the SIM800L

The sketch is kept outside this repository, because its `secrets.h` holds the device key. After each call it opens a mobile data connection and sends the call to `POST /api/calls`. The ESP32 does the encryption, because the SIM800L's own HTTPS is too old for modern servers.

1. In `secrets.h`, set `SIM_APN` for your SIM card, and `API_HOST` and `DEVICE_API_KEY`.
2. Upload the sketch, open the Serial Monitor and look for `CALL LOG:` messages.

Good to know:

- The SIM card needs 2G coverage and an active data pack.
- Calls are sent only while the line is free, about 5 seconds after a call. An incoming call interrupts the sending, and the unsent call is sent later. While data is moving, the network may not deliver an incoming call.
- Unsent calls (up to 30) are kept in memory and are lost if the power goes off.
- The device has no clock, so it sends `startedSecondsAgo` and the backend works out the time.
- The server's certificate is checked against `root_certificates.h`. If you move to another host, its certificate authority must be in that file.

### Alternative: sending calls over USB

Use this if mobile data is not available. Do not use both ways at once, or every call is saved twice. The ESP32 stays connected by USB to a computer that is always on. `device-bridge` reads what the sketch prints, adds the computer's time and sends each finished call to `POST /api/calls`.

1. Open **Settings** on the website, enter the admin password, and save a device key. Copy the two lines it shows into `device-bridge/.env`. Only a hash of the key is stored, so it cannot be shown again.
2. Close the Arduino Serial Monitor. Only one program can use the port.
3. Run:

```bash
cd device-bridge
npm install
npm run dry-run   # shows the calls, sends nothing
npm start         # sends the calls
```

Both ways use the same status rules:

| Status | Meaning |
| --- | --- |
| Answered | The caller was connected to a department |
| Missed | The call ended before that, for example during the greeting |
| Failed | A department picked up, but joining the calls was not confirmed |

Good to know:

- Duration (for both ways) runs from the moment the IVR answers until the caller is gone, so it includes the greeting. It can be off by a few seconds, because the sketch checks calls every 2 seconds.
- Without internet, calls wait in `device-bridge/data/pending` and are sent later.
- Calls are missed while the program is not running or the computer is asleep.
- Hidden numbers are saved as `Unknown`. A second caller who rings during a call is not saved.
- The program depends on the texts the sketch prints. If you change them, update `src/callTracker.js`.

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

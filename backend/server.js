import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { connectDB, disconnectDB } from './config/db.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { requireDatabase } from './middleware/requireDatabase.js';
import callLogRoutes from './routes/callLogRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import recordingRoutes from './routes/recordingRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';

const thisFile = fileURLToPath(import.meta.url);
dotenv.config({ path: fileURLToPath(new URL('.env', import.meta.url)), quiet: true });

export const app = express();

app.disable('x-powered-by');
// Browsers send origins without a trailing slash, so tolerate one in the setting.
const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);
app.use(cors({ origin: allowedOrigins }));

app.use('/api', requireDatabase);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/calls', callLogRoutes);
app.use('/api/recordings', recordingRoutes);
app.use('/api/settings', settingsRoutes);

app.use(notFound);
app.use(errorHandler);

async function start() {
  await connectDB();
  const host = process.env.HOST || '127.0.0.1';
  const port = Number(process.env.PORT) || 5001;

  const server = app.listen(port, host, (err) => {
    if (err) {
      console.error(`Could not start the API: ${err.message}`);
      process.exit(1);
    }
    console.log(`IVR API running at http://${host}:${port}/api`);
  });

  const stop = () => {
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    server.closeAllConnections();
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}

// Start only when run directly, so that tests can import the app.
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(thisFile)) {
  start().catch((err) => {
    console.error(`Could not start the API: ${err.message}`);
    process.exit(1);
  });
}

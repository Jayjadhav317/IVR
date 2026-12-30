import mongoose from 'mongoose';

export async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error('MONGODB_URI is not set. Copy .env.example to .env and set it.');
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
}

export function disconnectDB() {
  return mongoose.disconnect();
}

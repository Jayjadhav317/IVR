import mongoose from 'mongoose';

// These messages never include the connection string, because it holds the password.
mongoose.connection.on('disconnected', () => console.log('MongoDB disconnected'));
mongoose.connection.on('reconnected', () => console.log('MongoDB reconnected'));

export async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error('MONGODB_URI is not set. Copy .env.example to .env and set it.');
  }
  if (/<[^>]*>/.test(uri)) {
    throw new Error(
      'MONGODB_URI in .env still has a placeholder such as <db_username>. ' +
        'Replace it, including the < > signs, with your real value.',
    );
  }

  console.log('Connecting to MongoDB...');
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  } catch (err) {
    if (/auth/i.test(err.message)) {
      throw new Error('MongoDB rejected the username or password in MONGODB_URI (.env).', { cause: err });
    }
    throw err;
  }
  const { host, name } = mongoose.connection;
  console.log(`MongoDB connected: ${host} (database: ${name})`);
}

export function disconnectDB() {
  return mongoose.disconnect();
}

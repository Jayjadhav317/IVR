import mongoose from 'mongoose';

// The audio itself, kept apart from Recording so that lists stay fast. It is in the
// database because hosts such as Render erase the server's disk on every deploy.
const recordingAudioSchema = new mongoose.Schema(
  {
    _id: { type: mongoose.Schema.Types.ObjectId, required: true }, // same id as its Recording
    data: { type: Buffer, required: true },
  },
  { versionKey: false },
);

export default mongoose.model('RecordingAudio', recordingAudioSchema);

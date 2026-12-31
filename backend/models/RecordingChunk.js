import mongoose from 'mongoose';

const KEEP_SECONDS = 7 * 24 * 60 * 60;

// A part of a recording that the IVR is still uploading.
const recordingChunkSchema = new mongoose.Schema(
  {
    callLogId: { type: mongoose.Schema.Types.ObjectId, required: true },
    offset: { type: Number, required: true, min: 0 },
    data: { type: Buffer, required: true },
    createdAt: { type: Date, default: Date.now, expires: KEEP_SECONDS }, // drops abandoned uploads
  },
  { versionKey: false },
);

recordingChunkSchema.index({ callLogId: 1, offset: 1 }, { unique: true });

export default mongoose.model('RecordingChunk', recordingChunkSchema);

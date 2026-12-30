import mongoose from 'mongoose';

const recordingSchema = new mongoose.Schema(
  {
    callLogId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CallLog',
      required: true,
      unique: true, // one recording per call
    },
    callerNumber: { type: String, required: true, trim: true },
    fileName: { type: String, required: true, trim: true }, // name offered on download
    filePath: { type: String, required: true, trim: true }, // relative to the recordings folder
    mimeType: {
      type: String,
      required: true,
      match: [/^audio\/[\w.+-]+$/, 'mimeType must be an audio type'],
    },
    duration: { type: Number, required: true, min: 0 }, // seconds
    recordingDate: { type: Date, required: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

recordingSchema.index({ recordingDate: -1 });

// The server's file layout is not the browser's business.
recordingSchema.set('toJSON', {
  transform(_doc, json) {
    delete json.filePath;
    return json;
  },
});

export default mongoose.model('Recording', recordingSchema);

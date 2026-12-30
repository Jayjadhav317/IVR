import mongoose from 'mongoose';

export const CALL_STATUSES = ['Answered', 'Missed', 'Failed'];

const callLogSchema = new mongoose.Schema(
  {
    callerNumber: {
      type: String,
      required: true,
      trim: true,
      // "Unknown" is for callers who hide their number.
      match: [/^(\+?\d{3,15}|Unknown)$/, 'callerNumber must be 3 to 15 digits with an optional leading +, or "Unknown"'],
    },
    // Local wall-clock date and time of the call (see IVR_TIMEZONE). Stored as
    // strings so that filtering by day never shifts with the server's time zone.
    callDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    callTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/ },
    status: { type: String, required: true, enum: CALL_STATUSES },
    duration: { type: Number, required: true, min: 0, default: 0 }, // seconds
    recordingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Recording', default: null },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

callLogSchema.index({ callDate: -1, callTime: -1 });
callLogSchema.index({ status: 1, callDate: -1 });

callLogSchema.virtual('recordingAvailable').get(function recordingAvailable() {
  return Boolean(this.recordingId);
});
callLogSchema.set('toJSON', { virtuals: true, id: false });

export default mongoose.model('CallLog', callLogSchema);

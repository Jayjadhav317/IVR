import mongoose from 'mongoose';

const SETTING_ID = 'device';

// A single document. Only a hash of the key is kept, so neither the website nor
// a leaked database can reveal it. A plain hash is enough because keys are long.
const deviceSettingSchema = new mongoose.Schema(
  {
    _id: { type: String, default: SETTING_ID },
    keyHash: { type: String, required: true },
    keyHint: { type: String, required: true }, // last 4 characters
  },
  { timestamps: { createdAt: false, updatedAt: true }, versionKey: false },
);

deviceSettingSchema.statics.load = function load() {
  return this.findById(SETTING_ID);
};
deviceSettingSchema.statics.saveKey = function saveKey(keyHash, keyHint) {
  return this.findByIdAndUpdate(
    SETTING_ID,
    { keyHash, keyHint },
    { upsert: true, returnDocument: 'after', runValidators: true },
  );
};

export default mongoose.model('DeviceSetting', deviceSettingSchema);

const mongoose = require('mongoose');
const { STAGES } = require('../config/constants');

const candidateSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true },
    role: { type: String, default: '', trim: true },
    job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', default: null },
    stage: {
      type: String,
      enum: STAGES,
      default: 'Applied',
      required: true,
    },
    noticePeriodDays: { type: Number, default: 30, min: 0 },
    skills: { type: [String], default: [] },
    source: { type: String, default: 'manual', trim: true },
    notes: { type: String, default: '', trim: true },
    importBatch: { type: mongoose.Schema.Types.ObjectId, ref: 'ImportBatch', default: null },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Candidate', candidateSchema);

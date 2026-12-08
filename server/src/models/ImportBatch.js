const mongoose = require('mongoose');

const importBatchSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true, trim: true },
    totalRows: { type: Number, default: 0 },
    importedCount: { type: Number, default: 0 },
    updatedCount: { type: Number, default: 0 },
    droppedCount: { type: Number, default: 0 },
    candidateIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Candidate' }],
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

module.exports = mongoose.model('ImportBatch', importBatchSchema);

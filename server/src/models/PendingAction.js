const mongoose = require('mongoose');
const { ACTION_STATUSES, ROLES, STAGES } = require('../config/constants');

const pendingActionSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['stage_change'],
    default: 'stage_change',
    required: true,
  },
  candidate: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Candidate',
    required: true,
  },
  proposedChange: {
    stage: { type: String, enum: STAGES, required: true },
  },
  status: {
    type: String,
    enum: ACTION_STATUSES,
    default: 'pending',
  },
  requestedBy: {
    type: String,
    enum: ROLES,
    required: true,
  },
  createdAt: { type: Date, default: Date.now },
  resolvedAt: { type: Date, default: null },
});

module.exports = mongoose.model('PendingAction', pendingActionSchema);

const express = require('express');
const PendingAction = require('../models/PendingAction');
const Candidate = require('../models/Candidate');
const { requireRecruiter } = require('../middleware/role');

const router = express.Router();

// GET /api/actions
router.get('/', async (_req, res, next) => {
  try {
    const actions = await PendingAction.find({})
      .populate('candidate', 'name email stage')
      .sort({ createdAt: -1 })
      .limit(20);
    res.json(actions);
  } catch (err) {
    next(err);
  }
});

// POST /api/actions/:id/confirm
router.post('/:id/confirm', requireRecruiter, async (req, res, next) => {
  try {
    const action = await PendingAction.findById(req.params.id);
    if (!action) {
      return res.status(404).json({ error: 'Pending action not found' });
    }
    if (action.status !== 'pending') {
      return res.status(400).json({ error: `Action is already ${action.status}` });
    }

    const candidate = await Candidate.findByIdAndUpdate(
      action.candidate,
      { stage: action.proposedChange.stage },
      { new: true, runValidators: true }
    );

    if (!candidate) {
      return res.status(404).json({ error: 'Target candidate not found' });
    }

    action.status = 'confirmed';
    action.resolvedAt = new Date();
    await action.save();

    return res.json({ action, candidate });
  } catch (err) {
    return next(err);
  }
});

// POST /api/actions/:id/reject
router.post('/:id/reject', requireRecruiter, async (req, res, next) => {
  try {
    const action = await PendingAction.findById(req.params.id);
    if (!action) {
      return res.status(404).json({ error: 'Pending action not found' });
    }
    if (action.status !== 'pending') {
      return res.status(400).json({ error: `Action is already ${action.status}` });
    }

    action.status = 'rejected';
    action.resolvedAt = new Date();
    await action.save();

    return res.json({ action });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

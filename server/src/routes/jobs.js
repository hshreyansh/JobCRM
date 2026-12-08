const express = require('express');
const Job = require('../models/Job');
const { requireRecruiter } = require('../middleware/role');
const { JOB_STATUSES } = require('../config/constants');

const router = express.Router();

// GET /api/jobs
router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status && JOB_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }
    const jobs = await Job.find(filter).sort({ createdAt: -1 });
    res.json(jobs);
  } catch (err) {
    next(err);
  }
});

// GET /api/jobs/:id
router.get('/:id', async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }
    return res.json(job);
  } catch (err) {
    return next(err);
  }
});

// POST /api/jobs
router.post('/', requireRecruiter, async (req, res, next) => {
  try {
    const { title, department, location, status } = req.body;
    const job = await Job.create({ title, department, location, status });
    return res.status(201).json(job);
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/jobs/:id
router.patch('/:id', requireRecruiter, async (req, res, next) => {
  try {
    const allowed = ['title', 'department', 'location', 'status'];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }
    const job = await Job.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }
    return res.json(job);
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/jobs/:id
router.delete('/:id', requireRecruiter, async (req, res, next) => {
  try {
    const job = await Job.findByIdAndDelete(req.params.id);
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }
    return res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

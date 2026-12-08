const express = require('express');
const multer = require('multer');
const Candidate = require('../models/Candidate');
const ImportBatch = require('../models/ImportBatch');
const { cleanCandidatesCsv } = require('../services/csvCleaner');
const { requireRecruiter } = require('../middleware/role');
const { STAGES } = require('../config/constants');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

// GET /api/candidates
router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.stage && STAGES.includes(req.query.stage)) {
      filter.stage = req.query.stage;
    }
    if (req.query.job) {
      filter.job = req.query.job;
    }
    if (req.query.skill) {
      filter.skills = { $regex: req.query.skill, $options: 'i' };
    }
    if (req.query.maxNotice !== undefined && req.query.maxNotice !== '') {
      const maxNotice = Number(req.query.maxNotice);
      if (!Number.isNaN(maxNotice)) {
        filter.noticePeriodDays = { $lte: maxNotice };
      }
    }

    const candidates = await Candidate.find(filter)
      .populate('job', 'title department status')
      .sort({ updatedAt: -1 });
    res.json(candidates);
  } catch (err) {
    next(err);
  }
});

// GET /api/candidates/imports - List recent CSV import batches
router.get('/imports', async (_req, res, next) => {
  try {
    const batches = await ImportBatch.find({}).sort({ createdAt: -1 }).limit(10);
    res.json(batches);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/candidates/imports/:batchId - Delete all candidates from an import batch
router.delete('/imports/:batchId', requireRecruiter, async (req, res, next) => {
  try {
    const batch = await ImportBatch.findById(req.params.batchId);
    if (!batch) {
      return res.status(404).json({ error: 'Import batch not found' });
    }

    const result = await Candidate.deleteMany({
      $or: [{ importBatch: batch._id }, { _id: { $in: batch.candidateIds } }],
    });
    await ImportBatch.findByIdAndDelete(batch._id);

    return res.json({ deletedCount: result.deletedCount, batchId: req.params.batchId });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/candidates/all - Delete all candidates and import history
router.delete('/all', requireRecruiter, async (_req, res, next) => {
  try {
    const result = await Candidate.deleteMany({});
    await ImportBatch.deleteMany({});
    return res.json({ deletedCount: result.deletedCount });
  } catch (err) {
    return next(err);
  }
});

// GET /api/candidates/:id
router.get('/:id', async (req, res, next) => {
  try {
    const candidate = await Candidate.findById(req.params.id).populate('job', 'title department status');
    if (!candidate) {
      return res.status(404).json({ error: 'Candidate not found' });
    }
    return res.json(candidate);
  } catch (err) {
    return next(err);
  }
});

// POST /api/candidates
router.post('/', requireRecruiter, async (req, res, next) => {
  try {
    const { name, email, phone, role, job, stage, noticePeriodDays, skills, source, notes } = req.body;
    const candidate = await Candidate.create({
      name,
      email,
      phone,
      role,
      job: job || null,
      stage,
      noticePeriodDays,
      skills: Array.isArray(skills) ? skills : [],
      source,
      notes,
    });
    return res.status(201).json(candidate);
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/candidates/:id
router.patch('/:id', requireRecruiter, async (req, res, next) => {
  try {
    const allowed = ['name', 'email', 'phone', 'role', 'job', 'stage', 'noticePeriodDays', 'skills', 'source', 'notes'];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }
    if (updates.job === '') {
      updates.job = null;
    }

    const candidate = await Candidate.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).populate('job', 'title department status');

    if (!candidate) {
      return res.status(404).json({ error: 'Candidate not found' });
    }
    return res.json(candidate);
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/candidates/:id/stage
router.patch('/:id/stage', requireRecruiter, async (req, res, next) => {
  try {
    const { stage } = req.body;
    if (!STAGES.includes(stage)) {
      return res.status(400).json({
        error: `Invalid stage "${stage}". Allowed stages: ${STAGES.join(', ')}`,
      });
    }

    const candidate = await Candidate.findByIdAndUpdate(
      req.params.id,
      { stage },
      { new: true, runValidators: true }
    ).populate('job', 'title department status');

    if (!candidate) {
      return res.status(404).json({ error: 'Candidate not found' });
    }
    return res.json(candidate);
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/candidates/:id
router.delete('/:id', requireRecruiter, async (req, res, next) => {
  try {
    const candidate = await Candidate.findByIdAndDelete(req.params.id);
    if (!candidate) {
      return res.status(404).json({ error: 'Candidate not found' });
    }
    return res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    return next(err);
  }
});

// POST /api/candidates/import - Clean and import CSV candidates
router.post('/import', requireRecruiter, upload.single('file'), async (req, res, next) => {
  try {
    let csvText = '';
    if (req.file) {
      csvText = req.file.buffer.toString('utf-8');
    } else if (req.body && req.body.csvText) {
      csvText = req.body.csvText;
    } else {
      return res.status(400).json({ error: 'Provide a CSV file or csvText in request body' });
    }

    const { candidates, report, summary } = cleanCandidatesCsv(csvText);
    const filename = req.file?.originalname || req.body?.filename || 'pasted_csv.csv';

    const batch = await ImportBatch.create({
      filename,
      totalRows: summary.totalRows,
      droppedCount: summary.droppedCount,
    });

    let importedCount = 0;
    let updatedCount = 0;
    let candidateIds = [];

    if (candidates.length > 0) {
      const ops = candidates.map((item) => ({
        updateOne: {
          filter: { email: item.email },
          update: { $set: { ...item, importBatch: batch._id } },
          upsert: true,
        },
      }));

      const bulkRes = await Candidate.bulkWrite(ops, { ordered: false });
      importedCount = bulkRes.upsertedCount || 0;
      updatedCount = bulkRes.matchedCount || 0;

      const importedDocs = await Candidate.find({ importBatch: batch._id }, '_id').lean();
      candidateIds = importedDocs.map((d) => d._id);
    }

    batch.importedCount = importedCount;
    batch.updatedCount = updatedCount;
    batch.candidateIds = candidateIds;
    await batch.save();

    return res.status(200).json({
      batchId: batch._id,
      filename,
      summary: {
        ...summary,
        importedCount,
        updatedCount,
      },
      report,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

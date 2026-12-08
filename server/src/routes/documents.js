const express = require('express');
const multer = require('multer');
const Document = require('../models/Document');
const { chunkText } = require('../services/documentSearch');
const { requireRecruiter } = require('../middleware/role');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

// GET /api/documents
router.get('/', async (_req, res, next) => {
  try {
    const docs = await Document.find({}).sort({ createdAt: -1 });
    res.json(
      docs.map((d) => ({
        _id: d._id,
        name: d.name,
        chunkCount: d.chunks.length,
        createdAt: d.createdAt,
      }))
    );
  } catch (err) {
    next(err);
  }
});

// POST /api/documents - Upload a policy .txt file or JSON { name, content }
router.post('/', requireRecruiter, upload.single('file'), async (req, res, next) => {
  try {
    let name = req.body?.name;
    let content = req.body?.content;

    if (req.file) {
      name = name || req.file.originalname;
      content = req.file.buffer.toString('utf-8');
    }

    if (!name || !content || !content.trim()) {
      return res.status(400).json({ error: 'Provide a .txt file or { name, content }' });
    }

    const chunks = chunkText(content);
    await Document.deleteMany({ name });
    const doc = await Document.create({ name, chunks });

    return res.status(201).json({
      _id: doc._id,
      name: doc.name,
      chunkCount: doc.chunks.length,
      chunks: doc.chunks,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

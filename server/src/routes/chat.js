const express = require('express');
const { runAgent } = require('../services/agent/agentLoop');

const router = express.Router();

// POST /api/chat
router.post('/', async (req, res, next) => {
  try {
    const question = (req.body.question || req.body.message || '').trim();
    if (!question) {
      return res.status(400).json({ error: 'question is required' });
    }

    const result = await runAgent(question, req.userRole);
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

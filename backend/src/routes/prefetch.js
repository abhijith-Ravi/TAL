const express = require('express');
const { fetchAIDefinition } = require('../services/ai-dictionary');
const rateLimit = require('express-rate-limit');

const router = express.Router();

// Rate limit: 30 requests per minute per IP
const prefetchLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many prefetch requests, slow down.' },
});

/**
 * POST /api/prefetch
 * Batch pre-fetch definitions for multiple words.
 * Body: { words: string[], context: string, lang: string }
 * Returns: { results: { [word]: definition } }
 * Does NOT require auth — called by content script before login.
 */
router.post('/', prefetchLimiter, async (req, res, next) => {
  try {
    const { words, context = '', lang = 'english' } = req.body;

    if (!Array.isArray(words) || words.length === 0) {
      return res.status(400).json({ error: 'words must be a non-empty array' });
    }

    // Cap at 20 words per request
    const wordList = words
      .map(w => (typeof w === 'string' ? w.trim().toLowerCase() : ''))
      .filter(w => w.length >= 2 && w.length <= 60)
      .slice(0, 20);

    if (wordList.length === 0) {
      return res.status(400).json({ error: 'No valid words provided' });
    }

    // Fetch all in parallel — don't fail if some error
    const settled = await Promise.allSettled(
      wordList.map(word => fetchAIDefinition(word, context, lang))
    );

    const results = {};
    settled.forEach((result, idx) => {
      if (result.status === 'fulfilled') {
        results[wordList[idx]] = result.value;
      }
      // Silently skip failed words — they'll be fetched on click
    });

    res.json({ success: true, results, count: Object.keys(results).length });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

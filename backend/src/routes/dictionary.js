const express = require('express');
const { authenticate } = require('../middleware/auth');
const { fetchAIDefinition } = require('../services/ai-dictionary');
const { logSearch } = require('../services/dictionary');

const router = express.Router();

/**
 * GET /api/dictionary?word=hello&context=optional+sentence&lang=english
 * Returns context-aware AI word definition, explanation, synonyms, translation.
 */
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { word, context, lang } = req.query;

    if (!word || word.trim().length === 0) {
      return res.status(400).json({ error: 'word query parameter is required' });
    }

    if (word.trim().length > 100) {
      return res.status(400).json({ error: 'Word too long' });
    }

    const definition = await fetchAIDefinition(word.trim(), context || '', lang || 'english');

    // Log the search asynchronously (don't block response)
    logSearch(req.user.id, word.trim()).catch(console.error);

    res.json({
      success: true,
      data: {
        ...definition,
        contextSentence: context || null,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

const express = require('express');
const { authenticate } = require('../middleware/auth');
const { getWordsDueForRevision, markWordReviewed } = require('../services/revision');
const { awardXP } = require('../services/gamification');

const router = express.Router();

/**
 * GET /api/revision
 * Returns words due for spaced repetition review.
 */
router.get('/', authenticate, async (req, res, next) => {
  try {
    const words = await getWordsDueForRevision(req.user.id);
    res.json({ success: true, data: words, count: words.length });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/revision/:id
 * Mark a word as remembered or not after a flashcard review.
 * Body: { remembered: true | false }
 */
router.patch('/:id', authenticate, async (req, res, next) => {
  try {
    const { remembered } = req.body;

    if (typeof remembered !== 'boolean') {
      return res.status(400).json({ error: '"remembered" must be true or false' });
    }

    const updated = await markWordReviewed(req.params.id, req.user.id, remembered);

    // Award XP for reviewing
    const xpReason = remembered ? 'FLASHCARD_KNEW' : 'FLASHCARD_FORGOT';
    const { xpAwarded } = await awardXP(req.user.id, xpReason);

    res.json({ success: true, data: updated, gamification: { xpEarned: xpAwarded } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

const express = require('express');
const { authenticate } = require('../middleware/auth');
const prisma = require('../lib/prisma');
const { awardXP, checkAchievements, updateDailyProgress } = require('../services/gamification');

const router = express.Router();

/**
 * POST /api/words
 * Save a word to the user's vocabulary list.
 */
router.post('/', authenticate, async (req, res, next) => {
  try {
    const {
      word,
      meaning,
      pronunciation,
      partOfSpeech,
      exampleSentence,
      contextSentence,
      contextExplanation,
      translation,
      difficultyLevel,
      sourceUrl,
    } = req.body;

    if (!word || !meaning) {
      return res.status(400).json({ error: 'word and meaning are required' });
    }

    const isNewWord = !(await prisma.savedWord.findUnique({
      where: { userId_word: { userId: req.user.id, word: word.toLowerCase().trim() } },
    }));

    const saved = await prisma.savedWord.upsert({
      where: {
        userId_word: { userId: req.user.id, word: word.toLowerCase().trim() },
      },
      update: {
        meaning,
        pronunciation,
        partOfSpeech,
        exampleSentence,
        contextSentence,
        contextExplanation,
        translation,
        difficultyLevel,
        sourceUrl,
      },
      create: {
        userId: req.user.id,
        word: word.toLowerCase().trim(),
        meaning,
        pronunciation,
        partOfSpeech,
        exampleSentence,
        contextSentence,
        contextExplanation,
        translation,
        difficultyLevel,
        sourceUrl,
        nextReviewAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    // Gamification — only fire for truly new words
    let xpEarned = 0;
    let newAchievements = [];
    let dailyProgress = null;
    if (isNewWord) {
      const [xpResult, achievements, progress] = await Promise.all([
        awardXP(req.user.id, 'SAVE_WORD'),
        checkAchievements(req.user.id),
        updateDailyProgress(req.user.id),
      ]);
      xpEarned = xpResult.xpAwarded;
      newAchievements = achievements;
      dailyProgress = progress;
    }

    res.status(201).json({
      success: true,
      data: saved,
      gamification: { xpEarned, newAchievements, dailyProgress },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/words
 * Fetch all saved words for the authenticated user.
 */
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search = '' } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const where = {
      userId: req.user.id,
      ...(search && {
        word: { contains: search.toLowerCase(), mode: 'insensitive' },
      }),
    };

    const [words, total] = await Promise.all([
      prisma.savedWord.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: parseInt(limit),
      }),
      prisma.savedWord.count({ where }),
    ]);

    res.json({
      success: true,
      data: words,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/words/:id
 * Remove a saved word.
 */
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    await prisma.savedWord.deleteMany({
      where: { id: req.params.id, userId: req.user.id },
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

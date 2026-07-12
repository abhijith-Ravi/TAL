const express = require('express');
const { authenticate } = require('../middleware/auth');
const { getStats, getLeaderboard, checkAchievements } = require('../services/gamification');
const prisma = require('../lib/prisma');

const router = express.Router();

/**
 * GET /api/gamification/stats
 * Returns full gamification state: XP, level, streak, daily goal, achievements.
 */
router.get('/stats', authenticate, async (req, res, next) => {
  try {
    const stats = await getStats(req.user.id);
    res.json({ success: true, data: stats });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/gamification/leaderboard
 * Returns top-10 users by XP in the last 7 days.
 */
router.get('/leaderboard', authenticate, async (req, res, next) => {
  try {
    const board = await getLeaderboard();
    res.json({ success: true, data: board });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/gamification/achievements
 * Returns all achievements (earned + unearned) for the user.
 */
router.get('/achievements', authenticate, async (req, res, next) => {
  try {
    const stats = await getStats(req.user.id);
    res.json({ success: true, data: stats.achievements });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/gamification/streak-freeze
 * Spends one streak freeze to protect today's streak.
 */
router.post('/streak-freeze', authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { streakFreezes: true },
    });

    if (!user || user.streakFreezes < 1) {
      return res.status(400).json({ error: 'No streak freezes available' });
    }

    await prisma.user.update({
      where: { id: req.user.id },
      data: { streakFreezes: { decrement: 1 } },
    });

    res.json({ success: true, message: 'Streak freeze used! Your streak is protected for today.' });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/gamification/daily-goal
 * Update user's daily word goal.
 * Body: { goal: 3 | 5 | 10 }
 */
router.patch('/daily-goal', authenticate, async (req, res, next) => {
  try {
    const { goal } = req.body;
    const validGoals = [3, 5, 10];
    if (!validGoals.includes(parseInt(goal))) {
      return res.status(400).json({ error: 'Goal must be 3, 5, or 10' });
    }

    await prisma.user.update({
      where: { id: req.user.id },
      data: { dailyGoal: parseInt(goal) },
    });

    res.json({ success: true, dailyGoal: parseInt(goal) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

const express = require('express');
const { authenticate } = require('../middleware/auth');
const prisma = require('../lib/prisma');

const router = express.Router();

/**
 * POST /api/auth/sync
 * Called on login — creates or updates user profile in our DB.
 */
router.post('/sync', authenticate, async (req, res, next) => {
  try {
    const { name, profileImage } = req.body;

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        name: name || req.user.name,
        profileImage: profileImage || req.user.profileImage,
        lastActiveAt: new Date(),
      },
    });

    // Update streak
    const lastActive = req.user.lastActiveAt;
    const today = new Date();
    const diff = lastActive
      ? Math.floor((today - new Date(lastActive)) / (1000 * 60 * 60 * 24))
      : null;

    let streakCount = user.streakCount;
    if (diff === 1) streakCount += 1;
    else if (diff !== 0) streakCount = 1; // reset streak if missed a day

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { streakCount },
    });

    res.json({ user: updatedUser });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auth/me
 * Returns the current authenticated user's profile.
 */
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: {
        _count: {
          select: { savedWords: true, searchHistory: true },
        },
      },
    });
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

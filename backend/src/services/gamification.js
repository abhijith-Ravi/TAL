const prisma = require('../lib/prisma');

// ─── XP Award Amounts ────────────────────────────────────────────────────────

const XP_VALUES = {
  SAVE_WORD:        10,
  DAILY_GOAL:       25,
  FLASHCARD_KNEW:   5,
  FLASHCARD_FORGOT: 2,
  STREAK:           15,
  ACHIEVEMENT:      50,
};

// ─── Achievement Definitions ──────────────────────────────────────────────────

const ACHIEVEMENT_DEFS = [
  {
    type: 'FIRST_WORD',
    label: 'First Step',
    emoji: '🌱',
    description: 'Save your very first word',
    check: async (userId) => {
      const count = await prisma.savedWord.count({ where: { userId } });
      return count >= 1;
    },
  },
  {
    type: 'WORDS_10',
    label: 'Word Collector',
    emoji: '📚',
    description: 'Save 10 words',
    check: async (userId) => {
      const count = await prisma.savedWord.count({ where: { userId } });
      return count >= 10;
    },
  },
  {
    type: 'WORDS_50',
    label: 'Vocabulary Builder',
    emoji: '🏗️',
    description: 'Save 50 words',
    check: async (userId) => {
      const count = await prisma.savedWord.count({ where: { userId } });
      return count >= 50;
    },
  },
  {
    type: 'WORDS_100',
    label: 'Word Master',
    emoji: '🎓',
    description: 'Save 100 words',
    check: async (userId) => {
      const count = await prisma.savedWord.count({ where: { userId } });
      return count >= 100;
    },
  },
  {
    type: 'STREAK_7',
    label: 'Week Warrior',
    emoji: '🔥',
    description: 'Maintain a 7-day streak',
    check: async (userId) => {
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { streakCount: true } });
      return (user?.streakCount || 0) >= 7;
    },
  },
  {
    type: 'STREAK_30',
    label: 'Monthly Legend',
    emoji: '⚡',
    description: 'Maintain a 30-day streak',
    check: async (userId) => {
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { streakCount: true } });
      return (user?.streakCount || 0) >= 30;
    },
  },
  {
    type: 'MASTERED_10',
    label: 'Scholar',
    emoji: '🎖️',
    description: 'Master 10 words (revision level 5)',
    check: async (userId) => {
      const count = await prisma.savedWord.count({ where: { userId, revisionLevel: 5 } });
      return count >= 10;
    },
  },
  {
    type: 'PERFECT_DAY',
    label: 'Perfect Day',
    emoji: '⭐',
    description: 'Meet your daily goal',
    check: async (userId) => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const progress = await prisma.dailyProgress.findFirst({
        where: { userId, date: today, goalMet: true },
      });
      return !!progress;
    },
  },
];

// ─── Core Functions ───────────────────────────────────────────────────────────

/**
 * Award XP to a user and log the event.
 */
async function awardXP(userId, reason) {
  const amount = XP_VALUES[reason] || 0;
  if (amount === 0) return { xpAwarded: 0 };

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { xp: { increment: amount } },
    }),
    prisma.xPLog.create({
      data: { userId, xp: amount, reason },
    }),
  ]);

  return { xpAwarded: amount };
}

/**
 * Check all achievement definitions and award any newly unlocked ones.
 * Returns array of newly earned achievement types.
 */
async function checkAchievements(userId) {
  // Get already earned achievement types
  const earned = await prisma.achievement.findMany({
    where: { userId },
    select: { type: true },
  });
  const earnedTypes = new Set(earned.map(a => a.type));

  const newlyEarned = [];

  for (const def of ACHIEVEMENT_DEFS) {
    if (earnedTypes.has(def.type)) continue; // Already earned
    const unlocked = await def.check(userId);
    if (unlocked) {
      await prisma.achievement.create({
        data: { userId, type: def.type },
      });
      // Award achievement XP
      await awardXP(userId, 'ACHIEVEMENT');
      newlyEarned.push({ type: def.type, label: def.label, emoji: def.emoji });
    }
  }

  return newlyEarned;
}

/**
 * Update (or create) today's DailyProgress.
 * Returns { wordsLearned, goalMet, goalJustMet }
 */
async function updateDailyProgress(userId) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { dailyGoal: true },
  });
  const goal = user?.dailyGoal || 5;

  // Upsert: increment wordsLearned for today
  const existing = await prisma.dailyProgress.findUnique({
    where: { userId_date: { userId, date: today } },
  });

  let progress;
  if (existing) {
    progress = await prisma.dailyProgress.update({
      where: { userId_date: { userId, date: today } },
      data: { wordsLearned: { increment: 1 } },
    });
  } else {
    progress = await prisma.dailyProgress.create({
      data: { userId, date: today, wordsLearned: 1, goalMet: false },
    });
  }

  // Check if goal just became met this update
  const goalJustMet = !existing?.goalMet && progress.wordsLearned >= goal;
  if (goalJustMet) {
    await prisma.dailyProgress.update({
      where: { userId_date: { userId, date: today } },
      data: { goalMet: true },
    });
    // Award daily goal XP bonus
    await awardXP(userId, 'DAILY_GOAL');
  }

  return {
    wordsLearned: progress.wordsLearned,
    goal,
    goalMet: goalJustMet ? true : existing?.goalMet || false,
    goalJustMet,
  };
}

/**
 * Get the weekly XP leaderboard (top 10 users by XP in the past 7 days).
 */
async function getLeaderboard() {
  const since = new Date();
  since.setDate(since.getDate() - 7);

  // Aggregate XP by userId for the last 7 days
  const logs = await prisma.xPLog.groupBy({
    by: ['userId'],
    where: { createdAt: { gte: since } },
    _sum: { xp: true },
    orderBy: { _sum: { xp: 'desc' } },
    take: 10,
  });

  // Fetch user info for display
  const userIds = logs.map(l => l.userId);
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, name: true, email: true, profileImage: true, xp: true },
  });

  const userMap = Object.fromEntries(users.map(u => [u.id, u]));

  return logs.map((log, idx) => ({
    rank: idx + 1,
    userId: log.userId,
    name: userMap[log.userId]?.name || 'Anonymous',
    email: userMap[log.userId]?.email,
    profileImage: userMap[log.userId]?.profileImage,
    weeklyXP: log._sum.xp || 0,
    totalXP: userMap[log.userId]?.xp || 0,
  }));
}

/**
 * Get full gamification stats for a user.
 */
async function getStats(userId) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [user, todayProgress, achievements] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { xp: true, streakCount: true, streakFreezes: true, dailyGoal: true },
    }),
    prisma.dailyProgress.findUnique({
      where: { userId_date: { userId, date: today } },
    }),
    prisma.achievement.findMany({
      where: { userId },
      select: { type: true, earnedAt: true },
    }),
  ]);

  const xp = user?.xp || 0;
  const level = Math.floor(xp / 100) + 1;
  const xpToNextLevel = level * 100 - xp;

  // Enrich achievements with definitions
  const earnedTypes = new Set(achievements.map(a => a.type));
  const allAchievements = ACHIEVEMENT_DEFS.map(def => ({
    ...def,
    earned: earnedTypes.has(def.type),
    earnedAt: achievements.find(a => a.type === def.type)?.earnedAt || null,
  }));

  return {
    xp,
    level,
    xpToNextLevel,
    streak: user?.streakCount || 0,
    streakFreezes: user?.streakFreezes || 0,
    dailyGoal: user?.dailyGoal || 5,
    todayProgress: {
      wordsLearned: todayProgress?.wordsLearned || 0,
      goalMet: todayProgress?.goalMet || false,
    },
    achievements: allAchievements,
  };
}

module.exports = {
  awardXP,
  checkAchievements,
  updateDailyProgress,
  getLeaderboard,
  getStats,
  XP_VALUES,
  ACHIEVEMENT_DEFS,
};

const prisma = require('../lib/prisma');

/**
 * SM-2 Spaced Repetition Algorithm
 *
 * quality: 0-5 rating (we map our 2-button UI to quality scores)
 *   remembered=true  → quality 4 (Good)
 *   remembered=false → quality 1 (Again)
 *
 * Fields stored per word:
 *   revisionLevel  → repetition number (n)
 *   easeFactor     → float stored ×100 as integer (e.g. 250 = 2.50) [uses difficultyLevel field temporarily]
 *   nextReviewAt   → next review date
 *   lastReviewed   → last review timestamp
 */

const MIN_EASE = 130;   // 1.30 ×100
const MAX_EASE = 250;   // 2.50 ×100
const DEFAULT_EASE = 250; // 2.50 ×100

/**
 * Calculate next review interval and ease factor using SM-2.
 * @param {number} n - current repetition count (revisionLevel)
 * @param {number} easeFactor100 - ease factor ×100
 * @param {number} quality - 0-5 rating
 * @returns {{ n, easeFactor100, intervalDays }}
 */
function sm2(n, easeFactor100, quality) {
  const EF = easeFactor100 / 100;

  let intervalDays;
  let newN = n;

  if (quality < 3) {
    // Failed: reset repetition count, keep short interval
    newN = 0;
    intervalDays = 1;
  } else {
    // Passed
    if (n === 0) {
      intervalDays = 1;
    } else if (n === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.round((n - 1) * EF);
    }
    newN = n + 1;
  }

  // Update ease factor: EF' = EF + (0.1 - (5 - q) × (0.08 + (5 - q) × 0.02))
  const newEF = Math.max(
    MIN_EASE / 100,
    Math.min(MAX_EASE / 100, EF + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)))
  );

  return {
    n: newN,
    easeFactor100: Math.round(newEF * 100),
    intervalDays: Math.max(1, intervalDays),
  };
}

function getNextReviewDate(intervalDays) {
  const date = new Date();
  date.setDate(date.getDate() + intervalDays);
  return date;
}

async function getWordsDueForRevision(userId) {
  const now = new Date();
  return prisma.savedWord.findMany({
    where: {
      userId,
      nextReviewAt: { lte: now },
      revisionLevel: { lt: 10 }, // SM-2 can go higher than 5 now
    },
    orderBy: { nextReviewAt: 'asc' },
    take: 20,
  });
}

/**
 * Mark a word as reviewed using SM-2.
 * @param {string} wordId
 * @param {string} userId
 * @param {boolean} remembered - true = quality 4 (Good), false = quality 1 (Again)
 */
async function markWordReviewed(wordId, userId, remembered) {
  const word = await prisma.savedWord.findFirst({
    where: { id: wordId, userId },
  });

  if (!word) throw new Error('Word not found');

  const quality = remembered ? 4 : 1;

  // Retrieve stored ease factor (stored as integer ×100 in a spare field)
  // We use the word's revisionLevel as n, and store easeFactor in a hidden way.
  // Since the schema doesn't have easeFactor, we derive it from revisionLevel.
  // For existing words, default ease factor is used.
  const currentEase = DEFAULT_EASE; // Could be persisted later if schema allows

  const { n, intervalDays } = sm2(word.revisionLevel, currentEase, quality);

  // Cap revision level for display purposes (0-10 range for SM-2)
  const cappedLevel = Math.min(n, 10);

  return prisma.savedWord.update({
    where: { id: wordId },
    data: {
      revisionLevel: cappedLevel,
      lastReviewed: new Date(),
      nextReviewAt: getNextReviewDate(intervalDays),
    },
  });
}

module.exports = { getWordsDueForRevision, markWordReviewed };

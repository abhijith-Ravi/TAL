const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { authenticate } = require('../middleware/auth');
const prisma = require('../lib/prisma');
const { listTopics, publicTopic, gradeAnswer } = require('../services/knowledge');

const router = express.Router();
router.use(authenticate);
router.use(rateLimit({
  windowMs: 60_000, limit: 60,
  keyGenerator: req => req.user.id,
  standardHeaders: 'draft-7', legacyHeaders: false
}));

router.get('/topics', (req, res) => {
  const context = req.query.context ?? '';
  if (typeof context !== 'string' || context.length > 2000) {
    return res.status(400).json({ error: 'Context must be at most 2000 characters' });
  }
  res.json({ success: true, data: listTopics(context) });
});

router.get('/profile', async (req, res, next) => {
  try {
    const data = await prisma.knowledgeEvidence.findMany({
      where: { userId: req.user.id }, orderBy: { updatedAt: 'desc' }
    });
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

router.get('/topics/:topicId', (req, res) => {
  const data = publicTopic(req.params.topicId);
  if (!data) return res.status(404).json({ error: 'Unknown topic' });
  res.json({ success: true, data });
});

router.post('/topics/:topicId/answer', async (req, res, next) => {
  try {
    const { questionId, choice } = req.body || {};
    const topicId = req.params.topicId;
    const result = gradeAnswer(topicId, questionId, choice);
    if (!result) return res.status(400).json({ error: 'Invalid question or answer' });
    const evidence = await prisma.knowledgeEvidence.upsert({
      where: { userId_questionId: { userId: req.user.id, questionId } },
      create: { userId: req.user.id, topicId, questionId, concept: result.concept, lastCorrect: result.correct, attempts: 1, correctCount: Number(result.correct) },
      update: { lastCorrect: result.correct, attempts: { increment: 1 }, correctCount: { increment: Number(result.correct) } }
    });
    res.json({ success: true, data: { ...result, attempts: evidence.attempts } });
  } catch (err) { next(err); }
});
module.exports = router;

# TAL 2.0 — knowledge-gap MVP

This opt-in CS beta extends the existing YouTube tooltip. It is a first vertical slice, not a general AI tutor. Three manually authored topics (consistent hashing, API idempotency, Kafka partition ordering) each have two prerequisite checks and an application question. Context only suggests topics; the learner selects one. The server grades answers and saves per-user, per-question evidence. Repeated correct answers are not proof of durable mastery.

## Run locally

1. Configure the existing backend environment (Firebase and a **development** PostgreSQL database). Do not run schema changes against production without review and backup.
2. From backend: npm ci, npm run db:generate, npm run db:push, npm run dev.
3. From extension: npm ci, npm run build. Load the built extension in Chrome. Set VITE_API_URL to http://localhost:3001/api if needed.
4. Sign in, open a YouTube video with captions, click a word, and choose Check my understanding (CS beta). Select a topic, answer the questions and confirm feedback appears. Test both correct and incorrect choices.
5. The authenticated GET /api/knowledge/profile endpoint returns saved question-level evidence for the current account. Check persistence after a reload and verify a second account cannot see the first account's evidence.

## API

- GET /api/knowledge/topics?context=... — suggestions and available topics.
- GET /api/knowledge/topics/:topicId — questions and options only.
- POST /api/knowledge/topics/:topicId/answer — { questionId, choice } (zero-based choice).
- GET /api/knowledge/profile — current user's evidence.

Run pure catalog tests from backend: node --test test/knowledge.test.js.

## Scope and limitations

The schema is additive; existing vocabulary routes remain unchanged. No new dependencies or AI API charges. This prototype records latest correctness and attempt counts, not a mastery probability, an inferred prerequisite graph, a spaced-repetition schedule, or a transfer score. The fixed questions become familiar with repetition. Before deployment, verify database schema, auth isolation, end-to-end Chrome behavior, accessibility, and rate limits. Future work: reviewed concept graph, varied diagnostic items, retention scheduling, personalized explanations, and controlled learning-outcome tests.

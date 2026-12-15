const config = require('./config');
const express = require('express');
const cors = require('cors');

const dictionaryRoutes = require('./routes/dictionary');
const wordsRoutes = require('./routes/words');
const revisionRoutes = require('./routes/revision');
const authRoutes = require('./routes/auth');
const prefetchRoutes = require('./routes/prefetch');
const gamificationRoutes = require('./routes/gamification');
const knowledgeRoutes = require('./routes/knowledge');

const app = express();
const PORT = config.port;

// Middleware
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, etc.)
    if (!origin) return callback(null, true);
    // Allow Chrome extensions (origin starts with chrome-extension://)
    if (origin.startsWith('chrome-extension://')) return callback(null, true);
    // Allow configured origins
    if (config.corsOrigins.includes(origin)) return callback(null, true);
    // In development, allow everything
    if (config.nodeEnv === 'development') return callback(null, true);
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/dictionary', dictionaryRoutes);
app.use('/api/words', wordsRoutes);
app.use('/api/revision', revisionRoutes);
app.use('/api/prefetch', prefetchRoutes);
app.use('/api/gamification', gamificationRoutes);
app.use('/api/knowledge', knowledgeRoutes);

// Global error handler
app.use((err, req, res, next) => {
  console.error('[ERROR]', err.message);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
});

app.listen(PORT, () => {
  console.log(`✅ Tap & Learn backend running on http://localhost:${PORT}`);
});

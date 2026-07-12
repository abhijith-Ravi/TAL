/**
 * Centralized configuration for the Tap & Learn backend.
 * All environment-dependent values live here — no more hardcoded URLs.
 */
require('dotenv').config();

const config = {
  // Server
  port: parseInt(process.env.PORT, 10) || 3001,
  nodeEnv: process.env.NODE_ENV || 'development',

  // Database
  databaseUrl: process.env.DATABASE_URL,

  // Firebase Admin SDK
  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
  },

  // Dictionary API (free fallback)
  dictionaryApiUrl:
    process.env.DICTIONARY_API_URL ||
    'https://api.dictionaryapi.dev/api/v2/entries/en',

  // AI — Gemini (Phase 2, free tier)
  geminiApiKey: process.env.GEMINI_API_KEY || null,

  // CORS — allowed origins
  corsOrigins: process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',')
    : [
        'chrome-extension://*',       // Chrome extensions
        'http://localhost:5173',       // Vite dev server
        'http://localhost:3001',       // Backend itself
      ],

  // Frontend URL (for generating links, etc.)
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
};

module.exports = config;

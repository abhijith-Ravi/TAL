/**
 * Shared configuration for the Tap & Learn extension.
 * 
 * In development: uses localhost:3001
 * In production: uses the deployed Render URL
 * 
 * The VITE_API_URL environment variable is baked in at build time by Vite.
 */

// Firebase client config (these are safe to be public — Firebase client SDKs
// are designed this way. Security is enforced by Firebase Security Rules,
// NOT by hiding these keys.)
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBUJh6y8k5EqKQd0krpoaMeW5shaUNfHMc",
  authDomain: "tap-and-learn-d1c46.firebaseapp.com",
  projectId: "tap-and-learn-d1c46",
  storageBucket: "tap-and-learn-d1c46.firebasestorage.app",
  messagingSenderId: "396348203029",
  appId: "1:396348203029:web:8ce32c303b80bbe2d8ee1c",
  measurementId: "G-G9VS7BGY0Y",
};

// Backend API URL — defaults to localhost in development
export const API_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ||
  'http://localhost:3001/api';

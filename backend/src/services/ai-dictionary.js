const axios = require('axios');
const crypto = require('crypto');
const prisma = require('../lib/prisma');
const NodeCache = require('node-cache');
const config = require('../config');
const { fetchWordDefinition } = require('./dictionary');

// In-memory cache: 24 hours TTL for AI definitions
const memCache = new NodeCache({ stdTTL: 86400 });

/**
 * Utility to calculate content hash for cache keys
 */
function getContextHash(word, context = '', targetLang = 'english') {
  const normalizedWord = word.toLowerCase().trim();
  const normalizedContext = context.toLowerCase().trim();
  const normalizedLang = targetLang.toLowerCase().trim();
  return crypto
    .createHash('md5')
    .update(`${normalizedWord}:${normalizedContext}:${normalizedLang}`)
    .digest('hex');
}

/**
 * Fetches context-aware definition using Gemini 2.0 Flash
 */
async function fetchAIDefinition(word, context = '', targetLang = 'english') {
  const normalizedWord = word.toLowerCase().trim();
  const normalizedContext = context.trim();
  const normalizedLang = targetLang.toLowerCase().trim();

  // 1. Calculate Cache Key
  const contextHash = getContextHash(normalizedWord, normalizedContext, normalizedLang);

  // 2. Memory cache check
  const cached = memCache.get(contextHash);
  if (cached) {
    console.log(`[AI Cache HIT - Memory] ${normalizedWord}`);
    return cached;
  }

  // 3. Database cache check
  const dbCached = await prisma.aIDictionaryCache.findUnique({
    where: { contextHash },
  });
  if (dbCached) {
    console.log(`[AI Cache HIT - DB] ${normalizedWord}`);
    memCache.set(contextHash, dbCached);
    return dbCached;
  }

  // 4. If no Gemini API Key is configured, fall back to standard dictionary definition
  if (!config.geminiApiKey) {
    console.log(`[AI WARNING] Gemini API key not found. Falling back to static dictionary.`);
    const fallback = await fetchWordDefinition(normalizedWord);
    return {
      word: fallback.word,
      definition: fallback.definition,
      contextExplanation: "Gemini API key is not configured. Showing generic dictionary definition.",
      pronunciation: fallback.pronunciation,
      partOfSpeech: fallback.partOfSpeech,
      exampleSentence: fallback.examples?.[0] || null,
      synonyms: fallback.synonyms || [],
      translation: null,
      difficultyLevel: "Intermediate",
    };
  }

  // 5. Query Gemini 2.0 Flash
  console.log(`[AI Cache MISS] Fetching "${normalizedWord}" via Gemini 2.0 Flash`);
  try {
    const systemPrompt = `You are a vocabulary assistant for language learners watching videos.
Given a word, its subtitle sentence context, and a target translation language, return a JSON object with context-aware information.
Your response must be valid JSON only. Do not wrap it in markdown blocks or include extra commentary.
The schema MUST be exactly:
{
  "word": "the word",
  "definition": "definition of the word specifically within this context",
  "contextExplanation": "a short 1-2 sentence explanation of why this meaning fits the subtitle context, contrasting it with other possible meanings of the word if applicable",
  "partOfSpeech": "noun/verb/adjective etc.",
  "pronunciation": "IPA pronunciation format",
  "exampleSentence": "another example sentence demonstrating this exact meaning",
  "synonyms": ["synonym1", "synonym2"],
  "translation": "translation of the word to the target translation language",
  "difficultyLevel": "Beginner/Intermediate/Advanced"
}`;

    const userPrompt = `Word: "${normalizedWord}"
Context sentence: "${normalizedContext}"
Target translation language: "${normalizedLang}"`;

    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${config.geminiApiKey}`,
      {
        contents: [
          {
            parts: [
              {
                text: `${systemPrompt}\n\n${userPrompt}`
              }
            ]
          }
        ],
        generationConfig: {
          responseMimeType: "application/json"
        }
      },
      {
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 10000, // 10s timeout
      }
    );

    // Extract text from Gemini response structure
    const contentText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!contentText) {
      throw new Error("Invalid response format from Gemini API");
    }

    const aiData = JSON.parse(contentText.trim());

    // Create normalized record
    const result = {
      word: normalizedWord,
      contextHash,
      definition: aiData.definition || 'No definition found.',
      contextExplanation: aiData.contextExplanation || null,
      pronunciation: aiData.pronunciation || null,
      partOfSpeech: aiData.partOfSpeech || null,
      exampleSentence: aiData.exampleSentence || null,
      synonyms: aiData.synonyms || [],
      translation: aiData.translation || null,
      difficultyLevel: aiData.difficultyLevel || 'Intermediate',
    };

    // Save to Database Cache asynchronously
    prisma.aIDictionaryCache.create({
      data: result,
    }).catch(err => {
      console.error("[AI Cache Save Error]", err.message);
    });

    // Save to memory cache
    memCache.set(contextHash, result);

    return result;
  } catch (err) {
    console.error(`[AI Error] Failed to fetch definition from Gemini:`, err.message);
    if (err.response?.data) {
      console.error(`[AI Response Error Details]:`, JSON.stringify(err.response.data, null, 2));
    }
    // Fall back to standard dictionary definition
    const fallback = await fetchWordDefinition(normalizedWord);
    return {
      word: fallback.word,
      definition: fallback.definition,
      contextExplanation: "Failed to load AI definition. Showing generic dictionary definition.",
      pronunciation: fallback.pronunciation,
      partOfSpeech: fallback.partOfSpeech,
      exampleSentence: fallback.examples?.[0] || null,
      synonyms: fallback.synonyms || [],
      translation: null,
      difficultyLevel: "Intermediate",
    };
  }
}

module.exports = { fetchAIDefinition };

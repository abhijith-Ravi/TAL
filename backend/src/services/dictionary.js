const axios = require('axios');
const prisma = require('../lib/prisma');
const NodeCache = require('node-cache');
const config = require('../config');

// In-memory cache: 24 hours TTL
const memCache = new NodeCache({ stdTTL: 86400 });

/**
 * Fetches word definition from:
 * 1. Memory cache (fastest)
 * 2. PostgreSQL DictionaryCache table (fast, persisted)
 * 3. Free Dictionary API (fallback)
 */
async function fetchWordDefinition(word) {
  const normalizedWord = word.toLowerCase().trim();

  // 1. Memory cache hit
  const cached = memCache.get(normalizedWord);
  if (cached) {
    console.log(`[Cache HIT - Memory] ${normalizedWord}`);
    return cached;
  }

  // 2. DB cache hit
  const dbCached = await prisma.dictionaryCache.findUnique({
    where: { word: normalizedWord },
  });

  if (dbCached) {
    console.log(`[Cache HIT - DB] ${normalizedWord}`);
    memCache.set(normalizedWord, dbCached);
    return dbCached;
  }

  // 3. Fetch from Free Dictionary API
  console.log(`[Cache MISS] Fetching ${normalizedWord} from API`);
  const response = await axios.get(
    `${config.dictionaryApiUrl}/${encodeURIComponent(normalizedWord)}`
  );

  const apiData = response.data[0];
  const firstMeaning = apiData.meanings?.[0];
  const firstDef = firstMeaning?.definitions?.[0];

  const result = {
    word: normalizedWord,
    definition: firstDef?.definition || 'No definition found.',
    pronunciation: apiData.phonetic || apiData.phonetics?.find(p => p.text)?.text || null,
    partOfSpeech: firstMeaning?.partOfSpeech || null,
    examples: apiData.meanings?.flatMap(m =>
      m.definitions.map(d => d.example).filter(Boolean)
    ).slice(0, 3) || [],
    synonyms: firstMeaning?.synonyms?.slice(0, 6) || [],
    cachedAt: new Date(),
  };

  // Save to DB cache
  await prisma.dictionaryCache.upsert({
    where: { word: normalizedWord },
    update: result,
    create: result,
  });

  memCache.set(normalizedWord, result);
  return result;
}

/**
 * Logs a search to the user's SearchHistory
 */
async function logSearch(userId, word) {
  await prisma.searchHistory.create({
    data: { userId, searchedWord: word },
  });
}

module.exports = { fetchWordDefinition, logSearch };

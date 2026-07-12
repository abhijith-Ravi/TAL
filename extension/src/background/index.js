import { API_BASE } from '../config';

// Wake up Render backend when extension background service worker starts up
fetch(`${API_BASE}/health`)
  .then(() => console.log('[Tap & Learn] Backend wake-up ping sent successfully'))
  .catch(err => console.warn('[Tap & Learn] Backend wake-up ping failed:', err.message));

// Session-scoped prefetch cache: { cacheKey: definitionObject }
// Using chrome.storage.session for per-session in-memory store (survives SW restarts)
const SESSION_CACHE_PREFIX = 'tal_prefetch_';

function makeCacheKey(word, context, lang = 'english') {
  // Simple cache key: word + first 60 chars of context + target language
  const ctx = (context || '').substring(0, 60).toLowerCase().trim();
  const l = (lang || 'english').toLowerCase().trim();
  return `${SESSION_CACHE_PREFIX}${word.toLowerCase()}__${ctx}__${l}`;
}

chrome.runtime.onInstalled.addListener(() => {
  console.log('[Tap & Learn] Extension installed');
  // Default state
  chrome.storage.local.set({ talEnabled: true });
});

// Handle messages from content scripts and popup
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  switch (msg.type) {

    case 'TAL_OPEN_DASHBOARD':
      chrome.tabs.create({ url: chrome.runtime.getURL('src/dashboard/index.html') });
      break;

    case 'TAL_OPEN_POPUP':
      chrome.action.openPopup?.();
      break;

    case 'TAL_GET_AUTH':
      chrome.storage.local.get(['authToken', 'user'], (result) => {
        sendResponse(result);
      });
      return true; // async

    case 'TAL_SET_AUTH':
      chrome.storage.local.set({ authToken: msg.token, user: msg.user }, () => {
        sendResponse({ success: true });
      });
      return true;

    case 'TAL_LOGOUT':
      chrome.storage.local.remove(['authToken', 'user'], () => {
        sendResponse({ success: true });
      });
      return true;

    case 'TAL_TOGGLE_EXTENSION':
      chrome.storage.local.set({ talEnabled: msg.enabled });
      // Notify all YouTube tabs
      chrome.tabs.query({ url: 'https://www.youtube.com/*' }, (tabs) => {
        tabs.forEach(tab => {
          chrome.tabs.sendMessage(tab.id, { type: 'TAL_TOGGLE', enabled: msg.enabled });
        });
      });
      break;

    case 'TAL_API_REQUEST':
      fetch(msg.url, msg.options)
        .then(async (res) => {
          const ok = res.ok;
          const status = res.status;
          let data;
          try {
            data = await res.json();
          } catch (e) {
            data = null;
          }
          sendResponse({ success: ok, status, data });
        })
        .catch((err) => {
          sendResponse({ success: false, error: err.message });
        });
      return true; // asynchronous response

    // ─── Phase 3: Prefetch ────────────────────────────────────────────────────

    case 'TAL_PREFETCH': {
      // msg.words: string[], msg.context: string, msg.lang: string
      handlePrefetch(msg.words, msg.context, msg.lang)
        .then(() => sendResponse({ success: true }))
        .catch(() => sendResponse({ success: false }));
      return true;
    }

    case 'TAL_GET_CACHED': {
      // msg.word: string, msg.context: string, msg.lang: string
      const key = makeCacheKey(msg.word, msg.context, msg.lang);
      chrome.storage.session.get([key], (result) => {
        const cached = result[key] || null;
        sendResponse({ cached });
      });
      return true;
    }
  }
});

/**
 * Pre-fetches definitions for a list of words and stores them in session storage.
 */
async function handlePrefetch(words, context, lang = 'english') {
  if (!words || words.length === 0) return;

  // Filter to only words not already cached
  const keysToCheck = words.map(w => makeCacheKey(w, context, lang));
  const existing = await chrome.storage.session.get(keysToCheck);
  const missingWords = words.filter((w, i) => !existing[keysToCheck[i]]);

  if (missingWords.length === 0) {
    console.log(`[Tap & Learn] All ${words.length} words already cached for ${lang}`);
    return;
  }

  console.log(`[Tap & Learn] Pre-fetching ${missingWords.length} words in ${lang}...`);

  try {
    const res = await fetch(`${API_BASE}/prefetch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ words: missingWords, context, lang }),
    });

    if (!res.ok) return;

    const json = await res.json();
    if (!json.results) return;

    // Store each result in session storage
    const toStore = {};
    for (const [word, definition] of Object.entries(json.results)) {
      const key = makeCacheKey(word, context, lang);
      toStore[key] = definition;
    }

    await chrome.storage.session.set(toStore);
    console.log(`[Tap & Learn] Cached ${Object.keys(toStore).length} definitions`);
  } catch (err) {
    console.warn('[Tap & Learn] Prefetch failed:', err.message);
  }
}

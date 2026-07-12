/**
 * CONTENT SCRIPT — injected into youtube.com
 *
 * Responsibilities:
 * 1. Watch for YouTube subtitle elements (.ytp-caption-segment)
 * 2. Wrap each word in a <span> so it becomes clickable
 * 3. When a word is clicked, show the Tap & Learn tooltip popup
 * 4. Communicate with the background service worker for API calls
 */

import { createTooltip, destroyTooltip } from './tooltip';

const CAPTION_SEGMENT_SELECTOR = '.ytp-caption-segment';
const PROCESSED_ATTR = 'data-tal-processed';

let observer = null;
let isEnabled = true;
let prefetchTimeout = null;  // debounce timer for prefetch
let lastPrefetchedSentence = ''; // track last context to avoid duplicate prefetches

// ─── Inject CSS ──────────────────────────────────────────────────────────────

function injectStyles() {
  const style = document.createElement('style');
  style.textContent = `
    .ytp-caption-window-container, 
    .caption-window, 
    .ytp-caption-text, 
    .ytp-caption-segment {
      pointer-events: auto !important;
    }
    .tal-word {
      cursor: pointer !important;
      pointer-events: auto !important;
      border-radius: 3px;
      transition: background 0.15s ease, color 0.15s ease;
      padding: 0 1px;
    }
    .tal-word:hover {
      background: rgba(167, 139, 250, 0.4) !important;
      color: #c4b5fd !important;
      text-shadow: 0 0 8px rgba(167, 139, 250, 0.8) !important;
    }
  `;
  document.head.appendChild(style);
}

// ─── Utilities ───────────────────────────────────────────────────────────────

/**
 * Splits subtitle text into individual word <span> elements.
 * Preserves spaces and punctuation outside word spans.
 */
function wrapTextNodes(node) {
  // If it's a text node with actual text, replace it
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent;
    if (!text.trim()) return;

    const words = text.split(/(\s+)/);
    const fragment = document.createDocumentFragment();

    words.forEach(word => {
      if (!word) return;
      if (/\s+/.test(word)) {
        fragment.appendChild(document.createTextNode(word));
      } else {
        const cleanWord = word.replace(/[^a-zA-Z'-]/g, '');
        if (!cleanWord) {
          fragment.appendChild(document.createTextNode(word));
          return;
        }
        const span = document.createElement('span');
        span.className = 'tal-word';
        span.textContent = word;
        span.dataset.word = cleanWord;
        fragment.appendChild(span);
      }
    });

    node.parentNode.replaceChild(fragment, node);
  } else if (node.nodeType === Node.ELEMENT_NODE) {
    // Don't process our own spans or already processed nodes
    if (node.classList.contains('tal-word') || node.getAttribute(PROCESSED_ATTR)) return;
    
    // Recursively process child nodes
    Array.from(node.childNodes).forEach(wrapTextNodes);
    node.setAttribute(PROCESSED_ATTR, 'true');
  }
}

/**
 * Gets the full subtitle sentence (all visible caption segments joined)
 */
function getCurrentSubtitleSentence() {
  const segments = document.querySelectorAll(CAPTION_SEGMENT_SELECTOR);
  return Array.from(segments).map(s => s.textContent).join(' ');
}

// ─── Word Click Handler ───────────────────────────────────────────────────────

function handleWordClick(e) {
  if (!isEnabled) return;
  const target = e.target;
  if (!target.classList.contains('tal-word')) return;

  // Stop click from pausing the YouTube video
  e.stopPropagation();
  e.preventDefault();

  const word = target.dataset.word;
  const context = getCurrentSubtitleSentence();
  const rect = target.getBoundingClientRect();

  if (!word || word.length < 2) return;

  createTooltip({ word, context, rect });
}

// ─── DOM Polling (More robust than MutationObserver for YouTube) ─────────────

function processExistingCaptions() {
  if (!isEnabled) return;
  // Target the highest safe container so we catch everything
  const containers = document.querySelectorAll('.caption-visual-line, .ytp-caption-segment');
  containers.forEach(el => {
    if (!el.getAttribute(PROCESSED_ATTR)) {
      wrapTextNodes(el);
      el.setAttribute(PROCESSED_ATTR, 'true');
    }
  });

  // Trigger pre-fetch for current subtitle words (debounced)
  schedulePrefetch();
}

/**
 * Collect all unique words from current caption spans and send to background for pre-fetching.
 * Debounced by 500ms so we batch subtitle updates.
 */
function schedulePrefetch() {
  if (prefetchTimeout) clearTimeout(prefetchTimeout);
  prefetchTimeout = setTimeout(() => {
    const context = getCurrentSubtitleSentence();
    if (!context || context === lastPrefetchedSentence) return;
    lastPrefetchedSentence = context;

    const wordSpans = document.querySelectorAll('.tal-word[data-word]');
    const uniqueWords = [...new Set(
      Array.from(wordSpans)
        .map(s => s.dataset.word?.toLowerCase())
        .filter(w => w && w.length >= 2)
    )].slice(0, 20); // max 20 words per batch

    if (uniqueWords.length > 0) {
      chrome.storage.local.get(['targetLang'], (result) => {
        const lang = result.targetLang || 'english';
        chrome.runtime.sendMessage({
          type: 'TAL_PREFETCH',
          words: uniqueWords,
          context,
          lang,
        });
      });
    }
  }, 500);
}

function startObserver() {
  if (observer) clearInterval(observer);
  observer = setInterval(processExistingCaptions, 150);
}

// ─── Initialise ──────────────────────────────────────────────────────────────

function init() {
  injectStyles();
  startObserver();
  
  // Use event delegation on the body to catch clicks
  document.body.addEventListener('click', handleWordClick, true);

  // Close tooltip when clicking outside
  document.addEventListener('click', (e) => {
    if (!e.target.classList.contains('tal-word') && !e.target.closest('#tal-tooltip-root')) {
      destroyTooltip();
    }
  });

  console.log('[Tap & Learn] ✅ Content script ready');
}

// ─── Listen for enable/disable from popup ────────────────────────────────────

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'TAL_TOGGLE') {
    isEnabled = msg.enabled;
    if (!isEnabled) {
      destroyTooltip();
      if (observer) clearInterval(observer);
    } else {
      startObserver();
    }
  }
});

init();

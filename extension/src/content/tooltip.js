/**
 * Tooltip UI injected into YouTube DOM using Shadow DOM.
 *
 * Shadow DOM isolates our CSS from YouTube's global styles — no conflicts.
 */

import { createRoot } from 'react-dom/client';
import React from 'react';
import WordTooltip from './WordTooltip';

let shadowHost = null;
let reactRoot = null;

export function createTooltip({ word, context, rect }) {
  destroyTooltip();

  // Create host element
  shadowHost = document.createElement('div');
  shadowHost.id = 'tal-tooltip-root';
  shadowHost.style.cssText = `
    position: fixed;
    z-index: 2147483647;
    left: ${Math.max(0, Math.min(rect.left, window.innerWidth - 360))}px;
    top: ${Math.max(8, Math.min(rect.top > 280 ? rect.top - 270 : rect.bottom + 10, window.innerHeight - 350))}px;
    pointer-events: all;
  `;

  document.body.appendChild(shadowHost);

  // Attach Shadow DOM
  const shadow = shadowHost.attachShadow({ mode: 'open' });

  // Mount styles inside shadow
  const styleEl = document.createElement('style');
  styleEl.textContent = getTooltipStyles();
  shadow.appendChild(styleEl);

  const mountPoint = document.createElement('div');
  shadow.appendChild(mountPoint);

  // Mount React component inside shadow DOM
  reactRoot = createRoot(mountPoint);
  reactRoot.render(
    React.createElement(WordTooltip, {
      word,
      context,
      onClose: destroyTooltip,
    })
  );
}

export function destroyTooltip() {
  if (reactRoot) {
    reactRoot.unmount();
    reactRoot = null;
  }
  if (shadowHost) {
    shadowHost.remove();
    shadowHost = null;
  }
}

function getTooltipStyles() {
  return `
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Inter', system-ui, sans-serif; }

    .tal-card {
      width: min(340px, calc(100vw - 16px));
      max-height: calc(100vh - 24px);
      overflow-y: auto;
      background: linear-gradient(135deg, #0f0f1a 0%, #1a1a2e 100%);
      border: 1px solid rgba(139, 92, 246, 0.3);
      border-radius: 16px;
      padding: 18px;
      box-shadow: 0 20px 60px rgba(0,0,0,0.6), 0 0 0 1px rgba(139,92,246,0.1), inset 0 1px 0 rgba(255,255,255,0.05);
      animation: talFadeIn 0.15s ease-out;
      color: #e2e8f0;
    }

    @keyframes talFadeIn {
      from { opacity: 0; transform: translateY(-6px) scale(0.97); }
      to   { opacity: 1; transform: translateY(0) scale(1); }
    }

    .tal-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px; }
    .tal-word { font-size: 22px; font-weight: 700; color: #a78bfa; letter-spacing: -0.3px; }
    .tal-pos { font-size: 11px; color: #7c3aed; background: rgba(124,58,237,0.15); padding: 2px 8px; border-radius: 20px; margin-left: 8px; align-self: center; text-transform: uppercase; letter-spacing: 0.5px; }
    .tal-difficulty { font-size: 10px; color: #fbbf24; background: rgba(251,191,36,0.15); padding: 2px 8px; border-radius: 20px; margin-left: 6px; align-self: center; text-transform: uppercase; font-weight: 600; }
    .tal-close { background: none; border: none; color: #64748b; cursor: pointer; font-size: 18px; padding: 0; line-height: 1; transition: color 0.2s; }
    .tal-close:hover { color: #e2e8f0; }

    .tal-pronunciation { font-size: 13px; color: #94a3b8; margin-bottom: 8px; display: flex; align-items: center; gap: 6px; }
    .tal-speak-btn { background: none; border: none; cursor: pointer; color: #7c3aed; font-size: 14px; padding: 2px; border-radius: 4px; transition: color 0.2s; }
    .tal-speak-btn:hover { color: #a78bfa; }

    .tal-translation { font-size: 13px; color: #34d399; margin-bottom: 12px; }
    .tal-translation-label { font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: #64748b; margin-right: 4px; }

    .tal-divider { height: 1px; background: rgba(255,255,255,0.06); margin: 10px 0; }

    .tal-meaning-label { font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: #475569; margin-bottom: 6px; }
    .tal-meaning { font-size: 14px; color: #cbd5e1; line-height: 1.6; margin-bottom: 12px; }

    .tal-explanation { font-size: 12px; color: #94a3b8; background: rgba(255,255,255,0.03); border: 1px solid rgba(139, 92, 246, 0.1); border-radius: 8px; padding: 8px 10px; margin-bottom: 12px; line-height: 1.5; }
    .tal-explanation-label { font-weight: 600; color: #a78bfa; margin-right: 4px; }

    .tal-example { font-size: 12px; color: #64748b; font-style: italic; border-left: 2px solid #7c3aed; padding-left: 10px; margin-bottom: 14px; line-height: 1.5; }

    .tal-synonyms { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
    .tal-synonym { font-size: 11px; background: rgba(124,58,237,0.1); border: 1px solid rgba(124,58,237,0.2); color: #a78bfa; padding: 3px 10px; border-radius: 20px; cursor: pointer; transition: all 0.2s; }
    .tal-synonym:hover { background: rgba(124,58,237,0.25); }

    .tal-actions { display: flex; gap: 8px; }
    .tal-save-btn {
      flex: 1; padding: 9px; border: none; border-radius: 10px; cursor: pointer; font-size: 13px; font-weight: 600;
      background: linear-gradient(135deg, #7c3aed, #6d28d9); color: white;
      transition: all 0.2s; display: flex; align-items: center; justify-content: center; gap: 6px;
    }
    .tal-save-btn:hover { transform: translateY(-1px); box-shadow: 0 4px 15px rgba(124,58,237,0.4); }
    .tal-save-btn.saved { background: linear-gradient(135deg, #059669, #047857); }
    .tal-save-btn:disabled { opacity: 0.6; cursor: not-allowed; transform: none; }

    .tal-loading { display: flex; align-items: center; justify-content: center; padding: 30px; gap: 8px; }
    .tal-spinner { width: 20px; height: 20px; border: 2px solid rgba(124,58,237,0.3); border-top-color: #7c3aed; border-radius: 50%; animation: talSpin 0.7s linear infinite; }
    @keyframes talSpin { to { transform: rotate(360deg); } }

    .tal-error { color: #f87171; font-size: 13px; text-align: center; padding: 20px; }

    .tal-not-logged-in { text-align: center; padding: 10px 0; }
    .tal-not-logged-in p { font-size: 12px; color: #64748b; margin-top: 8px; }
    .tal-login-link { color: #a78bfa; text-decoration: none; font-size: 12px; }
  `;
}

import React, { useState, useEffect, useRef } from 'react';
import { API_BASE } from '../config';
import KnowledgePanel from './KnowledgePanel';


export default function WordTooltip({ word, context, onClose }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [authToken, setAuthToken] = useState(undefined);
  const [targetLang, setTargetLang] = useState('english');
  const [xpToast, setXpToast] = useState(null); // { xp, achievement }

  // Load auth token and target language from chrome storage
  useEffect(() => {
    chrome.storage.local.get(['authToken', 'targetLang'], (result) => {
      setAuthToken(result.authToken || null);
      setTargetLang(result.targetLang || 'english');
    });
  }, []);

  // Fetch word definition once we have the token and language
  useEffect(() => {
    if (authToken === undefined) return;
    fetchDefinition();
  }, [authToken, targetLang, word]);

  async function sendMessage(msg) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(msg, (response) => {
        if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
        resolve(response);
      });
    });
  }

  async function apiRequest(url, options = {}) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(
        { type: 'TAL_API_REQUEST', url, options },
        (response) => {
          if (chrome.runtime.lastError) {
            return reject(new Error(chrome.runtime.lastError.message));
          }
          if (!response || !response.success) {
            return reject(new Error(response?.error || 'Request failed'));
          }
          resolve(response.data);
        }
      );
    });
  }

  async function fetchDefinition() {
    setLoading(true);
    setError(null);

    try {
      // 1. Check pre-fetch cache first (instant display)
      const cacheResponse = await sendMessage({
        type: 'TAL_GET_CACHED',
        word,
        context: context || '',
        lang: targetLang,
      });

      if (cacheResponse?.cached) {
        console.log(`[Tap & Learn] Cache HIT for "${word}" (lang: ${targetLang}) — instant display`);
        setData({ ...cacheResponse.cached, contextSentence: context || null });
        setLoading(false);
        return;
      }

      // 2. Cache miss — fetch from backend
      const headers = authToken ? { Authorization: `Bearer ${authToken}` } : {};
      const resData = await apiRequest(
        `${API_BASE}/dictionary?word=${encodeURIComponent(word)}&context=${encodeURIComponent(context || '')}&lang=${encodeURIComponent(targetLang)}`,
        { headers }
      );
      setData(resData.data);
    } catch (err) {
      // 3. Final fallback: Free Dictionary API
      try {
        const resData = await apiRequest(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
        const first = resData[0];
        const meaning = first.meanings?.[0];
        const def = meaning?.definitions?.[0];
        setData({
          word: first.word,
          definition: def?.definition || 'No definition found.',
          pronunciation: first.phonetic || first.phonetics?.find(p => p.text)?.text,
          partOfSpeech: meaning?.partOfSpeech,
          examples: [def?.example].filter(Boolean),
          synonyms: meaning?.synonyms?.slice(0, 6) || [],
        });
      } catch {
        setError(`No definition found for "${word}"`);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    if (!authToken) {
      chrome.runtime.sendMessage({ type: 'TAL_OPEN_DASHBOARD' });
      return;
    }
    setSaving(true);
    try {
      const resData = await apiRequest(`${API_BASE}/words`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          word: data.word,
          meaning: data.definition,
          pronunciation: data.pronunciation,
          partOfSpeech: data.partOfSpeech,
          exampleSentence: data.exampleSentence || data.examples?.[0],
          contextSentence: context,
          contextExplanation: data.contextExplanation,
          translation: data.translation,
          difficultyLevel: data.difficultyLevel,
          sourceUrl: window.location.href,
        }),
      });
      setSaved(true);

      // Show XP toast if gamification data returned
      const gam = resData?.gamification;
      if (gam?.xpEarned > 0) {
        const achievement = gam.newAchievements?.[0];
        setXpToast({ xp: gam.xpEarned, achievement, dailyGoalMet: gam.dailyProgress?.goalJustMet });
        setTimeout(() => setXpToast(null), 2500);
      }
    } catch {
      setSaved(false);
    } finally {
      setSaving(false);
    }
  }

  function speak() {
    const utter = new SpeechSynthesisUtterance(word);
    utter.lang = 'en-US';
    window.speechSynthesis.speak(utter);
  }

  return (
    <div className="tal-card">
      {/* XP Toast Notification */}
      {xpToast && (
        <div style={{
          position: 'absolute', top: -48, left: '50%', transform: 'translateX(-50%)',
          background: 'linear-gradient(135deg, #7c3aed, #a78bfa)',
          color: 'white', padding: '6px 16px', borderRadius: 20,
          fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap',
          boxShadow: '0 4px 20px rgba(124,58,237,0.5)',
          animation: 'tal-float-up 2.5s ease forwards',
          zIndex: 9999,
        }}>
          {xpToast.achievement
            ? `${xpToast.achievement.emoji} ${xpToast.achievement.label}! +${xpToast.xp + 50} XP`
            : xpToast.dailyGoalMet
            ? `🎯 Daily Goal Met! +${xpToast.xp + 25} XP`
            : `✨ +${xpToast.xp} XP`}
        </div>
      )}

      {loading && (
        <div className="tal-loading">
          <div className="tal-spinner" />
          <span style={{ color: '#64748b', fontSize: '13px' }}>Looking up...</span>
        </div>
      )}

      {error && !loading && (
        <div className="tal-error">
          <button className="tal-close" onClick={onClose} style={{ float: 'right' }}>✕</button>
          {error}
        </div>
      )}

      {data && !loading && (
        <>
          <div className="tal-header">
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px' }}>
              <span className="tal-word">{data.word}</span>
              {data.partOfSpeech && <span className="tal-pos">{data.partOfSpeech}</span>}
              {data.difficultyLevel && <span className="tal-difficulty">{data.difficultyLevel}</span>}
            </div>
            <button className="tal-close" onClick={onClose}>✕</button>
          </div>

          {data.pronunciation && (
            <div className="tal-pronunciation">
              <span>{data.pronunciation}</span>
              <button className="tal-speak-btn" onClick={speak} title="Pronounce">🔊</button>
            </div>
          )}

          {data.translation && (
            <div className="tal-translation">
              <span className="tal-translation-label">Translation:</span> {data.translation}
            </div>
          )}

          <div className="tal-divider" />

          <div className="tal-meaning-label">Meaning</div>
          <div className="tal-meaning">{data.definition}</div>

          {data.contextExplanation && (
            <div className="tal-explanation">
              <span className="tal-explanation-label">Context:</span> {data.contextExplanation}
            </div>
          )}

          {(data.exampleSentence || data.examples?.[0]) && (
            <div className="tal-example">"{data.exampleSentence || data.examples[0]}"</div>
          )}

          {data.synonyms?.length > 0 && (
            <div className="tal-synonyms">
              {data.synonyms.map(syn => (
                <span key={syn} className="tal-synonym">{syn}</span>
              ))}
            </div>
          )}

          <div className="tal-actions">
            <button
              className={`tal-save-btn ${saved ? 'saved' : ''}`}
              onClick={handleSave}
              disabled={saving || saved}
            >
              {saved ? '✓ Saved!' : saving ? 'Saving...' : '+ Save Word'}
            </button>
          </div>

          {!authToken && (
            <div className="tal-not-logged-in">
              <p>
                <a className="tal-login-link" onClick={() => chrome.runtime.sendMessage({ type: 'TAL_OPEN_POPUP' })}>
                  Sign in
                </a>{' '}to save words to your vocabulary
              </p>
            </div>
          )}
        </>
      )}
      {!loading && <KnowledgePanel word={word} context={context} authToken={authToken} apiRequest={apiRequest} />}
    </div>
  );
}

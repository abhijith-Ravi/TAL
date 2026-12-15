import React, { useState } from 'react';
import { API_BASE } from '../config';

export default function KnowledgePanel({ word, context, authToken, apiRequest }) {
  const [open, setOpen] = useState(false);
  const [topics, setTopics] = useState([]);
  const [topic, setTopic] = useState(null);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const question = topic?.questions[index];
  const result = results[index];
  const done = topic && index === topic.questions.length;

  async function request(path, options = {}) {
    const response = await apiRequest(API_BASE + '/knowledge' + path, {
      ...options, headers: { Authorization: 'Bearer ' + authToken, 'Content-Type': 'application/json' }
    });
    return response.data;
  }

  async function start() {
    if (!authToken) {
      chrome.runtime.sendMessage({ type: 'TAL_OPEN_POPUP' });
      return;
    }
    setOpen(true); setBusy(true); setError('');
    try {
      setTopics(await request('/topics?context=' + encodeURIComponent((word + ' ' + (context || '')).slice(0, 2000))));
    } catch { setError('Could not load topics. Check your connection and sign-in, then retry.'); }
    finally { setBusy(false); }
  }

  async function choose(id) {
    setBusy(true); setError('');
    try {
      const selected = await request('/topics/' + encodeURIComponent(id));
      setTopic(selected); setIndex(0); setResults([]);
    } catch { setError('Could not load this topic. Try again.'); }
    finally { setBusy(false); }
  }

  async function answer(choice) {
    if (busy || result || !question) return;
    setBusy(true); setError('');
    try {
      const feedback = await request('/topics/' + encodeURIComponent(topic.id) + '/answer', {
        method: 'POST', body: JSON.stringify({ questionId: question.id, choice })
      });
      setResults(previous => [...previous, feedback]);
    } catch { setError('Could not save your answer. Try again.'); }
    finally { setBusy(false); }
  }

  const buttonStyle = { marginTop: 6, width: '100%', textAlign: 'left', display: 'block' };
  return <section style={{ marginTop: 12, borderTop: '1px solid #334155', paddingTop: 10, fontSize: 13, lineHeight: 1.5 }}>
    {!open ? <button className="tal-save-btn" style={buttonStyle} onClick={start}>Check my understanding (CS beta)</button> : <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong>Knowledge gap check</strong>
        <button className="tal-close" disabled={busy} onClick={() => { setOpen(false); setTopic(null); setResults([]); setIndex(0); setError(''); }}>✕</button>
      </div>
      {error && <p role="alert" style={{ color: '#fca5a5', marginTop: 6 }}>{error}</p>}
      {!topic && <>
        <p style={{ color: '#94a3b8' }}>Choose a related concept. The beta covers three computer science topics.</p>
        {topics.map(t => <button key={t.id} className="tal-save-btn" style={buttonStyle} disabled={busy} onClick={() => choose(t.id)}>{t.title}{t.suggested ? ' · Suggested' : ''}</button>)}
        {!busy && !topics.length && <button className="tal-save-btn" style={buttonStyle} onClick={start}>Retry</button>}
      </>}
      {question && <>
        <p style={{ color: '#a78bfa', marginTop: 8 }}>{topic.title} · {index + 1}/{topic.questions.length}</p>
        <p style={{ marginTop: 6 }}>{question.prompt}</p>
        {!result && question.options.map((option, i) => <button key={i} className="tal-save-btn" style={buttonStyle} disabled={busy} onClick={() => answer(i)}>{option}</button>)}
        {result && <div aria-live="polite" style={{ marginTop: 8 }}>
          <strong style={{ color: result.correct ? '#86efac' : '#fcd34d' }}>{result.correct ? 'Correct' : 'Possible gap: ' + result.concept}</strong>
          <p>{result.explanation}</p>
          <button className="tal-save-btn" style={buttonStyle} onClick={() => setIndex(i => i + 1)}>Continue</button>
        </div>}
      </>}
      {done && <>
        <p style={{ marginTop: 8 }}>Correct: {results.filter(r => r.correct).length}/{topic.questions.length}</p>
        {results.filter(r => !r.correct).map(r => <p key={r.concept} style={{ marginTop: 6 }}><strong>Review {r.concept}:</strong> {r.explanation}</p>)}
        <p style={{ color: '#94a3b8', marginTop: 8 }}>This is preliminary evidence, not proof of mastery. Your answers are saved to your account.</p>
        <button className="tal-save-btn" style={buttonStyle} onClick={() => { setTopic(null); setResults([]); setIndex(0); }}>Choose another concept</button>
      </>}
      {busy && <p role="status" style={{ marginTop: 6 }}>Loading…</p>}
    </>}
  </section>;
}

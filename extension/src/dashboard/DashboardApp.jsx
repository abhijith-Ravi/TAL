import React, { useState, useEffect, useCallback } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';

import { FIREBASE_CONFIG, API_BASE } from '../config';

const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
const API = API_BASE;

function useAuth() {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);

  useEffect(() => {
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.get(['authToken', 'user'], (res) => {
        setToken(res.authToken || null);
        setUser(res.user || null);
      });
    }
  }, []);

  return { token, user };
}

// ─── Flashcard Component (SM-2 style) ────────────────────────────────────────

function Flashcard({ word, onRemembered, onForgot, xpAnimation }) {
  const [flipped, setFlipped] = useState(false);

  return (
    <div style={{ position: 'relative' }}>
      {xpAnimation && (
        <div style={{
          position: 'absolute', top: -28, left: '50%', transform: 'translateX(-50%)',
          color: '#a78bfa', fontWeight: 800, fontSize: 18,
          animation: 'tal-float-up 1s ease forwards', pointerEvents: 'none', zIndex: 10,
        }}>
          +{xpAnimation} XP ✨
        </div>
      )}
      <div style={fc.scene} onClick={() => setFlipped(f => !f)}>
        <div style={{ ...fc.card, transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)' }}>
          {/* Front */}
          <div style={fc.face}>
            <div style={fc.hint}>Click to reveal meaning</div>
            <div style={fc.frontWord}>{word.word}</div>
            {word.pronunciation && <div style={fc.pron}>{word.pronunciation}</div>}
          </div>
          {/* Back */}
          <div style={{ ...fc.face, ...fc.back }}>
            <div style={fc.backWord}>{word.word}</div>
            <div style={fc.meaning}>{word.meaning}</div>
            {word.exampleSentence && <div style={fc.example}>"{word.exampleSentence}"</div>}
            <div style={fc.actions} onClick={e => e.stopPropagation()}>
              <button style={{ ...fc.btn, ...fc.forgotBtn }} onClick={onForgot}>✗ Forgot</button>
              <button style={{ ...fc.btn, ...fc.knewBtn }} onClick={onRemembered}>✓ Knew it!</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const fc = {
  scene: { width: '100%', maxWidth: 500, height: 300, perspective: 1000, cursor: 'pointer', margin: '0 auto' },
  card: { width: '100%', height: '100%', position: 'relative', transformStyle: 'preserve-3d', transition: 'transform 0.5s cubic-bezier(0.4,0,0.2,1)', borderRadius: 20 },
  face: { position: 'absolute', inset: 0, backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)', border: '1px solid rgba(139,92,246,0.3)', borderRadius: 20, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 30 },
  back: { transform: 'rotateY(180deg)', background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)' },
  hint: { fontSize: 11, color: '#475569', marginBottom: 12, textTransform: 'uppercase', letterSpacing: 1 },
  frontWord: { fontSize: 42, fontWeight: 800, color: '#a78bfa', letterSpacing: -1 },
  pron: { fontSize: 14, color: '#7c3aed', marginTop: 8 },
  backWord: { fontSize: 24, fontWeight: 700, color: '#c4b5fd', marginBottom: 12 },
  meaning: { fontSize: 15, color: '#e2e8f0', textAlign: 'center', lineHeight: 1.6, marginBottom: 12 },
  example: { fontSize: 12, color: '#94a3b8', fontStyle: 'italic', textAlign: 'center', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 12, marginBottom: 20 },
  actions: { display: 'flex', gap: 12 },
  btn: { padding: '10px 24px', border: 'none', borderRadius: 10, fontWeight: 700, fontSize: 14, cursor: 'pointer', transition: 'transform 0.1s' },
  forgotBtn: { background: 'rgba(239,68,68,0.15)', color: '#f87171', border: '1px solid rgba(239,68,68,0.3)' },
  knewBtn: { background: 'linear-gradient(135deg, #059669, #047857)', color: 'white' },
};

// ─── Word Card ────────────────────────────────────────────────────────────────

function WordCard({ word, onDelete }) {
  const levelColors = ['#475569', '#7c3aed', '#2563eb', '#0891b2', '#059669', '#d97706', '#f59e0b', '#ef4444', '#a855f7', '#ec4899', '#14b8a6'];
  const levelLabels = ['New', 'Learning', 'Familiar', 'Good', 'Strong', 'Mastered', 'Expert', 'Advanced', 'Pro', 'Elite', 'Legend'];
  const lvl = Math.min(word.revisionLevel, 10);

  return (
    <div style={wc.card}>
      <div style={wc.top}>
        <div>
          <span style={wc.word}>{word.word}</span>
          {word.partOfSpeech && <span style={wc.pos}>{word.partOfSpeech}</span>}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ ...wc.level, background: `${levelColors[lvl]}22`, color: levelColors[lvl], border: `1px solid ${levelColors[lvl]}44` }}>
            {levelLabels[lvl]}
          </span>
          <button style={wc.deleteBtn} onClick={() => onDelete(word.id)} title="Remove">✕</button>
        </div>
      </div>
      {word.pronunciation && <div style={wc.pron}>{word.pronunciation}</div>}
      <div style={wc.meaning}>{word.meaning}</div>
      {word.contextSentence && (
        <div style={wc.context}>
          <span style={{ color: '#475569', fontSize: 10, textTransform: 'uppercase', letterSpacing: 1 }}>Context: </span>
          {word.contextSentence}
        </div>
      )}
      <div style={wc.meta}>
        Saved {new Date(word.createdAt).toLocaleDateString()}
        {word.sourceUrl && (
          <a href={word.sourceUrl} target="_blank" rel="noreferrer" style={wc.sourceLink}>
            ↗ Source
          </a>
        )}
      </div>
    </div>
  );
}

const wc = {
  card: { background: 'linear-gradient(135deg, rgba(26,26,46,0.9), rgba(22,33,62,0.9))', border: '1px solid rgba(139,92,246,0.15)', borderRadius: 14, padding: 18, transition: 'border-color 0.2s, transform 0.2s' },
  top: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 },
  word: { fontSize: 18, fontWeight: 700, color: '#a78bfa' },
  pos: { fontSize: 10, background: 'rgba(124,58,237,0.15)', color: '#7c3aed', padding: '2px 8px', borderRadius: 20, marginLeft: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  level: { fontSize: 10, padding: '2px 8px', borderRadius: 20, fontWeight: 600 },
  deleteBtn: { background: 'none', border: 'none', color: '#475569', cursor: 'pointer', fontSize: 14, padding: 2 },
  pron: { fontSize: 12, color: '#7c3aed', marginBottom: 6 },
  meaning: { fontSize: 13, color: '#cbd5e1', lineHeight: 1.6, marginBottom: 8 },
  context: { fontSize: 12, color: '#64748b', fontStyle: 'italic', borderLeft: '2px solid #7c3aed', paddingLeft: 8, marginBottom: 8 },
  meta: { fontSize: 11, color: '#334155', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  sourceLink: { color: '#7c3aed', textDecoration: 'none', fontSize: 11 },
};

// ─── Achievement Badge ────────────────────────────────────────────────────────

function AchievementBadge({ achievement }) {
  const { earned, emoji, label, description, earnedAt } = achievement;
  return (
    <div style={{
      ...ab.card,
      opacity: earned ? 1 : 0.4,
      border: earned ? '1px solid rgba(167,139,250,0.4)' : '1px solid rgba(255,255,255,0.06)',
      background: earned
        ? 'linear-gradient(135deg, rgba(124,58,237,0.12), rgba(167,139,250,0.06))'
        : 'rgba(255,255,255,0.02)',
      boxShadow: earned ? '0 0 20px rgba(167,139,250,0.1)' : 'none',
    }}>
      <div style={ab.emoji}>{earned ? emoji : '🔒'}</div>
      <div style={ab.label}>{label}</div>
      <div style={ab.desc}>{description}</div>
      {earned && earnedAt && (
        <div style={ab.date}>{new Date(earnedAt).toLocaleDateString()}</div>
      )}
    </div>
  );
}

const ab = {
  card: { borderRadius: 14, padding: '16px 12px', textAlign: 'center', transition: 'all 0.2s' },
  emoji: { fontSize: 32, marginBottom: 8 },
  label: { fontSize: 12, fontWeight: 700, color: '#e2e8f0', marginBottom: 4 },
  desc: { fontSize: 11, color: '#64748b', lineHeight: 1.4 },
  date: { fontSize: 10, color: '#475569', marginTop: 6 },
};

// ─── Leaderboard Row ──────────────────────────────────────────────────────────

function LeaderboardRow({ entry, isCurrentUser }) {
  const rankColors = ['#f59e0b', '#94a3b8', '#b45309'];
  const rankEmojis = ['🥇', '🥈', '🥉'];

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 14, padding: '12px 16px',
      background: isCurrentUser ? 'rgba(124,58,237,0.12)' : 'rgba(255,255,255,0.02)',
      border: isCurrentUser ? '1px solid rgba(124,58,237,0.3)' : '1px solid rgba(255,255,255,0.05)',
      borderRadius: 12, marginBottom: 8,
    }}>
      <div style={{ width: 28, textAlign: 'center', fontSize: entry.rank <= 3 ? 20 : 14, fontWeight: 700, color: rankColors[entry.rank - 1] || '#475569' }}>
        {entry.rank <= 3 ? rankEmojis[entry.rank - 1] : `#${entry.rank}`}
      </div>
      {entry.profileImage
        ? <img src={entry.profileImage} alt="" style={{ width: 32, height: 32, borderRadius: '50%', border: '2px solid #7c3aed' }} />
        : <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'linear-gradient(135deg,#7c3aed,#a78bfa)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700, color: 'white' }}>
            {(entry.name || '?')[0].toUpperCase()}
          </div>
      }
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: isCurrentUser ? '#a78bfa' : '#e2e8f0' }}>
          {entry.name || 'Anonymous'} {isCurrentUser && <span style={{ fontSize: 10, color: '#7c3aed' }}>(You)</span>}
        </div>
        <div style={{ fontSize: 11, color: '#475569' }}>{entry.weeklyXP} XP this week</div>
      </div>
      <div style={{ fontSize: 16, fontWeight: 800, color: '#a78bfa' }}>{entry.weeklyXP}</div>
    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────

export default function DashboardApp() {
  const { token, user } = useAuth();
  const [view, setView] = useState('vocab'); // 'vocab' | 'revision' | 'leaderboard' | 'achievements'
  const [words, setWords] = useState([]);
  const [revisionWords, setRevisionWords] = useState([]);
  const [revisionIdx, setRevisionIdx] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ total: 0, mastered: 0, due: 0 });
  const [gamStats, setGamStats] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [xpAnimation, setXpAnimation] = useState(null);

  const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};

  const fetchWords = useCallback(async () => {
    if (!token) { setLoading(false); return; }
    setLoading(true);
    try {
      const res = await fetch(`${API}/words?limit=100`, { headers: authHeaders });
      const json = await res.json();
      const w = json.data || [];
      setWords(w);
      setStats({
        total: json.pagination?.total || w.length,
        mastered: w.filter(x => x.revisionLevel >= 5).length,
        due: w.filter(x => x.nextReviewAt && new Date(x.nextReviewAt) <= new Date()).length,
      });
    } catch (e) { console.error(e); }
    setLoading(false);
  }, [token]);

  const fetchRevisionWords = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API}/revision`, { headers: authHeaders });
      const json = await res.json();
      setRevisionWords(json.data || []);
      setRevisionIdx(0);
    } catch (e) { console.error(e); }
  }, [token]);

  const fetchGamStats = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API}/gamification/stats`, { headers: authHeaders });
      const json = await res.json();
      setGamStats(json.data);
    } catch (e) { console.error(e); }
  }, [token]);

  const fetchLeaderboard = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API}/gamification/leaderboard`, { headers: authHeaders });
      const json = await res.json();
      setLeaderboard(json.data || []);
    } catch (e) { console.error(e); }
  }, [token]);

  useEffect(() => { fetchWords(); fetchGamStats(); }, [fetchWords, fetchGamStats]);
  useEffect(() => { if (view === 'revision') fetchRevisionWords(); }, [view, fetchRevisionWords]);
  useEffect(() => { if (view === 'leaderboard') fetchLeaderboard(); }, [view, fetchLeaderboard]);
  useEffect(() => { if (view === 'achievements') fetchGamStats(); }, [view, fetchGamStats]);

  async function handleDelete(id) {
    await fetch(`${API}/words/${id}`, { method: 'DELETE', headers: authHeaders });
    setWords(w => w.filter(x => x.id !== id));
  }

  async function handleRevision(remembered) {
    const word = revisionWords[revisionIdx];
    if (!word) return;
    const res = await fetch(`${API}/revision/${word.id}`, {
      method: 'PATCH',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ remembered }),
    });
    const json = await res.json();

    // Show XP animation
    if (json.gamification?.xpEarned) {
      setXpAnimation(json.gamification.xpEarned);
      setTimeout(() => setXpAnimation(null), 1200);
    }

    if (revisionIdx + 1 >= revisionWords.length) {
      fetchRevisionWords();
    } else {
      setRevisionIdx(i => i + 1);
    }
  }

  const filteredWords = words.filter(w =>
    w.word.toLowerCase().includes(search.toLowerCase()) ||
    w.meaning?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={d.page}>
      {/* Sidebar */}
      <div style={d.sidebar}>
        <div style={d.brand}>⚡ Tap & Learn</div>
        {user && (
          <div style={d.userInfo}>
            {user.photo && <img src={user.photo} alt="" style={d.avatar} />}
            <span style={d.userName}>{user.name?.split(' ')[0]}</span>
          </div>
        )}

        {/* Gamification mini-stats in sidebar */}
        {gamStats && (
          <div style={d.miniStats}>
            <div style={d.miniStat}>
              <span style={d.miniStatNum}>{gamStats.xp}</span>
              <span style={d.miniStatLbl}>XP · Lv.{gamStats.level}</span>
            </div>
            <div style={d.miniStat}>
              <span style={d.miniStatNum}>🔥 {gamStats.streak}</span>
              <span style={d.miniStatLbl}>Streak</span>
            </div>
          </div>
        )}

        <nav style={d.nav}>
          <button style={{ ...d.navBtn, ...(view === 'vocab' ? d.navActive : {}) }} onClick={() => setView('vocab')}>
            📚 Vocabulary
          </button>
          <button style={{ ...d.navBtn, ...(view === 'revision' ? d.navActive : {}) }} onClick={() => setView('revision')}>
            🧠 Revision {stats.due > 0 && <span style={d.badge}>{stats.due}</span>}
          </button>
          <button style={{ ...d.navBtn, ...(view === 'leaderboard' ? d.navActive : {}) }} onClick={() => setView('leaderboard')}>
            🏆 Leaderboard
          </button>
          <button style={{ ...d.navBtn, ...(view === 'achievements' ? d.navActive : {}) }} onClick={() => setView('achievements')}>
            🎖️ Achievements
            {gamStats && <span style={{ ...d.badge, background: '#f59e0b' }}>{gamStats.achievements?.filter(a => a.earned).length || 0}</span>}
          </button>
        </nav>

        {/* Stats */}
        <div style={d.statsBlock}>
          <div style={d.stat}><span style={d.statN}>{stats.total}</span><span style={d.statL}>Saved</span></div>
          <div style={d.stat}><span style={d.statN}>{stats.mastered}</span><span style={d.statL}>Mastered</span></div>
          <div style={d.stat}><span style={d.statN}>{stats.due}</span><span style={d.statL}>Due</span></div>
        </div>
      </div>

      {/* Main content */}
      <div style={d.main}>

        {/* ── Vocabulary ── */}
        {view === 'vocab' && (
          <>
            <div style={d.topBar}>
              <h1 style={d.pageTitle}>My Vocabulary</h1>
              <input
                style={d.searchInput}
                placeholder="🔍  Search words..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            {!token && (
              <div style={d.noAuth}>
                <div style={{ fontSize: 48, marginBottom: 12 }}>🔐</div>
                <div style={{ fontSize: 18, fontWeight: 600, color: '#e2e8f0', marginBottom: 20 }}>Sign in to view your vocabulary</div>
                <form
                  style={{ display: 'flex', flexDirection: 'column', gap: 10, width: 300 }}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const email = e.target.email.value;
                    const password = e.target.password.value;
                    const isSignup = e.nativeEvent.submitter.name === 'signup';
                    try {
                      let result;
                      if (isSignup) {
                        result = await createUserWithEmailAndPassword(auth, email, password);
                      } else {
                        result = await signInWithEmailAndPassword(auth, email, password);
                      }
                      const token = await result.user.getIdToken();
                      const userData = { name: email.split('@')[0], email: result.user.email, photo: null };
                      await fetch(`${API}/auth/sync`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                        body: JSON.stringify(userData),
                      });
                      chrome.storage.local.set({ authToken: token, user: userData }, () => {
                        window.location.reload();
                      });
                    } catch (err) {
                      alert('Login error: ' + err.message);
                    }
                  }}
                >
                  <input name="email" type="email" placeholder="Email" required style={d.input} />
                  <input name="password" type="password" placeholder="Password" required style={d.input} />
                  <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                    <button type="submit" name="login" style={{ ...d.googleBtn, flex: 1 }}>Login</button>
                    <button type="submit" name="signup" style={{ ...d.googleBtn, flex: 1, background: '#7c3aed', color: 'white' }}>Sign Up</button>
                  </div>
                </form>
              </div>
            )}

            {token && loading && <div style={d.center}><div style={d.spinner} /></div>}

            {token && !loading && filteredWords.length === 0 && (
              <div style={d.empty}>
                <div style={{ fontSize: 48, marginBottom: 12 }}>📖</div>
                <div style={{ fontSize: 18, fontWeight: 600, color: '#e2e8f0' }}>No words saved yet</div>
                <div style={{ fontSize: 13, color: '#64748b', marginTop: 6 }}>Go to YouTube, turn on captions, and click a word!</div>
              </div>
            )}

            {token && !loading && filteredWords.length > 0 && (
              <div style={d.grid}>
                {filteredWords.map(word => (
                  <WordCard key={word.id} word={word} onDelete={handleDelete} />
                ))}
              </div>
            )}
          </>
        )}

        {/* ── Revision ── */}
        {view === 'revision' && (
          <>
            <div style={d.topBar}>
              <h1 style={d.pageTitle}>Flashcard Revision</h1>
              <span style={{ color: '#64748b', fontSize: 13 }}>
                {revisionWords.length} word{revisionWords.length !== 1 ? 's' : ''} due
              </span>
            </div>

            {revisionWords.length === 0 ? (
              <div style={d.empty}>
                <div style={{ fontSize: 48, marginBottom: 12 }}>🎉</div>
                <div style={{ fontSize: 18, fontWeight: 600, color: '#22c55e' }}>You're all caught up!</div>
                <div style={{ fontSize: 13, color: '#64748b', marginTop: 6 }}>No words due for review. Keep watching and learning!</div>
              </div>
            ) : (
              <div style={{ maxWidth: 600, margin: '40px auto' }}>
                <div style={{ textAlign: 'center', marginBottom: 20, color: '#64748b', fontSize: 13 }}>
                  Card {revisionIdx + 1} of {revisionWords.length}
                </div>
                <div style={{ height: 4, background: 'rgba(124,58,237,0.15)', borderRadius: 4, marginBottom: 32 }}>
                  <div style={{ height: '100%', width: `${((revisionIdx) / revisionWords.length) * 100}%`, background: 'linear-gradient(90deg, #7c3aed, #a78bfa)', borderRadius: 4, transition: 'width 0.3s' }} />
                </div>
                <Flashcard
                  word={revisionWords[revisionIdx]}
                  onRemembered={() => handleRevision(true)}
                  onForgot={() => handleRevision(false)}
                  xpAnimation={xpAnimation}
                />
              </div>
            )}
          </>
        )}

        {/* ── Leaderboard ── */}
        {view === 'leaderboard' && (
          <>
            <div style={d.topBar}>
              <h1 style={d.pageTitle}>🏆 Weekly Leaderboard</h1>
              <span style={{ color: '#64748b', fontSize: 13 }}>Top learners this week</span>
            </div>

            {leaderboard.length === 0 ? (
              <div style={d.empty}>
                <div style={{ fontSize: 48, marginBottom: 12 }}>🏆</div>
                <div style={{ fontSize: 16, fontWeight: 600, color: '#e2e8f0' }}>No data yet</div>
                <div style={{ fontSize: 13, color: '#64748b', marginTop: 6 }}>Save words this week to appear on the leaderboard!</div>
              </div>
            ) : (
              <div style={{ maxWidth: 600, margin: '0 auto' }}>
                {leaderboard.map(entry => (
                  <LeaderboardRow
                    key={entry.userId}
                    entry={entry}
                    isCurrentUser={entry.email === (user?.email || '')}
                  />
                ))}
              </div>
            )}
          </>
        )}

        {/* ── Achievements ── */}
        {view === 'achievements' && (
          <>
            <div style={d.topBar}>
              <h1 style={d.pageTitle}>🎖️ Achievements</h1>
              <span style={{ color: '#64748b', fontSize: 13 }}>
                {gamStats?.achievements?.filter(a => a.earned).length || 0} / {gamStats?.achievements?.length || 0} earned
              </span>
            </div>

            {!gamStats ? (
              <div style={d.center}><div style={d.spinner} /></div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 16 }}>
                {gamStats.achievements.map(ach => (
                  <AchievementBadge key={ach.type} achievement={ach} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

const d = {
  page: { display: 'flex', minHeight: '100vh', background: '#080812', fontFamily: "'Inter', system-ui, sans-serif" },
  sidebar: { width: 230, background: 'linear-gradient(180deg, #0f0f1a 0%, #1a1a2e 100%)', borderRight: '1px solid rgba(139,92,246,0.1)', padding: '24px 16px', display: 'flex', flexDirection: 'column', gap: 16, position: 'sticky', top: 0, height: '100vh', overflowY: 'auto' },
  brand: { fontSize: 18, fontWeight: 800, color: '#a78bfa', letterSpacing: -0.3 },
  userInfo: { display: 'flex', alignItems: 'center', gap: 8 },
  avatar: { width: 28, height: 28, borderRadius: '50%', border: '2px solid #7c3aed' },
  userName: { fontSize: 13, fontWeight: 500, color: '#cbd5e1' },
  miniStats: { background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.15)', borderRadius: 10, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 },
  miniStat: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  miniStatNum: { fontSize: 15, fontWeight: 700, color: '#a78bfa' },
  miniStatLbl: { fontSize: 10, color: '#475569' },
  nav: { display: 'flex', flexDirection: 'column', gap: 4 },
  navBtn: { width: '100%', padding: '10px 12px', background: 'none', border: 'none', borderRadius: 10, color: '#64748b', cursor: 'pointer', textAlign: 'left', fontSize: 13, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 8, transition: 'all 0.15s' },
  navActive: { background: 'rgba(124,58,237,0.15)', color: '#a78bfa' },
  badge: { marginLeft: 'auto', background: '#7c3aed', color: 'white', fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 20 },
  statsBlock: { marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10, background: 'rgba(139,92,246,0.05)', border: '1px solid rgba(139,92,246,0.1)', borderRadius: 12, padding: 14 },
  stat: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  statN: { fontSize: 18, fontWeight: 700, color: '#a78bfa' },
  statL: { fontSize: 11, color: '#475569' },
  main: { flex: 1, padding: '32px 40px', overflowY: 'auto' },
  topBar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 },
  pageTitle: { fontSize: 26, fontWeight: 800, color: '#e2e8f0', letterSpacing: -0.5 },
  searchInput: { width: 260, padding: '10px 16px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, color: '#e2e8f0', fontSize: 13, outline: 'none' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 },
  center: { display: 'flex', justifyContent: 'center', padding: 80 },
  spinner: { width: 36, height: 36, borderRadius: '50%', border: '3px solid rgba(124,58,237,0.2)', borderTopColor: '#7c3aed', animation: 'spin 0.7s linear infinite' },
  empty: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 300, color: '#64748b', fontSize: 13, textAlign: 'center' },
  noAuth: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 300, textAlign: 'center' },
  googleBtn: { padding: '12px 24px', background: 'white', color: '#111', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: 600, fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  input: { padding: '12px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.05)', color: 'white', fontSize: '14px', outline: 'none' },
};

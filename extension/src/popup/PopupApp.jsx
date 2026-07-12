import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { FIREBASE_CONFIG, API_BASE } from '../config';

const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);

// ─── Daily Goal Progress Ring ─────────────────────────────────────────────────

function GoalRing({ current, goal, size = 80 }) {
  const radius = (size - 10) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(current / goal, 1);
  const offset = circumference - progress * circumference;
  const pct = Math.round(progress * 100);

  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        {/* Background ring */}
        <circle cx={size / 2} cy={size / 2} r={radius}
          fill="none" stroke="rgba(124,58,237,0.12)" strokeWidth={8} />
        {/* Progress ring */}
        <circle cx={size / 2} cy={size / 2} r={radius}
          fill="none"
          stroke={progress >= 1 ? '#22c55e' : '#a78bfa'}
          strokeWidth={8}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.6s ease, stroke 0.4s ease' }}
        />
      </svg>
      {/* Center text */}
      <div style={{
        position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
      }}>
        <span style={{ fontSize: 15, fontWeight: 800, color: progress >= 1 ? '#22c55e' : '#a78bfa', lineHeight: 1 }}>
          {progress >= 1 ? '✓' : `${current}`}
        </span>
        {progress < 1 && (
          <span style={{ fontSize: 9, color: '#475569', marginTop: 1 }}>/{goal}</span>
        )}
      </div>
    </div>
  );
}

// ─── XP Level Bar ─────────────────────────────────────────────────────────────

function XPBar({ xp, level }) {
  const xpInLevel = xp % 100;
  const pct = xpInLevel; // 0-100

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span style={{ fontSize: 11, color: '#64748b' }}>Level {level}</span>
        <span style={{ fontSize: 10, color: '#475569' }}>{xpInLevel}/100 XP</span>
      </div>
      <div style={{ height: 6, background: 'rgba(124,58,237,0.12)', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{
          height: '100%', width: `${pct}%`,
          background: 'linear-gradient(90deg, #7c3aed, #a78bfa)',
          borderRadius: 3,
          transition: 'width 0.6s ease',
          boxShadow: '0 0 8px rgba(167,139,250,0.5)',
        }} />
      </div>
    </div>
  );
}

// ─── Main Popup ───────────────────────────────────────────────────────────────

export default function PopupApp() {
  const [user, setUser] = useState(null);
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [authToken, setAuthToken] = useState(null);
  const [targetLang, setTargetLang] = useState('english');

  useEffect(() => {
    chrome.storage.local.get(['user', 'talEnabled', 'authToken', 'targetLang'], async (result) => {
      if (result.user) setUser(result.user);
      setEnabled(result.talEnabled !== false);
      setAuthToken(result.authToken || null);
      setTargetLang(result.targetLang || 'english');
      setLoading(false);

      // Fetch gamification stats if logged in
      if (result.authToken) {
        try {
          const res = await fetch(`${API_BASE}/gamification/stats`, {
            headers: { Authorization: `Bearer ${result.authToken}` },
          });
          if (res.ok) {
            const json = await res.json();
            setStats(json.data);
          }
        } catch (e) {
          console.warn('[Tap & Learn] Could not load stats:', e.message);
        }
      }
    });
  }, []);

  async function handleGoogleLogin() {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/dashboard/index.html') });
  }

  async function handleLogout() {
    await signOut(auth);
    chrome.runtime.sendMessage({ type: 'TAL_LOGOUT' });
    setUser(null);
    setStats(null);
  }

  function toggleEnabled() {
    const newVal = !enabled;
    setEnabled(newVal);
    chrome.runtime.sendMessage({ type: 'TAL_TOGGLE_EXTENSION', enabled: newVal });
  }

  function openDashboard() {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/dashboard/index.html') });
  }

  if (loading) {
    return (
      <div style={s.center}>
        <div style={s.spinner} />
      </div>
    );
  }

  return (
    <div style={s.container}>
      {/* Header */}
      <div style={s.header}>
        <div>
          <div style={s.logo}>⚡ Tap & Learn</div>
          <div style={s.tagline}>Learn while you watch</div>
        </div>
        <label style={s.toggle}>
          <input type="checkbox" checked={enabled} onChange={toggleEnabled} style={{ display: 'none' }} />
          <div style={{ ...s.toggleTrack, background: enabled ? '#7c3aed' : '#334155' }}>
            <div style={{ ...s.toggleThumb, transform: enabled ? 'translateX(20px)' : 'translateX(0)' }} />
          </div>
        </label>
      </div>

      <div style={s.divider} />

      {/* Language Selector */}
      <div style={s.settingsRow}>
        <span style={s.settingsLabel}>Translate to:</span>
        <select
          value={targetLang}
          onChange={(e) => {
            const lang = e.target.value;
            setTargetLang(lang);
            chrome.storage.local.set({ targetLang: lang });
          }}
          style={s.select}
        >
          <option value="english">None (English)</option>
          <option value="kannada">Kannada (ಕನ್ನಡ)</option>
          <option value="tamil">Tamil (தமிழ்)</option>
          <option value="telugu">Telugu (తెలుగు)</option>
          <option value="hindi">Hindi (हिन्दी)</option>
          <option value="malayalam">Malayalam (മലയാളം)</option>
          <option value="spanish">Spanish (Español)</option>
          <option value="french">French (Français)</option>
          <option value="german">German (Deutsch)</option>
        </select>
      </div>

      <div style={s.divider} />

      {!user ? (
        /* Login Screen */
        <div style={s.loginSection}>
          <div style={s.loginIcon}>🧠</div>
          <div style={s.loginTitle}>Start Learning</div>
          <div style={s.loginDesc}>Sign in to save words, earn XP, and track your progress</div>
          <button style={s.googleBtn} onClick={handleGoogleLogin}>
            <span>G</span> Sign in with Google
          </button>
          <div style={s.guestNote}>Or continue without login — words won't be saved.</div>
        </div>
      ) : (
        <>
          {/* User Card */}
          <div style={s.userCard}>
            {user.photo && <img src={user.photo} alt="avatar" style={s.avatar} />}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={s.userName}>{user.name}</div>
              {stats && <XPBar xp={stats.xp} level={stats.level} />}
            </div>
          </div>

          {/* Daily Goal + Streak Row */}
          {stats && (
            <div style={s.goalRow}>
              <div style={s.goalCard}>
                <GoalRing
                  current={stats.todayProgress?.wordsLearned || 0}
                  goal={stats.dailyGoal}
                />
                <div style={{ marginLeft: 12 }}>
                  <div style={s.goalTitle}>Daily Goal</div>
                  <div style={s.goalSub}>
                    {stats.todayProgress?.goalMet
                      ? '🎉 Goal complete!'
                      : `${stats.todayProgress?.wordsLearned || 0} of ${stats.dailyGoal} words`}
                  </div>
                </div>
              </div>

              <div style={s.streakCard}>
                <div style={s.streakNum}>🔥 {stats.streak}</div>
                <div style={s.streakLabel}>Day Streak</div>
                {stats.streakFreezes > 0 && (
                  <div style={s.freezeBadge} title="Streak Freeze available">
                    🧊 ×{stats.streakFreezes}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Quick Stats */}
          {stats && (
            <div style={s.statsRow}>
              <div style={s.statBox}>
                <div style={s.statNum}>{stats.xp}</div>
                <div style={s.statLabel}>Total XP</div>
              </div>
              <div style={s.statBox}>
                <div style={s.statNum}>Lv.{stats.level}</div>
                <div style={s.statLabel}>Level</div>
              </div>
              <div style={s.statBox}>
                <div style={s.statNum}>
                  {stats.achievements?.filter(a => a.earned).length || 0}
                </div>
                <div style={s.statLabel}>Badges</div>
              </div>
            </div>
          )}

          {/* Actions */}
          <button style={s.dashBtn} onClick={openDashboard}>
            📚 Open My Vocabulary
          </button>
          <button style={s.logoutBtn} onClick={handleLogout}>
            Sign Out
          </button>
        </>
      )}

      {/* Status bar */}
      <div style={s.statusBar}>
        <div style={{ ...s.statusDot, background: enabled ? '#22c55e' : '#64748b' }} />
        <span style={s.statusText}>{enabled ? 'Active on YouTube' : 'Paused'}</span>
      </div>
    </div>
  );
}

const s = {
  container: {
    padding: '18px', display: 'flex', flexDirection: 'column', gap: '10px',
    minHeight: '420px', width: '300px',
    background: 'linear-gradient(160deg, #0f0f1a 0%, #1a1a2e 100%)',
    fontFamily: "'Inter', system-ui, sans-serif",
  },
  center: { display: 'flex', alignItems: 'center', justifyContent: 'center', height: '420px', width: '300px', background: '#0f0f1a' },
  spinner: { width: 28, height: 28, borderRadius: '50%', border: '3px solid rgba(124,58,237,0.3)', borderTopColor: '#7c3aed', animation: 'spin 0.7s linear infinite' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  logo: { fontSize: '17px', fontWeight: 800, color: '#a78bfa', letterSpacing: '-0.3px' },
  tagline: { fontSize: '10px', color: '#475569', marginTop: '2px' },
  toggle: { cursor: 'pointer' },
  toggleTrack: { width: 40, height: 22, borderRadius: 11, transition: 'background 0.2s', position: 'relative', display: 'flex', alignItems: 'center', padding: '2px' },
  toggleThumb: { width: 18, height: 18, borderRadius: '50%', background: 'white', transition: 'transform 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.3)' },
  divider: { height: 1, background: 'rgba(255,255,255,0.06)' },
  loginSection: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', padding: '16px 0' },
  loginIcon: { fontSize: '38px' },
  loginTitle: { fontSize: '17px', fontWeight: 700, color: '#e2e8f0' },
  loginDesc: { fontSize: '12px', color: '#64748b', textAlign: 'center', lineHeight: 1.5 },
  googleBtn: { width: '100%', padding: '10px', background: 'white', color: '#111', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: 600, fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' },
  guestNote: { fontSize: '11px', color: '#475569', textAlign: 'center' },
  userCard: { display: 'flex', gap: '10px', alignItems: 'center', background: 'rgba(255,255,255,0.04)', padding: '10px 12px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.06)' },
  avatar: { width: 34, height: 34, borderRadius: '50%', border: '2px solid #7c3aed', flexShrink: 0 },
  userName: { fontSize: '12px', fontWeight: 600, color: '#e2e8f0', marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  goalRow: { display: 'flex', gap: '8px' },
  goalCard: { flex: 2, display: 'flex', alignItems: 'center', background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.15)', borderRadius: 12, padding: '10px 12px' },
  goalTitle: { fontSize: 11, fontWeight: 600, color: '#a78bfa', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  goalSub: { fontSize: 12, color: '#94a3b8' },
  streakCard: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'rgba(251,146,60,0.07)', border: '1px solid rgba(251,146,60,0.2)', borderRadius: 12, padding: '10px 8px', position: 'relative' },
  streakNum: { fontSize: 20, fontWeight: 800, color: '#fb923c' },
  streakLabel: { fontSize: 10, color: '#64748b', marginTop: 2 },
  freezeBadge: { position: 'absolute', top: 6, right: 6, fontSize: 10, color: '#93c5fd', background: 'rgba(96,165,250,0.1)', padding: '1px 4px', borderRadius: 4 },
  statsRow: { display: 'flex', gap: '8px' },
  statBox: { flex: 1, background: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.12)', borderRadius: '10px', padding: '8px 6px', textAlign: 'center' },
  statNum: { fontSize: '17px', fontWeight: 800, color: '#a78bfa' },
  statLabel: { fontSize: '10px', color: '#475569', marginTop: '2px' },
  dashBtn: { width: '100%', padding: '10px', background: 'linear-gradient(135deg, #7c3aed, #6d28d9)', color: 'white', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: 600, fontSize: '13px', boxShadow: '0 4px 12px rgba(124,58,237,0.3)' },
  logoutBtn: { width: '100%', padding: '7px', background: 'transparent', color: '#64748b', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '10px', cursor: 'pointer', fontSize: '11px' },
  statusBar: { display: 'flex', alignItems: 'center', gap: '6px', marginTop: 'auto', paddingTop: '6px' },
  statusDot: { width: 6, height: 6, borderRadius: '50%' },
  statusText: { fontSize: '10px', color: '#475569' },
  settingsRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '2px 0' },
  settingsLabel: { fontSize: '11px', color: '#cbd5e1', fontWeight: 500 },
  select: {
    background: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '6px',
    color: '#e2e8f0',
    fontSize: '11px',
    padding: '4px 8px',
    outline: 'none',
    cursor: 'pointer',
    width: '130px',
  },
};

import { useEffect, useMemo, useState } from 'react';
import { HelpCircle, Lock, Pause, Play, Plus, RotateCcw, Shield, ShieldAlert, Trash2, Unlock } from 'lucide-react';
import {
  computeFocusAnalytics,
  hashPinPbkdf2,
  type FocusReflectionRecord,
  type FocusSessionRecord
} from '@synadex/core';
import {
  AnimatedTabs,
  Badge,
  Button,
  Card,
  Input,
  PageIconFrame,
  Select,
  StateEmpty,
  StateError,
  StateSuccess,
  Switch
} from '@synadex/ui';
import { useEntityCollection } from '../hooks/useEntityCollection';
import { useAppStore } from '../store';

const FOCUS_MODES = [
  { id: 'pomodoro', label: 'Pomodoro (25 min)', sec: 1500 },
  { id: 'deep', label: 'Deep Work (50 min)', sec: 3000 },
  { id: 'custom', label: 'Custom Timer', sec: 1800 },
  { id: 'stopwatch', label: 'Stopwatch', sec: 0 },
  { id: 'flowtime', label: 'Flowtime (90 min)', sec: 5400 },
  { id: 'exam-sim', label: 'Exam Simulation (180 min)', sec: 10800 },
  { id: 'revision', label: 'Revision Sprint (20 min)', sec: 1200 },
  { id: 'reading', label: 'Reading Block (40 min)', sec: 2400 },
  { id: 'coding', label: 'Coding Block (45 min)', sec: 2700 },
  { id: 'custom-profile', label: 'Custom Profile (30 min)', sec: 1800 }
];

interface FocusProfileItem {
  name: string;
  targetMin: number;
  note: string;
  isDefault?: boolean;
}

const DEFAULT_PROFILES: FocusProfileItem[] = [
  { name: 'School', targetMin: 40, note: 'Quiet study block between classes.', isDefault: true },
  { name: 'JEE Prep', targetMin: 90, note: 'Long numerical solving stamina.', isDefault: true },
  { name: 'Exam', targetMin: 180, note: 'Full mock duration guard.', isDefault: true },
  { name: 'Night', targetMin: 35, note: 'Low-blue grayscale review.', isDefault: true },
  { name: 'Weekend', targetMin: 60, note: 'Balanced revision sprint.', isDefault: true },
  { name: 'Deep Work', targetMin: 50, note: 'Zero-interruption concept work.', isDefault: true },
  { name: 'Custom', targetMin: 30, note: 'Editable flexible focus block.', isDefault: true }
];

interface ActiveTimerState {
  modeId: string;
  customMin: number;
  profile: string;
  subject: string;
  running: boolean;
  startedAtMs: number | null;
  accumulatedSec: number;
  interruptions: number;
}

interface AppLockConfig {
  hashHex: string;
  saltHex: string;
  locked: boolean;
  delaySec: number;
  allowlist: string;
}

export function FocusView() {
  const notifyToast = useAppStore((s) => s.notifyToast);
  const setContinuation = useAppStore((s) => s.setContinuation);
  const openManual = useAppStore((s) => s.openManual);
  const addNotification = useAppStore((s) => s.addNotification);
  const dailyGoalMin = useAppStore((s) => s.settings.dailyStudyGoalMinutes);

  const sessions = useEntityCollection<FocusSessionRecord>('focus_sessions', false);
  const reflections = useEntityCollection<FocusReflectionRecord>('reflections', false);
  const lockCfgCol = useEntityCollection<AppLockConfig>('app_lock', false);
  const activeTimerCol = useEntityCollection<ActiveTimerState>('focus_active', false);
  const customProfilesCol = useEntityCollection<FocusProfileItem>('focus_profiles', false);

  const [tab, setTab] = useState<'timer' | 'profiles' | 'lock' | 'analytics'>('timer');
  const [modeId, setModeId] = useState('pomodoro');
  const [customMin, setCustomMin] = useState('30');
  const [profile, setProfile] = useState('Deep Work');
  const [subject, setSubject] = useState('General');
  const [grayscale, setGrayscale] = useState(false);

  // Timestamp-accurate timer (persisted across reload!)
  const [running, setRunning] = useState(false);
  const [startedAtMs, setStartedAtMs] = useState<number | null>(null);
  const [accumulatedSec, setAccumulatedSec] = useState(0);
  const [interruptions, setInterruptions] = useState(0);
  const [nowMs, setNowMs] = useState(Date.now());
  const [hydratedTimer, setHydratedTimer] = useState(false);
  const [autoFinished, setAutoFinished] = useState(false);

  // Custom Profile CRUD
  const [newProfName, setNewProfName] = useState('');
  const [newProfMin, setNewProfMin] = useState('45');
  const [newProfNote, setNewProfNote] = useState('');

  // 4-prompt Post-Session Reflection
  const [rWorked, setRWorked] = useState('');
  const [rDist, setRDist] = useState('');
  const [rNext, setRNext] = useState('');
  const [rEnergy, setREnergy] = useState('Medium');

  // PBKDF2 PIN lock state (persisted across reload!)
  const [pinInput, setPinInput] = useState('');
  const [delaySec, setDelaySec] = useState('10');
  const [allowlist, setAllowlist] = useState('Notes, Formula Sheet, Calculator, Emergency Calls');
  const [unlockCountdown, setUnlockCountdown] = useState(0);
  const [pinErr, setPinErr] = useState<string | null>(null);

  const savedLock = lockCfgCol.items[0]?.data;
  const locked = Boolean(savedLock?.locked);

  const allProfiles = useMemo(
    () => [...DEFAULT_PROFILES, ...customProfilesCol.items.map((p) => ({ ...p.data, _id: p.id }))],
    [customProfilesCol.items]
  );

  // Hydrate persisted active timer once
  useEffect(() => {
    if (hydratedTimer || activeTimerCol.loading) return;
    const saved = activeTimerCol.items[0]?.data;
    if (saved) {
      setModeId(saved.modeId);
      setCustomMin(String(saved.customMin || 30));
      setProfile(saved.profile);
      setSubject(saved.subject || 'General');
      setRunning(saved.running);
      setStartedAtMs(saved.startedAtMs);
      setAccumulatedSec(saved.accumulatedSec);
      setInterruptions(saved.interruptions);
    }
    setHydratedTimer(true);
  }, [activeTimerCol.loading, activeTimerCol.items, hydratedTimer]);

  // Sync saved lock config allowlist/delay
  useEffect(() => {
    if (savedLock) {
      setDelaySec(String(savedLock.delaySec ?? 10));
      setAllowlist(savedLock.allowlist || 'Notes, Formula Sheet, Calculator, Emergency Calls');
    }
  }, [savedLock]);

  const activeMode = FOCUS_MODES.find((m) => m.id === modeId) ?? FOCUS_MODES[0]!;
  const targetSec = modeId === 'custom'
    ? Math.max(60, (Number(customMin) || 30) * 60)
    : activeMode.sec;

  useEffect(() => {
    void setContinuation({ route: 'focus', label: 'Focus Shield', detail: `${activeMode.label} · ${profile}` });
  }, [activeMode.label, profile, setContinuation]);

  useEffect(() => {
    document.documentElement.style.filter = grayscale ? 'grayscale(1)' : '';
    return () => {
      document.documentElement.style.filter = '';
    };
  }, [grayscale]);

  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [running]);

  useEffect(() => {
    if (unlockCountdown <= 0) return;
    const t = window.setTimeout(() => setUnlockCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [unlockCountdown]);

  const elapsedSec = accumulatedSec + (running && startedAtMs ? Math.floor((nowMs - startedAtMs) / 1000) : 0);
  const displaySec = targetSec > 0 ? Math.max(0, targetSec - elapsedSec) : elapsedSec;

  const persistTimer = (next: ActiveTimerState) => {
    void activeTimerCol.upsert(next, 'active-focus');
  };

  const toggleRun = () => {
    const now = Date.now();
    if (running) {
      const nextInt = interruptions + 1;
      setAccumulatedSec(elapsedSec);
      setStartedAtMs(null);
      setRunning(false);
      setInterruptions(nextInt);
      persistTimer({ modeId, customMin: Number(customMin) || 30, profile, subject, running: false, startedAtMs: null, accumulatedSec: elapsedSec, interruptions: nextInt });
    } else {
      setAutoFinished(false);
      setStartedAtMs(now);
      setNowMs(now);
      setRunning(true);
      persistTimer({ modeId, customMin: Number(customMin) || 30, profile, subject, running: true, startedAtMs: now, accumulatedSec, interruptions });
    }
  };

  const finishSession = async (auto = false) => {
    const dur = Math.max(1, elapsedSec);
    await sessions.upsert({
      mode: activeMode.label,
      profile,
      subject: subject.trim() || 'General',
      durationSec: dur,
      interruptions,
      completed: targetSec === 0 || elapsedSec >= targetSec,
      endedAt: new Date().toISOString()
    });
    await activeTimerCol.remove('active-focus');
    setRunning(false);
    setStartedAtMs(null);
    setAccumulatedSec(0);
    setInterruptions(0);
    void addNotification('focus', 'Focus session complete', `${Math.max(1, Math.round(dur / 60))} min logged under ${subject || 'General'} (${profile}).`);
    notifyToast(auto ? 'Timer reached 00:00 — session completed & logged!' : `Saved ${Math.round(dur / 60)} min focus session locally.`, 'success');
  };

  // Auto-complete when countdown reaches 00:00
  useEffect(() => {
    if (running && targetSec > 0 && elapsedSec >= targetSec && !autoFinished) {
      setAutoFinished(true);
      void finishSession(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, targetSec, elapsedSec, autoFinished]);

  const resetTimer = () => {
    setRunning(false);
    setAccumulatedSec(0);
    setStartedAtMs(null);
    setInterruptions(0);
    setAutoFinished(false);
    void activeTimerCol.remove('active-focus');
  };

  const savePin = async () => {
    if (pinInput.length < 4) {
      setPinErr('PIN must be at least 4 digits/characters.');
      return;
    }
    const hashed = await hashPinPbkdf2(pinInput);
    const delay = Math.max(0, Math.min(60, Number(delaySec) || 10));
    await lockCfgCol.upsert({ ...hashed, locked: true, delaySec: delay, allowlist: allowlist.trim() }, 'focus-pin');
    setPinInput('');
    setPinErr(null);
    setUnlockCountdown(delay);
    notifyToast('PBKDF2-hashed app lock enabled & persisted.', 'success');
  };

  const unlockPin = async () => {
    if (!savedLock) return;
    if (unlockCountdown > 0) {
      setPinErr(`Cooldown active — wait ${unlockCountdown}s before unlocking.`);
      return;
    }
    const check = await hashPinPbkdf2(pinInput, savedLock.saltHex);
    if (check.hashHex === savedLock.hashHex) {
      await lockCfgCol.upsert({ ...savedLock, locked: false }, 'focus-pin');
      setPinInput('');
      setPinErr(null);
      notifyToast('Study lock unlocked.', 'success');
    } else {
      setPinErr('Incorrect PIN.');
    }
  };

  const emergencyRecover = async () => {
    await lockCfgCol.remove('focus-pin');
    setPinInput('');
    setPinErr(null);
    setUnlockCountdown(0);
    notifyToast('Emergency recovery cleared lock safely (never permanent lockout).', 'success');
  };

  const analytics = useMemo(
    () => computeFocusAnalytics(sessions.items.map((x) => x.data), reflections.items.map((r) => r.data), dailyGoalMin),
    [sessions.items, reflections.items, dailyGoalMin]
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12, paddingBottom: 16, borderBottom: '1px solid var(--sx-border-hairline)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <PageIconFrame>
            <Shield size={20} strokeWidth={1.75} />
          </PageIconFrame>
          <div>
            <span className="sx-eyebrow">Phase 5 · Honest Web Core</span>
            <h1 className="sx-display" style={{ margin: '2px 0 4px', fontSize: 'clamp(1.8rem, 2.8vw, 2.3rem)' }}>
              Focus Shield
            </h1>
            <p style={{ margin: 0, color: 'var(--sx-text-secondary)', fontSize: '0.88rem' }}>
              10 modes, persisted timestamp timer, custom profiles, PBKDF2 lock w/ delay &amp; 8 local focus metrics.
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <Badge tone="warning">Web/PWA Cannot Block OS Apps</Badge>
          <Button size="sm" variant="ghost" aria-label="Open Focus Shield manual" onClick={() => openManual('focus-shield')}>
            <HelpCircle size={14} strokeWidth={1.75} /> Help
          </Button>
        </div>
      </header>

      <Card padding={12} style={{ borderColor: 'color-mix(in srgb, var(--sx-status-warning) 35%, transparent)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', color: 'var(--sx-text-secondary)' }}>
          <ShieldAlert size={15} strokeWidth={1.75} style={{ color: 'var(--sx-status-warning)', flexShrink: 0 }} />
          <span>Honest platform limit: Browsers cannot block external OS apps, kill tabs, or suppress OS notifications. Native Android UsageStats/Overlay &amp; Desktop helpers are deferred to Phase 11A/11B.</span>
        </div>
      </Card>

      <AnimatedTabs
        layoutGroup="focus-tabs"
        ariaLabel="Focus sections"
        active={tab}
        onChange={setTab}
        items={[
          { id: 'timer', label: 'Timer & Reflection' },
          { id: 'profiles', label: 'Profiles', count: allProfiles.length },
          { id: 'lock', label: locked ? 'App Lock (Active)' : 'App Lock' },
          { id: 'analytics', label: 'Focus Analytics', count: analytics.totalSessions }
        ]}
      />

      {tab === 'timer' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 16 }}>
            <Card padding={24} style={{ textAlign: 'center' }}>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}>
                <Select aria-label="Focus mode" value={modeId} onChange={(e) => { setModeId(e.target.value); resetTimer(); }}>
                  {FOCUS_MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                </Select>
                {modeId === 'custom' && (
                  <Input aria-label="Custom timer minutes" type="number" min={1} max={360} value={customMin} onChange={(e) => setCustomMin(e.target.value)} style={{ width: 84 }} />
                )}
                <Input aria-label="Focus subject" placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} style={{ width: 130 }} />
                <Badge tone="accent">{profile}</Badge>
              </div>
              <div className="sx-display sx-tabular" style={{ fontSize: 'clamp(3rem, 7vw, 4.5rem)', margin: '12px 0', color: 'var(--sx-text-primary)' }}>
                {String(Math.floor(displaySec / 60)).padStart(2, '0')}:{String(displaySec % 60).padStart(2, '0')}
              </div>
              <div className="sx-mono" style={{ fontSize: '0.75rem', color: 'var(--sx-text-muted)', marginBottom: 16 }}>
                Elapsed: {elapsedSec}s · Interruptions: {interruptions} · Subject: {subject || 'General'}
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Button variant="primary" onClick={toggleRun}>{running ? <><Pause size={15} strokeWidth={1.75} /> Pause</> : <><Play size={15} strokeWidth={1.75} /> Start</>}</Button>
                <Button onClick={() => void finishSession(false)}>Complete &amp; Log</Button>
                <Button variant="ghost" onClick={resetTimer}><RotateCcw size={15} strokeWidth={1.75} /> Reset</Button>
              </div>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 18, fontSize: '0.8rem', color: 'var(--sx-text-secondary)' }}>
                <Switch label="Grayscale distraction-reduction mode" checked={grayscale} onChange={setGrayscale} />
                In-app grayscale focus mode
              </label>
            </Card>

            <Card padding={20}>
              <div className="sx-eyebrow" style={{ marginBottom: 10 }}>Post-Session Reflection (4 Prompts, Skippable)</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Input aria-label="What worked" placeholder="1. What worked well?" value={rWorked} onChange={(e) => setRWorked(e.target.value)} />
                <Input aria-label="What distracted you" placeholder="2. What distracted you? (self-reported)" value={rDist} onChange={(e) => setRDist(e.target.value)} />
                <Input aria-label="Next action" placeholder="3. Next concrete step?" value={rNext} onChange={(e) => setRNext(e.target.value)} />
                <Select aria-label="Energy level" value={rEnergy} onChange={(e) => setREnergy(e.target.value)}>
                  <option value="High">4. Energy: High</option>
                  <option value="Medium">4. Energy: Medium</option>
                  <option value="Low">4. Energy: Low</option>
                </Select>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    if (rWorked.trim() || rDist.trim() || rNext.trim()) {
                      void reflections.upsert({ worked: rWorked.trim(), distracted: rDist.trim(), nextStep: rNext.trim(), energy: rEnergy, createdAt: new Date().toISOString() });
                      setRWorked('');
                      setRDist('');
                      setRNext('');
                      notifyToast('Reflection saved to journal.', 'success');
                    }
                  }}
                >
                  Save Reflection
                </Button>
              </div>
            </Card>
          </div>

          <Card padding={16}>
            <div className="sx-eyebrow" style={{ marginBottom: 8 }}>Reflection Journal ({reflections.items.length})</div>
            {reflections.items.length === 0 ? (
              <StateEmpty title="No reflections yet" description="Save a quick post-session reflection above to spot patterns without pressure." />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {reflections.items.slice(0, 8).map((r) => (
                  <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 8, padding: '8px 10px', border: '1px solid var(--sx-border-hairline)', borderRadius: 'var(--sx-radius-sm)', background: 'var(--sx-bg-canvas)' }}>
                    <div style={{ fontSize: '0.82rem' }}>
                      <div style={{ display: 'flex', gap: 6, marginBottom: 4 }}>
                        <Badge>{new Date(r.data.createdAt).toLocaleDateString()}</Badge>
                        <Badge tone="info">Energy: {r.data.energy}</Badge>
                      </div>
                      {r.data.worked && <div><strong>Worked:</strong> {r.data.worked}</div>}
                      {r.data.distracted && <div><strong>Distractor:</strong> {r.data.distracted}</div>}
                      {r.data.nextStep && <div><strong>Next:</strong> {r.data.nextStep}</div>}
                    </div>
                    <Button size="sm" variant="ghost" aria-label="Delete reflection" onClick={() => void reflections.remove(r.id)}>
                      <Trash2 size={14} strokeWidth={1.75} />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'profiles' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card padding={16}>
            <div style={{ fontWeight: 600, fontSize: '0.9rem', marginBottom: 8 }}>Create Custom Profile</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
              <Input aria-label="Profile name" placeholder="e.g. Board Revision" value={newProfName} onChange={(e) => setNewProfName(e.target.value)} />
              <Input aria-label="Profile target minutes" type="number" min={5} max={240} value={newProfMin} onChange={(e) => setNewProfMin(e.target.value)} />
              <Input aria-label="Profile note" placeholder="Rule / focus goal" value={newProfNote} onChange={(e) => setNewProfNote(e.target.value)} />
              <Button variant="primary" size="sm" onClick={() => { if (newProfName.trim()) { void customProfilesCol.upsert({ name: newProfName.trim(), targetMin: Math.max(5, Number(newProfMin) || 45), note: newProfNote.trim() || 'Custom focus block' }); setNewProfName(''); setNewProfNote(''); notifyToast('Custom focus profile saved.', 'success'); } }}>
                <Plus size={14} strokeWidth={1.75} /> Add Profile
              </Button>
            </div>
          </Card>
          <div className="sx-module-grid">
            {allProfiles.map((p) => {
              const cid = '_id' in p ? (p as { _id: string })._id : '';
              return (
                <Card key={p.name + cid} padding={16}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <strong>{p.name}</strong>
                    <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                      <Badge tone={profile === p.name ? 'accent' : 'neutral'}>{profile === p.name ? 'Active' : 'Web Limited'}</Badge>
                      {cid && (
                        <Button size="sm" variant="ghost" aria-label="Delete profile" onClick={() => void customProfilesCol.remove(cid)}>
                          <Trash2 size={14} strokeWidth={1.75} />
                        </Button>
                      )}
                    </div>
                  </div>
                  <p style={{ margin: '0 0 8px', fontSize: '0.78rem', color: 'var(--sx-text-secondary)' }}>
                    Target: {p.targetMin} min · {p.note}
                  </p>
                  <div className="sx-mono" style={{ fontSize: '0.68rem', color: 'var(--sx-text-muted)', marginBottom: 10 }}>
                    Enforced on Web: timer guard, grayscale, mute. OS block: native P11A/B.
                  </div>
                  <Button size="sm" onClick={() => { setProfile(p.name); setCustomMin(String(p.targetMin)); setModeId('custom'); setTab('timer'); }}>
                    Activate Profile
                  </Button>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'lock' && (
        <Card padding={22}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            {locked ? <Lock size={18} strokeWidth={1.75} /> : <Unlock size={18} strokeWidth={1.75} />}
            <strong>Optional PBKDF2-Hashed Study Lock (Persists Across Reload)</strong>
          </div>
          {pinErr && <div style={{ marginBottom: 10 }}><StateError title="Lock Notice" detail={pinErr} /></div>}
          {locked ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 420 }}>
              <StateSuccess message={`Study lock active (PBKDF2-SHA256). Essential allowlist: ${savedLock?.allowlist || allowlist}`} />
              <Input type="password" aria-label="Enter PIN to unlock" placeholder="Enter PIN" value={pinInput} onChange={(e) => setPinInput(e.target.value)} />
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Button variant="primary" disabled={unlockCountdown > 0} onClick={() => void unlockPin()}>
                  {unlockCountdown > 0 ? `Cooldown (${unlockCountdown}s)` : 'Unlock'}
                </Button>
                <Button variant="danger" onClick={() => void emergencyRecover()}>Emergency Recovery</Button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 520 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
                <Input type="password" aria-label="Set lock PIN" placeholder="Set PIN (4+ chars)" value={pinInput} onChange={(e) => setPinInput(e.target.value)} />
                <Input type="number" min={0} max={60} aria-label="Disable delay seconds" placeholder="Delay (sec)" value={delaySec} onChange={(e) => setDelaySec(e.target.value)} />
              </div>
              <Input aria-label="Essential allowlist" placeholder="Essential allowlist (always accessible)" value={allowlist} onChange={(e) => setAllowlist(e.target.value)} />
              <Button variant="primary" style={{ alignSelf: 'flex-start' }} onClick={() => void savePin()}>Enable Lock</Button>
            </div>
          )}
        </Card>
      )}

      {tab === 'analytics' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="sx-module-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
            <Card padding={14}><span className="sx-telemetry-label">1. Total Focus</span><div className="sx-display sx-tabular" style={{ fontSize: '1.5rem' }}>{analytics.totalFocusMin} min</div><span className="sx-telemetry-sub">{analytics.totalSessions} sessions</span></Card>
            <Card padding={14}><span className="sx-telemetry-label">2. Interruptions</span><div className="sx-display sx-tabular" style={{ fontSize: '1.5rem' }}>{analytics.totalInterruptions}</div><span className="sx-telemetry-sub">Pause count</span></Card>
            <Card padding={14}><span className="sx-telemetry-label">3. Distraction Freq</span><div className="sx-display sx-tabular" style={{ fontSize: '1.5rem' }}>{analytics.distractionFrequency}/s</div><span className="sx-telemetry-sub">Avg pauses/session</span></Card>
            <Card padding={14}><span className="sx-telemetry-label">4. Top Distractor</span><div className="sx-display" style={{ fontSize: '1.05rem', marginTop: 4 }}>{analytics.topDistractor}</div><span className="sx-telemetry-sub">Self-reported (OS blocked)</span></Card>
            <Card padding={14}><span className="sx-telemetry-label">5. Peak Hour</span><div className="sx-display sx-tabular" style={{ fontSize: '1.15rem', marginTop: 4 }}>{analytics.peakProductiveHour}</div><span className="sx-telemetry-sub">From real timestamps</span></Card>
            <Card padding={14}><span className="sx-telemetry-label">6. Daily Focus Score</span><div className="sx-display sx-tabular" style={{ fontSize: '1.5rem' }}>{analytics.dailyFocusScore}/100</div><span className="sx-telemetry-sub">60% goal · 40% completion</span></Card>
            <Card padding={14}><span className="sx-telemetry-label">7. Weekly Trend</span><div className="sx-display sx-tabular" style={{ fontSize: '1.5rem' }}>{analytics.weeklyTrendMin.current7d} min</div><span className="sx-telemetry-sub">Δ {analytics.weeklyTrendMin.deltaMin >= 0 ? '+' : ''}{analytics.weeklyTrendMin.deltaMin}m vs prev 7d</span></Card>
            <Card padding={14}><span className="sx-telemetry-label">8. Completion Rate</span><div className="sx-display sx-tabular" style={{ fontSize: '1.5rem' }}>{analytics.completionRatePct}%</div><span className="sx-telemetry-sub">Zero outbound telemetry</span></Card>
          </div>

          <Card padding={16}>
            <div className="sx-eyebrow" style={{ marginBottom: 8 }}>Constructive Non-Shaming Recommendations</div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.86rem', color: 'var(--sx-text-secondary)', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {analytics.recommendations.map((rec, i) => <li key={i}>{rec}</li>)}
            </ul>
          </Card>
        </div>
      )}
    </div>
  );
}

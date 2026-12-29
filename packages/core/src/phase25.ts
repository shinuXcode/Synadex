import type { StudyTask } from './domains';

/* ============================================================================
 * PHASE 2 HELPERS — GOALS (11 TYPES), TIMETABLE GENERATOR & DASHBOARD PRESETS
 * ============================================================================ */

export const GOAL_TYPES = [
  'daily',
  'weekly',
  'monthly',
  'subject',
  'chapter',
  'mock-score',
  'accuracy',
  'revision',
  'hours',
  'exam',
  'custom'
] as const;
export type GoalKind = (typeof GOAL_TYPES)[number];

export interface TimetableBlock {
  id: string;
  label: string;
  startHour: string; // e.g. "08:00"
  endHour: string;   // e.g. "14:00"
  days: string;      // e.g. "Mon–Sat"
}

export interface TimetableSlot {
  taskId: string;
  title: string;
  subject: string;
  date: string;
  startTime: string;
  minutes: number;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h! * 60 + m!;
}

function fmtHHMM(mins: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, mins));
  return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`;
}

/**
 * Generates conflict-free daily study slots respecting holiday blocks,
 * school/coaching fixed blocks, and the user's daily study cap (REQ-061).
 */
export function generateTimetableSlots(
  tasks: StudyTask[],
  todayIso: string,
  dailyCapMinutes: number,
  holidays: string[],
  fixedBlocks: TimetableBlock[],
  dayStartHHMM = '06:00'
): TimetableSlot[] {
  const holidaySet = new Set(holidays);
  const blockedIntervals = fixedBlocks
    .map((b) => ({ start: toMinutes(b.startHour), end: toMinutes(b.endHour) }))
    .filter((b) => b.end > b.start)
    .sort((a, b) => a.start - b.start);

  const addDays = (iso: string, d: number) => {
    const dt = new Date(`${iso}T00:00:00Z`);
    dt.setUTCDate(dt.getUTCDate() + d);
    return dt.toISOString().slice(0, 10);
  };

  const skipBlocked = (cursor: number, duration: number): number => {
    let cur = cursor;
    for (const blk of blockedIntervals) {
      if (cur < blk.end && cur + duration > blk.start) {
        cur = blk.end;
      }
    }
    return cur;
  };

  const pending = tasks
    .filter((t) => !t.completed)
    .sort((a, b) => {
      const rank = { high: 0, medium: 1, low: 2 };
      return rank[a.priority] - rank[b.priority] || a.dueDate.localeCompare(b.dueDate);
    });

  const usedPerDay = new Map<string, number>();
  const cursorPerDay = new Map<string, number>();
  const slots: TimetableSlot[] = [];

  for (const t of pending) {
    let day = t.dueDate < todayIso ? todayIso : t.dueDate;
    let guard = 0;
    while (
      guard < 60 &&
      (holidaySet.has(day) || (usedPerDay.get(day) ?? 0) + t.estimatedMinutes > dailyCapMinutes)
    ) {
      day = addDays(day, 1);
      guard++;
    }
    const baseCursor = cursorPerDay.get(day) ?? toMinutes(dayStartHHMM);
    const slotStart = skipBlocked(baseCursor, t.estimatedMinutes);
    slots.push({
      taskId: t.id,
      title: t.title,
      subject: t.subject,
      date: day,
      startTime: fmtHHMM(slotStart),
      minutes: t.estimatedMinutes
    });
    usedPerDay.set(day, (usedPerDay.get(day) ?? 0) + t.estimatedMinutes);
    cursorPerDay.set(day, slotStart + t.estimatedMinutes + 10); // 10-min built-in break
  }

  return slots;
}

export const DASHBOARD_PRESETS: Record<'minimal' | 'balanced' | 'analytics', string[]> = {
  minimal: ['tasks', 'minutes', 'exams', 'continuation'],
  balanced: ['tasks', 'minutes', 'accuracy', 'fsrs', 'mistakes', 'focus', 'goals', 'exams', 'habits', 'continuation'],
  analytics: ['accuracy', 'fsrs', 'mistakes', 'focus', 'goals', 'habits', 'tasks', 'minutes']
};

/* ============================================================================
 * PHASE 5 HELPERS — 8 LOCAL-ONLY FOCUS ANALYTICS & NON-SHAMING RECS (REQ-077)
 * ============================================================================ */

export interface FocusSessionRecord {
  mode: string;
  profile: string;
  subject?: string;
  durationSec: number;
  interruptions: number;
  completed: boolean;
  endedAt: string;
}

export interface FocusReflectionRecord {
  worked: string;
  distracted: string;
  nextStep: string;
  energy: string;
  createdAt: string;
}

export interface FocusAnalyticsSummary {
  totalFocusMin: number;
  totalSessions: number;
  totalInterruptions: number;
  distractionFrequency: number;
  topDistractor: string;
  peakProductiveHour: string;
  dailyFocusScore: number;
  weeklyTrendMin: { current7d: number; previous7d: number; deltaMin: number };
  completionRatePct: number;
  recommendations: string[];
}

export function computeFocusAnalytics(
  sessions: FocusSessionRecord[],
  reflections: FocusReflectionRecord[],
  dailyGoalMinutes = 120,
  nowMs = Date.now()
): FocusAnalyticsSummary {
  const totalSec = sessions.reduce((s, x) => s + x.durationSec, 0);
  const totalFocusMin = Math.round(totalSec / 60);
  const totalSessions = sessions.length;
  const totalInterruptions = sessions.reduce((s, x) => s + x.interruptions, 0);
  const distractionFrequency = totalSessions > 0 ? Number((totalInterruptions / totalSessions).toFixed(2)) : 0;
  const completedCount = sessions.filter((x) => x.completed).length;
  const completionRatePct = totalSessions > 0 ? Math.round((completedCount / totalSessions) * 100) : 0;

  // Self-reported distractor tally (Web cannot inspect external OS apps!)
  const distMap = new Map<string, number>();
  for (const r of reflections) {
    const label = r.distracted.trim();
    if (!label) continue;
    distMap.set(label, (distMap.get(label) ?? 0) + 1);
  }
  const topDist = Array.from(distMap.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'None reported';

  // Peak productive hour from real session timestamps
  const hourBuckets = new Map<number, number>();
  for (const s of sessions) {
    const dt = new Date(s.endedAt);
    if (Number.isNaN(dt.getTime())) continue;
    const h = dt.getHours();
    hourBuckets.set(h, (hourBuckets.get(h) ?? 0) + s.durationSec);
  }
  const topHourEntry = Array.from(hourBuckets.entries()).sort((a, b) => b[1] - a[1])[0];
  const peakProductiveHour = topHourEntry
    ? `${String(topHourEntry[0]).padStart(2, '0')}:00–${String((topHourEntry[0] + 1) % 24).padStart(2, '0')}:00`
    : 'No sessions yet';

  // Weekly trend: last 7d vs preceding 7d
  const d7 = 7 * 86_400_000;
  const cur7Sec = sessions
    .filter((s) => {
      const t = new Date(s.endedAt).getTime();
      return Number.isFinite(t) && t >= nowMs - d7 && t <= nowMs;
    })
    .reduce((a, b) => a + b.durationSec, 0);
  const prev7Sec = sessions
    .filter((s) => {
      const t = new Date(s.endedAt).getTime();
      return Number.isFinite(t) && t >= nowMs - d7 * 2 && t < nowMs - d7;
    })
    .reduce((a, b) => a + b.durationSec, 0);
  const current7d = Math.round(cur7Sec / 60);
  const previous7d = Math.round(prev7Sec / 60);

  // Transparent Daily Focus Score (0..100): 60% goal attainment + 40% completion consistency
  const todayIso = new Date(nowMs).toISOString().slice(0, 10);
  const todayMin = Math.round(
    sessions
      .filter((s) => s.endedAt.slice(0, 10) === todayIso)
      .reduce((a, b) => a + b.durationSec, 0) / 60
  );
  const goalPart = Math.min(1, todayMin / Math.max(15, dailyGoalMinutes)) * 60;
  const compPart = (completionRatePct / 100) * 40;
  const dailyFocusScore = totalSessions === 0 ? 0 : Math.round(goalPart + compPart);

  // Constructive, non-shaming recommendations
  const recommendations: string[] = [];
  if (totalSessions === 0) {
    recommendations.push('Start with a calm 20-minute Revision Sprint to establish a baseline without pressure.');
  } else {
    if (distractionFrequency >= 2) {
      recommendations.push('Frequent pauses detected — trying shorter 20–25 min blocks with planned 5 min breaks often feels smoother.');
    }
    if (completionRatePct > 0 && completionRatePct < 60) {
      recommendations.push('Ending early happens. Consider trimming your timer length slightly so sessions finish comfortably.');
    }
    if (topDist !== 'None reported') {
      recommendations.push(`Your notes mention "${topDist}" most often — try keeping it out of reach during your next single block.`);
    }
    if (recommendations.length === 0) {
      recommendations.push('Steady rhythm. Protect your peak hour and take full breaks between blocks to stay fresh.');
    }
  }

  return {
    totalFocusMin,
    totalSessions,
    totalInterruptions,
    distractionFrequency,
    topDistractor: topDist,
    peakProductiveHour,
    dailyFocusScore,
    weeklyTrendMin: { current7d, previous7d, deltaMin: current7d - previous7d },
    completionRatePct,
    recommendations
  };
}

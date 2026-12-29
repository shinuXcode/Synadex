import { useEffect, useMemo, useRef, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bookmark,
  CalendarClock,
  Check,
  Download,
  HelpCircle,
  Layers,
  Pencil,
  Pin,
  Plus,
  RotateCcw,
  Trash2
} from 'lucide-react';
import {
  CHART_TYPES,
  computeLearningAnalytics,
  DASHBOARD_PRESETS,
  examTemplateSchema,
  generateTimetableSlots,
  GOAL_TYPES,
  proposeReschedule,
  STARTER_EXAM_PACKS,
  STARTER_FORMULAS,
  type ChartTypeId,
  type ExamTemplate,
  type GoalKind,
  type PostTestMetrics,
  type RescheduleProposalItem,
  type StudyTask,
  type TimetableBlock,
  type TimetableSlot
} from '@synadex/core';
import { EXPANDED_EXAM_PACKS } from '@synadex/core/packs';
import type { WorkspaceRecord } from '@synadex/shared';
import {
  AnimatedTabs,
  Badge,
  Button,
  Card,
  Dialog,
  Input,
  PageIconFrame,
  ProgressBar,
  Select,
  StateEmpty,
  StateError,
  StateLoading,
  Switch
} from '@synadex/ui';
import { AnalyticsChartRenderer } from '../components/AnalyticsCharts';
import { useEntityCollection } from '../hooks/useEntityCollection';
import { useAppStore } from '../store';

type StudyTab = 'dashboard' | 'workspaces' | 'exams' | 'planner' | 'goals' | 'bookmarks';

interface GoalItem {
  title: string;
  target: number;
  current: number;
  unit: string;
  kind: GoalKind;
  isSample?: boolean;
}

interface HabitItem {
  title: string;
  streak: number;
  recoveryDays: number;
  lastChecked: string;
  isSample?: boolean;
}

interface BookmarkItem {
  title: string;
  url: string;
  subject: string;
  chapter?: string;
  note: string;
  isSample?: boolean;
}

interface WidgetConfig {
  id: string;
  label: string;
  visible: boolean;
  pinned?: boolean;
  wide?: boolean;
  formula: string;
}

interface WorkspaceProfile {
  activeExamId: string;
  preferredChartType: ChartTypeId;
  showStreaks?: boolean;
  hideAdvancedWidgets?: boolean;
  dashDaysWindow?: 7 | 30 | 90 | 'all';
}

interface PlannerMeta {
  holidays: string[];
  timetableBlocks: TimetableBlock[];
  lastRescheduleBackup: Array<{ id: string; dueDate: string }>;
}

const DEFAULT_WIDGETS: WidgetConfig[] = [
  { id: 'tasks', label: 'Task Completion', visible: true, formula: 'completed_tasks / total_tasks × 100' },
  { id: 'minutes', label: 'Scheduled Study Load', visible: true, formula: 'Σ estimatedMinutes (pending tasks due today)' },
  { id: 'accuracy', label: 'Mock Accuracy', visible: true, formula: 'Σ correct / Σ attempted × 100' },
  { id: 'fsrs', label: 'FSRS Revision Due', visible: true, formula: 'count(card.due ≤ now)' },
  { id: 'mistakes', label: 'Open Mistakes', visible: true, formula: 'count(mistake.resolved == false)' },
  { id: 'focus', label: 'Focus Minutes', visible: true, formula: 'Σ session.durationSec / 60' },
  { id: 'goals', label: 'Goal Attainment', visible: true, formula: 'mean(min(1, current / target)) × 100' },
  { id: 'exams', label: 'Active Exams', visible: true, formula: 'count(workspace_exams)' },
  { id: 'habits', label: 'Habit Consistency', visible: true, formula: 'mean(streak_days) across active habits' },
  { id: 'continuation', label: 'Smart Continuation', visible: true, formula: 'last saved route + item pointer' }
];

function downloadJson(name: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function StudyHubView() {
  const workspaces = useAppStore((s) => s.workspaces);
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const createWorkspace = useAppStore((s) => s.createWorkspace);
  const setActiveWorkspace = useAppStore((s) => s.setActiveWorkspace);
  const deleteWorkspace = useAppStore((s) => s.deleteWorkspace);
  const setContinuation = useAppStore((s) => s.setContinuation);
  const lastContinuation = useAppStore((s) => s.lastContinuation);
  const setRoute = useAppStore((s) => s.setRoute);
  const notifyToast = useAppStore((s) => s.notifyToast);
  const openManual = useAppStore((s) => s.openManual);
  const dailyCap = useAppStore((s) => s.settings.dailyStudyGoalMinutes);

  const [tab, setTab] = useState<StudyTab>('dashboard');
  const [listRef] = useAutoAnimate<HTMLDivElement>({ duration: 180 });

  const exams = useEntityCollection<ExamTemplate>('exams', true);
  const profileCol = useEntityCollection<WorkspaceProfile>('workspace_profile', true);
  const plannerMetaCol = useEntityCollection<PlannerMeta>('planner_meta', true);
  const tasks = useEntityCollection<StudyTask & { isSample?: boolean }>('tasks', true);
  const goals = useEntityCollection<GoalItem>('goals', true);
  const habits = useEntityCollection<HabitItem>('habits', true);
  const bookmarks = useEntityCollection<BookmarkItem>('bookmarks', true);
  const layouts = useEntityCollection<{ widgets: WidgetConfig[] }>('dashboard_layouts', true);
  const attempts = useEntityCollection<{ finishedAt: string; metrics: PostTestMetrics }>('attempts', false);
  const mistakes = useEntityCollection<{ subject: string; resolved: boolean; repeats: number }>('mistakes', false);
  const cards = useEntityCollection<{ deck: string; fsrsState: { due: string; reps: number; lapses: number } }>('flashcards', false);
  const focusSessions = useEntityCollection<{ startedAt?: string; durationSec: number; interruptions: number; subject?: string }>('focus_sessions', false);
  const discoveryItems = useEntityCollection<{ title: string; approved: boolean }>('discovery_items', false);
  const stagedQuestions = useEntityCollection<{ stem: string }>('crawler_staged_questions', false);
  const stagedBooks = useEntityCollection<{ title: string }>('crawler_staged_books', false);
  const approvedBooks = useEntityCollection<{ title: string }>('library_books', false);
  const storageEstimate = useAppStore((s) => s.storageEstimate);

  const [dashChartTable, setDashChartTable] = useState(false);

  const activeWidgets: WidgetConfig[] = layouts.items[0]?.data.widgets ?? DEFAULT_WIDGETS;
  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId);

  const availableExams = useMemo(() => {
    const map = new Map<string, ExamTemplate>();
    for (const e of exams.items) map.set(e.data.id, e.data);
    for (const p of [...STARTER_EXAM_PACKS, ...EXPANDED_EXAM_PACKS]) {
      if (!map.has(p.id)) map.set(p.id, p);
    }
    return Array.from(map.values());
  }, [exams.items]);

  const [localProfile, setLocalProfile] = useState<WorkspaceProfile | null>(null);
  const profileRef = useRef<WorkspaceProfile | null>(null);
  const savedProfile = localProfile ?? profileCol.items[0]?.data;
  profileRef.current = savedProfile ?? null;

  useEffect(() => {
    if (!localProfile && profileCol.items[0]?.data) {
      setLocalProfile(profileCol.items[0].data);
      profileRef.current = profileCol.items[0].data;
    }
  }, [profileCol.items, localProfile]);

  const showStreaks = savedProfile?.showStreaks ?? true;
  const hideAdvancedWidgets = savedProfile?.hideAdvancedWidgets ?? false;
  const dashDaysWindow = savedProfile?.dashDaysWindow ?? 'all';
  const activeExam = useMemo(() => {
    if (savedProfile?.activeExamId) {
      const hit = availableExams.find((e) => e.id === savedProfile.activeExamId);
      if (hit) return hit;
    }
    return exams.items[0]?.data ?? availableExams[0]!;
  }, [savedProfile?.activeExamId, availableExams, exams.items]);

  const dashChartType: ChartTypeId = savedProfile?.preferredChartType ?? 'subject-comparison';

  const saveProfile = async (patch: Partial<WorkspaceProfile>) => {
    const prev = profileRef.current;
    const next: WorkspaceProfile = {
      activeExamId: patch.activeExamId ?? prev?.activeExamId ?? activeExam.id,
      preferredChartType: patch.preferredChartType ?? prev?.preferredChartType ?? dashChartType,
      showStreaks: patch.showStreaks ?? prev?.showStreaks ?? showStreaks,
      hideAdvancedWidgets: patch.hideAdvancedWidgets ?? prev?.hideAdvancedWidgets ?? hideAdvancedWidgets,
      dashDaysWindow: patch.dashDaysWindow ?? prev?.dashDaysWindow ?? dashDaysWindow
    };
    profileRef.current = next;
    setLocalProfile(next);
    await profileCol.upsert(next, profileCol.items[0]?.id ?? `${activeWorkspaceId}:profile`);
  };

  const plannerMeta: PlannerMeta = plannerMetaCol.items[0]?.data ?? {
    holidays: [],
    timetableBlocks: [],
    lastRescheduleBackup: []
  };
  const holidays = plannerMeta.holidays;
  const timetableBlocks = plannerMeta.timetableBlocks;
  const savePlannerMeta = async (patch: Partial<PlannerMeta>) => {
    await plannerMetaCol.upsert(
      { ...plannerMeta, ...patch },
      plannerMetaCol.items[0]?.id ?? `${activeWorkspaceId}:planner-meta`
    );
  };

  useEffect(() => {
    void setContinuation({ route: 'study', label: 'Study Hub', detail: `Tab: ${tab} · ${activeWs?.name ?? 'Main'}` });
  }, [tab, activeWs?.name, setContinuation]);

  // Workspace form
  const [wsName, setWsName] = useState('');
  const [wsKind, setWsKind] = useState<WorkspaceRecord['kind']>('exam');

  // Custom Exam Builder (10 fields — create OR edit!)
  const [examBuilderOpen, setExamBuilderOpen] = useState(false);
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [editingExamRecordId, setEditingExamRecordId] = useState<string | null>(null);
  const [exName, setExName] = useState('');
  const [exCategory, setExCategory] = useState<ExamTemplate['category']>('custom');
  const [exSubjects, setExSubjects] = useState('Physics, Chemistry, Mathematics');
  const [exChapters, setExChapters] = useState('Kinematics, Thermodynamics, Calculus');
  const [exTopics, setExTopics] = useState('Projectile Motion, Laws of Motion');
  const [exPattern, setExPattern] = useState('MCQ + Numerical');
  const [exTotalMarks, setExTotalMarks] = useState('300');
  const [exDuration, setExDuration] = useState('180');
  const [exPos, setExPos] = useState('4');
  const [exNeg, setExNeg] = useState('-1');
  const [exSchedule, setExSchedule] = useState('2 sessions/day, Sunday full mock');
  const [exTargetDate, setExTargetDate] = useState('');
  const [exTargetScore, setExTargetScore] = useState('220');
  const [exError, setExError] = useState<string | null>(null);

  // Planner form, view mode, filters, timetable blocks & approval reschedule dialog
  const todayIso = new Date().toISOString().slice(0, 10);
  const [plannerView, setPlannerView] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [taskSubFilter, setTaskSubFilter] = useState('all');
  const [taskPriFilter, setTaskPriFilter] = useState('all');
  const [taskStatFilter, setTaskStatFilter] = useState<'all' | 'open' | 'done'>('all');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubject, setTaskSubject] = useState('Physics');
  const [taskDate, setTaskDate] = useState(todayIso);
  const [taskMins, setTaskMins] = useState('45');
  const [taskPriority, setTaskPriority] = useState<StudyTask['priority']>('medium');
  const [taskRecurring, setTaskRecurring] = useState<StudyTask['recurring']>('none');
  const [holidayDate, setHolidayDate] = useState('');
  const [blockLabel, setBlockLabel] = useState('');
  const [blockStart, setBlockStart] = useState('08:00');
  const [blockEnd, setBlockEnd] = useState('14:00');
  const [timetablePreview, setTimetablePreview] = useState<TimetableSlot[] | null>(null);
  const [rescheduleDiff, setRescheduleDiff] = useState<RescheduleProposalItem[] | null>(null);

  // Goals & Habits forms
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('10');
  const [goalUnit, setGoalUnit] = useState('chapters');
  const [goalKind, setGoalKind] = useState<GoalKind>('weekly');
  const [habitTitle, setHabitTitle] = useState('');

  // Bookmark form & filter
  const [bmTitle, setBmTitle] = useState('');
  const [bmUrl, setBmUrl] = useState('');
  const [bmSubject, setBmSubject] = useState('General');
  const [bmChapter, setBmChapter] = useState('');
  const [bmNote, setBmNote] = useState('');
  const [bmFilter, setBmFilter] = useState('');

  const metrics = useMemo(() => {
    const tTotal = tasks.items.length;
    const tDone = tasks.items.filter((i) => i.data.completed).length;
    const dueTodayMins = tasks.items
      .filter((i) => !i.data.completed && i.data.dueDate === todayIso)
      .reduce((s, i) => s + i.data.estimatedMinutes, 0);
    const goalPct =
      goals.items.length > 0
        ? Math.round(
            (goals.items.reduce((s, g) => s + Math.min(1, g.data.current / Math.max(1, g.data.target)), 0) /
              goals.items.length) *
              100
          )
        : 0;
    const avgStreak =
      habits.items.length > 0
        ? Number((habits.items.reduce((s, h) => s + h.data.streak, 0) / habits.items.length).toFixed(1))
        : 0;
    const focusMin = Math.round(focusSessions.items.reduce((s, f) => s + f.data.durationSec, 0) / 60);
    const openMistakes = mistakes.items.filter((m) => !m.data.resolved).length;
    const dueCards = cards.items.filter((c) => new Date(c.data.fsrsState.due).getTime() <= Date.now()).length;
    let sumC = 0;
    let sumA = 0;
    for (const a of attempts.items) {
      sumC += a.data.metrics.correct;
      sumA += a.data.metrics.attempted;
    }
    const accuracyPct = sumA ? Math.round((sumC / sumA) * 100) : 0;
    return { tTotal, tDone, taskPct: tTotal ? Math.round((tDone / tTotal) * 100) : 0, dueTodayMins, goalPct, avgStreak, focusMin, openMistakes, dueCards, accuracyPct };
  }, [tasks.items, goals.items, habits.items, focusSessions.items, mistakes.items, cards.items, attempts.items, todayIso]);

  const dashSnapshot = useMemo(
    () =>
      computeLearningAnalytics({
        attempts: attempts.items.map((a) => ({ finishedAt: a.data.finishedAt, metrics: a.data.metrics })),
        tasks: tasks.items.map((t) => t.data),
        focusSessions: focusSessions.items.map((f) => f.data),
        mistakes: mistakes.items.map((m) => m.data),
        cards: cards.items.map((c) => ({ deck: c.data.deck, due: String(c.data.fsrsState.due), reps: c.data.fsrsState.reps, lapses: c.data.fsrsState.lapses })),
        formulaCount: STARTER_FORMULAS.length,
        totalEntities: storageEstimate?.recordCounts.entity_records ?? 0,
        examSubjects: activeExam.subjects.map((s) => s.title),
        daysWindow: dashDaysWindow
      }),
    [attempts.items, tasks.items, focusSessions.items, mistakes.items, cards.items, storageEstimate, activeExam.subjects, dashDaysWindow]
  );

  const daysUntilTarget = useMemo(() => {
    if (!activeExam.targetDate) return null;
    const diff = Math.ceil((new Date(`${activeExam.targetDate}T00:00:00Z`).getTime() - new Date(`${todayIso}T00:00:00Z`).getTime()) / 86_400_000);
    return Number.isFinite(diff) ? diff : null;
  }, [activeExam.targetDate, todayIso]);

  const hasSampleData = useMemo(
    () => tasks.items.some((t) => t.data.isSample) || goals.items.some((g) => g.data.isSample) || habits.items.some((h) => h.data.isSample) || bookmarks.items.some((b) => b.data.isSample),
    [tasks.items, goals.items, habits.items, bookmarks.items]
  );

  const loadSampleWorkspace = async () => {
    const firstSub = activeExam.subjects[0]?.title ?? 'General';
    await tasks.upsert({ id: `sample-t-${Date.now()}`, title: `[SAMPLE] Read ${firstSub} summary`, subject: firstSub, dueDate: todayIso, estimatedMinutes: 30, priority: 'medium', completed: false, recurring: 'none', isSample: true });
    await goals.upsert({ title: `[SAMPLE] Complete 2 ${firstSub} chapters`, target: 2, current: 1, unit: 'chapters', kind: 'weekly', isSample: true });
    await habits.upsert({ title: `[SAMPLE] Daily 20 min review`, streak: 3, recoveryDays: 1, lastChecked: todayIso, isSample: true });
    await bookmarks.upsert({ title: `[SAMPLE] Official syllabus notice`, url: '', subject: firstSub, chapter: 'Intro', note: 'Removable sample item', isSample: true });
    notifyToast('Loaded opt-in [SAMPLE] items. Remove anytime in 1 click.', 'success');
  };

  const removeSampleWorkspace = async () => {
    for (const t of tasks.items) if (t.data.isSample) await tasks.remove(t.id);
    for (const g of goals.items) if (g.data.isSample) await goals.remove(g.id);
    for (const h of habits.items) if (h.data.isSample) await habits.remove(h.id);
    for (const b of bookmarks.items) if (b.data.isSample) await bookmarks.remove(b.id);
    notifyToast('Removed all [SAMPLE] items cleanly.', 'success');
  };

  const pinWidget = async (id: string) => {
    const next = activeWidgets.map((w) => (w.id === id ? { ...w, pinned: !w.pinned } : w));
    next.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
    await layouts.upsert({ widgets: next }, layouts.items[0]?.id);
  };

  const toggleWideWidget = async (id: string) => {
    const next = activeWidgets.map((w) => (w.id === id ? { ...w, wide: !w.wide } : w));
    await layouts.upsert({ widgets: next }, layouts.items[0]?.id);
  };

  const applyDashboardPreset = async (presetKey: 'minimal' | 'balanced' | 'analytics') => {
    const keep = new Set(DASHBOARD_PRESETS[presetKey]);
    const next = DEFAULT_WIDGETS.map((w) => ({ ...w, visible: keep.has(w.id) }));
    await layouts.upsert({ widgets: next }, layouts.items[0]?.id);
    notifyToast(`Applied "${presetKey}" dashboard preset.`, 'success');
  };

  const moveWidget = async (idx: number, dir: -1 | 1) => {
    const next = [...activeWidgets];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target]!, next[idx]!];
    await layouts.upsert({ widgets: next }, layouts.items[0]?.id);
  };

  const toggleWidget = async (id: string) => {
    const next = activeWidgets.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w));
    await layouts.upsert({ widgets: next }, layouts.items[0]?.id);
  };

  const installStarterPack = async (pack: ExamTemplate) => {
    if (exams.items.some((e) => e.data.id === pack.id)) {
      notifyToast(`${pack.name} is already added to this workspace.`, 'error');
      return;
    }
    await exams.upsert(pack, `${activeWorkspaceId}:${pack.id}`);
    await saveProfile({ activeExamId: pack.id });
    notifyToast(`Added & activated ${pack.name} on dashboard (0 fake PYQs).`, 'success');
  };

  const openEditExam = (recordId: string, ex: ExamTemplate) => {
    setEditingExamId(ex.id);
    setEditingExamRecordId(recordId);
    setExName(ex.name);
    setExCategory(ex.category);
    setExSubjects(ex.subjects.map((s) => s.title).join(', '));
    setExChapters(Array.from(new Set(ex.subjects.flatMap((s) => s.chapters.map((c) => c.title)))).join(', '));
    setExTopics(Array.from(new Set(ex.subjects.flatMap((s) => s.chapters.flatMap((c) => c.topics.map((t) => t.title))))).join(', '));
    setExPattern(ex.pattern);
    setExTotalMarks(String(ex.totalMarks));
    setExDuration(String(ex.durationMinutes));
    setExPos(String(ex.marking.correct));
    setExNeg(String(ex.marking.incorrect));
    setExSchedule(ex.scheduleNotes);
    setExTargetDate(ex.targetDate);
    setExTargetScore(String(ex.targetScore));
    setExError(null);
    setExamBuilderOpen(true);
  };

  const saveCustomExam = async () => {
    setExError(null);
    const subjectNames = exSubjects.split(',').map((s) => s.trim()).filter(Boolean);
    const chapterNames = exChapters.split(',').map((s) => s.trim()).filter(Boolean);
    const topicNames = exTopics.split(',').map((s) => s.trim()).filter(Boolean);
    const candidate = {
      id: editingExamId ?? `custom-${Date.now()}`,
      name: exName.trim(),
      category: exCategory,
      pattern: exPattern.trim(),
      durationMinutes: Number(exDuration),
      totalMarks: Number(exTotalMarks),
      marking: { correct: Number(exPos), incorrect: Number(exNeg), unattempted: 0, partial: false },
      scheduleNotes: exSchedule.trim(),
      targetDate: exTargetDate,
      targetScore: Number(exTargetScore) || 0,
      subjects: subjectNames.map((sub, si) => ({
        id: `s-${si}`,
        title: sub,
        chapters: chapterNames.map((ch, ci) => ({
          id: `c-${si}-${ci}`,
          title: ch,
          topics: topicNames.map((tp, ti) => ({ id: `t-${si}-${ci}-${ti}`, title: tp }))
        }))
      })),
      meta: { source: 'User Custom Builder', license: 'Personal', version: '1.0.0', verified: true, containsPyqs: false as const }
    };
    const parsed = examTemplateSchema.safeParse(candidate);
    if (!parsed.success) {
      setExError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(' · '));
      return;
    }
    await exams.upsert(parsed.data, editingExamRecordId ?? undefined);
    await saveProfile({ activeExamId: parsed.data.id });
    setExamBuilderOpen(false);
    setEditingExamId(null);
    setEditingExamRecordId(null);
    setExName('');
    notifyToast(`Saved & activated "${parsed.data.name}" on dashboard.`, 'success');
  };

  const addTask = async () => {
    if (!taskTitle.trim()) return;
    await tasks.upsert({
      id: `t-${Date.now()}`,
      title: taskTitle.trim(),
      subject: taskSubject.trim() || 'General',
      dueDate: taskDate,
      estimatedMinutes: Math.max(5, Number(taskMins) || 45),
      priority: taskPriority,
      completed: false,
      recurring: taskRecurring
    });
    setTaskTitle('');
    notifyToast('Task saved to planner.', 'success');
  };

  const openReschedulePreview = () => {
    const rawTasks = tasks.items.map((i) => ({ ...i.data, id: i.id }));
    const diff = proposeReschedule(rawTasks, todayIso, dailyCap, holidays);
    setRescheduleDiff(diff);
  };

  const applyReschedule = async () => {
    if (!rescheduleDiff) return;
    const backup = rescheduleDiff
      .map((d) => ({ id: d.taskId, dueDate: d.fromDate }));
    for (const item of rescheduleDiff) {
      const found = tasks.items.find((t) => t.id === item.taskId);
      if (found) await tasks.upsert({ ...found.data, dueDate: item.toDate }, found.id);
    }
    await savePlannerMeta({ lastRescheduleBackup: backup });
    setRescheduleDiff(null);
    notifyToast(`Rescheduled ${rescheduleDiff.length} tasks atomically (Undo ready).`, 'success');
  };

  const undoLastReschedule = async () => {
    if (plannerMeta.lastRescheduleBackup.length === 0) return;
    for (const item of plannerMeta.lastRescheduleBackup) {
      const found = tasks.items.find((t) => t.id === item.id);
      if (found) await tasks.upsert({ ...found.data, dueDate: item.dueDate }, found.id);
    }
    await savePlannerMeta({ lastRescheduleBackup: [] });
    notifyToast('Reverted last reschedule cleanly.', 'success');
  };

  const filteredTasks = useMemo(() => {
    const horizon = plannerView === 'daily' ? 0 : plannerView === 'weekly' ? 7 : 31;
    return tasks.items.filter((t) => {
      if (taskSubFilter !== 'all' && t.data.subject !== taskSubFilter) return false;
      if (taskPriFilter !== 'all' && t.data.priority !== taskPriFilter) return false;
      if (taskStatFilter === 'open' && t.data.completed) return false;
      if (taskStatFilter === 'done' && !t.data.completed) return false;
      if (plannerView !== 'daily' && t.data.dueDate) {
        const diffDays = (new Date(`${t.data.dueDate}T00:00:00Z`).getTime() - new Date(`${todayIso}T00:00:00Z`).getTime()) / 86_400_000;
        if (diffDays > horizon) return false;
      }
      return true;
    });
  }, [tasks.items, taskSubFilter, taskPriFilter, taskStatFilter, plannerView, todayIso]);

  const taskSubjects = useMemo(() => Array.from(new Set(tasks.items.map((t) => t.data.subject))), [tasks.items]);

  const visibleWidgets = useMemo(() => {
    const advancedIds = new Set(['accuracy', 'fsrs', 'mistakes', 'focus']);
    return activeWidgets.filter((w) => w.visible && (!hideAdvancedWidgets || !advancedIds.has(w.id)));
  }, [activeWidgets, hideAdvancedWidgets]);

  const loadingAny = exams.loading || tasks.loading || goals.loading;
  if (loadingAny && exams.items.length === 0 && tasks.items.length === 0) {
    return <StateLoading label="Loading Study Hub from local storage…" />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12, paddingBottom: 16, borderBottom: '1px solid var(--sx-border-hairline)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <PageIconFrame>
            <Layers size={20} strokeWidth={1.75} />
          </PageIconFrame>
          <div>
            <span className="sx-eyebrow">Phase 2 · Isolated Desk</span>
            <h1 className="sx-display" style={{ margin: '2px 0 4px', fontSize: 'clamp(1.8rem, 2.8vw, 2.3rem)' }}>
              Study Hub
            </h1>
            <p style={{ margin: 0, color: 'var(--sx-text-secondary)', fontSize: '0.9rem' }}>
              Active workspace: <strong style={{ color: 'var(--sx-text-primary)' }}>{activeWs?.name ?? 'Main Study Desk'}</strong> ({activeWs?.kind ?? 'default'})
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <Select
            aria-label="Switch active workspace"
            value={activeWorkspaceId}
            onChange={(e) => void setActiveWorkspace(e.target.value)}
          >
            {workspaces.map((w) => (
              <option key={w.id} value={w.id}>{w.name} ({w.kind})</option>
            ))}
          </Select>
          <Button size="sm" onClick={() => setTab('exams')}><Plus size={14} strokeWidth={1.75} /> Add Exam</Button>
          <Button size="sm" variant="ghost" aria-label="Open Study Hub manual" onClick={() => openManual(tab === 'exams' ? 'exam-setup' : tab === 'planner' ? 'study-planner' : 'dashboard')}>
            <HelpCircle size={14} strokeWidth={1.75} /> Help
          </Button>
        </div>
      </header>

      <AnimatedTabs
        layoutGroup="study-hub"
        ariaLabel="Study Hub sections"
        active={tab}
        onChange={setTab}
        items={[
          { id: 'dashboard', label: 'Dashboard' },
          { id: 'workspaces', label: 'Workspaces', count: workspaces.length },
          { id: 'exams', label: 'Exams', count: exams.items.length },
          { id: 'planner', label: 'Planner', count: tasks.items.length },
          { id: 'goals', label: 'Goals & Habits', count: goals.items.length + habits.items.length },
          { id: 'bookmarks', label: 'Bookmarks', count: bookmarks.items.length }
        ]}
      />

      {tab === 'dashboard' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <Card padding={18}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
              <div style={{ flex: 1, minWidth: 240 }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 6 }}>
                  <Badge tone="accent">{activeExam.category}</Badge>
                  <span className="sx-eyebrow">Active Exam / School Window (Not Locked to JEE)</span>
                </div>
                <h2 className="sx-display" style={{ margin: '0 0 6px', fontSize: '1.45rem' }}>{activeExam.name}</h2>
                <p style={{ margin: '0 0 8px', fontSize: '0.84rem', color: 'var(--sx-text-secondary)' }}>
                  {activeExam.pattern} · {activeExam.totalMarks} marks · {activeExam.durationMinutes} min · Marking +{activeExam.marking.correct}/{activeExam.marking.incorrect}
                  {activeExam.targetScore > 0 ? ` · Target: ${activeExam.targetScore}` : ''}
                  {activeExam.targetDate ? ` · Due: ${activeExam.targetDate}` : ''}
                  {daysUntilTarget !== null ? ` · ${daysUntilTarget >= 0 ? `${daysUntilTarget} days left` : `${Math.abs(daysUntilTarget)}d past target`}` : ''}
                </p>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {activeExam.subjects.map((sub) => (
                    <Badge key={sub.id}>{sub.title} ({sub.chapters.length} ch)</Badge>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <Select
                  aria-label="Select dashboard exam or school"
                  value={activeExam.id}
                  onChange={(e) => void saveProfile({ activeExamId: e.target.value })}
                >
                  {availableExams.map((ex) => (
                    <option key={ex.id} value={ex.id}>{ex.name} ({ex.category})</option>
                  ))}
                </Select>
                <Button size="sm" onClick={() => setTab('exams')}>
                  <Plus size={14} strokeWidth={1.75} /> Add School / Exam
                </Button>
              </div>
            </div>
          </Card>

          <Card padding={18}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              <span className="sx-eyebrow">Dashboard Graph Window — {CHART_TYPES.find((c) => c.id === dashChartType)?.label} ({activeExam.name})</span>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <Select
                  aria-label="Dashboard time range"
                  value={String(dashDaysWindow)}
                  onChange={(e) => void saveProfile({ dashDaysWindow: e.target.value === 'all' ? 'all' : Number(e.target.value) as 7 | 30 | 90 })}
                >
                  <option value="all">All time</option>
                  <option value="7">7d</option>
                  <option value="30">30d</option>
                  <option value="90">90d</option>
                </Select>
                <Select
                  aria-label="Select dashboard chart type"
                  value={dashChartType}
                  onChange={(e) => void saveProfile({ preferredChartType: e.target.value as ChartTypeId })}
                >
                  {CHART_TYPES.map((ct) => (
                    <option key={ct.id} value={ct.id}>{ct.label}</option>
                  ))}
                </Select>
                <Button size="sm" onClick={() => setDashChartTable((v) => !v)}>
                  {dashChartTable ? 'Show Chart' : 'Accessible Table'}
                </Button>
              </div>
            </div>
            <AnalyticsChartRenderer chartType={dashChartType} snapshot={dashSnapshot} showTable={dashChartTable} />
          </Card>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="sx-eyebrow">Widgets &amp; Presets</span>
              <Button size="sm" variant="ghost" onClick={() => void applyDashboardPreset('minimal')}>Minimal</Button>
              <Button size="sm" variant="ghost" onClick={() => void applyDashboardPreset('balanced')}>Balanced</Button>
              <Button size="sm" variant="ghost" onClick={() => void applyDashboardPreset('analytics')}>Analytics</Button>
              {hasSampleData ? (
                <Button size="sm" variant="danger" onClick={() => void removeSampleWorkspace()}>Remove Sample Data</Button>
              ) : (
                <Button size="sm" variant="ghost" onClick={() => void loadSampleWorkspace()}>Load Sample Workspace</Button>
              )}
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.78rem' }}>
                <Switch label="Hide advanced metrics" checked={hideAdvancedWidgets} onChange={(v) => void saveProfile({ hideAdvancedWidgets: v })} />
                Hide advanced
              </label>
              <Button size="sm" variant="ghost" onClick={() => void layouts.upsert({ widgets: DEFAULT_WIDGETS }, layouts.items[0]?.id)}>
                <RotateCcw size={14} strokeWidth={1.75} /> Restore Layout
              </Button>
            </div>
          </div>
          <div className="sx-module-grid">
            {visibleWidgets.map((w) => {
              const realIdx = activeWidgets.findIndex((x) => x.id === w.id);
              return (
                <Card key={w.id} padding={16} style={w.wide ? { gridColumn: 'span 2' } : undefined}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                    <span className="sx-eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      {w.pinned && <Pin size={11} style={{ color: 'var(--sx-accent-primary)' }} />}
                      {w.label}
                    </span>
                    <div style={{ display: 'flex', gap: 2 }}>
                      <Button size="sm" variant="ghost" aria-label={w.pinned ? `Unpin ${w.label}` : `Pin ${w.label}`} onClick={() => void pinWidget(w.id)}><Pin size={13} /></Button>
                      <Button size="sm" variant="ghost" aria-label={`Resize ${w.label}`} onClick={() => void toggleWideWidget(w.id)}>{w.wide ? '1×' : '2×'}</Button>
                      <Button size="sm" variant="ghost" aria-label={`Move ${w.label} up`} onClick={() => void moveWidget(realIdx, -1)}><ArrowUp size={13} /></Button>
                      <Button size="sm" variant="ghost" aria-label={`Move ${w.label} down`} onClick={() => void moveWidget(realIdx, 1)}><ArrowDown size={13} /></Button>
                    </div>
                  </div>
                  {w.id === 'tasks' && (
                    <>
                      <div className="sx-display sx-tabular" style={{ fontSize: '1.8rem', marginBottom: 6 }}>{metrics.taskPct}%</div>
                      <ProgressBar value={metrics.taskPct} label="Task completion" />
                      <div style={{ fontSize: '0.78rem', color: 'var(--sx-text-secondary)', marginTop: 6 }}>{metrics.tDone} / {metrics.tTotal} tasks done</div>
                    </>
                  )}
                  {w.id === 'minutes' && (
                    <>
                      <div className="sx-display sx-tabular" style={{ fontSize: '1.8rem' }}>{metrics.dueTodayMins} min</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--sx-text-secondary)', marginTop: 4 }}>Daily cap: {dailyCap} min</div>
                    </>
                  )}
                  {w.id === 'accuracy' && (
                    <>
                      <div className="sx-display sx-tabular" style={{ fontSize: '1.8rem', marginBottom: 6 }}>{metrics.accuracyPct}%</div>
                      <ProgressBar value={metrics.accuracyPct} label="Mock accuracy" />
                    </>
                  )}
                  {w.id === 'fsrs' && (
                    <div className="sx-display sx-tabular" style={{ fontSize: '1.8rem' }}>{metrics.dueCards} due</div>
                  )}
                  {w.id === 'mistakes' && (
                    <div className="sx-display sx-tabular" style={{ fontSize: '1.8rem' }}>{metrics.openMistakes} open</div>
                  )}
                  {w.id === 'focus' && (
                    <div className="sx-display sx-tabular" style={{ fontSize: '1.8rem' }}>{metrics.focusMin} min</div>
                  )}
                  {w.id === 'goals' && (
                    <>
                      <div className="sx-display sx-tabular" style={{ fontSize: '1.8rem', marginBottom: 6 }}>{metrics.goalPct}%</div>
                      <ProgressBar value={metrics.goalPct} label="Goal attainment" />
                    </>
                  )}
                  {w.id === 'exams' && (
                    <div className="sx-display sx-tabular" style={{ fontSize: '1.8rem' }}>{exams.items.length}</div>
                  )}
                  {w.id === 'habits' && (
                    <div className="sx-display sx-tabular" style={{ fontSize: '1.8rem' }}>
                      {showStreaks ? `${metrics.avgStreak} d` : 'Hidden'}
                    </div>
                  )}
                  {w.id === 'continuation' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>{lastContinuation?.label ?? 'None yet'}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--sx-text-secondary)' }}>{lastContinuation?.detail ?? 'Open any tool to track resume pointer.'}</div>
                    </div>
                  )}
                  <div title={w.formula} className="sx-mono" style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--sx-border-hairline)', fontSize: '0.67rem', color: 'var(--sx-text-muted)' }}>
                    formula: {w.formula}
                  </div>
                </Card>
              );
            })}
          </div>

          <Card padding={16}>
            <div style={{ fontWeight: 600, fontSize: '0.875rem', marginBottom: 10 }}>Customize Visible Widgets</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
              {activeWidgets.map((w) => (
                <label key={w.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.8125rem' }}>
                  <Switch label={`Show ${w.label}`} checked={w.visible} onChange={() => void toggleWidget(w.id)} />
                  <span>{w.label}</span>
                </label>
              ))}
            </div>
          </Card>

          <Card padding={16}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <div>
                <div className="sx-eyebrow">Resource Updates (REQ-053)</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--sx-text-secondary)' }}>
                  Live local counts from Discovery &amp; Legal Exam Crawler staging queues — zero unapproved auto-imports.
                </div>
              </div>
              <Button size="sm" onClick={() => setRoute('ecosystem')}>
                Open Discovery &amp; Cal <ArrowRight size={13} />
              </Button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
              <div style={{ padding: '10px 12px', borderRadius: 'var(--sx-radius-sm)', border: '1px solid var(--sx-border-hairline)', background: 'var(--sx-bg-canvas)' }}>
                <div className="sx-eyebrow">Staged Qs</div>
                <div className="sx-display sx-tabular" style={{ fontSize: '1.35rem' }}>{stagedQuestions.items.length}</div>
              </div>
              <div style={{ padding: '10px 12px', borderRadius: 'var(--sx-radius-sm)', border: '1px solid var(--sx-border-hairline)', background: 'var(--sx-bg-canvas)' }}>
                <div className="sx-eyebrow">Staged Books</div>
                <div className="sx-display sx-tabular" style={{ fontSize: '1.35rem' }}>{stagedBooks.items.length}</div>
              </div>
              <div style={{ padding: '10px 12px', borderRadius: 'var(--sx-radius-sm)', border: '1px solid var(--sx-border-hairline)', background: 'var(--sx-bg-canvas)' }}>
                <div className="sx-eyebrow">Manual Queue</div>
                <div className="sx-display sx-tabular" style={{ fontSize: '1.35rem' }}>{discoveryItems.items.filter((i) => !i.data.approved).length}</div>
              </div>
              <div style={{ padding: '10px 12px', borderRadius: 'var(--sx-radius-sm)', border: '1px solid var(--sx-border-hairline)', background: 'var(--sx-bg-canvas)' }}>
                <div className="sx-eyebrow">Approved Books</div>
                <div className="sx-display sx-tabular" style={{ fontSize: '1.35rem' }}>{approvedBooks.items.length}</div>
              </div>
            </div>
          </Card>

          <Card padding={16}>
            <div className="sx-eyebrow" style={{ marginBottom: 10 }}>8 Quick Actions</div>
            <div className="sx-action-rail">
              <Button size="sm" variant="primary" onClick={() => setRoute('focus')}>Start Focus Session</Button>
              <Button size="sm" onClick={() => setRoute('focus')}>Pomodoro Timer</Button>
              <Button size="sm" onClick={() => setTab('planner')}>Resume Plan</Button>
              <Button size="sm" onClick={() => setRoute('mastery')}>Revise FSRS Cards</Button>
              <Button size="sm" onClick={() => setRoute('practice')}>Quick Mock Test</Button>
              <Button size="sm" onClick={() => setRoute('library')}>Recent Notes</Button>
              <Button size="sm" onClick={() => setTab('bookmarks')}>Saved Links</Button>
              <Button size="sm" onClick={() => setTab('exams')}>Unfinished Syllabus <ArrowRight size={13} /></Button>
            </div>
          </Card>
        </div>
      )}

      {tab === 'workspaces' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card padding={18}>
            <div style={{ fontWeight: 600, fontSize: '0.9rem', marginBottom: 10 }}>Create Isolated Workspace</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Input aria-label="Workspace name" placeholder="e.g. JEE Dropper Desk" value={wsName} onChange={(e) => setWsName(e.target.value)} style={{ flex: 1, minWidth: 200 }} />
              <Select aria-label="Workspace kind" value={wsKind} onChange={(e) => setWsKind(e.target.value as WorkspaceRecord['kind'])}>
                <option value="jee">JEE</option>
                <option value="school">School</option>
                <option value="coding">Coding</option>
                <option value="revision">Revision</option>
                <option value="exam">Exam</option>
                <option value="custom">Custom</option>
              </Select>
              <Button variant="primary" onClick={() => { void createWorkspace(wsName, wsKind); setWsName(''); }}>
                <Plus size={15} /> Create &amp; Switch
              </Button>
            </div>
          </Card>
          <div ref={listRef} className="sx-module-grid">
            {workspaces.map((w) => (
              <Card key={w.id} padding={16}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontWeight: 600 }}>{w.name}</span>
                  <Badge tone={w.id === activeWorkspaceId ? 'accent' : 'neutral'}>{w.id === activeWorkspaceId ? 'Active' : w.kind}</Badge>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {w.id !== activeWorkspaceId && (
                    <Button size="sm" onClick={() => void setActiveWorkspace(w.id)}>Switch</Button>
                  )}
                  {w.id !== 'default' && workspaces.length > 1 && (
                    <Button size="sm" variant="danger" aria-label="Delete workspace" onClick={() => void deleteWorkspace(w.id)}><Trash2 size={14} strokeWidth={1.75} /></Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'exams' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <span className="sx-eyebrow">Verified Starter Syllabus Packs (Structure Only — 0 Fake PYQs)</span>
            <Button variant="primary" size="sm" onClick={() => setExamBuilderOpen(true)}><Plus size={14} /> Custom Exam Builder</Button>
          </div>

          <div className="sx-module-grid">
            {STARTER_EXAM_PACKS.map((pack) => (
              <Card key={pack.id} padding={16}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <span style={{ fontWeight: 600 }}>{pack.name}</span>
                  <Badge tone="success">Verified</Badge>
                </div>
                <p style={{ margin: '0 0 8px', fontSize: '0.78rem', color: 'var(--sx-text-secondary)' }}>{pack.pattern}</p>
                <div className="sx-mono" style={{ fontSize: '0.7rem', color: 'var(--sx-text-muted)', marginBottom: 10 }}>
                  {pack.totalMarks} marks · {pack.durationMinutes} min · {pack.meta.license}
                </div>
                <Button size="sm" onClick={() => void installStarterPack(pack)}>Add to Workspace</Button>
              </Card>
            ))}
          </div>

          <h2 className="sx-display" style={{ margin: '8px 0 0', fontSize: '1.3rem' }}>Active Workspace Exams</h2>
          {exams.items.length === 0 ? (
            <StateEmpty
              title="No exams added to this workspace"
              description="Add a verified starter syllabus pack above or build a custom 10-field examination."
              actionLabel="Build Custom Exam"
              onAction={() => setExamBuilderOpen(true)}
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {exams.items.map((item) => (
                <Card key={item.id} padding={16}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 10, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontWeight: 600 }}>{item.data.name}</span>
                        <Badge tone="accent">{item.data.category}</Badge>
                        <Badge tone="neutral">{item.data.meta.source}</Badge>
                      </div>
                      <p style={{ margin: '4px 0', fontSize: '0.82rem', color: 'var(--sx-text-secondary)' }}>
                        {item.data.pattern} · Marking: +{item.data.marking.correct} / {item.data.marking.incorrect} · Target: {item.data.targetScore || '—'}
                        {item.data.targetDate ? ` by ${item.data.targetDate}` : ''}
                      </p>
                      <div style={{ fontSize: '0.78rem', color: 'var(--sx-text-muted)' }}>
                        Subjects: {item.data.subjects.map((s) => `${s.title} (${s.chapters.length} ch)`).join(' · ')}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <Button size="sm" variant={activeExam.id === item.data.id ? 'primary' : 'secondary'} onClick={() => { void saveProfile({ activeExamId: item.data.id }); setTab('dashboard'); }}>
                        {activeExam.id === item.data.id ? 'Active' : 'Use on Dashboard'}
                      </Button>
                      <Button size="sm" variant="ghost" aria-label="Edit exam" onClick={() => openEditExam(item.id, item.data)}>
                        <Pencil size={14} strokeWidth={1.75} />
                      </Button>
                      <Button size="sm" variant="ghost" aria-label="Export exam JSON" onClick={() => downloadJson(`${item.data.id}.json`, item.data)}>
                        <Download size={14} strokeWidth={1.75} />
                      </Button>
                      <Button size="sm" variant="danger" aria-label="Delete exam" onClick={() => void exams.remove(item.id)}>
                        <Trash2 size={14} strokeWidth={1.75} />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'planner' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card padding={16}>
            <div style={{ fontWeight: 600, fontSize: '0.9rem', marginBottom: 10 }}>Add Study Task</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
              <Input aria-label="Task title" placeholder="e.g. Solve rotational problems" value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} />
              <Input aria-label="Task subject" placeholder="Subject" value={taskSubject} onChange={(e) => setTaskSubject(e.target.value)} />
              <Input aria-label="Due date" type="date" value={taskDate} onChange={(e) => setTaskDate(e.target.value)} />
              <Input aria-label="Estimated minutes" type="number" min={5} max={600} value={taskMins} onChange={(e) => setTaskMins(e.target.value)} />
              <Select aria-label="Priority" value={taskPriority} onChange={(e) => setTaskPriority(e.target.value as StudyTask['priority'])}>
                <option value="high">High priority</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </Select>
              <Select aria-label="Recurrence" value={taskRecurring} onChange={(e) => setTaskRecurring(e.target.value as StudyTask['recurring'])}>
                <option value="none">One-time</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
              </Select>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <Button variant="primary" size="sm" onClick={() => void addTask()}><Plus size={14} strokeWidth={1.75} /> Add Task</Button>
              <Button size="sm" onClick={openReschedulePreview}><CalendarClock size={14} strokeWidth={1.75} /> Propose Reschedule</Button>
              <Button size="sm" onClick={() => setTimetablePreview(generateTimetableSlots(tasks.items.map((i) => ({ ...i.data, id: i.id })), todayIso, dailyCap, holidays, timetableBlocks))}>
                Generate Timetable
              </Button>
              {plannerMeta.lastRescheduleBackup.length > 0 && (
                <Button size="sm" variant="ghost" onClick={() => void undoLastReschedule()}>
                  <RotateCcw size={14} strokeWidth={1.75} /> Undo Reschedule
                </Button>
              )}
              <Input aria-label="Holiday block date" type="date" value={holidayDate} onChange={(e) => setHolidayDate(e.target.value)} style={{ width: 165 }} />
              <Button size="sm" variant="ghost" onClick={() => { if (holidayDate) { void savePlannerMeta({ holidays: [...new Set([...holidays, holidayDate])] }); setHolidayDate(''); } }}>
                Add Holiday Block
              </Button>
              {holidays.length > 0 && <Badge tone="warning">{holidays.length} holiday block(s) saved</Badge>}
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap', alignItems: 'center', paddingTop: 10, borderTop: '1px solid var(--sx-border-hairline)' }}>
              <Input aria-label="Fixed block label" placeholder="School / Coaching block" value={blockLabel} onChange={(e) => setBlockLabel(e.target.value)} style={{ width: 190 }} />
              <Input aria-label="Block start" type="time" value={blockStart} onChange={(e) => setBlockStart(e.target.value)} style={{ width: 115 }} />
              <Input aria-label="Block end" type="time" value={blockEnd} onChange={(e) => setBlockEnd(e.target.value)} style={{ width: 115 }} />
              <Button size="sm" variant="ghost" onClick={() => { if (blockLabel.trim()) { void savePlannerMeta({ timetableBlocks: [...timetableBlocks, { id: `blk-${Date.now()}`, label: blockLabel.trim(), startHour: blockStart, endHour: blockEnd, days: 'Daily' }] }); setBlockLabel(''); } }}>
                Add Fixed Block
              </Button>
              {timetableBlocks.map((b) => (
                <Badge key={b.id}>{b.label} {b.startHour}–{b.endHour}</Badge>
              ))}
            </div>
          </Card>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <Select aria-label="Planner view mode" value={plannerView} onChange={(e) => setPlannerView(e.target.value as 'daily' | 'weekly' | 'monthly')}>
              <option value="daily">Daily (All due)</option>
              <option value="weekly">Weekly (Next 7d)</option>
              <option value="monthly">Monthly (Next 31d)</option>
            </Select>
            <Select aria-label="Filter task subject" value={taskSubFilter} onChange={(e) => setTaskSubFilter(e.target.value)}>
              <option value="all">All subjects</option>
              {taskSubjects.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
            <Select aria-label="Filter task priority" value={taskPriFilter} onChange={(e) => setTaskPriFilter(e.target.value)}>
              <option value="all">All priorities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </Select>
            <Select aria-label="Filter task status" value={taskStatFilter} onChange={(e) => setTaskStatFilter(e.target.value as 'all' | 'open' | 'done')}>
              <option value="all">All statuses</option>
              <option value="open">Pending</option>
              <option value="done">Completed</option>
            </Select>
          </div>

          {timetablePreview && (
            <Card padding={14}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span className="sx-eyebrow">Generated Timetable Preview (Avoids Holidays &amp; Fixed Blocks)</span>
                <Button size="sm" variant="ghost" onClick={() => setTimetablePreview(null)}>Close</Button>
              </div>
              {timetablePreview.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--sx-text-muted)' }}>No pending tasks to slot.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {timetablePreview.map((s) => (
                    <div key={s.taskId} className="sx-mono" style={{ fontSize: '0.76rem' }}>
                      {s.date} · {s.startTime} ({s.minutes}m) — {s.title} [{s.subject}]
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {filteredTasks.length === 0 ? (
            <StateEmpty title="No matching planner tasks" description="Add your first real study task above or relax your filters. Overdue items can be redistributed with approval-based rescheduling." />
          ) : (
            <div ref={listRef} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {filteredTasks.map((item) => (
                <Card key={item.id} padding={12}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Button
                        size="sm"
                        variant={item.data.completed ? 'primary' : 'secondary'}
                        aria-label={item.data.completed ? 'Mark incomplete' : 'Mark complete'}
                        onClick={() => void tasks.upsert({ ...item.data, completed: !item.data.completed }, item.id)}
                      >
                        <Check size={14} />
                      </Button>
                      <div>
                        <div style={{ fontWeight: 500, textDecoration: item.data.completed ? 'line-through' : 'none', color: item.data.completed ? 'var(--sx-text-muted)' : 'var(--sx-text-primary)' }}>
                          {item.data.title}
                        </div>
                        <div className="sx-mono" style={{ fontSize: '0.72rem', color: 'var(--sx-text-muted)' }}>
                          {item.data.subject} · {item.data.dueDate} · {item.data.estimatedMinutes} min · {item.data.recurring}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <Badge tone={item.data.priority === 'high' ? 'danger' : item.data.priority === 'medium' ? 'warning' : 'neutral'}>
                        {item.data.priority}
                      </Badge>
                      <Button size="sm" variant="ghost" aria-label="Delete task" onClick={() => void tasks.remove(item.id)}>
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'goals' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <span className="sx-eyebrow">Goals, Habits &amp; Recovery Days</span>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.8125rem' }}>
              <span>Show streaks</span>
              <Switch label="Show streaks" checked={showStreaks} onChange={(v) => void saveProfile({ showStreaks: v })} />
            </label>
          </div>
          <Card padding={16}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
              <Input aria-label="Goal title" placeholder="Goal (e.g. Finish Optics)" value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} />
              <Input aria-label="Goal target" type="number" min={1} value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)} />
              <Input aria-label="Goal unit" placeholder="Unit" value={goalUnit} onChange={(e) => setGoalUnit(e.target.value)} />
              <Select aria-label="Goal kind" value={goalKind} onChange={(e) => setGoalKind(e.target.value as GoalKind)}>
                {GOAL_TYPES.map((gt) => (
                  <option key={gt} value={gt}>{gt.replace(/-/g, ' ')}</option>
                ))}
              </Select>
              <Button variant="primary" size="sm" onClick={() => { if (goalTitle.trim()) { void goals.upsert({ title: goalTitle.trim(), target: Number(goalTarget) || 1, current: 0, unit: goalUnit, kind: goalKind }); setGoalTitle(''); } }}>
                <Plus size={14} /> Add Goal
              </Button>
            </div>
          </Card>
          <div className="sx-module-grid">
            {goals.items.map((g) => {
              const pct = Math.min(100, Math.round((g.data.current / Math.max(1, g.data.target)) * 100));
              return (
                <Card key={g.id} padding={14}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <strong>{g.data.title}</strong>
                    <Badge>{g.data.kind}</Badge>
                  </div>
                  <ProgressBar value={pct} label={g.data.title} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                    <span className="sx-tabular sx-mono" style={{ fontSize: '0.75rem', color: 'var(--sx-text-secondary)' }}>{g.data.current}/{g.data.target} {g.data.unit}</span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <Button size="sm" onClick={() => void goals.upsert({ ...g.data, current: g.data.current + 1 }, g.id)}>+1</Button>
                      <Button size="sm" variant="ghost" aria-label="Delete goal" onClick={() => void goals.remove(g.id)}><Trash2 size={14} strokeWidth={1.75} /></Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          <Card padding={16}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Input aria-label="Habit title" placeholder="Habit (e.g. 20 min formula revision)" value={habitTitle} onChange={(e) => setHabitTitle(e.target.value)} style={{ flex: 1, minWidth: 200 }} />
              <Button variant="primary" size="sm" onClick={() => { if (habitTitle.trim()) { void habits.upsert({ title: habitTitle.trim(), streak: 0, recoveryDays: 1, lastChecked: '' }); setHabitTitle(''); } }}>
                <Plus size={14} /> Add Habit
              </Button>
            </div>
          </Card>
          <div className="sx-module-grid">
            {habits.items.map((h) => (
              <Card key={h.id} padding={14}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{h.data.title}</div>
                    {showStreaks && (
                      <div className="sx-mono" style={{ fontSize: '0.72rem', color: 'var(--sx-text-muted)' }}>
                        Streak: {h.data.streak} d · Recovery days left: {h.data.recoveryDays}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {h.data.recoveryDays > 0 && (
                      <Button size="sm" variant="ghost" onClick={() => void habits.upsert({ ...h.data, recoveryDays: h.data.recoveryDays - 1, lastChecked: todayIso }, h.id)}>Use Recovery</Button>
                    )}
                    <Button size="sm" variant="primary" onClick={() => void habits.upsert({ ...h.data, streak: h.data.streak + 1, lastChecked: todayIso }, h.id)}>Done</Button>
                    <Button size="sm" variant="ghost" aria-label="Delete habit" onClick={() => void habits.remove(h.id)}><Trash2 size={14} strokeWidth={1.75} /></Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'bookmarks' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card padding={16}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
              <Input aria-label="Bookmark title" placeholder="Title" value={bmTitle} onChange={(e) => setBmTitle(e.target.value)} />
              <Input aria-label="Bookmark URL" placeholder="https://…" value={bmUrl} onChange={(e) => setBmUrl(e.target.value)} />
              <Input aria-label="Bookmark subject" placeholder="Subject" value={bmSubject} onChange={(e) => setBmSubject(e.target.value)} />
              <Input aria-label="Bookmark chapter" placeholder="Chapter / Topic" value={bmChapter} onChange={(e) => setBmChapter(e.target.value)} />
              <Input aria-label="Bookmark note" placeholder="Short note" value={bmNote} onChange={(e) => setBmNote(e.target.value)} />
              <Button variant="primary" size="sm" onClick={() => { if (bmTitle.trim()) { void bookmarks.upsert({ title: bmTitle.trim(), url: bmUrl.trim(), subject: bmSubject.trim(), chapter: bmChapter.trim(), note: bmNote.trim() }); setBmTitle(''); setBmUrl(''); setBmChapter(''); setBmNote(''); } }}>
                <Bookmark size={14} strokeWidth={1.75} /> Save Link
              </Button>
            </div>
          </Card>
          <Input aria-label="Filter bookmarks" placeholder="Filter bookmarks by title, subject, or chapter…" value={bmFilter} onChange={(e) => setBmFilter(e.target.value)} style={{ maxWidth: 340 }} />
          {bookmarks.items.length === 0 ? (
            <StateEmpty title="No bookmarks yet" description="Save official syllabus PDFs, NCERT links, or chapter notes tied to this workspace." />
          ) : (
            <div className="sx-module-grid">
              {bookmarks.items.filter((b) => !bmFilter.trim() || `${b.data.title} ${b.data.subject} ${b.data.chapter ?? ''} ${b.data.note}`.toLowerCase().includes(bmFilter.trim().toLowerCase())).map((b) => (
                <Card key={b.id} padding={14}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <strong>{b.data.title}</strong>
                    <Button size="sm" variant="ghost" aria-label="Delete bookmark" onClick={() => void bookmarks.remove(b.id)}><Trash2 size={14} strokeWidth={1.75} /></Button>
                  </div>
                  <Badge>{b.data.subject}</Badge>
                  {b.data.note && <p style={{ margin: '6px 0 0', fontSize: '0.8rem', color: 'var(--sx-text-secondary)' }}>{b.data.note}</p>}
                  {b.data.url && /^https?:\/\//i.test(b.data.url) && (
                    <a href={b.data.url} target="_blank" rel="noreferrer" style={{ display: 'inline-block', marginTop: 6, fontSize: '0.78rem', color: 'var(--sx-accent-primary)' }}>
                      Open external resource ↗
                    </a>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Custom 10-field Exam Builder Modal */}
      <Dialog open={examBuilderOpen} title="Custom Examination Builder" onClose={() => setExamBuilderOpen(false)} maxWidth={640}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {exError && <StateError title="Validation error" detail={exError} />}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            <label style={{ fontSize: '0.78rem' }}>1. Exam Name<Input value={exName} onChange={(e) => setExName(e.target.value)} placeholder="e.g. State Engineering CET" /></label>
            <label style={{ fontSize: '0.78rem' }}>Category<Select style={{ width: '100%' }} value={exCategory} onChange={(e) => setExCategory(e.target.value as ExamTemplate['category'])}><option value="custom">Custom</option><option value="school">School</option><option value="engineering">Engineering</option><option value="medical">Medical</option><option value="government">Government</option><option value="higher-ed">Higher Ed</option></Select></label>
            <label style={{ fontSize: '0.78rem' }}>2. Subjects (comma)<Input value={exSubjects} onChange={(e) => setExSubjects(e.target.value)} /></label>
            <label style={{ fontSize: '0.78rem' }}>3. Chapters (comma)<Input value={exChapters} onChange={(e) => setExChapters(e.target.value)} /></label>
            <label style={{ fontSize: '0.78rem' }}>4. Topics (comma)<Input value={exTopics} onChange={(e) => setExTopics(e.target.value)} /></label>
            <label style={{ fontSize: '0.78rem' }}>5. Pattern &amp; Syllabus<Input value={exPattern} onChange={(e) => setExPattern(e.target.value)} /></label>
            <label style={{ fontSize: '0.78rem' }}>6. Total Marks<Input type="number" value={exTotalMarks} onChange={(e) => setExTotalMarks(e.target.value)} /></label>
            <label style={{ fontSize: '0.78rem' }}>7. Duration (min)<Input type="number" value={exDuration} onChange={(e) => setExDuration(e.target.value)} /></label>
            <label style={{ fontSize: '0.78rem' }}>Marking (+correct)<Input type="number" value={exPos} onChange={(e) => setExPos(e.target.value)} /></label>
            <label style={{ fontSize: '0.78rem' }}>Marking (−incorrect)<Input type="number" value={exNeg} onChange={(e) => setExNeg(e.target.value)} /></label>
            <label style={{ fontSize: '0.78rem' }}>8. Schedule Notes<Input value={exSchedule} onChange={(e) => setExSchedule(e.target.value)} /></label>
            <label style={{ fontSize: '0.78rem' }}>9. Target Date<Input type="date" value={exTargetDate} onChange={(e) => setExTargetDate(e.target.value)} /></label>
            <label style={{ fontSize: '0.78rem' }}>10. Target Score<Input type="number" value={exTargetScore} onChange={(e) => setExTargetScore(e.target.value)} /></label>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
            <Button onClick={() => setExamBuilderOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => void saveCustomExam()}>Save Exam</Button>
          </div>
        </div>
      </Dialog>

      {/* Approval-based Reschedule Diff Dialog */}
      <Dialog open={rescheduleDiff !== null} title="Proposed Schedule Changes" onClose={() => setRescheduleDiff(null)} maxWidth={580}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {rescheduleDiff && rescheduleDiff.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--sx-text-secondary)' }}>All pending tasks fit cleanly inside your {dailyCap} min daily cap with zero conflicts.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--sx-text-secondary)' }}>
                Review the diff below. Clicking <strong>Cancel</strong> changes 0 database rows.
              </p>
              {rescheduleDiff?.map((d) => (
                <div key={d.taskId} className="sx-setting-row">
                  <div>
                    <div style={{ fontWeight: 500 }}>{d.title}</div>
                    <div className="sx-mono" style={{ fontSize: '0.72rem', color: 'var(--sx-text-muted)' }}>
                      {d.fromDate} → {d.toDate} · {d.reason}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setRescheduleDiff(null)}>Cancel</Button>
            {rescheduleDiff && rescheduleDiff.length > 0 && (
              <Button variant="primary" onClick={() => void applyReschedule()}>Approve &amp; Apply</Button>
            )}
          </div>
        </div>
      </Dialog>
    </div>
  );
}

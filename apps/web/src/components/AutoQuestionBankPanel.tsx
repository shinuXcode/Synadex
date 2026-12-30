import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Layers,
  Play,
  RefreshCw,
  Sigma
} from 'lucide-react';
import {
  buildQuestionHierarchy,
  EQUATION_INPUT_SYMBOLS,
  isMissingAnswer,
  syncExtractedQuestionsToBank,
  type AutoBankQuestionRecord,
  type AutoBankSyncSummary
} from '@synadex/core/question-bank';
import { EXTRACTED_QUESTIONS_COLLECTION } from '@synadex/core/intelligence';
import {
  Badge,
  Button,
  Card,
  Input,
  Select,
  StateEmpty,
  StateError,
  StateSuccess,
  Switch
} from '@synadex/ui';
import { MathText } from './MathText';
import { useAppStore } from '../store';

interface AutoQuestionBankPanelProps {
  questions: AutoBankQuestionRecord[];
  onSynced: () => Promise<void>;
  onLaunchPractice: (questionIds: string[], title: string) => void;
}

export function AutoQuestionBankPanel({
  questions,
  onSynced,
  onLaunchPractice
}: AutoQuestionBankPanelProps) {
  const adapter = useAppStore((s) => s.adapter);
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const notifyToast = useAppStore((s) => s.notifyToast);

  const [pendingExtractedCount, setPendingExtractedCount] = useState(0);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [summary, setSummary] = useState<AutoBankSyncSummary | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  // Filters
  const [searchQ, setSearchQ] = useState('');
  const [subFilter, setSubFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [ansFilter, setAnsFilter] = useState<'all' | 'answered' | 'missing'>('all');

  // Expanded Chapter -> Lecture nodes
  const [collapsedChapters, setCollapsedChapters] = useState<Record<string, boolean>>({});

  // Accessible Equation Input Pad (for equation/math practice answers)
  const [eqOpen, setEqOpen] = useState(false);
  const [eqValue, setEqValue] = useState('');

  const refreshPendingCount = useCallback(async () => {
    if (!adapter) return;
    const rows = await adapter.listEntities(EXTRACTED_QUESTIONS_COLLECTION, activeWorkspaceId);
    setPendingExtractedCount(rows.length);
  }, [adapter, activeWorkspaceId]);

  useEffect(() => {
    void refreshPendingCount();
  }, [refreshPendingCount]);

  const handleSync = async () => {
    if (!adapter) return;
    setErrMsg(null);
    setSyncing(true);
    try {
      const res = await syncExtractedQuestionsToBank(adapter, activeWorkspaceId, { skipDuplicates });
      setSummary(res);
      await onSynced();
      await refreshPendingCount();
      notifyToast(
        `Synced Question Bank: ${res.added} added · ${res.updated} updated · ${res.duplicatesSkipped} duplicate(s) skipped.`,
        'success'
      );
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSyncing(false);
    }
  };

  const subjects = useMemo(
    () => Array.from(new Set(questions.map((q) => q.subject || 'General'))).sort(),
    [questions]
  );

  const types = useMemo(
    () => Array.from(new Set(questions.map((q) => q.type))).sort(),
    [questions]
  );

  const filteredQuestions = useMemo(() => {
    const needle = searchQ.trim().toLowerCase();
    return questions.filter((q) => {
      if (subFilter !== 'all' && q.subject !== subFilter) return false;
      if (typeFilter !== 'all' && q.type !== typeFilter) return false;
      const missing = isMissingAnswer(q);
      if (ansFilter === 'answered' && missing) return false;
      if (ansFilter === 'missing' && !missing) return false;
      if (needle) {
        const hay = `${q.stem} ${q.subject} ${q.chapter} ${q.lectureLabel ?? ''} ${q.questionNumber ?? ''}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [questions, searchQ, subFilter, typeFilter, ansFilter]);

  const hierarchy = useMemo(
    () => buildQuestionHierarchy(filteredQuestions),
    [filteredQuestions]
  );

  const insertSymbol = (latex: string) => {
    setEqValue((prev) => prev + latex);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Sync Header */}
      <Card padding={18}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div>
            <strong>Intelligent Question Bank (M4)</strong>
            <div style={{ fontSize: '0.78rem', color: 'var(--sx-text-secondary)', marginTop: 2 }}>
              Auto-syncs extracted questions from M3 Document Intelligence into a source-aware{' '}
              <strong>Chapter → Lecture → Question</strong> bank with duplicate detection. Answers remain hidden here.
            </div>
          </div>
          <Badge tone={pendingExtractedCount > 0 ? 'accent' : 'neutral'}>
            {pendingExtractedCount} extracted item(s) in M3
          </Badge>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <Button variant="primary" size="sm" disabled={syncing} onClick={() => void handleSync()}>
            <RefreshCw size={14} strokeWidth={1.75} /> {syncing ? 'Syncing…' : 'Sync Extracted Lectures'}
          </Button>
          <Switch checked={skipDuplicates} onChange={setSkipDuplicates} label="Skip duplicate stems across lectures" />
          <Button size="sm" variant={eqOpen ? 'primary' : 'secondary'} onClick={() => setEqOpen((v) => !v)}>
            <Sigma size={14} strokeWidth={1.75} /> Equation Input Pad
          </Button>
        </div>

        {errMsg && <div style={{ marginTop: 10 }}><StateError title="Sync Notice" detail={errMsg} /></div>}
        {summary && (
          <div style={{ marginTop: 10 }}>
            <StateSuccess
              message={`Sync complete: ${summary.added} added · ${summary.updated} updated · ${summary.duplicatesSkipped} duplicate(s) ${skipDuplicates ? 'skipped' : 'flagged'} · ${summary.missingAnswersCount} awaiting answer.`}
            />
            {summary.duplicateDetails.length > 0 && (
              <div className="sx-mono" style={{ fontSize: '0.72rem', color: 'var(--sx-text-muted)', marginTop: 6 }}>
                Duplicate preview: {summary.duplicateDetails.slice(0, 3).map((d) => `"${d.preview}…"`).join(' · ')}
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Accessible Equation Input Pad */}
      {eqOpen && (
        <Card padding={16}>
          <div className="sx-eyebrow" style={{ marginBottom: 8 }}>Accessible Mathematical Equation Input (LaTeX + Live Preview)</div>
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 10 }}>
            {EQUATION_INPUT_SYMBOLS.map((sym) => (
              <Button key={sym.label} size="sm" onClick={() => insertSymbol(sym.insert)} aria-label={`Insert ${sym.label}`}>
                {sym.label}
              </Button>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, alignItems: 'start' }}>
            <Input
              aria-label="Equation LaTeX input"
              placeholder="e.g. \frac{mv^2}{r} or \int_0^2 3x^2 dx"
              value={eqValue}
              onChange={(e) => setEqValue(e.target.value)}
            />
            <div
              style={{
                padding: '8px 12px',
                minHeight: 38,
                borderRadius: 'var(--sx-radius-sm)',
                border: '1px solid var(--sx-border-hairline)',
                background: 'var(--sx-bg-canvas)',
                fontSize: '0.95rem'
              }}
            >
              {eqValue.trim() ? <MathText text={`$${eqValue.trim()}$`} /> : <span style={{ color: 'var(--sx-text-muted)', fontSize: '0.8rem' }}>Live preview</span>}
            </div>
          </div>
        </Card>
      )}

      {/* Hierarchy Filter Bar */}
      <Card padding={14}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
          <Input
            aria-label="Search Auto Bank"
            placeholder="Search stem, lecture, Q#…"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
          />
          <Select aria-label="Filter hierarchy subject" value={subFilter} onChange={(e) => setSubFilter(e.target.value)}>
            <option value="all">All Subjects</option>
            {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <Select aria-label="Filter hierarchy question type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="all">All Types</option>
            {types.map((t) => <option key={t} value={t}>{t}</option>)}
          </Select>
          <Select aria-label="Filter answer availability" value={ansFilter} onChange={(e) => setAnsFilter(e.target.value as 'all' | 'answered' | 'missing')}>
            <option value="all">All Answer States</option>
            <option value="answered">Has Answer</option>
            <option value="missing">Missing Answer</option>
          </Select>
        </div>
      </Card>

      {/* Chapter -> Lecture -> Question Hierarchy */}
      {hierarchy.length === 0 ? (
        <StateEmpty
          title="No questions in Auto Bank yet"
          description="Import a lecture in Library → Class Notes, run OCR & Intelligence, then click Sync Extracted Lectures above."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {hierarchy.map((ch) => {
            const chKey = `${ch.subject}::${ch.chapter}`;
            const collapsed = Boolean(collapsedChapters[chKey]);
            const chapterIds = ch.lectures.flatMap((l) => l.questions.map((q) => q.id));
            return (
              <Card key={chKey} padding={16}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setCollapsedChapters((prev) => ({ ...prev, [chKey]: !prev[chKey] }))}
                    style={{ all: 'unset', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 600 }}
                  >
                    {collapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
                    <Layers size={15} strokeWidth={1.75} style={{ color: 'var(--sx-accent-primary)' }} />
                    <span>{ch.subject} → {ch.chapter}</span>
                    <Badge tone="info">{ch.totalQuestions} Qs · {ch.lectures.length} lecture{ch.lectures.length === 1 ? '' : 's'}</Badge>
                  </button>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => onLaunchPractice(chapterIds, `${ch.chapter} (All Lectures)`)}
                  >
                    <Play size={13} strokeWidth={1.75} /> Practise Chapter
                  </Button>
                </div>

                {!collapsed && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
                    {ch.lectures.map((lec) => {
                      const lecIds = lec.questions.map((q) => q.id);
                      return (
                        <div
                          key={lec.lectureLabel}
                          style={{
                            padding: 12,
                            borderRadius: 'var(--sx-radius-md)',
                            border: '1px solid var(--sx-border-hairline)',
                            background: 'var(--sx-bg-canvas)'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                              <strong>{lec.lectureLabel}</strong>
                              <Badge>{lec.questions.length} question{lec.questions.length === 1 ? '' : 's'}</Badge>
                            </div>
                            <Button
                              size="sm"
                              onClick={() => onLaunchPractice(lecIds, `${ch.chapter} · ${lec.lectureLabel}`)}
                            >
                              <Play size={13} strokeWidth={1.75} /> Practise Lecture
                            </Button>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            {lec.questions.map((q) => {
                              const missing = isMissingAnswer(q);
                              return (
                                <div
                                  key={q.id}
                                  style={{
                                    padding: '8px 10px',
                                    borderRadius: 'var(--sx-radius-sm)',
                                    border: '1px solid var(--sx-border-hairline)',
                                    background: 'var(--sx-bg-surface)'
                                  }}
                                >
                                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 4, alignItems: 'center' }}>
                                    {q.questionNumber && <strong className="sx-mono" style={{ fontSize: '0.78rem' }}>{q.questionNumber}</strong>}
                                    <Badge tone="accent">{q.type}</Badge>
                                    <Badge tone={missing ? 'warning' : 'success'}>
                                      {missing ? 'Answer Unavailable' : 'Answer Hidden'}
                                    </Badge>
                                    {q.sourcePages && q.sourcePages.length > 0 && (
                                      <Badge tone="info">P{q.sourcePages.join('-')}</Badge>
                                    )}
                                  </div>
                                  <div style={{ fontSize: '0.86rem', lineHeight: 1.5 }}>
                                    <MathText text={q.stem} />
                                  </div>
                                  {q.options.length > 0 && (
                                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4, fontSize: '0.78rem', color: 'var(--sx-text-secondary)' }}>
                                      {q.options.map((opt, idx) => (
                                        <span key={idx}><MathText text={opt} /></span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

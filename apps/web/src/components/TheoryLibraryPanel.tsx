import { useCallback, useEffect, useMemo, useState } from 'react';
import { createEmptyCard } from 'ts-fsrs';
import {
  Bookmark,
  BookOpen,
  Eye,
  EyeOff,
  FileQuestion,
  Layers,
  RefreshCw,
  Sigma,
  Sparkles
} from 'lucide-react';
import {
  buildRevisionCardDrafts,
  buildTheoryHierarchy,
  formatFormulaSheetMarkdown,
  loadTheoryLibrary,
  saveTheoryItemUserState,
  syncRevisionCardsToFlashcards,
  type ChapterFormulaSheet,
  type EnrichedTheoryItem,
  type ExtractedFormulaSheetItem,
  type LoadedTheoryLibrary,
  type MasteryStatus,
  type RevisionCardGenerationSummary,
  type RevisionStatus
} from '@synadex/core/theory';
import {
  AnimatedTabs,
  Badge,
  Button,
  Card,
  Input,
  Select,
  StateEmpty,
  StateError,
  StateSuccess
} from '@synadex/ui';
import { MathText } from './MathText';
import { useAppStore } from '../store';

type TheorySubTab = 'library' | 'formulas' | 'recall';

export function TheoryLibraryPanel() {
  const adapter = useAppStore((s) => s.adapter);
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const notifyToast = useAppStore((s) => s.notifyToast);

  const [data, setData] = useState<LoadedTheoryLibrary | null>(null);
  const [loading, setLoading] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<TheorySubTab>('library');
  const [cardSummary, setCardSummary] = useState<RevisionCardGenerationSummary | null>(null);
  const [generatingCards, setGeneratingCards] = useState(false);

  // Filters
  const [searchQ, setSearchQ] = useState('');
  const [subFilter, setSubFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState('all');
  const [revFilter, setRevFilter] = useState<'all' | RevisionStatus>('all');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);

  // Recall drill state
  const [recallIdx, setRecallIdx] = useState(0);
  const [recallRevealed, setRecallRevealed] = useState(false);

  const refresh = useCallback(async () => {
    if (!adapter) return;
    setLoading(true);
    setErrMsg(null);
    try {
      const loaded = await loadTheoryLibrary(adapter, activeWorkspaceId);
      setData(loaded);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [adapter, activeWorkspaceId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const subjects = useMemo(
    () => Array.from(new Set((data?.items ?? []).map((i) => i.subjectLabel))).sort(),
    [data]
  );

  const kinds = useMemo(
    () => Array.from(new Set((data?.items ?? []).map((i) => i.kind))).sort(),
    [data]
  );

  const filteredItems = useMemo(() => {
    if (!data) return [];
    const needle = searchQ.trim().toLowerCase();
    return data.items.filter((i) => {
      if (subFilter !== 'all' && i.subjectLabel !== subFilter) return false;
      if (kindFilter !== 'all' && i.kind !== kindFilter) return false;
      if (revFilter !== 'all' && i.userState.revisionStatus !== revFilter) return false;
      if (bookmarkedOnly && !i.userState.bookmarked) return false;
      if (needle) {
        const hay = `${i.title} ${i.content} ${i.subjectLabel} ${i.chapterLabel} ${i.topicLabel} ${i.lectureLabelResolved} ${i.formulas.join(' ')}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [data, searchQ, subFilter, kindFilter, revFilter, bookmarkedOnly]);

  const filteredHierarchy = useMemo(() => buildTheoryHierarchy(filteredItems), [filteredItems]);

  const filteredSheets = useMemo(() => {
    if (!data) return [];
    const needle = searchQ.trim().toLowerCase();
    return data.formulaSheets
      .map((sheet) => ({
        ...sheet,
        formulas: sheet.formulas.filter((f) => {
          if (subFilter !== 'all' && f.subject !== subFilter) return false;
          if (!needle) return true;
          return `${f.name} ${f.expression} ${f.subject} ${f.chapter} ${f.topic} ${f.lectureLabel}`.toLowerCase().includes(needle);
        })
      }))
      .filter((s) => s.formulas.length > 0);
  }, [data, searchQ, subFilter]);

  const flatFormulas = useMemo(
    () => filteredSheets.flatMap((s) => s.formulas),
    [filteredSheets]
  );

  const updateUserState = async (
    item: EnrichedTheoryItem,
    patch: Partial<{ bookmarked: boolean; revisionStatus: RevisionStatus; masteryStatus: MasteryStatus }>
  ) => {
    if (!adapter) return;
    try {
      await saveTheoryItemUserState(adapter, activeWorkspaceId, {
        ...item.userState,
        ...patch
      });
      await refresh();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const generateAllRevisionCards = async () => {
    if (!adapter || !data) return;
    setGeneratingCards(true);
    setErrMsg(null);
    try {
      const drafts = buildRevisionCardDrafts(data.items, data.formulaSheets);
      const summary = await syncRevisionCardsToFlashcards(adapter, activeWorkspaceId, drafts, () => createEmptyCard());
      setCardSummary(summary);
      notifyToast(
        `Revision cards synced: ${summary.created} created · ${summary.skippedExisting} existing preserved.`,
        'success'
      );
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setGeneratingCards(false);
    }
  };

  const generateSingleFormulaCard = async (formula: ExtractedFormulaSheetItem) => {
    if (!adapter) return;
    setErrMsg(null);
    try {
      const drafts = buildRevisionCardDrafts(
        [],
        [
          {
            subject: formula.subject,
            chapter: formula.chapter,
            formulas: [formula],
            duplicateGroupsCount: 0
          }
        ]
      );
      const summary = await syncRevisionCardsToFlashcards(adapter, activeWorkspaceId, drafts, () => createEmptyCard());
      setCardSummary(summary);
      notifyToast(
        summary.created > 0
          ? `Added formula card for "${formula.name}" to FSRS deck.`
          : `Formula card for "${formula.name}" already exists (preserved).`,
        'success'
      );
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const exportFormulaSheetMd = (sheet: ChapterFormulaSheet) => {
    const md = formatFormulaSheetMarkdown(sheet);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = `${sheet.subject}-${sheet.chapter}-formulas`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    a.href = url;
    a.download = `${safeName}.md`;
    a.click();
    URL.revokeObjectURL(url);
    notifyToast(`Exported ${sheet.chapter} formula sheet (.md).`, 'success');
  };

  const markRecallRevised = async (formula: ExtractedFormulaSheetItem) => {
    if (!adapter || !data) return;
    const parent = data.items.find((i) => i.id === formula.theoryId);
    if (!parent) return;
    await updateUserState(parent, { revisionStatus: 'revised' });
    notifyToast(`Marked "${formula.name}" as revised.`, 'success');
  };

  const currentRecall = flatFormulas.length > 0 ? flatFormulas[recallIdx % flatFormulas.length]! : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Card padding={16}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div className="sx-eyebrow" style={{ marginBottom: 4 }}>M6 · Theory &amp; Formula Intelligence (Offline, Zero PDF Duplication)</div>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--sx-text-secondary)' }}>
              Automatically populated from M3 Document Intelligence extractions. Organized Subject → Chapter → Topic → Lecture → Content Type with source-page references, duplicate formula detection, related questions, and idempotent ts-fsrs revision cards.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button size="sm" onClick={() => void refresh()} disabled={loading}>
              <RefreshCw size={14} strokeWidth={1.75} /> Refresh
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => void generateAllRevisionCards()}
              disabled={generatingCards || !data || (data.items.length === 0 && data.totalFormulas === 0)}
            >
              <Sparkles size={14} strokeWidth={1.75} /> {generatingCards ? 'Generating…' : 'Generate Revision Cards (ts-fsrs)'}
            </Button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8, marginTop: 14 }}>
          <div style={{ padding: 10, borderRadius: 'var(--sx-radius-sm)', background: 'var(--sx-bg-canvas)', border: '1px solid var(--sx-border-hairline)' }}>
            <div style={{ fontSize: '0.7rem', color: 'var(--sx-text-muted)' }}>Theory Items</div>
            <div className="sx-display sx-tabular" style={{ fontSize: '1.35rem' }}>{data?.items.length ?? 0}</div>
          </div>
          <div style={{ padding: 10, borderRadius: 'var(--sx-radius-sm)', background: 'var(--sx-bg-canvas)', border: '1px solid var(--sx-border-hairline)' }}>
            <div style={{ fontSize: '0.7rem', color: 'var(--sx-text-muted)' }}>Unique Formulas</div>
            <div className="sx-display sx-tabular" style={{ fontSize: '1.35rem' }}>{data?.totalFormulas ?? 0}</div>
          </div>
          <div style={{ padding: 10, borderRadius: 'var(--sx-radius-sm)', background: 'var(--sx-bg-canvas)', border: '1px solid var(--sx-border-hairline)' }}>
            <div style={{ fontSize: '0.7rem', color: 'var(--sx-text-muted)' }}>Cross-Lecture Dupes</div>
            <div className="sx-display sx-tabular" style={{ fontSize: '1.35rem' }}>{data?.duplicateFormulasCount ?? 0}</div>
          </div>
          <div style={{ padding: 10, borderRadius: 'var(--sx-radius-sm)', background: 'var(--sx-bg-canvas)', border: '1px solid var(--sx-border-hairline)' }}>
            <div style={{ fontSize: '0.7rem', color: 'var(--sx-text-muted)' }}>Bookmarked</div>
            <div className="sx-display sx-tabular" style={{ fontSize: '1.35rem' }}>{data?.bookmarkedCount ?? 0}</div>
          </div>
          <div style={{ padding: 10, borderRadius: 'var(--sx-radius-sm)', background: 'var(--sx-bg-canvas)', border: '1px solid var(--sx-border-hairline)' }}>
            <div style={{ fontSize: '0.7rem', color: 'var(--sx-text-muted)' }}>Revised</div>
            <div className="sx-display sx-tabular" style={{ fontSize: '1.35rem' }}>{data?.revisedCount ?? 0}</div>
          </div>
        </div>
      </Card>

      {errMsg && <StateError title="Theory Library Error" detail={errMsg} />}
      {cardSummary && (
        <StateSuccess
          message={`FSRS revision cards synced: ${cardSummary.created} created, ${cardSummary.skippedExisting} already existed and were preserved (${cardSummary.candidates} total eligible).`}
        />
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <AnimatedTabs
          layoutGroup="theory-library-subtabs"
          ariaLabel="Theory Library views"
          active={subTab}
          onChange={setSubTab}
          items={[
            { id: 'library', label: 'Theory Library', count: filteredItems.length },
            { id: 'formulas', label: 'Formula Sheets', count: flatFormulas.length },
            { id: 'recall', label: 'Formula Recall' }
          ]}
        />
      </div>

      <Card padding={12}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <Input
            aria-label="Search theory and formulas"
            placeholder="Search theory, formula, lecture, or chapter…"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            style={{ flex: 1, minWidth: 180 }}
          />
          <Select aria-label="Filter theory subject" value={subFilter} onChange={(e) => setSubFilter(e.target.value)}>
            <option value="all">All subjects</option>
            {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          {subTab === 'library' && (
            <>
              <Select aria-label="Filter content type" value={kindFilter} onChange={(e) => setKindFilter(e.target.value)}>
                <option value="all">All types</option>
                {kinds.map((k) => <option key={k} value={k}>{k}</option>)}
              </Select>
              <Select aria-label="Filter revision status" value={revFilter} onChange={(e) => setRevFilter(e.target.value as 'all' | RevisionStatus)}>
                <option value="all">All status</option>
                <option value="unreviewed">Unreviewed</option>
                <option value="in-revision">In revision</option>
                <option value="revised">Revised</option>
              </Select>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem' }}>
                <input
                  type="checkbox"
                  checked={bookmarkedOnly}
                  onChange={(e) => setBookmarkedOnly(e.target.checked)}
                />
                Bookmarked only
              </label>
            </>
          )}
        </div>
      </Card>

      {!data || data.items.length === 0 ? (
        <StateEmpty
          title="No extracted theory or formulas yet"
          description="Upload a lecture PDF in Class Notes, run OCR & Review, and analyze it in Intelligence to populate the Theory Library and Formula Sheets automatically."
        />
      ) : subTab === 'library' ? (
        filteredHierarchy.length === 0 ? (
          <StateEmpty title="No matching theory items" description="Adjust your search or filters to view extracted lecture theory." />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {filteredHierarchy.map((chapter) => (
              <Card key={`${chapter.subject}::${chapter.chapter}`} padding={16}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <BookOpen size={16} strokeWidth={1.75} style={{ color: 'var(--sx-accent-primary)' }} />
                    <strong>{chapter.subject} → {chapter.chapter}</strong>
                  </div>
                  <Badge>{chapter.totalItems} item(s)</Badge>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {chapter.topics.map((topic) => (
                    <div key={topic.topic} style={{ paddingLeft: 12, borderLeft: '2px solid var(--sx-border-hairline)' }}>
                      <div className="sx-eyebrow" style={{ marginBottom: 8 }}>Topic: {topic.topic}</div>
                      {topic.lectures.map((lec) => (
                        <div key={lec.lectureLabel} style={{ marginBottom: 10 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', fontWeight: 600, marginBottom: 6 }}>
                            <Layers size={13} strokeWidth={1.75} />
                            <span>{lec.lectureLabel}</span>
                          </div>
                          {lec.byKind.map((group) => (
                            <div key={group.kind} style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 8 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <Badge tone="info">{group.kind}</Badge>
                                <span style={{ fontSize: '0.72rem', color: 'var(--sx-text-muted)' }}>{group.items.length} block(s)</span>
                              </div>
                              {group.items.map((item) => (
                                <div
                                  key={item.id}
                                  style={{
                                    padding: 12,
                                    borderRadius: 'var(--sx-radius-sm)',
                                    background: 'var(--sx-bg-canvas)',
                                    border: '1px solid var(--sx-border-hairline)'
                                  }}
                                >
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                                    <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{item.title}</div>
                                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                                      <Badge>{item.sourcePages.length > 0 ? `P${item.sourcePages.join(', ')}` : 'Imported'}</Badge>
                                      <Badge tone={item.confidence >= 0.75 ? 'success' : 'warning'}>
                                        {Math.round(item.confidence * 100)}%
                                      </Badge>
                                      <Button
                                        size="sm"
                                        variant={item.userState.bookmarked ? 'primary' : 'ghost'}
                                        aria-label={item.userState.bookmarked ? 'Remove bookmark' : 'Bookmark theory item'}
                                        onClick={() => void updateUserState(item, { bookmarked: !item.userState.bookmarked })}
                                      >
                                        <Bookmark size={13} strokeWidth={1.75} />
                                      </Button>
                                    </div>
                                  </div>

                                  <div style={{ fontSize: '0.84rem', lineHeight: 1.5, marginBottom: 8 }}>
                                    <MathText text={item.content} />
                                  </div>

                                  {item.formulas.length > 0 && (
                                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                                      {item.formulas.map((fx, idx) => (
                                        <div
                                          key={`${item.id}-fx-${idx}`}
                                          style={{
                                            padding: '4px 8px',
                                            borderRadius: 'var(--sx-radius-sm)',
                                            border: '1px solid var(--sx-border-hairline)',
                                            fontSize: '0.84rem'
                                          }}
                                        >
                                          <MathText text={`$${fx.replace(/^\$+|\$+$/g, '')}$`} />
                                        </div>
                                      ))}
                                    </div>
                                  )}

                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, paddingTop: 8, borderTop: '1px solid var(--sx-border-hairline)' }}>
                                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                                      <Select
                                        aria-label={`Revision status for ${item.title}`}
                                        value={item.userState.revisionStatus}
                                        onChange={(e) => void updateUserState(item, { revisionStatus: e.target.value as RevisionStatus })}
                                      >
                                        <option value="unreviewed">Unreviewed</option>
                                        <option value="in-revision">In revision</option>
                                        <option value="revised">Revised</option>
                                      </Select>
                                      <Select
                                        aria-label={`Mastery status for ${item.title}`}
                                        value={item.userState.masteryStatus}
                                        onChange={(e) => void updateUserState(item, { masteryStatus: e.target.value as MasteryStatus })}
                                      >
                                        <option value="learning">Learning</option>
                                        <option value="developing">Developing</option>
                                        <option value="mastered">Mastered</option>
                                      </Select>
                                    </div>
                                    <span className="sx-mono" style={{ fontSize: '0.7rem', color: 'var(--sx-text-muted)' }}>
                                      Source: {item.filename} · {item.lectureLabelResolved}
                                    </span>
                                  </div>

                                  {item.relatedQuestions.length > 0 && (
                                    <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed var(--sx-border-hairline)' }}>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.72rem', color: 'var(--sx-text-secondary)', marginBottom: 4 }}>
                                        <FileQuestion size={12} strokeWidth={1.75} />
                                        <span>Related Questions ({item.relatedQuestions.length}):</span>
                                      </div>
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                                        {item.relatedQuestions.map((rq) => (
                                          <div key={rq.id} style={{ fontSize: '0.75rem', color: 'var(--sx-text-secondary)' }}>
                                            <Badge>{rq.matchReason}</Badge>{' '}
                                            <strong>{rq.questionNumber ?? 'Q'}</strong>{' '}
                                            {rq.lectureLabel ? `(${rq.lectureLabel}): ` : ': '}
                                            {rq.preview}
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        )
      ) : subTab === 'formulas' ? (
        filteredSheets.length === 0 ? (
          <StateEmpty title="No formulas detected yet" description="Extracted equations and formula blocks from your lecture PDFs will automatically appear here as chapter-wise sheets." />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {filteredSheets.map((sheet) => (
              <Card key={`${sheet.subject}::${sheet.chapter}`} padding={16}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Sigma size={16} strokeWidth={1.75} style={{ color: 'var(--sx-accent-primary)' }} />
                    <strong>{sheet.subject} → {sheet.chapter} Formula Sheet</strong>
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    <Badge>{sheet.formulas.length} formula(s)</Badge>
                    {sheet.duplicateGroupsCount > 0 && (
                      <Badge tone="warning">{sheet.duplicateGroupsCount} cross-lecture dupe(s)</Badge>
                    )}
                    <Button size="sm" onClick={() => exportFormulaSheetMd(sheet)}>
                      Export .md
                    </Button>
                  </div>
                </div>

                <div className="sx-module-grid">
                  {sheet.formulas.map((f) => (
                    <Card key={f.id} padding={14} style={{ background: 'var(--sx-bg-canvas)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6, marginBottom: 6 }}>
                        <strong style={{ fontSize: '0.86rem' }}>{f.name}</strong>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {f.duplicateCount > 1 && <Badge tone="warning">Seen ×{f.duplicateCount}</Badge>}
                          {f.isVariantForm && <Badge tone="info">Variant form</Badge>}
                          <Badge tone={f.confidence >= 0.75 ? 'success' : 'warning'}>{Math.round(f.confidence * 100)}%</Badge>
                        </div>
                      </div>
                      <div style={{ fontSize: '1.08rem', margin: '8px 0' }}>
                        <MathText text={`$${f.expression}$`} display />
                      </div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--sx-text-secondary)', display: 'flex', flexDirection: 'column', gap: 3 }}>
                        <div>
                          Variables:{' '}
                          {f.variables.length > 0
                            ? `${f.variables.join(', ')} (symbols inferred from expression)`
                            : 'Not specified in source'}
                        </div>
                        <div>Units: {f.units ?? 'Not specified in source'}</div>
                        <div>Conditions: {f.conditions ?? 'Not specified in source'}</div>
                        <div className="sx-mono" style={{ fontSize: '0.69rem', color: 'var(--sx-text-muted)' }}>
                          {f.occurrences
                            .map((o) => `${o.lectureLabel}${o.sourcePages.length ? ` P${o.sourcePages.join(',')}` : ''}`)
                            .join(' · ')}
                        </div>
                      </div>
                      {f.relatedQuestions.length > 0 && (
                        <div style={{ marginTop: 8, paddingTop: 6, borderTop: '1px dashed var(--sx-border-hairline)', fontSize: '0.72rem', color: 'var(--sx-text-secondary)' }}>
                          Linked Qs: {f.relatedQuestions.map((rq) => rq.questionNumber ?? 'Q').join(', ')}
                        </div>
                      )}
                      <div style={{ marginTop: 8, display: 'flex', justifyContent: 'flex-end' }}>
                        <Button size="sm" onClick={() => void generateSingleFormulaCard(f)}>
                          <Sparkles size={13} strokeWidth={1.75} /> + FSRS Card
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        )
      ) : (
        <Card padding={20}>
          {!currentRecall ? (
            <StateEmpty title="No formulas for recall drill" description="Extract formulas from a lecture PDF first to practise formula recall." />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <span className="sx-eyebrow">
                  Formula Recall Drill · {(recallIdx % flatFormulas.length) + 1} of {flatFormulas.length}
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <Badge>{currentRecall.subject} · {currentRecall.chapter}</Badge>
                  <Badge>{currentRecall.lectureLabel}</Badge>
                </div>
              </div>

              <div style={{ padding: 18, borderRadius: 'var(--sx-radius-md)', background: 'var(--sx-bg-canvas)', border: '1px solid var(--sx-border-hairline)' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--sx-text-muted)', marginBottom: 4 }}>Recall the formula for:</div>
                <div style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: 12 }}>{currentRecall.name}</div>
                {recallRevealed ? (
                  <div style={{ padding: 12, borderRadius: 'var(--sx-radius-sm)', background: 'var(--sx-bg-surface)', border: '1px solid var(--sx-border-hairline)' }}>
                    <MathText text={`$${currentRecall.expression}$`} display />
                    <div style={{ marginTop: 8, fontSize: '0.76rem', color: 'var(--sx-text-secondary)' }}>
                      Units: {currentRecall.units ?? 'Not specified in source'} · Conditions: {currentRecall.conditions ?? 'Not specified in source'}
                    </div>
                  </div>
                ) : (
                  <div style={{ fontSize: '0.84rem', color: 'var(--sx-text-muted)' }}>
                    Formula hidden — write it on paper first, then reveal to self-check.
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <Button size="sm" onClick={() => setRecallRevealed((v) => !v)}>
                  {recallRevealed ? <EyeOff size={14} strokeWidth={1.75} /> : <Eye size={14} strokeWidth={1.75} />}
                  {recallRevealed ? 'Hide Formula' : 'Reveal Formula'}
                </Button>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <Button size="sm" onClick={() => void markRecallRevised(currentRecall)}>
                    Mark Revised
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      setRecallIdx((i) => (i - 1 + flatFormulas.length) % flatFormulas.length);
                      setRecallRevealed(false);
                    }}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      setRecallIdx((i) => (i + 1) % flatFormulas.length);
                      setRecallRevealed(false);
                    }}
                  >
                    Next Formula
                  </Button>
                </div>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

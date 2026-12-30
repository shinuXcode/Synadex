import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  FileQuestion,
  Play,
  Save
} from 'lucide-react';
import {
  EXTRACTED_QUESTIONS_COLLECTION,
  EXTRACTED_THEORY_COLLECTION,
  loadDocumentIntelligence,
  REVIEW_INBOX_COLLECTION,
  runAndPersistDocumentIntelligence,
  type DocumentIntelligenceOutput,
  type ExtractedQuestionRecord,
  type ExtractedTheoryRecord,
  type ReviewInboxItem
} from '@synadex/core/intelligence';
import { listOcrPagesForDocument } from '@synadex/core/ocr';
import type { DocumentRecord } from '@synadex/shared';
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
import { useAppStore } from '../store';

type IntelSubTab = 'questions' | 'theory' | 'review';

export function DocumentIntelligencePanel() {
  const adapter = useAppStore((s) => s.adapter);
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const notifyToast = useAppStore((s) => s.notifyToast);
  const refreshStorageEstimate = useAppStore((s) => s.refreshStorageEstimate);

  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [selectedDocId, setSelectedDocId] = useState('');
  const [ocrPageCount, setOcrPageCount] = useState(0);
  const [intel, setIntel] = useState<DocumentIntelligenceOutput | null>(null);
  const [subTab, setSubTab] = useState<IntelSubTab>('questions');
  const [running, setRunning] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Answers strictly hidden by default (previews M5 safety!)
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [theoryFilter, setTheoryFilter] = useState('all');

  // Inline lecture metadata override
  const [metaSubject, setMetaSubject] = useState('');
  const [metaChapter, setMetaChapter] = useState('');
  const [metaLecture, setMetaLecture] = useState('');

  const selectedDoc = useMemo(
    () => docs.find((d) => d.id === selectedDocId) ?? null,
    [docs, selectedDocId]
  );

  const refreshDocList = useCallback(async () => {
    if (!adapter) return;
    const all = await adapter.listDocuments(activeWorkspaceId);
    const eligible = all.filter((d) => d.doc_kind === 'pdf' || d.doc_kind === 'image');
    setDocs(eligible);
    if (!selectedDocId && eligible[0]) setSelectedDocId(eligible[0].id);
  }, [adapter, activeWorkspaceId, selectedDocId]);

  const refreshSelected = useCallback(async (docId: string) => {
    if (!adapter || !docId) {
      setOcrPageCount(0);
      setIntel(null);
      return;
    }
    const [pages, loaded] = await Promise.all([
      listOcrPagesForDocument(adapter, docId, activeWorkspaceId),
      loadDocumentIntelligence(adapter, docId, activeWorkspaceId)
    ]);
    setOcrPageCount(pages.length);
    setIntel(loaded);
    setRevealedIds({});
    const doc = docs.find((d) => d.id === docId);
    setMetaSubject(loaded?.summary.metadata.subject ?? doc?.subject ?? '');
    setMetaChapter(loaded?.summary.metadata.chapter ?? doc?.chapter ?? '');
    setMetaLecture(loaded?.summary.metadata.lectureLabel ?? doc?.lecture_label ?? '');
  }, [adapter, activeWorkspaceId, docs]);

  useEffect(() => {
    void refreshDocList();
  }, [refreshDocList]);

  useEffect(() => {
    if (selectedDocId) void refreshSelected(selectedDocId);
  }, [selectedDocId, refreshSelected]);

  const runAnalysis = async () => {
    if (!adapter || !selectedDoc) return;
    setErrMsg(null);
    setStatusMsg(null);
    setRunning(true);
    try {
      const pages = await listOcrPagesForDocument(adapter, selectedDoc.id, activeWorkspaceId);
      if (pages.length === 0) {
        setErrMsg('No OCR/extracted pages found yet. Run "Extract & Segment All Pages" in the OCR & Review tab first.');
        return;
      }
      const out = await runAndPersistDocumentIntelligence(adapter, selectedDoc, pages);
      setIntel(out);
      setRevealedIds({});
      setMetaSubject(out.summary.metadata.subject ?? '');
      setMetaChapter(out.summary.metadata.chapter ?? '');
      setMetaLecture(out.summary.metadata.lectureLabel ?? '');
      await refreshStorageEstimate();
      setStatusMsg(
        `Analyzed ${out.summary.pagesAnalyzed} page(s): ${out.summary.questionsCount} question(s) · ${out.summary.answersFoundCount} answer(s) separated · ${out.summary.answersMissingCount} missing · ${out.summary.theoryCount} theory block(s) · ${out.summary.formulasCount} formula(s) · ${out.summary.reviewCount} review item(s).`
      );
      notifyToast(`Extracted ${out.summary.questionsCount} questions & ${out.summary.theoryCount} theory items.`, 'success');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  };

  const saveMetadataToDoc = async () => {
    if (!adapter || !selectedDoc) return;
    const updated = await adapter.upsertDocument({
      ...selectedDoc,
      subject: metaSubject.trim() || null,
      chapter: metaChapter.trim() || null,
      lecture_label: metaLecture.trim() || null,
      updated_at: Date.now()
    });
    setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    notifyToast('Saved metadata — re-run Analyze to update source-aware tags.', 'success');
  };

  const verifyQuestion = async (q: ExtractedQuestionRecord) => {
    if (!adapter || !intel) return;
    const next: ExtractedQuestionRecord = {
      ...q,
      verifiedByUser: true,
      needsReview: false,
      updatedAt: new Date().toISOString()
    };
    await adapter.upsertEntity(EXTRACTED_QUESTIONS_COLLECTION, q.id, JSON.stringify(next), activeWorkspaceId);
    setIntel({
      ...intel,
      questions: intel.questions.map((item) => (item.id === q.id ? next : item))
    });
    notifyToast(`${q.questionNumber} verified.`, 'success');
  };

  const verifyTheory = async (t: ExtractedTheoryRecord) => {
    if (!adapter || !intel) return;
    const next: ExtractedTheoryRecord = {
      ...t,
      verifiedByUser: true,
      needsReview: false,
      updatedAt: new Date().toISOString()
    };
    await adapter.upsertEntity(EXTRACTED_THEORY_COLLECTION, t.id, JSON.stringify(next), activeWorkspaceId);
    setIntel({
      ...intel,
      theory: intel.theory.map((item) => (item.id === t.id ? next : item))
    });
    notifyToast(`${t.title} verified.`, 'success');
  };

  const resolveReview = async (rev: ReviewInboxItem) => {
    if (!adapter || !intel) return;
    const next: ReviewInboxItem = { ...rev, resolved: true };
    await adapter.upsertEntity(REVIEW_INBOX_COLLECTION, rev.id, JSON.stringify(next), activeWorkspaceId);
    setIntel({
      ...intel,
      reviewItems: intel.reviewItems.map((item) => (item.id === rev.id ? next : item))
    });
    notifyToast('Review item resolved.', 'success');
  };

  const openReviewItems = useMemo(
    () => (intel?.reviewItems ?? []).filter((r) => !r.resolved),
    [intel]
  );

  const filteredTheory = useMemo(() => {
    if (!intel) return [];
    if (theoryFilter === 'all') return intel.theory;
    return intel.theory.filter((t) => t.kind === theoryFilter);
  }, [intel, theoryFilter]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Card padding={18}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div>
            <strong>Document Intelligence (M3)</strong>
            <div style={{ fontSize: '0.78rem', color: 'var(--sx-text-secondary)', marginTop: 2 }}>
              Automatically detects questions, options, separated answers/explanations, multi-page continuations, answer keys, theory &amp; formulas — strictly source-page linked.
            </div>
          </div>
          {intel && (
            <Badge tone="success">
              {intel.summary.questionsCount} Qs · {intel.summary.theoryCount} Theory
            </Badge>
          )}
        </div>

        {docs.length === 0 ? (
          <StateEmpty
            title="No documents available"
            description="Import a lecture PDF or image in Class Notes and run OCR & Review first."
          />
        ) : (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <Select
              aria-label="Select document to analyze"
              value={selectedDocId}
              onChange={(e) => setSelectedDocId(e.target.value)}
              style={{ minWidth: 240, maxWidth: 380 }}
            >
              {docs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.filename} ({d.page_count ? `${d.page_count}p` : d.doc_kind.toUpperCase()})
                </option>
              ))}
            </Select>
            <Button variant="primary" size="sm" disabled={running || !selectedDoc} onClick={() => void runAnalysis()}>
              <Play size={14} strokeWidth={1.75} /> {running ? 'Analyzing…' : 'Analyze & Extract Lecture'}
            </Button>
            <Badge tone={ocrPageCount > 0 ? 'info' : 'warning'}>
              {ocrPageCount > 0 ? `${ocrPageCount} OCR page(s) ready` : 'Run OCR & Review first'}
            </Badge>
          </div>
        )}

        {statusMsg && <div style={{ marginTop: 10 }}><StateSuccess message={statusMsg} /></div>}
        {errMsg && <div style={{ marginTop: 10 }}><StateError title="Intelligence Notice" detail={errMsg} /></div>}
      </Card>

      {/* Detected Metadata & Summary */}
      {intel && (
        <Card padding={16}>
          <div className="sx-eyebrow" style={{ marginBottom: 8 }}>
            Detected Lecture Metadata ({Math.round(intel.summary.metadata.confidence * 100)}% confidence)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8, marginBottom: 10 }}>
            <Input aria-label="Detected subject" placeholder="Subject" value={metaSubject} onChange={(e) => setMetaSubject(e.target.value)} />
            <Input aria-label="Detected chapter" placeholder="Chapter" value={metaChapter} onChange={(e) => setMetaChapter(e.target.value)} />
            <Input aria-label="Detected lecture" placeholder="Lecture e.g. Lecture 05" value={metaLecture} onChange={(e) => setMetaLecture(e.target.value)} />
            <Button size="sm" onClick={() => void saveMetadataToDoc()}><Save size={14} /> Save Tags</Button>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Badge tone="info">{intel.summary.pagesAnalyzed} pages analyzed</Badge>
            <Badge tone="success">{intel.summary.answersFoundCount} answers separated</Badge>
            {intel.summary.answersMissingCount > 0 && (
              <Badge tone="warning">{intel.summary.answersMissingCount} answer(s) missing</Badge>
            )}
            {intel.summary.answerKeyMatchedCount > 0 && (
              <Badge tone="accent">{intel.summary.answerKeyMatchedCount} matched from Answer Key</Badge>
            )}
            {intel.summary.multiPageQuestionsCount > 0 && (
              <Badge tone="accent">{intel.summary.multiPageQuestionsCount} multi-page Q(s) stitched</Badge>
            )}
            <Badge>{intel.summary.formulasCount} formula(s)</Badge>
            <Badge tone={openReviewItems.length > 0 ? 'warning' : 'success'}>
              {openReviewItems.length} open review item(s)
            </Badge>
          </div>
        </Card>
      )}

      {/* Results Explorer */}
      {intel && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <AnimatedTabs
            layoutGroup="intel-subtabs"
            ariaLabel="Extracted intelligence sections"
            active={subTab}
            onChange={setSubTab}
            items={[
              { id: 'questions', label: 'Questions', count: intel.questions.length },
              { id: 'theory', label: 'Theory & Formulas', count: intel.theory.length },
              { id: 'review', label: 'Review Inbox', count: openReviewItems.length }
            ]}
          />

          {subTab === 'questions' && (
            intel.questions.length === 0 ? (
              <StateEmpty title="No questions detected" description="If this lecture contains handwritten questions, run local OCR or transcribe inside OCR & Review first." />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {intel.questions.map((q) => {
                  const revealed = Boolean(revealedIds[q.id]);
                  return (
                    <Card key={q.id} padding={14}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                          <FileQuestion size={14} strokeWidth={1.75} />
                          <strong>{q.lectureLabel ? `${q.lectureLabel} · ` : ''}{q.questionNumber}</strong>
                          <Badge>{q.questionType}</Badge>
                          <Badge tone="info">
                            {q.isMultiPage ? `P${q.sourcePages[0]}–P${q.sourcePages[q.sourcePages.length - 1]} (Multi-page)` : `Page ${q.sourcePages.join(', ')}`}
                          </Badge>
                          <Badge tone={q.answerStatus === 'unavailable' ? 'warning' : 'success'}>
                            Ans: {q.answerStatus}
                          </Badge>
                          {q.verifiedByUser && <Badge tone="success">Verified</Badge>}
                          {q.needsReview && !q.verifiedByUser && <Badge tone="warning">Review</Badge>}
                        </div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <Button
                            size="sm"
                            onClick={() => setRevealedIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                          >
                            {revealed ? <EyeOff size={14} /> : <Eye size={14} />}
                            {revealed ? 'Hide Solution' : 'Reveal Answer'}
                          </Button>
                          {!q.verifiedByUser && (
                            <Button size="sm" variant="ghost" aria-label={`Verify ${q.questionNumber}`} onClick={() => void verifyQuestion(q)}>
                              <CheckCircle2 size={14} />
                            </Button>
                          )}
                        </div>
                      </div>

                      <div style={{ fontSize: '0.9rem', whiteSpace: 'pre-wrap', lineHeight: 1.55 }}>{q.stem}</div>

                      {q.options.length > 0 && (
                        <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: '0.84rem', color: 'var(--sx-text-secondary)' }}>
                          {q.options.map((opt) => (
                            <li key={opt.key}><strong>{opt.key}.</strong> {opt.text}</li>
                          ))}
                        </ul>
                      )}

                      {revealed && (
                        <div
                          style={{
                            marginTop: 10,
                            padding: 10,
                            borderRadius: 'var(--sx-radius-sm)',
                            border: '1px solid var(--sx-border-hairline)',
                            background: 'var(--sx-bg-canvas)',
                            fontSize: '0.83rem'
                          }}
                        >
                          <div>
                            <strong>Answer:</strong>{' '}
                            {q.answer ? <span>{q.answer}</span> : <em style={{ color: 'var(--sx-text-muted)' }}>Unavailable in source document</em>}
                            {q.answerSourcePages.length > 0 && (
                              <span className="sx-mono" style={{ fontSize: '0.72rem', color: 'var(--sx-text-muted)', marginLeft: 8 }}>
                                (source P{q.answerSourcePages.join(', ')})
                              </span>
                            )}
                          </div>
                          {q.explanation && (
                            <div style={{ marginTop: 6, whiteSpace: 'pre-wrap', color: 'var(--sx-text-secondary)' }}>
                              <strong>Teacher Explanation:</strong> {q.explanation}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="sx-mono" style={{ fontSize: '0.68rem', color: 'var(--sx-text-muted)', marginTop: 8 }}>
                        id: {q.id} · confidence: {Math.round(q.confidence * 100)}%
                      </div>
                    </Card>
                  );
                })}
              </div>
            )
          )}

          {subTab === 'theory' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <Select aria-label="Filter theory kind" value={theoryFilter} onChange={(e) => setTheoryFilter(e.target.value)}>
                  <option value="all">All Kinds ({intel.theory.length})</option>
                  {Array.from(new Set(intel.theory.map((t) => t.kind))).map((k) => (
                    <option key={k} value={k}>{k}</option>
                  ))}
                </Select>
              </div>
              {filteredTheory.length === 0 ? (
                <StateEmpty title="No theory sections detected" description="No definitions, laws, notes, or formulas matched for this filter." />
              ) : (
                filteredTheory.map((t) => (
                  <Card key={t.id} padding={14}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        <BookOpen size={14} strokeWidth={1.75} />
                        <strong>{t.title}</strong>
                        <Badge>{t.kind}</Badge>
                        <Badge tone="info">Page {t.sourcePages.join(', ')}</Badge>
                        {t.verifiedByUser && <Badge tone="success">Verified</Badge>}
                      </div>
                      {!t.verifiedByUser && (
                        <Button size="sm" variant="ghost" aria-label={`Verify ${t.title}`} onClick={() => void verifyTheory(t)}>
                          <CheckCircle2 size={14} /> Verify
                        </Button>
                      )}
                    </div>
                    <div style={{ fontSize: '0.88rem', whiteSpace: 'pre-wrap', lineHeight: 1.55 }}>{t.content}</div>
                    {t.formulas.length > 0 && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                        {t.formulas.map((f, idx) => (
                          <code
                            key={idx}
                            className="sx-mono"
                            style={{ fontSize: '0.74rem', padding: '2px 6px', borderRadius: 4, background: 'var(--sx-bg-canvas)', border: '1px solid var(--sx-border-hairline)' }}
                          >
                            {f}
                          </code>
                        ))}
                      </div>
                    )}
                  </Card>
                ))
              )}
            </div>
          )}

          {subTab === 'review' && (
            openReviewItems.length === 0 ? (
              <StateEmpty title="Review Inbox is clear" description="All extracted items look confident or have already been resolved." />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {openReviewItems.map((rev) => (
                  <Card key={rev.id} padding={12}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <AlertTriangle size={14} style={{ color: 'var(--sx-status-warning)' }} />
                        <strong>{rev.title}</strong>
                        <Badge>{rev.itemKind}</Badge>
                        <Badge tone={rev.severity === 'high' ? 'danger' : 'warning'}>{rev.severity}</Badge>
                        {rev.sourcePages.length > 0 && <Badge tone="info">P{rev.sourcePages.join(', ')}</Badge>}
                      </div>
                      <Button size="sm" variant="primary" onClick={() => void resolveReview(rev)}>
                        Resolve
                      </Button>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--sx-text-secondary)', marginTop: 6 }}>{rev.reason}</div>
                  </Card>
                ))}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

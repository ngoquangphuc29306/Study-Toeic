'use client';

/*
 * Part-selection animated check circles ported from Lucian UX/UI Prompt (#014 To-do checklist).
 * Copyright (c) Lucian Labs — MIT License (https://lucianlabs.dev/uxui-prompt)
 */
import '../../gamification/components/lucian-progress.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { ToeicCatalogIntro } from './ToeicCatalogIntro';
import { abandonToeicAttempt, getActiveToeicAttempt, getToeicAttemptSession, startToeicAttempt } from '../services/toeicAttemptService';
import { ToeicAttemptError } from '../attemptContracts';
import {
  BookMarked,
  BookOpen,
  ClipboardCheck,
  Clock3,
  FileText,
  History,
  Layers,
  Play,
  RefreshCcw,
  RotateCcw,
  StickyNote,
  Trash2,
  Headphones,
  X,
} from 'lucide-react';
import { listPublishedToeicTests } from '../services/toeicTestReadService';
import type { ToeicTestCatalogItem } from '../readContracts';
import { ToeicReadError } from '../readContracts';
import { createClient } from '@/lib/supabase/client';
import { getToeicTestProgress, listToeicAttemptHistory, setToeicTestProgressVisibility } from '../services/toeicHistoryService';
import type { ToeicTestProgressSummary } from '../historyContracts';
import type { ToeicTestMode, ToeicTestPart } from '../types';
import type { ToeicCardAction } from './ToeicTestToolsDialog';
import { createAttemptResources, handOffAttempt, prepareExamAudio } from '../services/toeicAttemptLaunch';
import { toeicPrototype as ui } from '../styles/toeicPrototypeTokens';

type CatalogTab = 'study' | 'progress';

const ToeicTestToolsDialog = dynamic(() => import('./ToeicTestToolsDialog').then(mod => mod.ToeicTestToolsDialog));
const ToeicProgressDashboard = dynamic(() => import('./progress/ToeicProgressDashboard').then(mod => mod.ToeicProgressDashboard), {
  loading: () => <p role="status" className="py-6 text-sm text-ink-2">Đang tải tiến độ…</p>,
});

const ALL_PARTS: ReadonlyArray<ToeicTestPart> = [1, 2, 3, 4, 5, 6, 7];

function formatDuration(seconds: number) {
  return `${Math.round(seconds / 60)} phút`;
}

type CardMeta = {
  answered: number;
  correct: number;
  wrong: number;
  total: number;
  noteCount: number;
  vocabCount: number;
};

function CardToolActions({
  hasHistory,
  wrongCount,
  noteCount,
  vocabCount,
  onAction,
}: {
  hasHistory: boolean;
  wrongCount: number;
  noteCount: number;
  vocabCount: number;
  onAction: (action: ToeicCardAction) => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-0.5" aria-label="Công cụ của đề">
      <button
        type="button"
        onClick={() => onAction('delete')}
        aria-label="Xóa lịch sử luyện tập"
        title="Xóa lịch sử luyện tập"
        className={`flex h-8 w-8 items-center justify-center rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
          hasHistory
            ? 'text-rose-fg hover:bg-rose-bg hover:text-rose-fg'
            : 'text-ink-3 hover:bg-canvas-2 hover:text-ink-2'
        }`}
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => onAction('history')}
        aria-label="Xem lịch sử"
        title="Xem lịch sử"
        className={`flex h-8 w-8 items-center justify-center rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
          hasHistory
            ? 'text-ink-2 hover:bg-tint hover:text-accent-text'
            : 'text-ink-3 hover:bg-canvas-2 hover:text-ink-2'
        }`}
      >
        <History className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => onAction('wrong')}
        aria-label={wrongCount > 0 ? `Làm lại ${wrongCount} câu sai` : 'Làm lại câu sai'}
        title={wrongCount > 0 ? `Làm lại ${wrongCount} câu sai` : 'Làm lại câu sai'}
        className={`relative flex h-8 w-8 items-center justify-center rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
          wrongCount > 0
            ? 'text-rose-fg hover:bg-rose-bg hover:text-rose-fg'
            : 'text-ink-3 hover:bg-canvas-2 hover:text-ink-2'
        }`}
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        {wrongCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-fg px-1 text-[10px] font-black leading-none text-on-accent shadow-xs tabular-nums">
            {wrongCount > 99 ? '99+' : wrongCount}
          </span>
        )}
      </button>
      <button
        type="button"
        onClick={() => onAction('notes')}
        aria-label={noteCount > 0 ? `Xem ${noteCount} ghi chú` : 'Xem ghi chú'}
        title={noteCount > 0 ? `Xem ${noteCount} ghi chú` : 'Xem ghi chú'}
        className={`flex h-8 w-8 items-center justify-center rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
          noteCount > 0
            ? 'text-no-text hover:bg-no-bg hover:text-ink'
            : 'text-ink-3 hover:bg-canvas-2 hover:text-ink-2'
        }`}
      >
        <StickyNote className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => onAction('vocabulary')}
        aria-label={vocabCount > 0 ? `Xem ${vocabCount} từ vựng` : 'Xem từ vựng'}
        title={vocabCount > 0 ? `Xem ${vocabCount} từ vựng` : 'Xem từ vựng'}
        className={`inline-flex h-8 items-center justify-center gap-0.5 rounded-lg px-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
          vocabCount > 0
            ? 'text-sky-fg hover:bg-sky-bg hover:text-sky-fg'
            : 'text-ink-3 hover:bg-canvas-2 hover:text-ink-2'
        }`}
      >
        <BookMarked className="h-4 w-4" aria-hidden="true" />
        {vocabCount > 0 && (
          <span className="text-xs font-extrabold tabular-nums">{vocabCount}</span>
        )}
      </button>
    </div>
  );
}

function StartModeDialog({
  test,
  initialMode,
  initialParts,
  activeAttempt,
  onClose,
}: {
  test: ToeicTestCatalogItem;
  initialMode: ToeicTestMode;
  initialParts?: ReadonlyArray<ToeicTestPart>;
  activeAttempt?: { attemptId: string; mode: ToeicTestMode; selectedParts: readonly ToeicTestPart[] };
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    void import("./ToeicAttemptWorkspace").catch(() => undefined);
    return () => dialog?.close();
  }, []);
  const [mode, setMode] = useState<ToeicTestMode>(initialMode);
  const [selectedParts, setSelectedParts] = useState<ReadonlyArray<ToeicTestPart>>(
    initialParts && initialParts.length > 0 ? [...initialParts] : [...ALL_PARTS],
  );
  const [resources] = useState(createAttemptResources);
  const firstPart = selectedParts[0];
  useEffect(() => {
    if (!firstPart || firstPart > 4) return;
    let active = true;
    void resources.parts.get(test.id, firstPart).then(payload => {
      if (active) return resources.warmQuestion(payload);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [resources, test.id, firstPart]);
  const [partCounts, setPartCounts] = useState<Partial<Record<ToeicTestPart, number>>>({});
  const [countError, setCountError] = useState(false);
  useEffect(() => {
    let active = true;
    void resources.getCounts(test.id).then(counts => {
      if (active) setPartCounts(counts);
    }).catch(() => { if (active) setCountError(true); });
    return () => { active = false; };
  }, [test.id, resources]);
  const selectedCount = selectedParts.reduce((sum, part) => sum + (partCounts[part] ?? 0), 0);
  const togglePart = (part: ToeicTestPart) => setSelectedParts((current) => current.includes(part) ? current.filter((item) => item !== part) : [...current, part].sort((a, b) => a - b) as ToeicTestPart[]);
  const router = useRouter();
  const matchingAttempt = activeAttempt?.mode === mode &&
    activeAttempt.selectedParts.join(',') === selectedParts.join(',') ? activeAttempt.attemptId : undefined;
  useEffect(() => {
    if (matchingAttempt) router.prefetch(`/app/tests/attempts/${matchingAttempt}`);
  }, [matchingAttempt, router]);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const busyRef = useRef(false);
  const actionRef = useRef<{ signature: string; key: string } | null>(null);

  const start = async () => {
    if (busyRef.current || selectedParts.length === 0) return;
    busyRef.current = true;
    setStarting(true);
    setStartError(null);
    const signature = `${mode}:${selectedParts.join(',')}`;
    if (actionRef.current?.signature !== signature) {
      actionRef.current = { signature, key: crypto.randomUUID() };
    }
    const input = { testId: test.id, mode, selectedParts, idempotencyKey: actionRef.current.key };
    try {
      let session;
      const preparingAudio = mode === 'exam' && !matchingAttempt
        ? prepareExamAudio(resources, test.id, selectedParts[0]) : undefined;
      if (matchingAttempt || (mode === 'exam' && selectedParts[0] <= 4)) {
        try {
          session = await getActiveToeicAttempt(input);
        } catch (cause) {
          if (!(cause instanceof ToeicAttemptError) || cause.code !== 'ATTEMPT_NOT_FOUND') throw cause;
        }
      }
      try {
        if (!session) {
          await preparingAudio;
          session = await startToeicAttempt(input);
        }
      } catch (cause) {
        if (!(cause instanceof ToeicAttemptError) || cause.code !== 'DUPLICATE_ACTIVE_ATTEMPT') throw cause;
        session = await getActiveToeicAttempt(input);
      }
      handOffAttempt(session, resources);
      router.push(`/app/tests/attempts/${session.attemptId}`);
    } catch (cause) {
      setStartError(cause instanceof Error ? cause.message : 'Không thể bắt đầu bài. Hãy thử lại.');
      busyRef.current = false;
      setStarting(false);
    }
  };
  const close = () => { if (!busyRef.current) onClose(); };

  return <dialog ref={dialogRef} aria-labelledby="toeic-start-mode-title" onCancel={event => { event.preventDefault(); close(); }} className="fixed inset-0 z-50 m-0 flex h-full max-h-none w-full max-w-none items-center justify-center border-0 bg-slate-900/45 p-4 backdrop-blur-sm" onMouseDown={close}>
    <section className="w-full max-w-4xl max-h-[92dvh] overflow-y-auto rounded-[1.75rem] border border-line bg-surface shadow-2xl" onMouseDown={(event) => event.stopPropagation()}>
      <header className="flex items-start justify-between border-b border-line px-6 py-5"><div><h2 id="toeic-start-mode-title" className="text-lg font-extrabold text-ink">Chọn chế độ</h2><p className="mt-0.5 text-xs font-medium text-ink-2">{test.name}</p></div><button type="button" onClick={close} disabled={starting} aria-label="Đóng" className={`${ui.iconButton} min-h-9 min-w-9`}><X className="h-4 w-4" aria-hidden="true" /></button></header>
      <fieldset disabled={starting} className="min-w-0 space-y-5 border-0 p-6">
        <div className="grid grid-cols-2 rounded-2xl border border-line bg-tint/70 p-1" role="tablist" aria-label="Chế độ làm đề">
          {(['exam', 'practice'] as const).map((candidate) => (
            <button
              key={candidate}
              type="button"
              role="tab"
              aria-selected={mode === candidate}
              onClick={() => { setMode(candidate); if (candidate === 'exam') setSelectedParts([...ALL_PARTS]); }}
              className={`min-h-10 rounded-xl px-3 text-xs font-extrabold transition-all active:scale-[0.98] ${
                mode === candidate
                  ? 'bg-surface text-ink shadow-sm ring-1 ring-line/60'
                  : 'text-ink-2 hover:text-ink'
              }`}
            >
              {candidate === 'exam' ? 'Luyện thi' : 'Luyện tập'}
            </button>
          ))}
        </div>
        {mode === 'exam' && (
          <div className="grid gap-3 sm:grid-cols-3">
            {([
              {
                label: 'Full Test',
                parts: [...ALL_PARTS],
                minutes: test.durationSeconds / 60,
                Icon: FileText,
                iconBg: 'bg-tint text-accent-text',
              },
              {
                label: 'Thi Listening',
                parts: [1, 2, 3, 4] as ToeicTestPart[],
                minutes: 45,
                Icon: Headphones,
                iconBg: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
              },
              {
                label: 'Thi Reading',
                parts: [5, 6, 7] as ToeicTestPart[],
                minutes: 75,
                Icon: BookOpen,
                iconBg: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
              },
            ]).map((scope) => {
              const activeScope = selectedParts.join(',') === scope.parts.join(',');
              return (
                <button
                  key={scope.label}
                  type="button"
                  aria-pressed={activeScope}
                  onClick={() => setSelectedParts(scope.parts)}
                  className={`group rounded-2xl border p-4 text-left transition-all active:scale-[0.98] ${
                    activeScope
                      ? 'border-accent bg-tint/75 shadow-[0_6px_18px_rgba(236,72,153,0.12)] ring-1 ring-accent/25'
                      : 'border-line bg-surface hover:border-accent/50 hover:bg-canvas-2'
                  }`}
                >
                  <span
                    className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${scope.iconBg}`}
                    aria-hidden="true"
                  >
                    <scope.Icon className="h-5 w-5" />
                  </span>
                  <strong className="block text-sm font-extrabold text-ink">{scope.label}</strong>
                  <p className={`mt-1.5 text-xs font-medium tabular-nums ${activeScope ? 'text-ink/80' : 'text-ink-2'}`}>
                    {scope.minutes} phút · {scope.parts.reduce((sum, part) => sum + (partCounts[part] ?? 0), 0) || '…'} câu
                  </p>
                </button>
              );
            })}
          </div>
        )}
        {mode === 'practice' && (
          <p className="rounded-xl border border-line bg-tint/70 p-4 text-sm font-medium text-ink">
            Chọn đáp án rồi kiểm tra từng câu hoặc nhóm câu để xem giải thích chi tiết.
          </p>
        )}
        <div className="ux-progress rounded-2xl border border-line bg-canvas-2 p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="font-extrabold text-ink">{mode === 'exam' ? 'Thi theo Part' : 'Chọn Part để luyện tập'}</h3>
              <p className="mt-0.5 text-xs font-medium text-ink-2 tabular-nums">
                {Object.keys(partCounts).length ? `${selectedCount} câu đã chọn` : 'Đang tải số câu…'}
              </p>
            </div>
            {(() => {
              const radius = 16;
              const circumference = 2 * Math.PI * radius;
              const ratio = selectedParts.length / ALL_PARTS.length;
              const isAll = selectedParts.length === ALL_PARTS.length;
              return (
                <div className="flex items-center gap-2.5">
                  <span className="rounded-full bg-tint px-2.5 py-0.5 text-xs font-extrabold text-accent-text tabular-nums">
                    {Object.keys(partCounts).length ? `${selectedCount} câu` : '…'}
                  </span>
                  <div
                    className={`u014-ring ${isAll ? 'is-complete' : ''}`}
                    aria-label={`Đã chọn ${selectedParts.length} trên ${ALL_PARTS.length} Part`}
                  >
                    <svg viewBox="0 0 40 40" aria-hidden="true">
                      <circle className="u014-ring-track" cx="20" cy="20" r={radius} />
                      <circle
                        className="u014-ring-fill"
                        cx="20"
                        cy="20"
                        r={radius}
                        strokeDasharray={circumference}
                        strokeDashoffset={circumference * (1 - ratio)}
                      />
                    </svg>
                    <span className="u014-ring-label">
                      {selectedParts.length}/{ALL_PARTS.length}
                    </span>
                  </div>
                </div>
              );
            })()}
          </div>
          <button
            type="button"
            aria-pressed={selectedParts.length === ALL_PARTS.length}
            onClick={() => setSelectedParts(selectedParts.length === ALL_PARTS.length ? [] : [...ALL_PARTS])}
            className={`mb-4 flex min-h-11 w-full items-center gap-3 rounded-xl border px-3.5 text-left text-sm font-bold transition-all active:scale-[0.99] ${
              selectedParts.length === ALL_PARTS.length
                ? 'border-accent/60 bg-tint/70 text-ink'
                : 'border-line bg-surface text-ink hover:border-accent/40'
            }`}
          >
            <span
              className={`u014-check ${selectedParts.length === ALL_PARTS.length ? 'is-accent' : ''}`}
              aria-hidden="true"
            >
              <svg viewBox="0 0 14 14">
                <path d="M3 7.3L5.8 10.1L11 4.2" />
              </svg>
            </span>
            <span>Chọn tất cả 7 Part</span>
          </button>
          {([{ label: 'LISTENING', parts: ALL_PARTS.slice(0, 4) }, { label: 'READING', parts: ALL_PARTS.slice(4) }]).map((section) => (
            <div key={section.label} className="mt-4">
              <p className="mb-2 text-[11px] font-extrabold tracking-wider text-ink-2">{section.label}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {section.parts.map((part) => {
                  const selected = selectedParts.includes(part);
                  return (
                    <button
                      type="button"
                      key={part}
                      aria-pressed={selected}
                      onClick={() => togglePart(part)}
                      className={`flex min-h-11 items-center justify-between rounded-xl border px-3.5 text-sm font-semibold transition-all active:scale-[0.98] ${
                        selected
                          ? 'border-accent/70 bg-tint/70 text-ink shadow-[0_2px_8px_rgba(236,72,153,0.08)]'
                          : 'border-line bg-surface text-ink hover:border-accent/40'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <span
                          className={`u014-check ${selected ? 'is-accent' : ''}`}
                          aria-hidden="true"
                        >
                          <svg viewBox="0 0 14 14">
                            <path d="M3 7.3L5.8 10.1L11 4.2" />
                          </svg>
                        </span>
                        <span>Part {part}</span>
                      </span>
                      <span className={`text-xs font-medium tabular-nums ${selected ? 'text-ink/80' : 'text-ink-2'}`}>
                        {partCounts[part] ?? '…'} câu
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        {countError && <p role="alert" className="text-sm text-rose-fg">Không thể tải số câu. Hãy đóng và mở lại hộp chọn chế độ.</p>}
        <div className="flex justify-end"><button type="button" onClick={() => void start()} disabled={starting || selectedParts.length === 0} className={`${ui.primaryButton} min-h-11 px-7 disabled:opacity-50`}>{starting ? 'Đang mở bài…' : 'Bắt đầu'}</button></div>
        {startError && <p role="alert" className="text-sm text-rose-fg">{startError}</p>}
      </fieldset>
    </section>
  </dialog>;
}

export function ToeicTestCatalogPage({
  embedded = false,
  hideIntro = false,
  onOpenVocabTopic,
}: {
  embedded?: boolean;
  hideIntro?: boolean;
  onOpenVocabTopic?: (target: { year: number; testName: string }) => void;
}) {
  const Container = embedded ? 'section' : 'main';
  const [tests, setTests] = useState<ReadonlyArray<ToeicTestCatalogItem>>([]);
  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all');
  const [activeTab, setActiveTab] = useState<CatalogTab>('study');
  const [toolDialog, setToolDialog] = useState<{ test: ToeicTestCatalogItem; action: ToeicCardAction } | null>(null);
  const [startDialog, setStartDialog] = useState<{
    test: ToeicTestCatalogItem;
    mode: ToeicTestMode;
    initialParts?: ReadonlyArray<ToeicTestPart>;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [progress, setProgress] = useState<ReadonlyArray<ToeicTestProgressSummary>>([]);
  const [cardMetaByTest, setCardMetaByTest] = useState<ReadonlyMap<string, CardMeta>>(new Map());
  const [activeSessionByTest, setActiveSessionByTest] = useState<
    ReadonlyMap<
      string,
      { attemptId: string; mode: ToeicTestMode; selectedParts: readonly ToeicTestPart[]; totalQuestions: number; answeredCount: number }
    >
  >(new Map());
  const [abandonTarget, setAbandonTarget] = useState<{ testName: string; attemptId: string; label: string } | null>(null);
  const [abandonBusy, setAbandonBusy] = useState(false);
  const [progressLoading, setProgressLoading] = useState(false);
  const [progressError, setProgressError] = useState<Error | null>(null);
  const [visibilityBusy, setVisibilityBusy] = useState<ReadonlySet<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listPublishedToeicTests({ limit: 50, offset: 0 });
      setTests(result);
      setLoading(false);
      setProgressLoading(true);
      setProgressError(null);
      const testIds = result.map((test) => test.id);
      try {
        const [progressList, historyPage, notesRes, vocabRes] = await Promise.all([
          getToeicTestProgress(testIds),
          listToeicAttemptHistory({ status: 'submitted', limit: 50, offset: 0 }).catch(() => ({
            items: [],
            limit: 50,
            offset: 0,
            total: 0,
          })),
          testIds.length > 0
            ? createClient().from('toeic_test_notes').select('test_id').in('test_id', testIds)
            : Promise.resolve({ data: [] }),
          testIds.length > 0
            ? createClient().from('toeic_saved_vocabulary').select('test_id').in('test_id', testIds)
            : Promise.resolve({ data: [] }),
        ]);
        setProgress(progressList);

        const noteCounts = new Map<string, number>();
        for (const row of (notesRes.data ?? []) as Array<{ test_id?: string }>) {
          if (row.test_id) noteCounts.set(row.test_id, (noteCounts.get(row.test_id) ?? 0) + 1);
        }
        const vocabCounts = new Map<string, number>();
        for (const row of (vocabRes.data ?? []) as Array<{ test_id?: string }>) {
          if (row.test_id) vocabCounts.set(row.test_id, (vocabCounts.get(row.test_id) ?? 0) + 1);
        }
        const latestHistoryByTest = new Map<string, { answered: number; correct: number; wrong: number; total: number }>();
        for (const item of historyPage.items) {
          if (latestHistoryByTest.has(item.testId)) continue;
          const correct = item.correctQuestions ?? 0;
          const answered = item.answeredQuestions ?? correct;
          const wrong = Math.max(0, answered - correct);
          latestHistoryByTest.set(item.testId, {
            answered,
            correct,
            wrong,
            total: item.totalQuestions,
          });
        }
        const metaMap = new Map<string, CardMeta>();
        for (const test of result) {
          const latest = latestHistoryByTest.get(test.id);
          metaMap.set(test.id, {
            answered: latest?.answered ?? 0,
            correct: latest?.correct ?? 0,
            wrong: latest?.wrong ?? 0,
            total: latest?.total ?? test.totalQuestions,
            noteCount: noteCounts.get(test.id) ?? 0,
            vocabCount: vocabCounts.get(test.id) ?? 0,
          });
        }
        setCardMetaByTest(metaMap);

        const activeSummaries = progressList.filter((item) => item.hasActiveAttempt && item.latestAttemptId);
        if (activeSummaries.length > 0) {
          const resolvedSessions = await Promise.all(
            activeSummaries.map(async (item) => {
              const session = await getToeicAttemptSession(item.latestAttemptId!).catch(() => null);
              return { testId: item.testId, session };
            }),
          );
          const sessionMap = new Map<
            string,
            { attemptId: string; mode: ToeicTestMode; selectedParts: readonly ToeicTestPart[]; totalQuestions: number; answeredCount: number }
          >();
          for (const { testId, session } of resolvedSessions) {
            if (session && session.status === 'in_progress') {
              const answeredCount = session.answers.filter((a) => a.selectedAnswer !== null).length;
              sessionMap.set(testId, {
                attemptId: session.attemptId,
                mode: session.mode,
                selectedParts: session.selectedParts,
                totalQuestions: session.totalQuestions,
                answeredCount,
              });
            }
          }
          setActiveSessionByTest(sessionMap);
        } else {
          setActiveSessionByTest(new Map());
        }
      } catch (cause) {
        setProgressError(cause instanceof Error ? cause : new Error('Không thể tải tiến độ'));
      } finally {
        setProgressLoading(false);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error('Không thể tải danh sách đề'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => { if (active) return load(); });
    return () => { active = false; };
  }, [load]);

  const toggleProgressVisibility = async (testId: string, hidden: boolean) => {
    setVisibilityBusy((current) => new Set(current).add(testId));
    try {
      const nextHidden = await setToeicTestProgressVisibility(testId, hidden);
      setProgress((current) => current.map((item) => item.testId === testId ? { ...item, hiddenFromProgress: nextHidden } : item));
    } catch {
      setProgressError(new Error('Không thể cập nhật hiển thị tiến độ'));
    } finally {
      setVisibilityBusy((current) => { const next = new Set(current); next.delete(testId); return next; });
    }
  };

  const years = useMemo(() => [...new Set(tests.map((test) => test.year))].sort((a, b) => b - a), [tests]);
  const filteredTests = useMemo(() => {
    const list = selectedYear === 'all' ? [...tests] : tests.filter((test) => test.year === selectedYear);
    return list.sort((a, b) => {
      if (b.year !== a.year) return b.year - a.year;
      return a.name.localeCompare(b.name, 'en', { numeric: true, sensitivity: 'base' });
    });
  }, [selectedYear, tests]);
  const progressByTest = useMemo(() => new Map(progress.map((item) => [item.testId, item])), [progress]);

  return (
    <Container className={embedded ? "" : `${ui.page} px-4 py-6 sm:px-6 lg:px-8`} id={embedded ? undefined : "main-content"}>
      <div className="mx-auto max-w-[1760px] space-y-5">
        {!hideIntro && <ToeicCatalogIntro />}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 rounded-2xl border border-line bg-tint/65 p-1" role="tablist" aria-label="Nội dung đề TOEIC">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'study'}
              onClick={() => setActiveTab('study')}
              className={`inline-flex min-h-9 items-center gap-2 rounded-xl px-4 text-xs font-extrabold transition-all active:scale-[0.97] ${
                activeTab === 'study'
                  ? 'bg-accent text-on-accent shadow-sm'
                  : 'text-ink-2 hover:text-ink'
              } ${ui.focusRing}`}
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />Học
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'progress'}
              onClick={() => setActiveTab('progress')}
              className={`inline-flex min-h-9 items-center gap-2 rounded-xl px-4 text-xs font-extrabold transition-all active:scale-[0.97] ${
                activeTab === 'progress'
                  ? 'bg-accent text-on-accent shadow-sm'
                  : 'text-ink-2 hover:text-ink'
              } ${ui.focusRing}`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />Tiến độ
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5" aria-label="Lọc theo năm">
            <button
              type="button"
              onClick={() => setSelectedYear('all')}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all active:scale-[0.97] ${
                selectedYear === 'all'
                  ? 'border-accent bg-accent text-on-accent shadow-sm'
                  : 'border-line bg-surface text-ink-2 hover:border-accent/50 hover:text-ink'
              } ${ui.focusRing}`}
            >
              Tất cả ({tests.length})
            </button>
            {years.map((year) => (
              <button
                key={year}
                type="button"
                onClick={() => setSelectedYear(year)}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all active:scale-[0.97] ${
                  selectedYear === year
                    ? 'border-accent bg-accent text-on-accent shadow-sm'
                    : 'border-line bg-surface text-ink-2 hover:border-accent/50 hover:text-ink'
                } ${ui.focusRing}`}
              >
                {year} ({tests.filter((test) => test.year === year).length})
              </button>
            ))}
          </div>
        </div>

        {loading && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-live="polite">{[1, 2, 3, 4].map((item) => <div key={item} className="h-60 animate-pulse rounded-2xl border border-line bg-surface" />)}</div>}
        {!loading && error && <section className="rounded-3xl border border-line bg-surface p-6 text-ink" role="alert"><p className="font-bold">{error instanceof ToeicReadError && error.code === 'UNAUTHENTICATED' ? 'Phiên đăng nhập đã hết.' : 'Không thể tải danh sách đề lúc này.'}</p><p className="mt-1 text-sm">Hãy thử lại sau giây lát.</p><button type="button" onClick={() => void load()} className={`mt-4 ${ui.secondaryButton}`}><RefreshCcw className="h-4 w-4" aria-hidden="true" />Thử lại</button></section>}
        {!loading && !error && filteredTests.length === 0 && <section className="rounded-3xl border border-dashed border-accent bg-surface p-10 text-center"><ClipboardCheck className="mx-auto h-10 w-10 text-accent-text" aria-hidden="true" /><h2 className="mt-3 text-xl font-extrabold text-ink">Chưa có đề phù hợp</h2><p className="mt-2 text-sm text-ink-2">Thử chọn năm khác hoặc quay lại khi đề được phát hành.</p></section>}

        {!loading && !error && activeTab === 'study' && <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-label="Danh sách đề TOEIC">{filteredTests.map((test) => {
          const summary = progressByTest.get(test.id);
          const meta = cardMetaByTest.get(test.id);
          const activeSession = activeSessionByTest.get(test.id);
          const attemptIdToResume =
            activeSession?.attemptId ?? (summary?.hasActiveAttempt ? summary.latestAttemptId : null);
          const hasActive = Boolean(summary?.hasActiveAttempt && attemptIdToResume);
          const submittedAttempts = summary?.submittedAttempts ?? 0;
          const hasHistory = Boolean(summary?.totalAttempts);
          const latestCorrect = summary?.latestCorrectQuestions ?? meta?.correct ?? 0;
          const latestTotal = summary?.latestTotalQuestions ?? meta?.total ?? test.totalQuestions;
          const wrong = meta?.wrong ?? 0;
          const noteCount = meta?.noteCount ?? 0;
          const vocabCount = meta?.vocabCount ?? 0;
          const activeAnswered = activeSession?.answeredCount ?? 0;
          const activeTotal = activeSession?.totalQuestions ?? test.totalQuestions;
          const activeModeText =
            activeSession?.mode === 'exam'
              ? 'Thi thử'
              : activeSession?.mode === 'practice'
                ? 'Luyện tập'
                : 'Đang làm';
          return <article key={test.id} className="group flex min-h-48 flex-col justify-between space-y-4 rounded-2xl border border-line bg-surface p-4 shadow-[0_5px_16px_rgba(236,72,153,0.06)] transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-accent hover:shadow-[0_10px_24px_rgba(236,72,153,0.14)] motion-reduce:transform-none">
            <div className="space-y-3"><div className="flex items-start justify-between gap-2"><div><p className="text-[11px] font-bold text-accent-text">{test.year}</p><h2 className="mt-1 text-base font-extrabold text-ink group-hover:text-accent-text">{test.name}</h2></div><CardToolActions hasHistory={hasHistory} wrongCount={wrong} noteCount={noteCount} vocabCount={vocabCount} onAction={action => setToolDialog({ test, action })} /></div>
              <div className="flex items-center gap-3 text-xs font-medium text-ink-2"><span className="inline-flex items-center gap-1"><FileText className="h-3.5 w-3.5" aria-hidden="true" />{test.totalQuestions} câu</span><span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" aria-hidden="true" />{formatDuration(test.durationSeconds)}</span></div>

              {hasActive && attemptIdToResume && (
                <div className="space-y-2 rounded-xl border border-no-text/30 bg-no-bg/75 p-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-extrabold text-no-text tabular-nums">
                      Đang làm ({activeModeText}) · {activeAnswered}/{activeTotal} câu đã trả lời
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-no-bg">
                    <div
                      className="h-full rounded-full bg-no-dot transition-all"
                      style={{
                        width: `${activeTotal > 0 ? Math.min(100, Math.round((activeAnswered / activeTotal) * 100)) : 0}%`,
                      }}
                    />
                  </div>
                  <div className="flex items-stretch overflow-hidden rounded-lg border border-no-text/30 bg-surface">
                    <Link
                      href={`/app/tests/attempts/${attemptIdToResume}`}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-extrabold text-no-text transition hover:bg-no-bg/70"
                    >
                      <RotateCcw className="h-3.5 w-3.5 shrink-0 text-no-text" aria-hidden="true" />
                      <span>Tiếp tục làm bài</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        setAbandonTarget({
                          testName: test.name,
                          attemptId: attemptIdToResume,
                          label: `Đang làm (${activeModeText}) · ${activeAnswered}/${activeTotal} câu`,
                        })
                      }
                      aria-label={`Hủy phiên đang làm của ${test.name}`}
                      title="Hủy phiên đang làm"
                      className="inline-flex w-8 shrink-0 items-center justify-center border-l border-no-text/30 text-no-text/80 transition hover:bg-rose-bg hover:text-rose-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-no-text"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}

              {submittedAttempts > 0 ? (
                <div className="rounded-xl border border-line bg-canvas-2 px-2.5 py-2 text-[11px] leading-5 text-ink-2 tabular-nums">
                  <p className="font-bold text-ink-2">
                    Đã nộp <span className="text-accent-text">{submittedAttempts} lần</span>
                    {summary?.latestCorrectQuestions !== null && summary?.latestTotalQuestions !== null && (
                      <> · Lần gần nhất đúng <span className="text-ok-text">{latestCorrect}/{latestTotal} câu</span></>
                    )}
                  </p>
                </div>
              ) : !hasActive ? (
                <p className="text-xs font-medium text-ink-3">Chưa luyện tập</p>
              ) : null}
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-line pt-3">
              <button
                type="button"
                onClick={() => setStartDialog({ test, mode: 'exam' })}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-ink px-2 text-xs font-bold text-canvas transition-all hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Play className="h-3 w-3 fill-accent text-accent" aria-hidden="true" />Thi thử
              </button>
              <button
                type="button"
                onClick={() => setStartDialog({ test, mode: 'practice' })}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-line bg-tint px-2 text-xs font-bold text-accent-text transition-all hover:border-accent/40 hover:bg-tint-2 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />Luyện tập
              </button>
            </div>
          </article>;
        })}</section>}

        {!loading && !error && activeTab === 'progress' && (
          <ToeicProgressDashboard
            tests={filteredTests}
            progressByTest={progressByTest}
            progressLoading={progressLoading}
            progressError={progressError}
            visibilityBusy={visibilityBusy}
            onVisibilityChange={(testId, hidden) => void toggleProgressVisibility(testId, hidden)}
            onPracticeWeakPart={(part, testId) => {
              const targetTest =
                (testId ? filteredTests.find((t) => t.id === testId) ?? tests.find((t) => t.id === testId) : null) ??
                filteredTests[0] ??
                tests[0];
              if (targetTest) {
                setStartDialog({ test: targetTest, mode: 'practice', initialParts: [part] });
              }
            }}
          />
        )}
      </div>
      {toolDialog && (
        <ToeicTestToolsDialog
          key={toolDialog.test.id + toolDialog.action}
          testId={toolDialog.test.id}
          name={toolDialog.test.name}
          year={toolDialog.test.year}
          action={toolDialog.action}
          onClose={() => setToolDialog(null)}
          onDeleted={() => { void load(); }}
          onOpenVocabTopic={onOpenVocabTopic}
        />
      )}
      {startDialog && (
        <StartModeDialog
          test={startDialog.test}
          initialMode={startDialog.mode}
          initialParts={startDialog.initialParts}
          activeAttempt={activeSessionByTest.get(startDialog.test.id)}
          onClose={() => setStartDialog(null)}
        />
      )}
      {abandonTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          onMouseDown={() => {
            if (!abandonBusy) setAbandonTarget(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Hủy phiên đang làm"
            className="w-full max-w-md rounded-2xl border border-no-text/30 bg-surface p-6 shadow-2xl"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-ink">Hủy phiên đang làm?</h2>
                <p className="mt-0.5 text-xs font-medium text-ink-2">
                  {abandonTarget.testName} · {abandonTarget.label}
                </p>
              </div>
              <button
                type="button"
                disabled={abandonBusy}
                onClick={() => setAbandonTarget(null)}
                aria-label="Đóng"
                className="rounded-lg p-1.5 text-ink-3 hover:bg-tint hover:text-ink-2"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-3 text-sm leading-6 text-ink-2">
              Phiên đang làm dở này sẽ được đánh dấu là đã hủy. Các ghi chú, highlight và lịch sử đã nộp trước đó vẫn được giữ nguyên.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={abandonBusy}
                onClick={() => setAbandonTarget(null)}
                className="min-h-10 rounded-xl border border-line px-4 text-sm font-bold text-ink-2 hover:bg-canvas-2"
              >
                Giữ lại
              </button>
              <button
                type="button"
                disabled={abandonBusy}
                onClick={() => {
                  setAbandonBusy(true);
                  void abandonToeicAttempt(abandonTarget.attemptId)
                    .then(() => {
                      setAbandonTarget(null);
                      void load();
                    })
                    .catch(() => {
                      setAbandonTarget(null);
                    })
                    .finally(() => setAbandonBusy(false));
                }}
                className="min-h-10 rounded-xl bg-rose-fg px-4 text-sm font-bold text-on-accent shadow-sm hover:bg-rose-fg/90 disabled:opacity-60"
              >
                {abandonBusy ? 'Đang hủy…' : 'Hủy phiên này'}
              </button>
            </div>
          </section>
        </div>
      )}
    </Container>
  );
}

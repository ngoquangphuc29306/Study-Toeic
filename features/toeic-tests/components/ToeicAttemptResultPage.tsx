'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BarChart3, CheckCircle2, ClipboardList, Eye, RefreshCcw, RotateCcw, XCircle } from 'lucide-react';
import type { ToeicAttemptResultSummary } from '../submissionContracts';
import { getToeicAttemptResult } from '../services/toeicSubmissionService';
import { ToeicWrongQuestionRetryButton } from './ToeicWrongQuestionRetryButton';
import { LearningSessionOutcome } from '@/features/gamification/components/LearningSessionOutcome';
import { toeicPrototype as ui } from '../styles/toeicPrototypeTokens';

function formatDate(value: string) {
  return new Date(value).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });
}

function ResultMetric({ label, value, icon, tone, index }: { label: string; value: number; icon: React.ReactNode; tone: 'green' | 'rose' | 'orange' | 'purple'; index: number }) {
  const tones = {
    green: 'border-ok-text/30 bg-ok-bg text-ok-text',
    rose: 'border-rose-fg/30 bg-rose-bg text-rose-fg',
    orange: 'border-no-text/30 bg-no-bg text-no-text',
    purple: 'border-violet-fg/30 bg-violet-bg text-violet-fg',
  } as const;
  return (
    <div
      data-toeic-result-metric
      style={{ animationDelay: `${index * 40}ms` }}
      className={`toeic-result-stagger rounded-2xl border p-4 ${tones[tone]}`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-surface/80">{icon}</span>
        <p className="text-2xl font-black tabular-nums">{value}</p>
      </div>
      <p className="mt-3 text-xs font-extrabold uppercase tracking-[0.12em]">{label}</p>
    </div>
  );
}

export function ToeicAttemptResultPage({ attemptId }: { attemptId: string }) {
  const [result, setResult] = useState<ToeicAttemptResultSummary | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void getToeicAttemptResult(attemptId)
      .then((value) => { if (active) setResult(value); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause : new Error('Không thể tải kết quả')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attemptId]);

  if (loading) return <main className={`${ui.page} p-6`}><div className="mx-auto max-w-[1760px] animate-pulse space-y-4"><div className="h-10 w-52 rounded-2xl bg-tint" /><div className="h-80 rounded-3xl bg-surface" /></div></main>;
  if (error || !result) return <main className={`${ui.page} p-6`}><div className="mx-auto max-w-xl rounded-3xl border border-line bg-surface p-8 text-center shadow-[0_8px_24px_rgba(236,72,153,0.08)]" role="alert"><h1 className="text-xl font-extrabold text-ink">Không thể tải kết quả</h1><p className="mt-2 text-sm leading-6 text-ink-2">{error?.message || 'Kết quả chưa sẵn sàng.'}</p><button type="button" onClick={() => window.location.reload()} className={`mt-5 ${ui.primaryButton}`}><RefreshCcw className="h-4 w-4" aria-hidden="true" />Thử lại</button></div></main>;

  const accuracy = result.answeredQuestions ? Math.round((result.correctQuestions / result.answeredQuestions) * 100) : 0;
  return (
    <main className={`${ui.page} px-4 py-6 sm:px-6 lg:px-8`} id="main-content">
      <div className="mx-auto max-w-[1760px]">
        <Link href="/app/tests" className="inline-flex min-h-10 items-center gap-2 rounded-xl px-2 text-sm font-bold text-accent-text hover:bg-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Danh sách đề</Link>
        <section className="mt-5 overflow-hidden rounded-[2rem] border border-line bg-surface shadow-[0_12px_32px_rgba(236,72,153,0.1)]">
          <header className="border-b border-line bg-[linear-gradient(120deg,#FFF1F7,white_55%,#FDF2F8)] px-6 py-7 sm:px-8">
            <div className="flex flex-wrap items-start justify-between gap-5"><div><p className="text-xs font-extrabold uppercase tracking-[0.18em] text-accent-text">Kết quả {result.mode === 'exam' ? 'thi thử' : 'luyện tập'}</p><h1 className="mt-2 text-3xl font-black tracking-tight text-ink">Bạn đã hoàn thành bài</h1><p className="mt-2 text-sm text-ink-2">Nộp lúc {formatDate(result.submittedAt)}</p></div><div className="min-w-28 rounded-2xl border border-line bg-surface px-5 py-4 text-center shadow-sm"><p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-accent-text">Độ chính xác</p><p className="mt-1 text-4xl font-black tabular-nums text-accent-text">{accuracy}%</p></div></div>
          </header>
          <div className="p-5 sm:p-8"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><ResultMetric index={0} label="Đúng" value={result.correctQuestions} tone="green" icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />} /><ResultMetric index={1} label="Sai" value={result.incorrectQuestions} tone="rose" icon={<XCircle className="h-5 w-5" aria-hidden="true" />} /><ResultMetric index={2} label="Chưa trả lời" value={result.unansweredQuestions} tone="orange" icon={<ClipboardList className="h-5 w-5" aria-hidden="true" />} /><ResultMetric index={3} label="Tổng câu" value={result.totalQuestions} tone="purple" icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />} /></div>
            <div className="mt-6 grid gap-3 sm:grid-cols-2"><div className={`${ui.mutedPanel} p-4`}><p className="text-xs font-extrabold uppercase tracking-[0.14em] text-accent-text">Listening</p><p className="mt-2 text-xl font-black text-ink">{result.listeningCorrect} <span className="text-sm font-bold text-ink-2">/ {result.listeningTotal} câu đúng</span></p></div><div className={`${ui.mutedPanel} p-4`}><p className="text-xs font-extrabold uppercase tracking-[0.14em] text-accent-text">Reading</p><p className="mt-2 text-xl font-black text-ink">{result.readingCorrect} <span className="text-sm font-bold text-ink-2">/ {result.readingTotal} câu đúng</span></p></div></div>
            <p className="mt-5 rounded-2xl border border-line bg-tint px-4 py-3 text-sm leading-6 text-ink">Điểm TOEIC quy đổi chính thức chưa được triển khai. Kết quả này chỉ hiển thị số câu đúng và độ chính xác do server chấm.</p>
            <div className="mt-6 flex flex-wrap gap-3"><Link href={`/app/tests/attempts/${attemptId}/review`} className={ui.primaryButton}><Eye className="h-4 w-4" aria-hidden="true" />Xem lại đáp án</Link>{result.incorrectQuestions > 0 && <ToeicWrongQuestionRetryButton sourceAttemptId={attemptId} />}<Link href={`/app/tests/${result.testId}`} className={ui.secondaryButton}>Làm lại đề</Link><Link href="/app/tests" className={ui.secondaryButton}><RotateCcw className="h-4 w-4" aria-hidden="true" />Làm đề khác</Link></div>
          </div>
        </section>
        <LearningSessionOutcome kind="toeic" reference={attemptId} />
      </div>
    </main>
  );
}

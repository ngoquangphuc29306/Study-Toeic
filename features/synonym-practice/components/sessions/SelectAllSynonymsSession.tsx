import React from 'react';
import { AlertTriangle, Check, CheckCircle2, XCircle } from 'lucide-react';
import type { SelectAllQuestion, SynonymPracticeResult } from '../../types';
import { normalizeSynonym } from '../../utils/normalizeSynonym';
import { useSynonymPracticeSession } from '../../hooks/useSynonymPracticeSession';
import { SynonymSessionHeader } from '../SynonymSessionHeader';

interface SelectAllSynonymsSessionProps { questions: SelectAllQuestion[]; onComplete: (result: SynonymPracticeResult) => void; onExit: () => void; }

export function SelectAllSynonymsSession({ questions, onComplete, onExit }: SelectAllSynonymsSessionProps) {
  const session = useSynonymPracticeSession({ mode: 'select-all', totalQuestions: questions.length, onComplete, ownerId: questions[0]?.item.source.user_id });
  const question = questions[session.questionIndex];
  const [selected, setSelected] = React.useState<string[]>([]);
  const [submitted, setSubmitted] = React.useState(false);

  if (!question) return null;
  const expected = new Set(question.correctAnswers.map(normalizeSynonym));
  const actual = new Set(selected.map(normalizeSynonym));
  const isCorrect = submitted && expected.size === actual.size && [...expected].every((answer) => actual.has(answer));

  const submit = () => {
    if (submitted) return;
    setSubmitted(true);
    session.recordAnswer({ vocabularyId: question.item.vocabularyId, word: question.item.word, userAnswers: selected, correctAnswers: question.correctAnswers, isCorrect: expected.size === actual.size && [...expected].every((answer) => actual.has(answer)) });
  };

  const next = () => { if (!submitted) return; setSelected([]); setSubmitted(false); session.next(); };

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <SynonymSessionHeader title={`Chọn tất cả${question.item.topicName ? ` (${question.item.topicName})` : ''}`} current={session.questionIndex + 1} total={questions.length} tone="indigo" score={session.score} onExit={onExit} />
      <div className="space-y-6 rounded-3xl border border-sky-fg/30 bg-surface p-5 shadow-sm sm:p-8">
        <div className="space-y-2 border-b border-sky-fg/30 py-4 text-center"><span className="rounded-full bg-sky-bg px-3 py-1 text-xs font-bold text-sky-fg">Chọn đủ synonym đúng</span><h2 className="mt-2 text-3xl font-black tracking-tight text-ink sm:text-4xl">{question.item.word}</h2><p className="text-sm font-semibold text-ink-3">{question.item.meaning}</p><p className="pt-1 text-xs font-bold text-sky-fg">Tích chọn tất cả các đáp án đúng bên dưới.</p></div>
        <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="Các lựa chọn synonym">{question.options.map((option) => { const isSelected = selected.includes(option.label); const isCorrectOption = submitted && option.isCorrect && isSelected; const isMissingOption = submitted && option.isCorrect && !isSelected; const isWrongOption = submitted && !option.isCorrect && isSelected; const optionClass = isCorrectOption ? 'border-ok-text bg-ok-bg text-ok-text' : isMissingOption ? 'border-no-text bg-no-bg text-no-text' : isWrongOption ? 'border-rose-fg bg-rose-bg text-rose-fg' : submitted ? 'border-line bg-canvas-2 text-ink-3 opacity-70' : isSelected ? 'border-sky-fg bg-sky-bg text-sky-fg' : 'border-line bg-surface text-ink-2 hover:border-sky-fg/30 hover:bg-canvas-2'; return <button type="button" key={option.id} disabled={submitted} aria-pressed={isSelected} onClick={() => setSelected((current) => isSelected ? current.filter((value) => value !== option.label) : [...current, option.label])} className={`flex min-h-14 items-center justify-between gap-3 rounded-2xl border p-4 text-left text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-fg ${optionClass}`}><span className="flex items-center gap-3"><span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-xs ${isSelected ? 'border-sky-fg bg-indigo-600 text-white' : 'border-line bg-surface'}`}>{isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" aria-hidden="true" />}</span><span>{option.label}</span></span>{isCorrectOption && <span className="inline-flex items-center gap-1 rounded-md bg-ok-bg px-2 py-0.5 text-[10px] font-black text-ok-text"><CheckCircle2 className="h-3 w-3" aria-hidden="true" /> ĐÚNG</span>}{isMissingOption && <span className="inline-flex items-center gap-1 rounded-md bg-no-bg px-2 py-0.5 text-[10px] font-black text-no-text"><AlertTriangle className="h-3 w-3" aria-hidden="true" /> BỎ SÓT</span>}{isWrongOption && <span className="inline-flex items-center gap-1 rounded-md bg-rose-bg px-2 py-0.5 text-[10px] font-black text-rose-fg"><XCircle className="h-3 w-3" aria-hidden="true" /> SAI</span>}</button>; })}</div>
        {submitted && <div className={`rounded-2xl border p-4 text-xs font-bold ${isCorrect ? 'border-ok-text/30 bg-ok-bg text-ok-text' : 'border-sky-fg/30 bg-sky-bg text-sky-fg'}`}>{isCorrect ? <p className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Chính xác 100%.</p> : <><p className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-no-text" aria-hidden="true" /> Xem lại các lựa chọn màu vàng và đỏ.</p><p className="mt-2 font-semibold">Trọn bộ synonym: <span className="font-extrabold">{question.correctAnswers.join(', ')}</span></p></>}</div>}
        <button type="button" disabled={!submitted && selected.length === 0} onClick={submitted ? next : submit} className="w-full rounded-2xl bg-indigo-600 px-5 py-3.5 text-sm font-extrabold text-white shadow-md shadow-card transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-tint disabled:text-ink-3 disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-fg">{submitted ? (session.questionIndex + 1 === questions.length ? 'Xem kết quả' : 'Câu tiếp theo') : `Xác nhận đáp án (${selected.length} từ)`}</button>
      </div>
    </section>
  );
}

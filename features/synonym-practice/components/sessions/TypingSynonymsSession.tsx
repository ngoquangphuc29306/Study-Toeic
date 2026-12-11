import React from 'react';
import { CheckCircle2, Keyboard, XCircle } from 'lucide-react';
import type { SynonymPracticeItem, SynonymPracticeResult } from '../../types';
import { normalizeSynonym } from '../../utils/normalizeSynonym';
import { useSynonymPracticeSession } from '../../hooks/useSynonymPracticeSession';
import { SynonymSessionHeader } from '../SynonymSessionHeader';

interface TypingSynonymsSessionProps { items: SynonymPracticeItem[]; onComplete: (result: SynonymPracticeResult) => void; onExit: () => void; }

export function TypingSynonymsSession({ items, onComplete, onExit }: TypingSynonymsSessionProps) {
  const session = useSynonymPracticeSession({ mode: 'typing', totalQuestions: items.length, onComplete, ownerId: items[0]?.source.user_id });
  const item = items[session.questionIndex];
  const [value, setValue] = React.useState('');
  const [submitted, setSubmitted] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => { inputRef.current?.focus(); }, [session.questionIndex]);
  if (!item) return null;
  const isCorrect = submitted && item.synonyms.includes(normalizeSynonym(value));

  const submit = () => {
    if (submitted || !value.trim()) return;
    const answer = normalizeSynonym(value);
    const correct = item.synonyms.includes(answer);
    setSubmitted(true);
    session.recordAnswer({ vocabularyId: item.vocabularyId, word: item.word, userAnswers: [answer], correctAnswers: item.synonyms, isCorrect: correct });
  };

  const next = () => { if (!submitted) return; setValue(''); setSubmitted(false); session.next(); };
  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.repeat) return;
    event.preventDefault();
    if (submitted) next(); else submit();
  };

  return (
    <section className="mx-auto max-w-xl space-y-6">
      <SynonymSessionHeader title={`Nhập đáp án${item.topicName ? ` (${item.topicName})` : ''}`} current={session.questionIndex + 1} total={items.length} tone="amber" score={session.score} onExit={onExit} />
      <div className="space-y-6 rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-8">
        <div className="space-y-2 border-b border-line py-4 text-center"><span className="text-xs font-bold text-ink-3">Nhập một từ đồng nghĩa với</span><h2 className="text-3xl font-black tracking-tight text-accent-text sm:text-4xl">{item.word}</h2><div className="flex flex-wrap items-center justify-center gap-2 text-xs text-ink-3">{item.ipa && <span>{item.ipa}</span>}{item.ipa && <span aria-hidden="true">•</span>}<span className="font-bold text-ink-2">{item.meaning}</span></div></div>
        <label className="block text-xs font-extrabold text-ink">Câu trả lời<input ref={inputRef} autoFocus value={value} readOnly={submitted} onChange={(event) => setValue(event.target.value)} onKeyDown={handleKeyDown} className="mt-2 w-full rounded-2xl border border-line bg-canvas px-4 py-3.5 text-base font-bold text-ink outline-none transition placeholder:text-ink-3 focus:border-accent focus:bg-surface focus:ring-2 focus:ring-accent" placeholder="Nhập câu trả lời..." aria-describedby="typing-hint" /></label>
        <p id="typing-hint" className="flex items-center gap-1.5 text-xs text-[#91898A]"><Keyboard className="h-3.5 w-3.5" aria-hidden="true" /> Enter để kiểm tra, Enter lần nữa để sang câu tiếp theo.</p>
        {!submitted && <button type="button" disabled={!value.trim()} onClick={submit} className="w-full rounded-2xl bg-slate-800 px-5 py-3.5 text-xs font-extrabold text-white transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">Kiểm tra đáp án</button>}
        {submitted && <div className={`space-y-2 rounded-2xl border p-4 ${isCorrect ? 'border-ok-text/30 bg-ok-bg' : 'border-rose-fg/30 bg-rose-bg'}`}><p className={`flex items-center gap-2 text-xs font-extrabold ${isCorrect ? 'text-ok-text' : 'text-rose-fg'}`}>{isCorrect ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : <XCircle className="h-4 w-4" aria-hidden="true" />}{isCorrect ? 'Chính xác! Rất tốt.' : 'Chưa chính xác.'}</p><p className="text-xs text-ink-2">Các đáp án chấp nhận: <strong className="text-ink">{item.synonyms.join(', ')}</strong></p><button type="button" onClick={next} className="mt-2 w-full rounded-xl bg-slate-800 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">{session.questionIndex + 1 === items.length ? 'Xem kết quả' : 'Câu tiếp theo'}</button></div>}
      </div>
    </section>
  );
}

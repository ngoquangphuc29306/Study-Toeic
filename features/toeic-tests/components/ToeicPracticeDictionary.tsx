'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, ShoppingBasket, Volume2, X } from 'lucide-react';
import type { ToeicLearningVocabularyItem } from '../learningContracts';
import type { DictionaryLookupResult } from '../toolContracts';
import { lookupToeicTerm } from '../services/toeicToolService';
import { ToeicTestToolsDialog } from './ToeicTestToolsDialog';
import { ToeicVocabularySaveDialog } from './ToeicVocabularySaveDialog';

import { WordLessonCard, type TestDestination } from './WordLessonCard';

const content = '[data-toeic-lookup-content]';
const buttonClass = 'inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-pink-200 bg-white px-3 text-sm font-semibold text-pink-800 hover:bg-pink-50 focus-visible:ring-2 focus-visible:ring-pink-500';
type SelectionAnchor = { term: string; range: Range; context: string };

function selectedTerm(): SelectionAnchor | null {
  const selection = window.getSelection();
  if (!selection?.rangeCount || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  const container = range.commonAncestorContainer;
  const element = container instanceof Element ? container : container.parentElement;
  const term = selection.toString().trim();
  if (!element?.closest(content) || !term || term.length > 80) return null;
  const line = element.closest('p, h2, h3, [data-toeic-answer-text]')?.textContent?.trim() || '';
  const index = line.toLowerCase().indexOf(term.toLowerCase());
  const context = index < 0 || line === term ? '' : line.slice(Math.max(0, index - 100), index + term.length + 140);
  return { term, range: range.cloneRange(), context };
}

function LookupPopup({ anchor, onClose, onSave, test, testId, onDisable }: {
  test?: TestDestination; testId:string; onDisable:()=>void;
  anchor: SelectionAnchor;
  onClose: () => void;
  onSave: (item: ToeicLearningVocabularyItem) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [result, setResult] = useState<DictionaryLookupResult | null>(null);
  const [error, setError] = useState(false);
  const [meaning, setMeaning] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    queueMicrotask(async () => {
      if (!current) return;
      try {
        const value = await lookupToeicTerm(anchor.term, anchor.context || undefined);
        if (current) setResult(value);
      } catch { if (current) setError(true); }
    });
    return () => { current = false; };
  }, [anchor.term, anchor.context, attempt]);

  useEffect(() => {
    const popup = ref.current;
    if (!popup) return;
    const position = () => {
      const rect = anchor.range.getBoundingClientRect();
      popup.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - popup.offsetWidth - 8)) + 'px';
      popup.style.top = (rect.bottom + popup.offsetHeight + 14 <= window.innerHeight
        ? rect.bottom + 6 : Math.max(8, Math.min(rect.top - popup.offsetHeight - 6, window.innerHeight - popup.offsetHeight - 8))) + 'px';
    };
    position();
    const observer = new ResizeObserver(position);
    observer.observe(popup);
    window.addEventListener('scroll', position, true);
    window.addEventListener('resize', position);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', position, true);
      window.removeEventListener('resize', position);
    };
  }, [anchor.range]);

  const needsMeaning = result?.definitionLanguage === 'en' || !result?.definitions.length;
  const definition = needsMeaning ? meaning.trim() : result.definitions[0];
  return <div ref={ref} data-toeic-lookup-popup role="dialog" aria-label="Tra từ" className="fixed z-50 flex flex-col max-h-[min(76dvh,36rem)] w-96 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-xl border border-pink-200 bg-white p-4 text-left text-sm text-slate-800 shadow-xl">
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2"><strong className="break-words text-lg">{anchor.term}</strong>{result?.lesson && <small className="rounded-full bg-pink-50 px-2 text-pink-800">Gemini</small>}
        {typeof window.SpeechSynthesisUtterance === 'function' && window.speechSynthesis &&
          <button type="button" aria-label="Nghe phát âm" className="rounded-lg p-2 text-pink-700 hover:bg-pink-50" onClick={() => {
            const speech = new SpeechSynthesisUtterance(anchor.term);
            speech.lang = 'en-US';
            window.speechSynthesis.cancel();
            window.speechSynthesis.speak(speech);
          }}><Volume2 size={16} /></button>}</div>
      <button type="button" aria-label="Đóng tra từ" onClick={onClose} className="rounded p-1"><X size={16} /></button>
    </div>
    {result?.lesson && test ? <WordLessonCard test={test} testId={testId} term={anchor.term} lesson={result.lesson} onDisable={onDisable} /> : result ? <>
      <p className="text-slate-500">{[result.phonetic, result.partOfSpeech].filter(Boolean).join(' · ')}</p>
      {result.definitions.length > 0 ? <div className="my-3 rounded-lg bg-pink-50 p-3">
        <p className="text-xs font-semibold text-pink-800">{result.definitionLanguage === 'en' ? 'Định nghĩa tiếng Anh' : 'Nghĩa tiếng Việt'}</p>
        <p className="mt-1">{result.definitions[0]}</p>
        {result.definitions.length > 1 && <details className="mt-2"><summary className="cursor-pointer text-xs font-semibold">Nghĩa khác ({result.definitions.length - 1})</summary>
          <ul className="mt-1 list-disc pl-5">{result.definitions.slice(1).map(value => <li key={value}>{value}</li>)}</ul></details>}
      </div> : <p className="my-2">Chưa tìm thấy định nghĩa cho từ này.</p>}
      {anchor.context && <blockquote className="my-3 border-l-2 border-pink-200 pl-3 text-slate-600"><span className="block text-xs font-bold">Trong bài</span>{anchor.context}</blockquote>}
      {result.definitionLanguage === 'en' && <a className="text-xs text-pink-700 underline" href={'https://en.wiktionary.org/wiki/' + encodeURIComponent(result.term)} target="_blank" rel="noreferrer">Wiktionary</a>}
      {needsMeaning && <label className="my-2 block">Nhập nghĩa tiếng Việt để lưu từ.
          <input value={meaning} onChange={event => setMeaning(event.target.value)} className="mt-2 w-full rounded-lg border px-2 py-1" />
        </label>}
      {result.examples[0] && <p className="mb-3 text-slate-600"><span className="block text-xs font-bold">Ví dụ</span>{result.examples[0]}</p>}
      <button type="button" disabled={!definition} className={buttonClass + ' disabled:opacity-50'} onClick={() => onSave({ word: result.term, partOfSpeech: result.partOfSpeech, meaningVi: definition })}>Lưu từ</button>
    </> : <p role="status" className="mt-2">{error ? <>Không thể tra từ lúc này. <button type="button" className="font-semibold text-pink-700" onClick={() => { setError(false); setAttempt(n => n + 1); }}>Thử lại</button></> : 'Đang tra từ…'}</p>}
  </div>;
}

export function ToeicPracticeDictionary({ testId, test, enabledForSelection }: { test?: TestDestination; testId: string; enabledForSelection: boolean }) {
  const [enabled, setEnabled] = useState(() => {
    try { return window.localStorage.getItem('toeic.practice.lookup') !== 'off'; } catch { return true; }
  });
  const confirm = useRef<HTMLDialogElement>(null);
  function toggleLookup(next: boolean) {
    setEnabled(next);
    try { window.localStorage.setItem('toeic.practice.lookup', next ? 'on' : 'off'); } catch { /* Browser storage is optional. */ }
  }
  const [basket, setBasket] = useState(false);
  const [anchor, setAnchor] = useState<SelectionAnchor | null>(null);
  const [word, setWord] = useState<ToeicLearningVocabularyItem | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const active = enabled && enabledForSelection;
  useEffect(() => {
    if (!active || basket || word) return;
    let timer: number;
    let answerTimer: number;
    let dragging = false;
    const inspect = () => {
      const next = selectedTerm();
      if (next && !confirm.current?.open) setAnchor(next);
    };
    const changed = () => {
      window.clearTimeout(timer);
      if (!dragging) timer = window.setTimeout(inspect, 180);
    };
    const down = (event: PointerEvent) => {
      window.clearTimeout(timer);
      window.clearTimeout(answerTimer);
      dragging = true;
      if (event.target instanceof Element && !event.target.closest('[data-toeic-lookup-popup]')) setAnchor(null);
    };
    const up = (event: PointerEvent) => {
      dragging = false;
      if (event.target instanceof Element && event.target.closest(content)) changed();
    };
    const click = (event: MouseEvent) => {
      if (!event.detail || !(event.target instanceof Element) || !event.target.closest(content)) return;
      if (selectedTerm()) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const answer = event.target.closest('[data-toeic-answer-text]')?.closest('button');
      if (answer && event.detail === 1) {
        event.preventDefault();
        event.stopPropagation();
        // Wait for a second click on option text before submitting a single click as an answer.
        answerTimer = window.setTimeout(() => { if (answer.isConnected && !selectedTerm()) answer.click(); }, 450);
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && document.querySelector('[data-toeic-lookup-popup]')) {
        window.clearTimeout(timer);
        setAnchor(null);
        trigger.current?.focus();
      }
    };
    document.addEventListener('selectionchange', changed);
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('pointerup', up, true);
    document.addEventListener('pointercancel', up, true);
    document.addEventListener('click', click, true);
    document.addEventListener('keydown', escape);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(answerTimer);
      document.removeEventListener('selectionchange', changed);
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('pointerup', up, true);
      document.removeEventListener('pointercancel', up, true);
      document.removeEventListener('click', click, true);
      document.removeEventListener('keydown', escape);
    };
  }, [active, basket, word]);

  return <>
    <button type="button" className={buttonClass} onClick={() => { setAnchor(null); setBasket(true); }}><ShoppingBasket size={16} />Giỏ từ</button>
    <button type="button" ref={trigger} disabled={!enabledForSelection} aria-pressed={active} title={enabled ? "Bấm đúp hoặc bôi đen để tra từ" : "Bật tra từ khi bấm đúp"} className={buttonClass + ' aria-pressed:bg-pink-100 disabled:opacity-50'} onClick={() => { setAnchor(null); if (enabled) confirm.current?.showModal(); else toggleLookup(true); }}><BookOpen size={16} />Tra từ</button>
    <dialog ref={confirm} aria-modal="true" aria-labelledby="toeic-lookup-confirm-title" aria-describedby="toeic-lookup-confirm-body"
      className="fixed inset-0 m-auto w-[min(32rem,calc(100%-2rem))] rounded-xl border border-pink-200 bg-white p-6 text-[#493B42] shadow-xl backdrop:bg-slate-950/60">
      <h2 id="toeic-lookup-confirm-title" className="text-lg font-bold">Tắt tra từ khi bấm đúp?</h2>
      <p id="toeic-lookup-confirm-body" className="mt-2 text-sm leading-6">Khi tắt, bấm đúp hoặc bôi đen chữ trong bài sẽ không mở thẻ nghĩa. Bạn có thể bật lại bất cứ lúc nào bằng nút “Tra từ”.</p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" autoFocus className={buttonClass} onClick={() => confirm.current?.close()}>Giữ bật</button>
        <button type="button" className="rounded-lg bg-pink-700 px-4 py-2 text-sm font-semibold text-white" onClick={() => { toggleLookup(false); confirm.current?.close(); }}>Tắt tra từ</button>
      </div>
    </dialog>
    {active && <style>{'[data-toeic-lookup-content], [data-toeic-lookup-content] button, [data-toeic-lookup-content] span { -webkit-user-select: text; user-select: text; }'}</style>}
    {active && anchor && createPortal(<LookupPopup test={test} testId={testId} onDisable={()=>{setAnchor(null);confirm.current?.showModal();}} key={anchor.term} anchor={anchor} onClose={() => setAnchor(null)} onSave={item => { setAnchor(null); setWord(item); }} />, document.fullscreenElement || document.body)}
    {basket && <ToeicTestToolsDialog action="vocabulary" name="Giỏ từ" testId={testId} onClose={() => setBasket(false)} onDeleted={() => {}} />}
    {word && createPortal(<ToeicVocabularySaveDialog open item={word} testId={testId} onClose={() => setWord(null)} />, document.fullscreenElement || document.body)}
  </>;
}

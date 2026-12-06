"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { normalizeDictation } from "../services/toeicDictation";

type Props = {
  mode: "blanks" | "flip";
  rows: ReadonlyArray<{ label?: string; text: string }>;
};

const control = "rounded-lg border border-pink-200 bg-white px-3 py-1.5 text-xs font-bold text-pink-800 hover:bg-pink-50 focus-visible:outline-2 focus-visible:outline-pink-600 disabled:opacity-50";

export function ToeicListeningExercise(props: Props) {
  return <Exercise key={JSON.stringify([props.mode, props.rows])} {...props} />;
}

function Exercise({ mode, rows }: Props) {
  const [percent, setPercent] = useState(30);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [activeSentence, setActiveSentence] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [notice, setNotice] = useState("");
  const [sentences] = useState(() => {
    const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter("en", { granularity: "sentence" }) : null;
    let wordCount = 0;
    return rows.flatMap((row, rowIndex) => {
      const parts = segmenter ? Array.from(segmenter.segment(row.text), part => part.segment) : row.text.split(/(?<=[.!?])\s+/);
      return parts.filter(part => part.trim()).map((text, index) => ({
        rowIndex, label: index === 0 ? row.label : undefined,
        text,
        tokens: text.split(/([\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*)/u).map((value, i) => ({
          value, id: i % 2 ? wordCount++ : -1,
        })),
      }));
    });
  });
  const words = sentences.flatMap(sentence => sentence.tokens.filter(token => token.id >= 0));
  const hiddenIds = new Set(rows.flatMap((row, index) => {
    const ids = sentences.filter(sentence => sentence.rowIndex === index)
      .flatMap(sentence => sentence.tokens.filter(token => token.id >= 0).map(token => token.id));
    if (!ids.length) return [];
    const count = Math.max(1, Math.round(ids.length * percent / 100));
    let seed = Array.from(row.text).reduce((hash, char) => Math.imul(hash, 31) + char.charCodeAt(0) | 0, index);
    return Array.from({ length: count }, (_, i) => {
      const start = Math.floor(i * ids.length / count);
      const end = Math.floor((i + 1) * ids.length / count);
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return ids[start + Math.floor(seed / 4294967296 * (end - start))];
    });
  }));
  const matches = (id: number) => normalizeDictation(answers[id] ?? "") === normalizeDictation(words[id].value);
  const remaining = [...hiddenIds].filter(id => mode === "flip" ? !revealed.has(id) : !matches(id));
  const fields = useRef(new Map<number, HTMLElement>());
  const focusedWord = useRef<number | null>(null);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const modifier = useRef("");
  useEffect(() => () => {
    if (utterance.current) {
      utterance.current = null;
      window.speechSynthesis.cancel();
    }
  }, []);

  function play(repeat = false, sentenceIndex = activeSentence) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      setNotice("Trình duyệt này chưa hỗ trợ giọng đọc.");
      return;
    }
    const synth = window.speechSynthesis;
    if (!repeat && utterance.current && playing) {
      synth.pause();
      setPlaying(false);
      return;
    }
    if (!repeat && utterance.current && synth.paused) {
      synth.resume();
      setPlaying(true);
      return;
    }
    if (utterance.current) {
      utterance.current = null;
      synth.cancel();
    }
    function speak(index: number) {
      const speech = new SpeechSynthesisUtterance(sentences[index].text);
      speech.lang = "en-US";
      utterance.current = speech;
      setActiveSentence(index);
      setPlaying(true);
      speech.onend = () => {
        if (utterance.current !== speech) return;
        utterance.current = null;
        if (!repeat && index + 1 < sentences.length) speak(index + 1);
        else setPlaying(false);
      };
      speech.onerror = () => {
        if (utterance.current !== speech) return;
        utterance.current = null;
        setPlaying(false);
        setNotice("Không thể phát giọng đọc.");
      };
      synth.speak(speech);
      if (synth.paused) synth.resume();
    }
    setNotice("");
    speak(sentenceIndex);
  }

  function answer(id: number, value: string) {
    setAnswers(previous => ({ ...previous, [id]: value }));
    if (normalizeDictation(value) === normalizeDictation(words[id].value)) {
      const next = remaining.find(candidate => candidate > id) ?? remaining.find(candidate => candidate !== id);
      if (next !== undefined) fields.current.get(next)?.focus();
    }
  }

  function reveal(ids: number[]) {
    setRevealed(previous => new Set([...previous, ...ids]));
  }

  function hint(id: number) {
    const input = normalizeDictation(answers[id] ?? "");
    const expected = normalizeDictation(words[id].value);
    let prefix = 0;
    while (prefix < input.length && input[prefix] === expected[prefix]) prefix++;
    fields.current.get(id)?.focus();
    answer(id, words[id].value.slice(0, prefix + 1));
  }

  if (!words.length) return <p className="text-sm text-slate-500">Chưa có transcript để luyện nghe.</p>;

  return (
    <section aria-label={mode === "flip" ? "Lật từ" : "Điền ô trống"} className="space-y-3 text-sm"
      onKeyDown={event => {
        if (event.repeat) return;
        modifier.current = ["Shift", "Control"].includes(event.key) && !event.altKey && !event.metaKey && !(event.ctrlKey && event.shiftKey) ? event.key : "";
      }}
      onBlur={() => { modifier.current = ""; }}
      onKeyUp={event => {
        if (modifier.current && event.key === modifier.current) {
          modifier.current = "";
          event.preventDefault();
          play(event.key === "Shift");
        }
      }}>
      <h3 className="font-extrabold text-pink-900">{mode === "flip" ? "Lật từ" : "Điền ô trống"}</h3>
      <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-600">Tỷ lệ ẩn</span>
          {[30, 50, 100].map(value => <button key={value} type="button" aria-pressed={percent === value}
            className={control + " aria-pressed:border-pink-600 aria-pressed:bg-pink-700 aria-pressed:text-white"}
            onClick={() => setPercent(value)}>{value}%</button>)}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {mode === "blanks" ? <>
          <button type="button" className={control} disabled={!remaining.length} onClick={() => hint(remaining.find(id => id === focusedWord.current) ?? remaining[0])}>Gợi ý</button>
          <button type="button" className={control} disabled={!remaining.length} onClick={() => setAnswers(previous => ({ ...previous, ...Object.fromEntries(remaining.map(id => [id, words[id].value])) }))}>Mở tất cả</button>
        </> : <>
          <button type="button" className={control} disabled={!remaining.length} onClick={() => reveal(remaining.slice(0, 1))}>Lật từ tiếp theo</button>
          <button type="button" className={control} disabled={!remaining.length} onClick={() => reveal(remaining.slice(0, 3))}>Lật 3 từ</button>
          <button type="button" className={control} disabled={!remaining.length} onClick={() => reveal(remaining)}>Lật tất cả</button>
          <button type="button" className={control} disabled={!revealed.size} onClick={() => setRevealed(new Set())}>Ẩn lại</button>
        </>}
      </div>
      <p className="text-xs leading-5 text-slate-600">Ctrl phát/tạm dừng giọng đọc · Shift nghe lại câu · {mode === "blanks" ? "Tab gợi ý một chữ cái" : "Tab lật từ tiếp theo"}</p>
      <div className="space-y-2 rounded-xl border border-pink-100 bg-white p-3">
        {sentences.map((sentence, index) => <div key={index} lang="en" className="whitespace-pre-wrap break-words leading-9"
          onFocus={() => setActiveSentence(index)} onClick={() => setActiveSentence(index)}>
          <button type="button" lang="vi" aria-label={`Nghe lại câu ${index + 1}`} title={`Nghe lại câu ${index + 1}`}
            className="mr-1 inline-flex size-8 items-center justify-center align-middle text-pink-700 hover:bg-pink-50 focus-visible:outline-pink-600"
            onClick={() => play(true, index)}><Play size={14} aria-hidden="true" /></button>
          {sentence.label && <strong className="mr-2 text-pink-800">{sentence.label}</strong>}
          {sentence.tokens.map(({ value, id }, i) => {
            if (!hiddenIds.has(id)) return value;
            const ref = (node: HTMLElement | null) => { if (node) fields.current.set(id, node); else fields.current.delete(id); };
            if (mode === "flip") return <button key={i} ref={ref} type="button" aria-pressed={revealed.has(id)}
              aria-label={revealed.has(id) ? value : `Lật từ ${id + 1}`}
              className="inline-block rounded border border-pink-200 bg-pink-50 px-1.5 text-center leading-7 text-pink-800 focus-visible:outline-pink-600 aria-pressed:bg-white"
              style={{ minWidth: `${Math.min(value.length + 1, 14)}ch` }}
              onClick={() => setRevealed(previous => { const next = new Set(previous); if (next.has(id)) next.delete(id); else next.add(id); return next; })}
              onKeyDown={event => {
                if (event.key !== "Tab" || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
                const next = remaining.find(candidate => candidate >= id);
                if (next !== undefined) {
                  event.preventDefault();
                  reveal([next]);
                  fields.current.get(next)?.focus();
                }
              }}>{revealed.has(id) ? value : "•••"}</button>;
            return <input key={i} ref={ref} value={answers[id] ?? ""} autoComplete="off" spellCheck={false}
              aria-label={`Ô trống ${[...hiddenIds].indexOf(id) + 1}`}
              className={`inline-block max-w-full rounded border-b-2 px-1 text-center leading-7 focus-visible:outline-pink-600 ${matches(id) ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-pink-400 bg-pink-50"}`}
              style={{ width: `${Math.max(3, value.length + 1)}ch` }}
              onFocus={() => { focusedWord.current = id; }}
              onChange={event => answer(id, event.target.value)}
              onKeyDown={event => {
                if (event.key !== "Tab" || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey || matches(id)) return;
                event.preventDefault();
                hint(id);
              }} />;
          })}
        </div>)}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={control + " inline-flex items-center gap-1"} onClick={() => play()}>
          {playing ? <Pause size={14} /> : <Play size={14} />}{playing ? "Tạm dừng" : "Phát giọng đọc"}
        </button>
        <button type="button" className={control + " inline-flex items-center gap-1"} onClick={() => play(true)}><RotateCcw size={14} />Nghe lại câu</button>
        <span role="status" className="ml-auto text-xs text-slate-600">{notice || `${hiddenIds.size - remaining.length}/${hiddenIds.size} từ ${mode === "flip" ? "đã lật" : "đúng"}`}</span>
      </div>
    </section>
  );
}

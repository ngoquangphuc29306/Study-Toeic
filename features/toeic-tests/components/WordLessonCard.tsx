'use client';
import { useState } from 'react';
import type { ToeicWordLesson } from '../wordLesson';
import { saveToeicCard } from '../services/toeicVocabularyAdapter';

export type TestDestination = { year:number; name:string };
export function WordLessonCard({term,lesson,test,testId,onDisable}: {term:string;lesson:ToeicWordLesson;test:TestDestination;testId:string;onDisable:()=>void}) {
  const cards = [[term,lesson.meaning],...lesson.phrases,...lesson.example];
  const [index,select] = useState(0);
  const [flipped,flip] = useState(false);
  const [custom,edit] = useState('');
  const [busy,setBusy] = useState(false);
  const [status,setStatus] = useState('');
  const [word,meaning] = cards[index];
  function speak(value:string, lang:string) {
    if (!window.speechSynthesis) return;
    const audio = new SpeechSynthesisUtterance(value);
    audio.lang=lang; window.speechSynthesis.cancel(); window.speechSynthesis.speak(audio);
  }
  async function save() {
    if (busy) return;
    setBusy(true);
    try {
      const result = await saveToeicCard(testId,test.year,test.name,word,custom.trim() || meaning,index===0 ? lesson.pos : index<=lesson.phrases.length ? 'phrase' : 'sentence');
      setStatus(result.status==='duplicate' ? 'Thẻ đã có trong giỏ.' : 'Đã thêm thẻ vào giỏ.');
    } catch { setStatus('Chưa lưu được thẻ. Hãy thử lại.'); }
    finally {setBusy(false);}
  }
  return <>
    <div className="flex gap-3 border-b border-pink-100 pb-2 text-xs text-pink-800">{(['US','UK'] as const).map(accent=><button key={accent} onClick={()=>speak(term,accent==='US'?'en-US':'en-GB')}>♫ {accent} {accent==='US'?lesson.us:lesson.uk}</button>)}</div>
    <div className="min-h-0 space-y-3 overflow-y-auto py-3 pr-1">
      <p className="text-xs font-semibold text-pink-800">Nghĩa trong câu này · {lesson.pos}</p>
      <div className="overflow-hidden rounded-xl border border-pink-200 bg-pink-50/50">
        <div className="flex flex-wrap items-center gap-1 p-2 text-xs">
          {cards.map(([text],i)=><button key={i} disabled={busy} aria-label={text} aria-pressed={index===i} className="rounded-full px-2 py-1 aria-pressed:bg-pink-700 aria-pressed:text-white" onClick={()=>{select(i);flip(false);edit('');setStatus('');}}>{!i?'Từ':i<=lesson.phrases.length?'Cụm':'Câu'}</button>)}
          <span className="ml-auto text-pink-900/75">Bấm thẻ để lật</span>
        </div>
        <button className="min-h-24 w-full px-4 text-base font-bold" onClick={()=>flip(!flipped)}>{flipped ? custom.trim() || meaning : word}</button>
        <div className="flex items-center justify-between border-t border-pink-100 p-2"><button onClick={()=>speak(word,'en-US')}>♫ Nghe</button><button disabled={busy} onClick={()=>void save()} className="rounded-lg bg-pink-700 px-3 py-2 text-white">{busy?'Đang lưu…':'+ Thêm thẻ vào giỏ'}</button></div>
      </div>
      <p role="status" className="empty:hidden text-xs font-semibold text-pink-800">{status}</p>
      {([['Cụm từ',lesson.phrases],['Đồng nghĩa',lesson.synonyms],['Trái nghĩa',lesson.antonyms]] as const).map(([label,list])=>list.length>0 && (
        <section key={label}>
          <h3 className="mb-1 text-xs font-bold text-pink-900/80">{label}</h3>
          <div className="flex flex-wrap gap-1">{list.map(([en,vi])=><span key={en} className={label==='Cụm từ'?'w-full':'rounded-lg bg-pink-50 px-2 py-1 text-pink-950'}><b>{en}</b> · {vi}</span>)}</div>
        </section>
      ))}
      {lesson.tip && <p className="rounded-lg bg-amber-50 p-3"><b>Mẹo TOEIC</b> · {lesson.tip}</p>}
      <details><summary className="cursor-pointer text-pink-800">Thêm nghĩa riêng</summary><input aria-label="Nghĩa riêng của thẻ" value={custom} onChange={e=>edit(e.target.value)} className="mt-2 w-full rounded-lg border p-2" /></details>
      {lesson.family.length>0 && <section><h3 className="text-xs font-bold text-slate-600">Họ từ</h3>{lesson.family.map(([en,vi])=><p key={en}><b>{en}</b> · {vi}</p>)}</section>}
    </div>
    <footer className="flex justify-between gap-2 border-t border-pink-100 pt-2 text-xs"><span>{test.year} › {test.name}</span><button onClick={onDisable}>Tắt tra khi bôi đen</button></footer>
  </>;
}

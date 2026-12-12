'use client';
import { useState } from 'react';
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import type { KnowledgeQuestion, KnowledgeQuizBlock } from '../types';
import { KnowledgeMarkdown } from './KnowledgeMarkdown';
const control='inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-line px-3.5 py-2 text-sm font-medium transition hover:bg-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-45';
function Question({question,index,total,groupId}:{question:KnowledgeQuestion;index:number;total:number;groupId:string}){
 const [selected,setSelected]=useState<string|null>(null);const [checked,setChecked]=useState(false);
 const correct=selected===question.answerId;
 return <div className="rounded-xl border border-line bg-surface p-5 sm:p-6">
  <p className="text-xs font-medium text-accent-text">Câu {index+1} / {total}</p>
  <div id={`${groupId}-${question.id}-prompt`}><KnowledgeMarkdown markdown={question.promptMarkdown}/></div>
  <fieldset className="mt-4 space-y-2.5" aria-labelledby={`${groupId}-${question.id}-prompt`}>
   {question.options.map(o=>{
    const isAnswer=checked && o.id===question.answerId;const isWrong=checked && o.id===selected&&!correct;
    return <label key={o.id} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-sm transition ${isAnswer?'border-ok-text/50 bg-ok-bg text-ok-text':isWrong?'border-rose-fg/40 bg-rose-bg text-rose-fg':selected===o.id?'border-accent bg-tint text-ink':'border-line bg-canvas-2/50 text-ink hover:bg-tint/40'} ${checked?'cursor-default':''}`}>
     <input type="radio" name={`${groupId}-${question.id}`} value={o.id} checked={selected===o.id} disabled={checked} onChange={()=>setSelected(o.id)} className="sr-only peer"/>
     <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-[10px] peer-focus-visible:ring-2 peer-focus-visible:ring-accent">{o.id}</span><span className="min-w-0 flex-1">{o.text}</span>{isAnswer&&<CheckCircle2 size={16} aria-label="Đáp án đúng"/>}
    </label>;
   })}
  </fieldset>
  <div className="mt-4 flex flex-wrap items-center gap-3">
   {checked?<button type="button" className={`${control} bg-canvas-2 text-ink`} onClick={()=>{setSelected(null);setChecked(false);}}><RotateCcw size={14}/>Làm lại</button>:<button type="button" className={`${control} border-transparent bg-accent text-on-accent hover:bg-accent-hover`} disabled={!selected} onClick={()=>setChecked(true)}>Kiểm tra</button>}
   {!selected&&<span className="text-xs text-ink-2">Hãy chọn một đáp án trước khi kiểm tra.</span>}
  </div>
  {checked&&<div role="status" className={`mt-4 rounded-lg border p-4 ${correct?'border-ok-text/30 bg-ok-bg text-ok-text':'border-rose-fg/30 bg-rose-bg text-rose-fg'}`}>
   <p className="flex items-center gap-2 text-sm font-semibold">{correct?<CheckCircle2 size={16}/>:<XCircle size={16}/>} {correct?'Chính xác':'Chưa chính xác'} — Đáp án đúng là ({question.answerId}) {question.options.find(o=>o.id===question.answerId)?.text}</p>
   <KnowledgeMarkdown markdown={question.explanationMarkdown}/>
  </div>}
 </div>;
}
export function KnowledgeQuiz({block}:{block:KnowledgeQuizBlock}){
 const [round,setRound]=useState(0);
 return <section aria-label={block.instruction} className="my-6 space-y-5">
  <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium text-ink-2">{block.instruction}</p>{block.questions.length>1&&<button className={`${control} text-ink-2`} onClick={()=>setRound(n=>n+1)}>Làm lại cả nhóm</button>}</div>
  {block.contextMarkdown&&<div className="rounded-xl border border-line bg-surface p-5"><KnowledgeMarkdown markdown={block.contextMarkdown}/></div>}
  {block.questions.map((question,index)=><Question key={`${question.id}-${round}`} question={question} index={index} total={block.questions.length} groupId={block.id}/>)}
 </section>;
}

'use client';
import { useState } from 'react';
import { Lightbulb } from 'lucide-react';
import { KnowledgeMarkdown } from './KnowledgeMarkdown';
export function KnowledgeSelfCheck({id,promptMarkdown,solutionMarkdown}:{id:string;promptMarkdown:string;solutionMarkdown:string}){
 const [open,setOpen]=useState(false);
 return <section className="my-6 rounded-xl border border-line bg-surface p-5 sm:p-6">
  <p className="text-xs text-ink-2">Tự luyện — không tự động chấm điểm</p><KnowledgeMarkdown markdown={promptMarkdown}/>
  <label className="mb-2 block text-xs text-ink-2" htmlFor={`${id}-draft`}>Nháp tự luyện (không tự lưu)</label>
  <textarea id={`${id}-draft`} rows={4} className="w-full rounded-lg border border-line bg-canvas-2 p-3 text-sm text-ink placeholder:text-ink-2 focus:outline-none focus:ring-2 focus:ring-accent" placeholder="Viết nháp trước khi đối chiếu với gợi ý…"/>
  <button onClick={()=>setOpen(v=>!v)} aria-expanded={open} aria-controls={`${id}-solution`} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-tint px-4 text-sm font-medium text-accent-text hover:bg-tint-2"><Lightbulb size={16}/>{open?'Ẩn gợi ý / bài mẫu':'Xem gợi ý / bài mẫu'}</button>
  {open&&<div id={`${id}-solution`} className="mt-4 rounded-lg border border-line bg-canvas-2 p-4"><KnowledgeMarkdown markdown={solutionMarkdown}/></div>}
 </section>;
}

'use client';
import { CheckCircle2, CloudOff, LoaderCircle } from 'lucide-react';
import { useKnowledge } from './KnowledgeProvider';
export function KnowledgeSyncStatus(){
 const {status,retry}=useKnowledge();
 if(status==='error')return <button onClick={()=>void retry().catch(()=>undefined)} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-rose-fg/30 bg-rose-bg px-2.5 text-xs text-rose-fg"><CloudOff size={14}/>Chưa đồng bộ — thử lại</button>;
 return <span role="status" className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-ink-2">{status==='saving'?<LoaderCircle size={14} className="animate-spin text-accent-text"/>:<CheckCircle2 size={14} className="text-ok-text"/>}{status==='saving'?'Đang lưu…':'Đã đồng bộ'}</span>;
}

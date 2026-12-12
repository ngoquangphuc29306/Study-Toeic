'use client';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Root } from 'mdast';
import { parseSectionHeading } from '../content/sectionAnchors';
function sectionIds(){return (tree:Root)=>{
 for(const node of tree.children) if(node.type==='heading'){
  const last=node.children.at(-1);
  if(last?.type==='text' && /\{#[a-z][a-z0-9-]*\}$/.test(last.value)){
   const text=node.children.map(n=>'value' in n?n.value:'').join('');const section=parseSectionHeading(text);
   node.data={...node.data,hProperties:{id:section.id}};
   last.value=last.value.replace(/\s*\{#[a-z][a-z0-9-]*\}$/,'');
  }
 }
};}
export function KnowledgeMarkdown({markdown}:{markdown:string}){
 return <div className="knowledge-markdown min-w-0 break-words text-[15px] leading-[1.85] text-ink sm:text-base">
  <Markdown remarkPlugins={[remarkGfm,sectionIds]} skipHtml components={{
   h1:({children})=><h2 className="mb-4 mt-8 text-xl font-bold text-ink">{children}</h2>,
   h2:({children,id})=><h2 id={id} data-knowledge-section className="mb-4 mt-9 scroll-mt-24 text-xl font-bold tracking-tight text-ink sm:text-[22px]">{children}</h2>,
   h3:({children,id})=><h3 id={id} data-knowledge-section={id?'':undefined} className="mb-3 mt-6 scroll-mt-24 text-lg font-semibold text-ink">{children}</h3>,
   h4:({children})=><h4 className="mb-2 mt-5 font-semibold text-ink">{children}</h4>,
   p:({children})=><p className="my-3">{children}</p>,
   ul:({children})=><ul className="my-3 list-disc space-y-2 pl-6 marker:text-accent-text">{children}</ul>,
   ol:({children})=><ol className="my-3 list-decimal space-y-2 pl-6 marker:font-semibold">{children}</ol>,
   blockquote:({children})=><blockquote className="my-5 rounded-xl border border-line bg-canvas-2 px-5 py-2 text-ink-2">{children}</blockquote>,
   table:({children})=><div className="my-5 max-w-full overflow-x-auto rounded-xl border border-line" tabIndex={0} role="region" aria-label="Bảng kiến thức"><table className="w-full min-w-[480px] border-collapse text-left text-sm">{children}</table></div>,
   th:({children})=><th className="border-b border-line bg-tint px-4 py-3 font-semibold text-ink">{children}</th>,
   td:({children})=><td className="border-b border-line px-4 py-3 align-top">{children}</td>,
   code:({children})=><code className="rounded bg-tint/70 px-1 py-0.5 text-[0.88em] text-accent-text">{children}</code>,
   pre:({children})=><pre className="my-4 overflow-x-auto rounded-lg border border-line bg-canvas-2 p-4 text-sm">{children}</pre>,
   a:({children,href})=><a href={href} className="text-accent-text underline underline-offset-4 hover:opacity-80" {...(href?.startsWith('http')?{target:'_blank',rel:'noopener noreferrer'}:{})}>{children}</a>,
   hr:()=><hr className="my-6 border-line"/>,
  }}>{markdown}</Markdown>
 </div>;
}

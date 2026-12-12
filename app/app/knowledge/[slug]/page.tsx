import { notFound, redirect } from 'next/navigation';
import { KnowledgeReader } from '@/features/toeic-knowledge/components/KnowledgeReader';
import { getKnowledgeArticle, listPublishedKnowledgeArticles, resolveKnowledgeSlug } from '@/features/toeic-knowledge/server/catalog';
import { requireKnowledgeUser } from '@/features/toeic-knowledge/server/requireKnowledgeUser';
export default async function ArticlePage({params,searchParams}:{params:Promise<{slug:string}>;searchParams:Promise<{from?:string}>}){
 await requireKnowledgeUser();const {slug}=await params;const canonical=resolveKnowledgeSlug(slug);if(!canonical)notFound();if(canonical!==slug)redirect(`/app/knowledge/${canonical}`);
 const article=getKnowledgeArticle(canonical);if(!article)notFound();const {from}=await searchParams;
 const catalog=listPublishedKnowledgeArticles();const authored=article.meta.related_lessons.flatMap(id=>catalog.filter(a=>a.id===id));
 const related=[...authored,...catalog.filter(a=>a.id!==article.meta.id&&!article.meta.related_lessons.includes(a.id)&&a.category===article.meta.category)].slice(0,3);
 const backHref=typeof from==='string'&&from.length<2000?`/app/knowledge?${new URLSearchParams(from).toString()}`:'/app/knowledge';
 return <KnowledgeReader key={article.meta.id} article={article} related={related} backHref={backHref}/>;
}

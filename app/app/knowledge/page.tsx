import { KnowledgeLibrary } from '@/features/toeic-knowledge/components/KnowledgeLibrary';
import { listPublishedKnowledgeArticles } from '@/features/toeic-knowledge/server/catalog';
import { requireKnowledgeUser } from '@/features/toeic-knowledge/server/requireKnowledgeUser';
import type { KnowledgeFilters } from '@/features/toeic-knowledge/types';
export default async function KnowledgePage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 await requireKnowledgeUser();const p=await searchParams;const value=(key:string)=>typeof p[key]==='string'?p[key] as string:undefined;
 const status=value('status');
 return <KnowledgeLibrary articles={listPublishedKnowledgeArticles()} initialFilters={{query:value('q')??'',category:value('category')??'all',part:value('part')??'all',status:(['favorite','read','unread'].includes(status??'')?status:'all') as KnowledgeFilters['status']}}/>;
}

import type { KnowledgeArticleMeta, KnowledgeFilters, KnowledgeStates } from '../types.ts';
export function normalizeVietnamese(value: string) { return value.toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').trim(); }
export function filterKnowledgeArticles(articles: KnowledgeArticleMeta[], query: string, filters: KnowledgeFilters, states: KnowledgeStates): KnowledgeArticleMeta[] {
  const q = normalizeVietnamese(query);
  return articles.filter(a => {
    const s=states[a.id];
    if (filters.category !== 'all' && a.category !== filters.category) return false;
    if (/^[1-7]$/.test(filters.part) && !a.parts.includes(Number(filters.part))) return false;
    if (['speaking','writing'].includes(filters.part) && !a.skills.includes(filters.part)) return false;
    if (filters.part === 'general' && (a.parts.length>0 || a.exam==='toeic-sw')) return false;
    if (filters.status==='favorite' && !s?.isFavorite) return false;
    if (filters.status==='read' && !s?.readAt) return false;
    if (filters.status==='unread' && s?.readAt) return false;
    return !q || normalizeVietnamese([a.title,a.description,...a.skills,...a.parts.map(p=>`Part ${p}`)].join(' ')).includes(q);
  }).sort((a,b)=> a.order-b.order || a.title.localeCompare(b.title,'vi',{numeric:true}));
}

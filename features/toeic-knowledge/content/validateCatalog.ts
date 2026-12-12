import type { KnowledgeArticle } from '../types.ts';
export function validateKnowledgeCatalog(articles: KnowledgeArticle[]): void {
  const ids = new Set<string>(); const slugs = new Set<string>();
  for (const {meta:m} of articles) {
    if (ids.has(m.id)) throw new Error(`Duplicate article ID ${m.id}`); ids.add(m.id);
    for (const slug of [m.slug, ...m.aliases]) { if (slugs.has(slug)) throw new Error(`Duplicate slug/alias ${slug}`); slugs.add(slug); }
  }
  const byId = new Map(articles.map(a=>[a.meta.id,a]));
  const visit = (id:string, stack:Set<string>) => {
    if (stack.has(id)) throw new Error(`Prerequisite cycle ${id}`);
    const next = new Set(stack).add(id);
    for (const dep of byId.get(id)!.meta.prerequisites) visit(dep,next);
  };
  for (const {meta:m} of articles) {
    for (const dep of [...m.prerequisites,...m.related_lessons]) {
      if (!ids.has(dep)) throw new Error(`Missing lesson reference ${dep}`);
      if (dep === m.id) throw new Error(`Self reference ${dep}`);
      if (m.status==='published' && byId.get(dep)!.meta.status!=='published') throw new Error(`Published lesson links draft ${dep}`);
    }
  }
  for (const id of ids) visit(id,new Set());
}

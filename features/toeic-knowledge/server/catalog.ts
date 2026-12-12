import 'server-only';
import data from '../generated/catalog.json';
import type { KnowledgeArticle } from '../types';
const articles = data as KnowledgeArticle[];
export function listPublishedKnowledgeArticles() { return articles.map(a=>a.meta); }
export function getKnowledgeArticle(slug:string) { return articles.find(a=>a.meta.slug===slug) ?? null; }
export function getKnowledgeArticleById(id:string) { return articles.find(a=>a.meta.id===id) ?? null; }
export function resolveKnowledgeSlug(slug:string) { return articles.find(a=>a.meta.slug===slug || a.meta.aliases.includes(slug))?.meta.slug ?? null; }

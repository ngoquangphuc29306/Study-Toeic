export const CATEGORIES = {
  'exam-overview': 'Tổng quan kỳ thi', roadmap: 'Lộ trình tự học', 'study-method': 'Phương pháp học',
  listening: 'Listening', reading: 'Reading', grammar: 'Ngữ pháp', vocabulary: 'Từ vựng', 'speaking-writing': 'Speaking & Writing',
} as const;
export interface KnowledgeArticleMeta {
  id: string; slug: string; aliases: string[]; title: string; description: string;
  category: keyof typeof CATEGORIES;
  kind: 'overview' | 'part-guide' | 'concept' | 'study-method' | 'roadmap' | 'reference';
  exam: 'toeic-lr' | 'toeic-sw' | 'both'; parts: number[]; skills: string[];
  level: 'foundation' | 'intermediate' | 'advanced' | 'all'; order: number; estimated_minutes: number;
  status: 'draft' | 'published'; revision: number; content_origin: 'original';
  related_lessons: string[]; prerequisites: string[];
  sources: { title: string; url: string; checked_at: string }[]; last_verified_at: string;
}
export interface KnowledgeSection { id: string; title: string; depth: number }
export interface KnowledgeQuestion { id: string; promptMarkdown: string; options: { id: string; text: string }[]; answerId: string; explanationMarkdown: string }
export interface KnowledgeQuizBlock { id: string; instruction: string; contextMarkdown?: string; questions: KnowledgeQuestion[] }
export type KnowledgeBlock = { type: 'markdown'; markdown: string } | { type: 'quiz'; quiz: KnowledgeQuizBlock } | { type: 'self-check'; id: string; promptMarkdown: string; solutionMarkdown: string };
export interface KnowledgeArticle { meta: KnowledgeArticleMeta; toc: KnowledgeSection[]; blocks: KnowledgeBlock[] }
export type KnowledgeAction = { action: 'favorite'; articleId: string; value: boolean } | { action: 'read'; articleId: string; value: boolean; revision: number } | { action: 'position'; articleId: string; sectionId: string; revision: number; expectedPositionVersion: number };
export interface KnowledgeUserState {
  articleId: string; isFavorite: boolean; readAt: string | null; readRevision: number | null;
  sectionId: string | null; positionRevision: number | null; positionVersion: number;
  positionSavedAt: string | null; updatedAt: string;
}
export type KnowledgeStates = Record<string, KnowledgeUserState>;
export interface KnowledgeFilters { category: string; part: string; status: 'all' | 'favorite' | 'read' | 'unread' }

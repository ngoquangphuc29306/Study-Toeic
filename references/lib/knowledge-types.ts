export type TopicCategory =
  | 'Tổng quan kỳ thi'
  | 'Lộ trình tự học'
  | 'Phương pháp học'
  | 'Listening'
  | 'Reading'
  | 'Ngữ pháp'
  | 'Từ vựng'
  | 'Speaking & Writing';

export type ExamTrack = 'listening-reading' | 'speaking-writing' | 'general';

export type PartFilterValue =
  | 'all'
  | 'Part 1'
  | 'Part 2'
  | 'Part 3'
  | 'Part 4'
  | 'Part 5'
  | 'Part 6'
  | 'Part 7'
  | 'Speaking'
  | 'Writing'
  | 'Chung';

export type ViewStatusFilter = 'all' | 'favorite' | 'unread' | 'read';

export type SyncStatus = 'synced' | 'saving' | 'error';

export interface ArticleExample {
  sentence: string;
  highlight?: string;
  translation: string;
  note?: string;
}

export interface ComparisonTable {
  caption?: string;
  headers: string[];
  rows: string[][];
}

export interface TextOnlyIllustration {
  kind: 'dialogue' | 'picture';
  title: string;
  notice: 'Ví dụ minh họa bằng văn bản — chưa có audio/ảnh thực tế';
  context: string;
  lines: { speaker?: string; text: string; translation?: string }[];
  takeaway: string;
}

export interface ArticleSection {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
  table?: ComparisonTable;
  examples?: ArticleExample[];
  callout?: {
    label: string;
    content: string;
  };
  textIllustration?: TextOnlyIllustration;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  contextTag?: string;
  options: {
    key: 'A' | 'B' | 'C' | 'D';
    text: string;
  }[];
  correctKey: 'A' | 'B' | 'C' | 'D';
  explanation: string;
}

export interface EssayPrompt {
  id: string;
  title: string;
  instruction: string;
  taskText: string;
  hints: string[];
  sampleAnswer: string;
  sampleNotes: string;
}

export interface ArticleReference {
  title: string;
  source: string;
  note?: string;
}

export interface KnowledgeArticleSummary {
  id: string;
  title: string;
  description: string;
  topic: TopicCategory;
  examTrack: ExamTrack;
  /** Applicable Parts (e.g., ['Part 5']) or S&W units (['Speaking'], ['Writing']) */
  parts: Exclude<PartFilterValue, 'all'>[];
  /** Human-readable single compact label for display, distinct between L&R and S&W */
  partLabel?: string;
  readingMinutes: number;
  hasUpdate?: boolean;
  updatedLabel?: string;
  keywords: string[];
  relatedIds: string[];
}

export interface KnowledgeArticleDetail extends KnowledgeArticleSummary {
  sections: ArticleSection[];
  quiz: QuizQuestion[];
  essayPrompt?: EssayPrompt;
  references: ArticleReference[];
}

export interface ReadingProgress {
  articleId: string;
  sectionId: string;
  sectionTitle: string;
  updatedAt: string;
}

export interface LibraryFilters {
  query: string;
  topic: TopicCategory | 'all';
  part: PartFilterValue;
  status: ViewStatusFilter;
}

export interface UserLearningState {
  favoriteIds: string[];
  readIds: string[];
  lastReading: ReadingProgress | null;
  sectionByArticle: Record<string, { sectionId: string; sectionTitle: string }>;
}

export interface QuestionAttemptState {
  selectedKey: 'A' | 'B' | 'C' | 'D' | null;
  checked: boolean;
}

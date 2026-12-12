import {
  KnowledgeArticleSummary,
  LibraryFilters,
  QuestionAttemptState,
  QuizQuestion,
  ReadingProgress,
  UserLearningState,
} from './knowledge-types';

export const STORAGE_KEY = 'easytoeic_knowledge_prototype_v1';

export const DEFAULT_FILTERS: LibraryFilters = {
  query: '',
  topic: 'all',
  part: 'all',
  status: 'all',
};

export const INITIAL_LEARNING_STATE: UserLearningState = {
  favoriteIds: [
    'tinh-tu-va-trang-tu-part-5',
    'listening-part-1-mo-ta-tranh',
    'phuong-phap-chua-de',
  ],
  readIds: ['cau-truc-de-thi-toeic', 'cau-truc-cau-co-ban-va-tu-loai'],
  lastReading: {
    articleId: 'tinh-tu-va-trang-tu-part-5',
    sectionId: 'cac-bay-de-mat-diem',
    sectionTitle: '3. Các bẫy dễ mất điểm trong Part 5',
    updatedAt: 'Hôm nay',
  },
  sectionByArticle: {
    'tinh-tu-va-trang-tu-part-5': {
      sectionId: 'cac-bay-de-mat-diem',
      sectionTitle: '3. Các bẫy dễ mất điểm trong Part 5',
    },
  },
};

/**
 * Normalizes Vietnamese text (removes diacritics + lowercases) so learners can
 * search either "tính từ" or "tinh tu" seamlessly.
 */
export function normalizeVietnamese(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

export function filterArticles(
  articles: KnowledgeArticleSummary[],
  filters: LibraryFilters,
  learningState: UserLearningState
): KnowledgeArticleSummary[] {
  const normalizedQuery = normalizeVietnamese(filters.query);

  return articles.filter((article) => {
    if (filters.topic !== 'all' && article.topic !== filters.topic) {
      return false;
    }

    if (filters.part !== 'all') {
      if (!article.parts.includes(filters.part)) {
        return false;
      }
    }

    const isFav = learningState.favoriteIds.includes(article.id);
    const isRead = learningState.readIds.includes(article.id);

    if (filters.status === 'favorite' && !isFav) return false;
    if (filters.status === 'read' && !isRead) return false;
    if (filters.status === 'unread' && isRead) return false;

    if (normalizedQuery.length > 0) {
      const searchable = normalizeVietnamese(
        [
          article.title,
          article.description,
          article.topic,
          article.partLabel ?? '',
          ...article.parts,
          ...article.keywords,
        ].join(' ')
      );
      if (!searchable.includes(normalizedQuery)) {
        return false;
      }
    }

    return true;
  });
}

export function computeStatusCounts(
  articles: KnowledgeArticleSummary[],
  learningState: UserLearningState
): Record<'all' | 'favorite' | 'unread' | 'read', number> {
  const favSet = new Set(learningState.favoriteIds);
  const readSet = new Set(learningState.readIds);
  let favorite = 0;
  let read = 0;
  let unread = 0;

  for (const item of articles) {
    if (favSet.has(item.id)) favorite += 1;
    if (readSet.has(item.id)) {
      read += 1;
    } else {
      unread += 1;
    }
  }

  return {
    all: articles.length,
    favorite,
    unread,
    read,
  };
}

export function toggleFavoriteState(
  state: UserLearningState,
  articleId: string
): UserLearningState {
  const exists = state.favoriteIds.includes(articleId);
  return {
    ...state,
    favoriteIds: exists
      ? state.favoriteIds.filter((id) => id !== articleId)
      : [...state.favoriteIds, articleId],
  };
}

/**
 * Explicit-only read status toggle. Never invoked by scroll or quiz completion.
 */
export function toggleReadState(
  state: UserLearningState,
  articleId: string
): UserLearningState {
  const exists = state.readIds.includes(articleId);
  return {
    ...state,
    readIds: exists
      ? state.readIds.filter((id) => id !== articleId)
      : [...state.readIds, articleId],
  };
}

export function saveReadingPosition(
  state: UserLearningState,
  progress: ReadingProgress
): UserLearningState {
  return {
    ...state,
    lastReading: progress,
    sectionByArticle: {
      ...state.sectionByArticle,
      [progress.articleId]: {
        sectionId: progress.sectionId,
        sectionTitle: progress.sectionTitle,
      },
    },
  };
}

export function clearContinueReading(state: UserLearningState): UserLearningState {
  return {
    ...state,
    lastReading: null,
  };
}

export function hasActiveFilters(filters: LibraryFilters): boolean {
  return (
    filters.query.trim().length > 0 ||
    filters.topic !== 'all' ||
    filters.part !== 'all' ||
    filters.status !== 'all'
  );
}

// Quiz pure state machine
export function createInitialAttempt(): QuestionAttemptState {
  return { selectedKey: null, checked: false };
}

export function selectQuizOption(
  attempt: QuestionAttemptState,
  key: 'A' | 'B' | 'C' | 'D'
): QuestionAttemptState {
  // Lock options after checking until user explicitly clicks "Làm lại"
  if (attempt.checked) {
    return attempt;
  }
  return {
    ...attempt,
    selectedKey: key,
  };
}

export function canCheckQuizAttempt(attempt: QuestionAttemptState): boolean {
  return attempt.selectedKey !== null && !attempt.checked;
}

export function checkQuizAttempt(
  attempt: QuestionAttemptState
): QuestionAttemptState {
  if (!canCheckQuizAttempt(attempt)) {
    return attempt;
  }
  return {
    ...attempt,
    checked: true,
  };
}

export function resetQuizAttempt(): QuestionAttemptState {
  return { selectedKey: null, checked: false };
}

export function evaluateQuizAttempt(
  question: QuizQuestion,
  attempt: QuestionAttemptState
): {
  status: 'unanswered' | 'correct' | 'incorrect';
  correctOptionText: string;
} {
  const correctOpt = question.options.find((o) => o.key === question.correctKey);
  const correctOptionText = correctOpt
    ? `(${correctOpt.key}) ${correctOpt.text}`
    : `(${question.correctKey})`;

  if (!attempt.checked || attempt.selectedKey === null) {
    return { status: 'unanswered', correctOptionText };
  }

  return {
    status: attempt.selectedKey === question.correctKey ? 'correct' : 'incorrect',
    correctOptionText,
  };
}

export function parseStoredLearningState(raw: string | null): UserLearningState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<UserLearningState>;
    if (!Array.isArray(parsed.favoriteIds) || !Array.isArray(parsed.readIds)) {
      return null;
    }
    return {
      favoriteIds: parsed.favoriteIds.filter((v): v is string => typeof v === 'string'),
      readIds: parsed.readIds.filter((v): v is string => typeof v === 'string'),
      lastReading:
        parsed.lastReading &&
        typeof parsed.lastReading.articleId === 'string' &&
        typeof parsed.lastReading.sectionId === 'string' &&
        typeof parsed.lastReading.sectionTitle === 'string'
          ? {
              articleId: parsed.lastReading.articleId,
              sectionId: parsed.lastReading.sectionId,
              sectionTitle: parsed.lastReading.sectionTitle,
              updatedAt:
                typeof parsed.lastReading.updatedAt === 'string'
                  ? parsed.lastReading.updatedAt
                  : 'Vừa xong',
            }
          : null,
      sectionByArticle:
        parsed.sectionByArticle && typeof parsed.sectionByArticle === 'object'
          ? parsed.sectionByArticle
          : {},
    };
  } catch {
    return null;
  }
}

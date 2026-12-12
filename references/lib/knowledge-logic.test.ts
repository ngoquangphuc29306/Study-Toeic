import test from 'node:test';
import assert from 'node:assert/strict';
import { ARTICLES_CATALOG, getArticleDetail, TOPIC_CATEGORIES } from './knowledge-data';
import {
  canCheckQuizAttempt,
  checkQuizAttempt,
  clearContinueReading,
  computeStatusCounts,
  createInitialAttempt,
  DEFAULT_FILTERS,
  evaluateQuizAttempt,
  filterArticles,
  INITIAL_LEARNING_STATE,
  normalizeVietnamese,
  parseStoredLearningState,
  resetQuizAttempt,
  saveReadingPosition,
  selectQuizOption,
  toggleFavoriteState,
  toggleReadState,
} from './knowledge-logic';

test('catalog contains exactly 42 unique articles across all 8 required topics', () => {
  assert.equal(ARTICLES_CATALOG.length, 42);
  const uniqueIds = new Set(ARTICLES_CATALOG.map((a) => a.id));
  assert.equal(uniqueIds.size, 42);

  for (const topic of TOPIC_CATEGORIES) {
    const count = ARTICLES_CATALOG.filter((a) => a.topic === topic).length;
    assert.ok(count >= 4, `Topic "${topic}" should have at least 4 articles`);
  }
});

test('Speaking & Writing articles are strictly separated from Listening & Reading Part 1–7', () => {
  const swArticles = ARTICLES_CATALOG.filter((a) => a.topic === 'Speaking & Writing');
  assert.ok(swArticles.length >= 4);
  for (const article of swArticles) {
    assert.equal(article.examTrack, 'speaking-writing');
    for (const part of article.parts) {
      assert.ok(
        part === 'Speaking' || part === 'Writing',
        `S&W article "${article.title}" must not use L&R Part 1–7 tag (found ${part})`
      );
    }
  }
});

test('flagship article exists with detailed sections, text-only illustration, >= 3 quiz questions, essay prompt, and references', () => {
  const flagship = getArticleDetail('tinh-tu-va-trang-tu-part-5');
  assert.ok(flagship);
  assert.equal(flagship.title, 'Phân biệt tính từ và trạng từ trong TOEIC Part 5');
  assert.ok(flagship.sections.length >= 4);
  assert.ok(flagship.quiz.length >= 3);
  assert.ok(flagship.essayPrompt);
  assert.ok(flagship.references.length >= 2);

  const hasTextNotice = flagship.sections.some(
    (s) =>
      s.textIllustration?.notice ===
      'Ví dụ minh họa bằng văn bản — chưa có audio/ảnh thực tế'
  );
  assert.equal(hasTextNotice, true);
});

test('Vietnamese search normalizes diacritics and finds relevant articles', () => {
  assert.equal(normalizeVietnamese('Tính từ và Trạng từ'), 'tinh tu va trang tu');
  const results = filterArticles(
    ARTICLES_CATALOG,
    { ...DEFAULT_FILTERS, query: 'tinh tu' },
    INITIAL_LEARNING_STATE
  );
  assert.ok(results.some((a) => a.id === 'tinh-tu-va-trang-tu-part-5'));
});

test('filtering by topic, part, and status works accurately together', () => {
  const grammarPart5 = filterArticles(
    ARTICLES_CATALOG,
    { query: '', topic: 'Ngữ pháp', part: 'Part 5', status: 'all' },
    INITIAL_LEARNING_STATE
  );
  assert.ok(grammarPart5.length > 0);
  assert.ok(grammarPart5.every((a) => a.topic === 'Ngữ pháp' && a.parts.includes('Part 5')));

  const favs = filterArticles(
    ARTICLES_CATALOG,
    { ...DEFAULT_FILTERS, status: 'favorite' },
    INITIAL_LEARNING_STATE
  );
  assert.equal(favs.length, INITIAL_LEARNING_STATE.favoriteIds.length);

  const counts = computeStatusCounts(ARTICLES_CATALOG, INITIAL_LEARNING_STATE);
  assert.equal(counts.all, 42);
  assert.equal(counts.read + counts.unread, 42);
});

test('favorite, read, and reading position state transitions work cleanly', () => {
  const s1 = toggleFavoriteState(INITIAL_LEARNING_STATE, 'danh-tu-trong-toeic');
  assert.ok(s1.favoriteIds.includes('danh-tu-trong-toeic'));
  const s2 = toggleFavoriteState(s1, 'danh-tu-trong-toeic');
  assert.ok(!s2.favoriteIds.includes('danh-tu-trong-toeic'));

  const r1 = toggleReadState(INITIAL_LEARNING_STATE, 'tinh-tu-va-trang-tu-part-5');
  assert.ok(r1.readIds.includes('tinh-tu-va-trang-tu-part-5'));
  const r2 = toggleReadState(r1, 'tinh-tu-va-trang-tu-part-5');
  assert.ok(!r2.readIds.includes('tinh-tu-va-trang-tu-part-5'));

  const p1 = saveReadingPosition(INITIAL_LEARNING_STATE, {
    articleId: 'listening-part-1-mo-ta-tranh',
    sectionId: 'phan-biet-being-va-be-v3',
    sectionTitle: '2. Bẫy bị động tiếp diễn',
    updatedAt: 'Vừa xong',
  });
  assert.equal(p1.lastReading?.articleId, 'listening-part-1-mo-ta-tranh');
  const cleared = clearContinueReading(p1);
  assert.equal(cleared.lastReading, null);
});

test('quiz state machine prevents checking before selection, locks after check, and resets on retry', () => {
  const flagship = getArticleDetail('tinh-tu-va-trang-tu-part-5');
  assert.ok(flagship);
  const q1 = flagship.quiz[0];

  let attempt = createInitialAttempt();
  assert.equal(canCheckQuizAttempt(attempt), false);
  assert.equal(evaluateQuizAttempt(q1, attempt).status, 'unanswered');

  // Checking before selecting does nothing
  attempt = checkQuizAttempt(attempt);
  assert.equal(attempt.checked, false);

  // Select wrong option then check
  const wrongKey = q1.correctKey === 'A' ? 'B' : 'A';
  attempt = selectQuizOption(attempt, wrongKey);
  assert.equal(canCheckQuizAttempt(attempt), true);
  attempt = checkQuizAttempt(attempt);
  assert.equal(attempt.checked, true);
  assert.equal(evaluateQuizAttempt(q1, attempt).status, 'incorrect');

  // Options are locked after check
  const lockedAttempt = selectQuizOption(attempt, q1.correctKey);
  assert.equal(lockedAttempt.selectedKey, wrongKey);

  // Retry unlocks and resets
  attempt = resetQuizAttempt();
  assert.equal(attempt.selectedKey, null);
  assert.equal(attempt.checked, false);

  // Select correct option and verify
  attempt = selectQuizOption(attempt, q1.correctKey);
  attempt = checkQuizAttempt(attempt);
  assert.equal(evaluateQuizAttempt(q1, attempt).status, 'correct');
});

test('stored learning state serialization handles valid and invalid payloads safely', () => {
  const raw = JSON.stringify(INITIAL_LEARNING_STATE);
  const restored = parseStoredLearningState(raw);
  assert.deepEqual(restored?.favoriteIds, INITIAL_LEARNING_STATE.favoriteIds);
  assert.equal(parseStoredLearningState('not-json'), null);
  assert.equal(parseStoredLearningState('{}'), null);
});

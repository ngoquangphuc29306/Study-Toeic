// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { button, click, mount } from '../features/synonym-practice/components/test-utils/dom';
import { VocabManager } from './VocabManager';

vi.mock('../hooks/use-prefers-reduced-motion', () => ({ usePrefersReducedMotion: () => true }));

const collections = [
  { id: 'c1', title: '2026', created_at: '2026-01-01' },
  { id: 'c2', title: 'Business Core', created_at: '2026-01-02' },
];
const topics = [
  { id: 't1', collection_id: 'c1', title: 'Test 1', description: '', icon: 'BookOpen' },
  { id: 't2', collection_id: 'c2', title: 'Marketing', description: '', icon: 'BookOpen' },
];
const vocabularies = [
  { id: 'v1', topic_id: 't1', word: 'invoice', part_of_speech: 'noun', meaning: 'hóa đơn', status: 'learning' as const, review_count: 1 },
  { id: 'v2', topic_id: 't2', word: 'campaign', part_of_speech: 'noun', meaning: 'chiến dịch', status: 'new' as const, review_count: 0 },
];

describe('VocabManager UX refactor', () => {
  it('filters collections and sections via global quick search and supports collapsible collections', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const dom = await mount(
      <VocabManager
        collections={collections}
        topics={topics}
        vocabularies={vocabularies}
        onUpdateStatus={vi.fn()}
        onDeleteVocabulary={vi.fn().mockResolvedValue(undefined)}
        onEditVocabulary={vi.fn().mockResolvedValue(undefined)}
        onDeleteTopic={vi.fn().mockResolvedValue(undefined)}
        onDeleteCollection={vi.fn().mockResolvedValue(undefined)}
        onSelectTopicForFlashcard={vi.fn()}
        onSelectTopicForSynonyms={vi.fn()}
        onOpenCollectionModal={vi.fn()}
        onOpenSectionModal={vi.fn()}
        onOpenSqlModal={vi.fn()}
      />,
    );
    try {
      expect(dom.container.textContent).toContain('Test 1');
      expect(dom.container.textContent).toContain('Marketing');

      // Collapse "2026" collection hides Test 1
      const colBtn = Array.from(dom.container.querySelectorAll<HTMLButtonElement>('button')).find(
        (b) => b.textContent?.includes('2026') && b.getAttribute('aria-expanded') === 'true',
      )!;
      await click(colBtn);
      expect(colBtn.getAttribute('aria-expanded')).toBe('false');
      expect(dom.container.textContent).not.toContain('Test 1');

      // Search by word "invoice" auto-expands & shows Test 1 while hiding Marketing
      const searchInput = dom.container.querySelector<HTMLInputElement>('input[type="search"]')!;
      await act(async () => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
        setter?.call(searchInput, 'invoice');
        searchInput.dispatchEvent(new Event('input', { bubbles: true }));
      });
      expect(dom.container.textContent).toContain('Test 1');
      expect(dom.container.textContent).not.toContain('Marketing');
      await click(button(dom.container, 'Quản lý...'));
      await click(button(dom.container, 'Xem danh sách từ'));
      expect(dom.container.querySelector('[role="dialog"]')?.textContent).toContain('invoice');
      await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
      expect(dom.container.querySelector('[role="dialog"]')).toBeNull();
    } finally {
      await dom.unmount();
      vi.unstubAllGlobals();
    }
  });
});

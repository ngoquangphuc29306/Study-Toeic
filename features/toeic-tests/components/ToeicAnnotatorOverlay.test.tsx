// @vitest-environment jsdom
import { act } from 'react';
import { expect, it, vi } from 'vitest';
import { click, mount } from '../../synonym-practice/components/test-utils/dom';
import { ToeicAnnotatorOverlay } from './ToeicAnnotatorOverlay';

vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }));
vi.mock('../services/toeicToolService', () => ({
  createToeicAnnotatorAnnotation: vi.fn(),
  deleteToeicAnnotation: vi.fn().mockResolvedValue(undefined),
}));

it('shows ... trigger first for text tool and opens inline input on click', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const dom = await mount(
    <ToeicAnnotatorOverlay
      testId="t1"
      questionId="q1"
      annotations={[]}
      visible={true}
      tool="text"
      color="#EF4444"
      strokeWidth={2}
      onCreated={vi.fn()}
      onDeleted={vi.fn()}
      onError={vi.fn()}
    />,
  );
  try {
    const surface = dom.container.querySelector<HTMLElement>('[data-toeic-annotation-surface]')!;
    await act(async () => {
      surface.dispatchEvent(new MouseEvent('pointerdown', { button: 0, clientX: 50, clientY: 50, bubbles: true }));
    });
    const dots = dom.container.querySelector<HTMLButtonElement>('[data-toeic-text-trigger]');
    expect(dots).toBeTruthy();
    expect(dots!.textContent?.trim()).toBe('...');

    await click(dots!);
    const input = dom.container.querySelector<HTMLInputElement>('#toeic-annotator-text');
    expect(input).toBeTruthy();
    expect(input!.placeholder).toBe('Nhập rồi Enter');
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

it('opens yellow sticky card with red close button and renders non-scaling-stroke pen paths', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const dom = await mount(
    <ToeicAnnotatorOverlay
      testId="t1"
      questionId="q1"
      annotations={[
        {
          id: 'p1',
          testId: 't1',
          questionId: 'q1',
          passageId: null,
          documentIndex: null,
          startOffset: 0,
          endOffset: 1,
          quote: '[annotation]',
          style: 'highlight',
          annotationType: 'pen',
          color: '#EF4444',
          strokeWidth: 2,
          geometry: {
            kind: 'freehand',
            points: [
              { x: 0.1, y: 0.1 },
              { x: 0.2, y: 0.2 },
              { x: 0.3, y: 0.15 },
            ],
          },
          textContent: null,
          comment: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ]}
      visible={true}
      tool="sticky"
      color="#FDE68A"
      strokeWidth={2}
      onCreated={vi.fn()}
      onDeleted={vi.fn()}
      onError={vi.fn()}
    />,
  );
  try {
    const penPath = dom.container.querySelector('svg path[vector-effect="non-scaling-stroke"]');
    expect(penPath).toBeTruthy();
    expect(penPath!.getAttribute('d')).toContain('Q ');

    const surface = dom.container.querySelector<HTMLElement>('[data-toeic-annotation-surface]')!;
    await act(async () => {
      surface.dispatchEvent(new MouseEvent('pointerdown', { button: 0, clientX: 60, clientY: 60, bubbles: true }));
    });
    const stickyTextarea = dom.container.querySelector<HTMLTextAreaElement>('#toeic-annotator-sticky');
    expect(stickyTextarea).toBeTruthy();
    expect(stickyTextarea!.placeholder).toBe('Ghi chú...');
    expect(dom.container.querySelector('[aria-label="Đóng ghi chú dán"]')).toBeTruthy();
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

it('renders saved text annotations with a transparent background instead of a white card', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const dom = await mount(
    <ToeicAnnotatorOverlay
      testId="t1"
      questionId="q1"
      annotations={[
        {
          id: 'txt1',
          testId: 't1',
          questionId: 'q1',
          passageId: null,
          documentIndex: null,
          startOffset: 0,
          endOffset: 1,
          quote: '[annotation]',
          style: 'highlight',
          annotationType: 'text',
          color: '#EF4444',
          strokeWidth: 2,
          geometry: { kind: 'box', x: 0.2, y: 0.2, width: 0.2, height: 0.08 },
          textContent: 'Hello',
          comment: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ]}
      visible={true}
      tool="select"
      color="#EF4444"
      strokeWidth={2}
      onCreated={vi.fn()}
      onDeleted={vi.fn()}
      onError={vi.fn()}
    />,
  );
  try {
    const label = dom.container.querySelector<HTMLElement>('[title*="Bấm để sửa"]');
    expect(label).toBeTruthy();
    expect(label!.textContent).toContain('Hello');
    expect(label!.className).toContain('bg-transparent');
    expect(label!.className).not.toContain('bg-white');
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

it('isolates left and right surfaces and portals block-anchored text notes directly into their anchor element', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const { createToeicAnnotatorAnnotation } = await import('../services/toeicToolService');
  const mockCreate = vi.mocked(createToeicAnnotatorAnnotation);
  mockCreate.mockReset();

  const dom = await mount(
    <div className="relative">
      <ToeicAnnotatorOverlay
        surfaceId="right"
        testId="t1"
        questionId="q1"
        annotations={[
          {
            id: 'left-pen',
            testId: 't1',
            questionId: 'q1',
            passageId: null,
            documentIndex: null,
            startOffset: 0,
            endOffset: 1,
            quote: '[annotation]',
            style: 'highlight',
            annotationType: 'pen',
            color: '#EF4444',
            strokeWidth: 2,
            geometry: { kind: 'freehand', points: [{ x: 0.1, y: 0.1 }, { x: 0.3, y: 0.3 }] },
            textContent: null,
            comment: 'surface:left',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          {
            id: 'opt-note',
            testId: 't1',
            questionId: 'q1',
            passageId: null,
            documentIndex: null,
            startOffset: 0,
            endOffset: 1,
            quote: '[annotation]',
            style: 'highlight',
            annotationType: 'text',
            color: '#EF4444',
            strokeWidth: 2,
            geometry: { kind: 'box', x: 0.2, y: 0.25, width: 0.2, height: 0.08 },
            textContent: 'Bẫy từ vựng',
            comment: 'anchor:q:q1:option:A',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ]}
        visible={true}
        tool="select"
        color="#EF4444"
        strokeWidth={2}
        onCreated={vi.fn()}
        onDeleted={vi.fn()}
        onError={vi.fn()}
      />
      <div data-toeic-anchor-id="anchor:q:q1:option:A" className="relative">
        <span>Option A</span>
      </div>
    </div>,
  );
  try {
    // Left-surface pen stroke must NOT appear on the right surface
    expect(dom.container.querySelectorAll('svg path[data-toeic-annotation-path]').length).toBe(0);

    // Block-anchored note must be portaled INSIDE Option A's DOM node
    const anchorA = dom.container.querySelector<HTMLElement>('[data-toeic-anchor-id="anchor:q:q1:option:A"]')!;
    const portaledNote = anchorA.querySelector<HTMLElement>('[data-toeic-annotation-id="opt-note"]');
    expect(portaledNote).toBeTruthy();
    expect(portaledNote!.textContent).toContain('Bẫy từ vựng');
  } finally {
    await dom.unmount();
    vi.unstubAllGlobals();
  }
});

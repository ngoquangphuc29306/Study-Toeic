// Lucian UX/UI Prompt #052 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#052
'use client';

import { useEffect, useRef, type Ref } from 'react';
import { RotateCw, StickyNote, Volume2 } from 'lucide-react';
import type { Vocabulary } from '../../lib/types';
import './lucian-flashcard.css';

interface FlashcardExerciseProps {
  currentVocab: Vocabulary;
  isFlipped: boolean;
  showPartOfSpeech: boolean;
  showExamples: boolean;
  showCollocations: boolean;
  showSynonyms: boolean;
  cardTransitionRef: Ref<HTMLDivElement>;
  onFlip: () => void;
  onPlayPronunciation: (text: string, accent?: 'en-US' | 'en-GB') => void;
}

export function FlashcardExercise({
  currentVocab,
  isFlipped,
  showPartOfSpeech,
  showExamples,
  showCollocations,
  showSynonyms,
  cardTransitionRef,
  onFlip,
  onPlayPronunciation,
}: FlashcardExerciseProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef({
    down: false,
    moved: false,
    startX: 0,
    lastX: 0,
    vx: 0,
    baseAngle: 0,
  });

  // Sync CSS rotation cleanly when flipped via Space / button / card change
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const angle = isFlipped ? 180 : 0;
    stage.style.setProperty('--ry', `${angle}deg`);
    stage.style.setProperty('--sh', `${isFlipped ? 78 : 50}%`);
  }, [isFlipped, currentVocab?.id]);

  const applyLiveAngle = (angle: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.style.setProperty('--ry', `${angle}deg`);
    const sheen = (50 + Math.sin((angle * Math.PI) / 180) * 55).toFixed(1);
    stage.style.setProperty('--sh', `${sheen}%`);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, textarea')) return;

    const drag = dragStateRef.current;
    drag.down = true;
    drag.moved = false;
    drag.startX = e.clientX;
    drag.lastX = e.clientX;
    drag.vx = 0;
    drag.baseAngle = isFlipped ? 180 : 0;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer events in tests
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.down) return;
    const dx = e.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) > 8) {
      drag.moved = true;
      cardRef.current?.classList.add('is-dragging');
    }
    if (!drag.moved) return;
    drag.vx = e.clientX - drag.lastX;
    drag.lastX = e.clientX;
    applyLiveAngle(drag.baseAngle + dx * 0.65);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.down) return;
    drag.down = false;
    cardRef.current?.classList.remove('is-dragging');

    if (!drag.moved) return;
    const projected = drag.baseAngle + (e.clientX - drag.startX) * 0.65 + drag.vx * 6;
    const snapped = Math.round(projected / 180) * 180;
    const nextFlipped = Math.abs(snapped / 180) % 2 === 1;
    if (nextFlipped !== isFlipped) {
      onFlip();
    } else {
      applyLiveAngle(isFlipped ? 180 : 0);
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, textarea')) return;
    if (dragStateRef.current.moved) {
      dragStateRef.current.moved = false;
      return;
    }
    onFlip();
  };

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    stageRef.current?.style.setProperty('--tilt', '3.5deg');
  };

  const handlePointerLeave = () => {
    stageRef.current?.style.setProperty('--tilt', '0deg');
  };

  return (
    <div
      ref={cardTransitionRef}
      key={currentVocab?.id}
      className="relative w-full pb-5"
    >
      <div
        ref={stageRef}
        onClick={handleClick}
        className="fc-stage w-full select-none"
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
      >
        {/* Stacked Deck Depth Layers */}
        <div className="fc-deck-layer-2" aria-hidden="true" />
        <div className="fc-deck-layer-1" aria-hidden="true" />

        {/* 3D Interactive Card (Lucian #052 drag + click flip) */}
        <div
          ref={cardRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          className={`fc-card-3d ${isFlipped ? '[transform:rotateY(180deg)]' : ''}`}
        >
          {/* FRONT SIDE */}
          <div className="fc-face fc-face-front flex flex-col items-center justify-between text-center p-6 sm:p-9 bg-gradient-to-br from-surface via-surface to-tint/65 dark:from-[#1B2030] dark:via-[#171C29] dark:to-[#281929]">
            {/* Top subtle corner ornament */}
            <div className="w-full flex items-center justify-between text-[11px] font-bold text-ink-3">
              <span className="uppercase tracking-widest text-accent-text/80">Mặt trước</span>
              <span className="hidden sm:inline">Vuốt ngang hoặc chạm để lật</span>
            </div>

            <div className="space-y-4 my-auto py-4">
              <div className="flex items-center justify-center gap-2.5 flex-wrap">
                <h2 className="text-3xl sm:text-5xl font-black text-ink tracking-tight break-words max-w-full">
                  {currentVocab.word}
                </h2>
                {showPartOfSpeech && currentVocab.part_of_speech && (
                  <span className="rounded-full bg-tint px-2.5 py-0.5 text-xs sm:text-sm font-bold text-accent-text italic">
                    {currentVocab.part_of_speech}
                  </span>
                )}
              </div>

              {/* Pronunciation pills */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                {currentVocab.phonetic_uk && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPlayPronunciation(currentVocab.word, 'en-GB');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-tint border border-line text-accent-text hover:bg-tint-2 text-xs font-bold transition-transform cursor-pointer shadow-2xs active:scale-95"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>UK {currentVocab.phonetic_uk}</span>
                  </button>
                )}

                {currentVocab.phonetic_us && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPlayPronunciation(currentVocab.word, 'en-US');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-tint border border-line text-accent-text hover:bg-tint-2 text-xs font-bold transition-transform cursor-pointer shadow-2xs active:scale-95"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>US {currentVocab.phonetic_us}</span>
                  </button>
                )}

                {!currentVocab.phonetic_uk && !currentVocab.phonetic_us && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPlayPronunciation(currentVocab.word);
                    }}
                    aria-label="Nghe phát âm từ vựng"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-tint border border-line text-accent-text hover:bg-tint-2 text-xs font-bold transition-transform cursor-pointer shadow-2xs active:scale-95"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Nghe phát âm</span>
                  </button>
                )}
              </div>
            </div>

            <div className="pt-2">
              <p className="text-xs text-ink-2 font-semibold inline-flex items-center justify-center gap-1.5 bg-surface/90 dark:bg-surface/70 px-4 py-1.5 rounded-full border border-line backdrop-blur-xs">
                <RotateCw className="w-3 h-3 text-accent-text" />
                <span>
                  Chạm thẻ hoặc nhấn{' '}
                  <kbd className="rounded bg-tint px-1.5 py-0.5 text-[10px] font-extrabold text-accent-text border border-line">
                    Space
                  </kbd>{' '}
                  để xem nghĩa
                </span>
              </p>
            </div>
          </div>

          {/* BACK SIDE */}
          <div className="fc-face fc-face-back flex flex-col justify-between text-left p-6 sm:p-8 bg-gradient-to-br from-surface via-canvas-2 to-tint/65 dark:from-[#1D1C2E] dark:via-[#171C29] dark:to-[#291828]">
            <div className="space-y-4 my-auto w-full">
              <div className="text-center space-y-1.5">
                <span className="inline-block text-[10px] font-extrabold uppercase tracking-widest text-accent-text bg-tint px-3 py-1 rounded-full border border-line">
                  Nghĩa từ vựng
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-accent-text break-words">
                  {currentVocab.meaning}
                </h3>
                <p className="text-xs font-semibold text-ink-3">
                  {currentVocab.word}
                  {showPartOfSpeech && currentVocab.part_of_speech ? ` (${currentVocab.part_of_speech})` : ''}
                </p>
              </div>

              {/* Example box - controlled by showExamples setting */}
              {showExamples && currentVocab.example && (
                <div className="p-4 rounded-2xl bg-surface/90 border border-line space-y-1.5 shadow-2xs">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm text-ink font-semibold leading-relaxed">
                      &ldquo;{currentVocab.example}&rdquo;
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPlayPronunciation(currentVocab.example!);
                      }}
                      className="p-1.5 rounded-full bg-tint text-accent-text hover:bg-tint-2 transition-transform active:scale-95 shrink-0 cursor-pointer"
                      title="Nghe câu ví dụ"
                      aria-label="Nghe câu ví dụ"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {currentVocab.example_translation && (
                    <p className="text-xs text-ink-2 italic">
                      {currentVocab.example_translation}
                    </p>
                  )}
                </div>
              )}

              {/* Collocations & Synonyms */}
              {((showCollocations && currentVocab.collocations) ||
                (showSynonyms && currentVocab.synonyms)) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {showCollocations && currentVocab.collocations && (
                    <div className="p-3 rounded-2xl bg-surface/90 border border-line">
                      <span className="text-[10px] font-extrabold text-accent-text uppercase tracking-wider block mb-1">
                        Cụm từ hay dùng
                      </span>
                      <p className="text-ink font-medium leading-relaxed">
                        {currentVocab.collocations}
                      </p>
                    </div>
                  )}
                  {showSynonyms && currentVocab.synonyms && (
                    <div className="p-3 rounded-2xl bg-surface/90 border border-line">
                      <span className="text-[10px] font-extrabold text-violet-fg uppercase tracking-wider block mb-1">
                        Từ đồng nghĩa
                      </span>
                      <p className="text-ink font-medium leading-relaxed">
                        {currentVocab.synonyms}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Personal Note */}
              {currentVocab.note && (
                <div className="p-3 rounded-2xl bg-peach-bg/70 border border-line flex items-start gap-2 text-xs text-peach-fg">
                  <StickyNote className="w-4 h-4 shrink-0 mt-0.5" />
                  <p className="font-medium leading-relaxed">{currentVocab.note}</p>
                </div>
              )}
            </div>

            <div className="pt-3 text-center">
              <p className="text-[11px] text-ink-3 font-semibold inline-flex items-center gap-1.5">
                <RotateCw className="w-3 h-3" />
                <span>Chạm thẻ để lật lại mặt trước</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

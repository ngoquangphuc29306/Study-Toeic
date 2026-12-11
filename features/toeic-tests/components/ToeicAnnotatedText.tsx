'use client';

import type { ToeicTextAnnotation } from '../toolContracts';
import { splitAnnotatedText, type ToeicAnnotatedSegment } from '../services/toeicAnnotationAnchoring';

export function ToeicAnnotatedText({ text, annotations }: { text: string; annotations: ReadonlyArray<ToeicTextAnnotation> }) {
  const { segments } = splitAnnotatedText(text, annotations);
  return <AnnotatedSegments segments={segments} />;
}

export function AnnotatedSegments({ segments }: { segments: readonly ToeicAnnotatedSegment[] }) {
  return <>{segments.map((segment, index) => segment.annotation ? <mark data-toeic-annotation-id={segment.annotation.id} key={`${segment.annotation.id}-${index}`} title={segment.annotation.comment ?? undefined} style={segment.annotation.style === 'underline' ? { textDecorationColor: segment.annotation.color } : { backgroundColor: segment.annotation.color + '66' }} className={segment.annotation.style === 'underline' ? 'bg-transparent text-inherit underline decoration-2 decoration-accent-text underline-offset-4' : 'rounded bg-no-bg text-inherit'}>{segment.text}</mark> : <span key={`text-${index}`}>{segment.text}</span>)}</>;
}

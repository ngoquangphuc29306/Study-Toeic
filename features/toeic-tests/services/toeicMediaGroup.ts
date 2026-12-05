import type { ToeicAttemptContentQuestion } from '../contentModel';
import { parseToeicMediaSource } from '../mediaSource';

function canonicalMediaPath(path: string): string {
  const source = parseToeicMediaSource(path);
  if (source?.type === 'external_url') {
    const url = new URL(source.value);
    return `${url.protocol}//${url.hostname}${url.pathname}`;
  }
  return path
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .split(/[?#]/, 1)[0];
}

export function canonicalToeicMediaIdentity(path: string): string {
  return canonicalMediaPath(path);
}

export function getToeicMediaGroupKey(
  item: ToeicAttemptContentQuestion,
): string {
  const passageId = item.passage?.id ?? item.question.passageId;
  if (passageId) return `passage:${passageId}`;

  const audioPath = item.passage?.audioPath ?? item.question.audioPath;
  if (audioPath?.trim()) return `audio:${canonicalMediaPath(audioPath)}`;

  return `question:${item.question.id}`;
}


export function getAdjacentToeicGroupIndex(
  currentIndex: number,
  count: number,
  direction: 'previous' | 'next',
  groupKey: (index: number) => string | null,
): number {
  const currentKey = groupKey(currentIndex);
  const step = direction === 'next' ? 1 : -1;
  let index = currentIndex + step;
  while (index >= 0 && index < count && groupKey(index) === currentKey) index += step;
  if (index < 0 || index >= count) return currentIndex;
  if (direction === 'previous') {
    const targetKey = groupKey(index);
    while (index > 0 && groupKey(index - 1) === targetKey) index -= 1;
  }
  return index;
}

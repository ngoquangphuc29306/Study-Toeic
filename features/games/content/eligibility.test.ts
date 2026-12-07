import { expect, it } from 'vitest';
import { grammarIssue, sentenceCandidates, verifiedClip, vocabularyPool } from './eligibility';

it('drops missing meanings, folds exact duplicates and requires four distinct labels', () => {
  const word = (word: string, meaningVi: string) => ({ word, meaningVi, partOfSpeech: 'n' });
  const items = [word('hotel', ''), word(' Train ', 'Tàu'), word('train', 'tàu'), word('bus', 'xe buýt'), word('bike', 'xe đạp')];
  expect(vocabularyPool(items)).toMatchObject({ incomplete: 1, distinct: 3, fourChoiceCandidates: 0 });
  expect(vocabularyPool([...items, word('make a reservation', 'đặt chỗ')])).toMatchObject({
    distinct: 4, fourChoiceCandidates: 4, phrases: 1,
  });
});

it('excludes all meanings of the prompt and all words matching a reverse prompt', () => {
  const pair = (word: string, meaningVi: string) => ({ word, meaningVi });
  const items = [pair('a', 'm1'), pair('a', 'm2'), pair('b', 'm2'), pair('c', 'm3'), pair('d', 'm4')];
  expect(vocabularyPool(items)).toMatchObject({ fourChoiceCandidates: 3, reverseChoiceCandidates: 3 });
});

it('requires Part 5, exactly one blank, distinct A–D and a key', () => {
  const options = { A: 'is', B: 'are', C: 'was', D: 'were' };
  expect(grammarIssue(5, 'These tickets ------- available.', options, 'B')).toBeNull();
  expect(grammarIssue(6, 'These tickets ------- available.', options, 'B')).toBeTruthy();
  expect(grammarIssue(5, 'These tickets are available.', options, 'B')).toBeTruthy();
  expect(grammarIssue(5, 'These ------- tickets ------- available.', options, 'B')).toBeTruthy();
  expect(grammarIssue(5, 'These tickets ------- available.', { ...options, B: ' IS ' }, 'A')).toBeTruthy();
  expect(grammarIssue(5, 'These tickets ------- available.', options, 'E')).toBeTruthy();
});

it('counts complete sentence candidates and requires a reviewed single-sentence clip or valid bounds', () => {
  const sentence = 'The morning train arrives at nine.';
  const long = sentence + ' Please wait by the platform.';
  expect(sentenceCandidates(long + ' A fragment')).toHaveLength(2);
  const clip = { transcript: sentence, audio: true, reviewed: true, standalone: true };
  expect([
    { ...clip, transcript: long }, { ...clip, reviewed: false }, { ...clip, standalone: false },
    { ...clip, standalone: false, start: 4, end: 2 }, clip,
  ].filter(verifiedClip)).toEqual([clip]);
  expect(verifiedClip({ ...clip, standalone: false, start: 0, end: 2.5 })).toBe(true);
});

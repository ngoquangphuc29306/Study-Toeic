import { listeningRows } from './toeicListeningContent';

describe('practice listening rows', () => {
  it('pairs each option with its labeled translation and retains a Part 2 prompt', () => {
    expect(listeningRows({
      part: 2, prompt: 'Where?', options: { C: 'Outside.', A: 'Here.', B: 'There.', D: null },
      translation: 'Ở đâu?\n\n(A) Ở đây.\n\n(C) Bên ngoài.',
    })).toEqual([
      { text: 'Where?', translation: 'Ở đâu?' },
      { label: 'A', text: 'Here.', translation: 'Ở đây.' },
      { label: 'B', text: 'There.' },
      { label: 'C', text: 'Outside.', translation: 'Bên ngoài.' },
    ]);
  });

  it('retains all four Part 1 choices and separates speakers from transcript text', () => {
    expect(listeningRows({ part: 1, options: { A: '1', B: '2', C: '3', D: '4' } }).map(row => row.label))
      .toEqual(['A', 'B', 'C', 'D']);
    expect(listeningRows({ part: 3, transcript: 'W: Hello.\n\nM2: Good morning.' }))
      .toEqual([{ label: 'W', text: 'Hello.' }, { label: 'M2', text: 'Good morning.' }]);
    expect(listeningRows({ part: 4, transcript: 'First line.\r\nSecond line.' }))
      .toEqual([{ text: 'First line.' }, { text: 'Second line.' }]);
  });
});

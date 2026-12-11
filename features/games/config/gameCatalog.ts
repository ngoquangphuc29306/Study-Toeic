export type GameKind =
  | 'grammar'
  | 'dictation'
  | 'blast'
  | 'quiz'
  | 'rain'
  | 'matching'
  | 'collocation'
  | 'sentence';

export type GameMode = 'solo' | 'quick' | 'friends';

export interface GameLengthOption {
  length: number;
  estimatedMinutes: number;
}

export interface GameCatalogEntry {
  kind: GameKind;
  title: string;
  subtitle: string;
  roundHint: string;
  unitLabel: string;
  standardLength: number;
  secondsPerRound: number;
  lengths: readonly [GameLengthOption, GameLengthOption, GameLengthOption, GameLengthOption];
  supportsPersonalCollection: boolean;
  supportsEtsTestFilter: boolean;
  /**
   * False when GameShell has no renderer yet for this round's prompt shape
   * (left/right pairs, sentence chunks, audio playback). Keep in sync with
   * the phase that ships a dedicated round component for this kind.
   */
  playable: boolean;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  buttonBg: string;
}

export const GAME_CATALOG: ReadonlyArray<GameCatalogEntry> = [
  {
    kind: 'grammar',
    title: 'Ngữ pháp',
    subtitle: 'Chọn từ đúng điền chỗ trống',
    roundHint: 'chọn từ đúng điền vào chỗ trống',
    unitLabel: 'câu',
    standardLength: 10,
    secondsPerRound: 15,
    lengths: [
      { length: 10, estimatedMinutes: 2 },
      { length: 20, estimatedMinutes: 5 },
      { length: 30, estimatedMinutes: 7 },
      { length: 40, estimatedMinutes: 9 },
    ],
    supportsPersonalCollection: false,
    supportsEtsTestFilter: true,
    playable: true,
    accentBg: 'bg-tint',
    accentText: 'text-accent-text',
    accentBorder: 'border-line',
    buttonBg: 'bg-accent hover:bg-accent',
  },
  {
    kind: 'dictation',
    title: 'Nghe chép',
    subtitle: 'Nghe rồi gõ lại câu',
    roundHint: 'nghe rồi chép lại',
    unitLabel: 'câu',
    standardLength: 5,
    secondsPerRound: 25,
    lengths: [
      { length: 5, estimatedMinutes: 3 },
      { length: 10, estimatedMinutes: 5 },
      { length: 15, estimatedMinutes: 8 },
      { length: 20, estimatedMinutes: 10 },
    ],
    supportsPersonalCollection: false,
    supportsEtsTestFilter: true,
    playable: true,
    accentBg: 'bg-ok-bg',
    accentText: 'text-ok-text',
    accentBorder: 'border-ok-text/30',
    buttonBg: 'bg-ok-dot hover:bg-ok-dot',
  },
  {
    kind: 'blast',
    title: 'Word Blast',
    subtitle: 'Bắn trúng từ đúng nghĩa',
    roundHint: 'chọn nhanh từ tiếng Anh đúng nghĩa',
    unitLabel: 'từ',
    standardLength: 10,
    secondsPerRound: 10,
    lengths: [
      { length: 10, estimatedMinutes: 2 },
      { length: 20, estimatedMinutes: 4 },
      { length: 30, estimatedMinutes: 6 },
      { length: 40, estimatedMinutes: 7 },
    ],
    supportsPersonalCollection: true,
    supportsEtsTestFilter: true,
    playable: true,
    accentBg: 'bg-no-bg',
    accentText: 'text-no-text',
    accentBorder: 'border-no-text/30',
    buttonBg: 'bg-gradient-to-r from-no-dot to-rose-fg hover:from-no-dot hover:to-rose-fg',
  },
  {
    kind: 'quiz',
    title: 'Trắc nghiệm',
    subtitle: 'Chọn nghĩa đúng của từ',
    roundHint: 'chọn nghĩa tiếng Việt đúng nhất',
    unitLabel: 'từ',
    standardLength: 10,
    secondsPerRound: 15,
    lengths: [
      { length: 10, estimatedMinutes: 2 },
      { length: 20, estimatedMinutes: 3 },
      { length: 30, estimatedMinutes: 5 },
      { length: 40, estimatedMinutes: 6 },
    ],
    supportsPersonalCollection: true,
    supportsEtsTestFilter: true,
    playable: true,
    accentBg: 'bg-violet-bg',
    accentText: 'text-violet-fg',
    accentBorder: 'border-violet-fg/30',
    buttonBg: 'bg-gradient-to-r from-violet-fg to-accent hover:from-violet-fg hover:to-accent',
  },
  {
    kind: 'rain',
    title: 'Mưa từ',
    subtitle: 'Gõ từ trước khi nghĩa rơi chạm đất',
    roundHint: 'gõ từ tiếng Anh tương ứng với nghĩa',
    unitLabel: 'từ',
    standardLength: 10,
    secondsPerRound: 15,
    lengths: [
      { length: 10, estimatedMinutes: 2 },
      { length: 20, estimatedMinutes: 4 },
      { length: 30, estimatedMinutes: 6 },
      { length: 40, estimatedMinutes: 7 },
    ],
    supportsPersonalCollection: true,
    supportsEtsTestFilter: true,
    playable: true,
    accentBg: 'bg-sky-bg',
    accentText: 'text-sky-fg',
    accentBorder: 'border-sky-fg/30',
    buttonBg: 'bg-sky-fg hover:bg-sky-fg',
  },
  {
    kind: 'matching',
    title: 'Nối từ',
    subtitle: 'Nối 4 từ với 4 nghĩa',
    roundHint: 'nối đúng 4 cặp từ – nghĩa',
    unitLabel: 'lượt',
    standardLength: 5,
    secondsPerRound: 30,
    lengths: [
      { length: 5, estimatedMinutes: 2 },
      { length: 10, estimatedMinutes: 4 },
      { length: 15, estimatedMinutes: 6 },
      { length: 20, estimatedMinutes: 7 },
    ],
    supportsPersonalCollection: true,
    supportsEtsTestFilter: true,
    playable: true,
    accentBg: 'bg-ok-bg',
    accentText: 'text-ok-text',
    accentBorder: 'border-ok-text/30',
    buttonBg: 'bg-ok-dot hover:bg-ok-dot',
  },
  {
    kind: 'collocation',
    title: 'Collocation',
    subtitle: 'Điền chữ đi kèm cho trọn cụm',
    roundHint: 'chọn chữ đi kèm cho trọn cụm',
    unitLabel: 'cụm',
    standardLength: 10,
    secondsPerRound: 15,
    lengths: [
      { length: 10, estimatedMinutes: 2 },
      { length: 20, estimatedMinutes: 4 },
      { length: 30, estimatedMinutes: 6 },
      { length: 40, estimatedMinutes: 8 },
    ],
    supportsPersonalCollection: true,
    supportsEtsTestFilter: true,
    playable: true,
    accentBg: 'bg-no-bg',
    accentText: 'text-no-text',
    accentBorder: 'border-no-text/30',
    buttonBg: 'bg-no-dot hover:bg-no-dot',
  },
  {
    kind: 'sentence',
    title: 'Xây câu',
    subtitle: 'Xếp lại câu đúng thứ tự',
    roundHint: 'xếp các mảnh thành câu đúng',
    unitLabel: 'câu',
    standardLength: 6,
    secondsPerRound: 30,
    lengths: [
      { length: 6, estimatedMinutes: 2 },
      { length: 12, estimatedMinutes: 4 },
      { length: 18, estimatedMinutes: 7 },
      { length: 24, estimatedMinutes: 9 },
    ],
    supportsPersonalCollection: false,
    supportsEtsTestFilter: true,
    playable: true,
    accentBg: 'bg-ok-bg',
    accentText: 'text-ok-text',
    accentBorder: 'border-ok-text/30',
    buttonBg: 'bg-ok-dot hover:bg-ok-dot',
  },
];

export function getGameCatalogEntry(kind: GameKind): GameCatalogEntry {
  return GAME_CATALOG.find((entry) => entry.kind === kind) ?? GAME_CATALOG[0]!;
}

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
    accentBg: 'bg-pink-50',
    accentText: 'text-pink-700',
    accentBorder: 'border-pink-200',
    buttonBg: 'bg-gradient-to-r from-[#EC4899] to-[#F472B6] hover:from-[#DB2777] hover:to-[#EC4899]',
  },
  {
    kind: 'dictation',
    title: 'Nghe chép',
    subtitle: 'Nghe rồi gõ lại câu',
    roundHint: 'nghe câu và gõ lại chính xác',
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
    playable: false,
    accentBg: 'bg-teal-50',
    accentText: 'text-teal-700',
    accentBorder: 'border-teal-200',
    buttonBg: 'bg-gradient-to-r from-teal-600 to-emerald-500 hover:from-teal-700 hover:to-emerald-600',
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
    accentBg: 'bg-orange-50',
    accentText: 'text-orange-700',
    accentBorder: 'border-orange-200',
    buttonBg: 'bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600',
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
    accentBg: 'bg-fuchsia-50',
    accentText: 'text-fuchsia-700',
    accentBorder: 'border-fuchsia-200',
    buttonBg: 'bg-gradient-to-r from-fuchsia-600 to-pink-500 hover:from-fuchsia-700 hover:to-pink-600',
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
    accentBg: 'bg-sky-50',
    accentText: 'text-sky-700',
    accentBorder: 'border-sky-200',
    buttonBg: 'bg-gradient-to-r from-sky-600 to-cyan-500 hover:from-sky-700 hover:to-cyan-600',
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
    playable: false,
    accentBg: 'bg-emerald-50',
    accentText: 'text-emerald-700',
    accentBorder: 'border-emerald-200',
    buttonBg: 'bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-700 hover:to-teal-600',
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
    supportsPersonalCollection: false,
    supportsEtsTestFilter: true,
    playable: true,
    accentBg: 'bg-amber-50',
    accentText: 'text-amber-800',
    accentBorder: 'border-amber-200',
    buttonBg: 'bg-gradient-to-r from-amber-600 to-orange-500 hover:from-amber-700 hover:to-orange-600',
  },
  {
    kind: 'sentence',
    title: 'Xây câu',
    subtitle: 'Xếp lại câu đúng thứ tự',
    roundHint: 'chọn các mảnh để ghép câu hoàn chỉnh',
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
    playable: false,
    accentBg: 'bg-lime-50',
    accentText: 'text-lime-800',
    accentBorder: 'border-lime-200',
    buttonBg: 'bg-gradient-to-r from-lime-600 to-emerald-600 hover:from-lime-700 hover:to-emerald-700',
  },
];

export function getGameCatalogEntry(kind: GameKind): GameCatalogEntry {
  return GAME_CATALOG.find((entry) => entry.kind === kind) ?? GAME_CATALOG[0]!;
}

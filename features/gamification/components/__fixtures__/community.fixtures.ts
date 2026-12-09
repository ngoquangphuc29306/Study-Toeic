/**
 * Community UI fixtures for U05 (Leaderboard, Hall, Recent Activity, Share Preview, Public Profile).
 *
 * Plain objects matching `../../communityTypes` so presentation components and
 * tests cover ties, personal-outside-top, updating/empty/revoked states,
 * distinct-person compact feeds, sensitive share previews, and public profiles
 * without network, auth, or database dependencies.
 */

import type {
  CommunityPerson,
  LearningActivityData,
  LearningHallData,
  LearningLeaderboardData,
  LearningPublicCard,
  LearningPublicProfileData,
  LearningSharePreviewData,
  RankingEntry,
} from '../../communityTypes';

export const personMinhAnh: CommunityPerson = {
  userId: 'user-minh-anh',
  displayName: 'Minh Anh',
  level: 24,
  avatarUrl: null,
};

export const personGiaHuy: CommunityPerson = {
  userId: 'user-gia-huy',
  displayName: 'Gia Huy',
  level: 21,
  avatarUrl: null,
};

export const personThaoVy: CommunityPerson = {
  userId: 'user-thao-vy',
  displayName: 'Thảo Vy',
  level: 19,
  avatarUrl: null,
};

export const personQuocBao: CommunityPerson = {
  userId: 'user-quoc-bao',
  displayName: 'Quốc Bảo',
  level: 18,
  avatarUrl: null,
};

export const personKhanhLinh: CommunityPerson = {
  userId: 'user-khanh-linh',
  displayName: 'Khánh Linh',
  level: 15,
  avatarUrl: null,
};

export const personDucTrung: CommunityPerson = {
  userId: 'user-duc-trung',
  displayName: 'Đức Trung',
  level: 14,
  avatarUrl: null,
};

export const personMe: CommunityPerson = {
  userId: 'user-me',
  displayName: 'Lan Phương',
  level: 12,
  avatarUrl: null,
};

export const personHaiNam: CommunityPerson = {
  userId: 'user-hai-nam',
  displayName: 'Hải Nam',
  level: 11,
  avatarUrl: null,
};

const distinctTopEntries: RankingEntry[] = [
  { ...personMinhAnh, entryId: 'entry-1', value: 420, rank: 1, delta: 1 },
  { ...personGiaHuy, entryId: 'entry-2', value: 385, rank: 2, delta: -1 },
  { ...personThaoVy, entryId: 'entry-3', value: 340, rank: 3, delta: 0 },
];

const listEntriesOutsideTop: RankingEntry[] = [
  { ...personQuocBao, entryId: 'entry-4', value: 310, rank: 4, delta: 2 },
  { ...personKhanhLinh, entryId: 'entry-5', value: 275, rank: 5, delta: null },
];

export const personalOutsideTopEntry: RankingEntry = {
  ...personMe,
  entryId: 'entry-me-12',
  value: 165,
  rank: 12,
  delta: 3,
};

export const nearbyOutsideTopEntries: RankingEntry[] = [
  { ...personDucTrung, entryId: 'entry-11', value: 175, rank: 11, delta: 0 },
  personalOutsideTopEntry,
  { ...personHaiNam, entryId: 'entry-13', value: 152, rank: 13, delta: -1 },
];

/** Default XP / Week leaderboard with distinct 1/2/3 podium and personal rank outside Top. */
export const leaderboardDistinctPodiumFixture: LearningLeaderboardData = {
  status: 'ready',
  criterion: 'xp',
  period: 'week',
  generation: 14,
  asOf: '2026-12-09T17:15:00+07:00',
  top: distinctTopEntries,
  entries: [...distinctTopEntries, ...listEntriesOutsideTop],
  me: personalOutsideTopEntry,
  nearby: nearbyOutsideTopEntries,
  nextCursor: 'cursor-page-2',
  participating: true,
};

/** 4 learners tied for 1st place — must render grouped tie cards (no 3-slot podium) and show all 4. */
export const leaderboardFourTiedFirstFixture: LearningLeaderboardData = {
  status: 'ready',
  criterion: 'xp',
  period: 'week',
  generation: 15,
  asOf: '2026-12-09T17:20:00+07:00',
  top: [
    { ...personMinhAnh, entryId: 'tie-1', value: 300, rank: 1, delta: 0 },
    { ...personGiaHuy, entryId: 'tie-2', value: 300, rank: 1, delta: 2 },
    { ...personThaoVy, entryId: 'tie-3', value: 300, rank: 1, delta: null },
    { ...personQuocBao, entryId: 'tie-4', value: 300, rank: 1, delta: 1 },
  ],
  entries: [
    { ...personMinhAnh, entryId: 'tie-1', value: 300, rank: 1, delta: 0 },
    { ...personGiaHuy, entryId: 'tie-2', value: 300, rank: 1, delta: 2 },
    { ...personThaoVy, entryId: 'tie-3', value: 300, rank: 1, delta: null },
    { ...personQuocBao, entryId: 'tie-4', value: 300, rank: 1, delta: 1 },
    { ...personKhanhLinh, entryId: 'tie-5', value: 245, rank: 5, delta: -1 },
  ],
  me: { ...personMe, entryId: 'tie-me', value: 180, rank: 9, delta: null },
  nearby: [
    { ...personDucTrung, entryId: 'tie-8', value: 195, rank: 8, delta: 1 },
    { ...personMe, entryId: 'tie-me', value: 180, rank: 9, delta: null },
  ],
  nextCursor: null,
  participating: true,
};

/** Official study time leaderboard (values in seconds). */
export const leaderboardTimeFixture: LearningLeaderboardData = {
  status: 'ready',
  criterion: 'time',
  period: 'month',
  generation: 16,
  asOf: '2026-12-09T17:25:00+07:00',
  top: [
    { ...personMinhAnh, entryId: 'time-1', value: 5465, rank: 1, delta: 0 }, // 1 giờ 31 phút 5 giây
    { ...personGiaHuy, entryId: 'time-2', value: 3600, rank: 2, delta: 1 }, // 1 giờ
    { ...personThaoVy, entryId: 'time-3', value: 925, rank: 3, delta: -1 }, // 15 phút 25 giây
  ],
  entries: [
    { ...personMinhAnh, entryId: 'time-1', value: 5465, rank: 1, delta: 0 },
    { ...personGiaHuy, entryId: 'time-2', value: 3600, rank: 2, delta: 1 },
    { ...personThaoVy, entryId: 'time-3', value: 925, rank: 3, delta: -1 },
  ],
  me: { ...personMe, entryId: 'time-me', value: 45, rank: 14, delta: null }, // 45 giây
  nearby: [],
  nextCursor: null,
  participating: true,
};

/** Regularity leaderboard (period-sensitive label). */
export const leaderboardRegularityDayFixture: LearningLeaderboardData = {
  status: 'ready',
  criterion: 'regularity',
  period: 'day',
  generation: 17,
  asOf: '2026-12-09T17:30:00+07:00',
  top: [
    { ...personMinhAnh, entryId: 'reg-1', value: 42, rank: 1, delta: 0 },
    { ...personGiaHuy, entryId: 'reg-2', value: 30, rank: 2, delta: 0 },
  ],
  entries: [
    { ...personMinhAnh, entryId: 'reg-1', value: 42, rank: 1, delta: 0 },
    { ...personGiaHuy, entryId: 'reg-2', value: 30, rank: 2, delta: 0 },
  ],
  me: null,
  nearby: [],
  nextCursor: null,
  participating: true,
};

/** Updating state — must hide identities even if stale arrays were somehow passed. */
export const leaderboardUpdatingFixture: LearningLeaderboardData = {
  status: 'updating',
  criterion: 'xp',
  period: 'week',
  generation: 18,
  asOf: '2026-12-09T17:35:00+07:00',
  top: distinctTopEntries,
  entries: listEntriesOutsideTop,
  me: personalOutsideTopEntry,
  nearby: nearbyOutsideTopEntries,
  nextCursor: null,
  participating: true,
};

/** Empty leaderboard with learner opted out. */
export const leaderboardEmptyNotParticipatingFixture: LearningLeaderboardData = {
  status: 'ready',
  criterion: 'xp',
  period: 'week',
  generation: 19,
  asOf: '2026-12-09T17:40:00+07:00',
  top: [],
  entries: [],
  me: null,
  nearby: [],
  nextCursor: null,
  participating: false,
};

/** Hall cards */
export const hallLeaderWeekCard: LearningPublicCard = {
  id: 'hall-leader-1',
  person: personMinhAnh,
  group: 'xp',
  milestone: null,
  value: 620,
  unit: 'XP',
  achievedAt: '2026-12-06T23:59:59+07:00',
  publishedAt: '2026-12-08T00:05:00+07:00',
  asOf: '2026-12-09T17:00:00+07:00',
  isMine: false,
  kind: 'honor',
  period: 'week',
};

export const hallLeaderMonthCard: LearningPublicCard = {
  id: 'hall-leader-2',
  person: personMe,
  group: 'regularity',
  milestone: null,
  value: 26,
  unit: 'ngày học',
  achievedAt: '2026-11-30T23:59:59+07:00',
  publishedAt: '2026-12-02T00:05:00+07:00',
  asOf: '2026-12-09T17:00:00+07:00',
  isMine: true,
  kind: 'honor',
  period: 'month',
};

export const hallJourneyRecallCard: LearningPublicCard = {
  id: 'hall-journey-1',
  person: personGiaHuy,
  group: 'recall',
  milestone: 30,
  value: 30,
  unit: 'mục tiêu',
  achievedAt: '2026-12-08T21:10:00+07:00',
  publishedAt: '2026-12-08T21:15:00+07:00',
  asOf: '2026-12-09T17:00:00+07:00',
  isMine: false,
  kind: 'milestone',
  period: null,
};

export const hallJourneyWeeklyGoalCard: LearningPublicCard = {
  id: 'hall-journey-2',
  person: personMe,
  group: 'weekly_goals',
  milestone: 4,
  value: 4,
  unit: 'tuần',
  achievedAt: '2026-12-07T00:00:00+07:00',
  publishedAt: '2026-12-08T09:00:00+07:00',
  asOf: '2026-12-09T17:00:00+07:00',
  isMine: true,
  kind: 'milestone',
  period: null,
};

export const hallRecordXpCard: LearningPublicCard = {
  id: 'hall-record-1',
  person: personThaoVy,
  group: 'xp',
  milestone: null,
  value: 4820,
  unit: 'XP',
  achievedAt: '2026-12-08T23:59:59+07:00',
  publishedAt: '2026-12-09T00:10:00+07:00',
  asOf: '2026-12-09T17:00:00+07:00',
  isMine: false,
  kind: 'honor',
  period: 'all',
};

export const hallRecordLongestStreakCard: LearningPublicCard = {
  id: 'hall-record-2',
  person: personQuocBao,
  group: 'regularity',
  milestone: null,
  value: 68,
  unit: 'ngày',
  achievedAt: '2026-12-08T23:59:59+07:00',
  publishedAt: '2026-12-09T00:10:00+07:00',
  asOf: '2026-12-09T17:00:00+07:00',
  isMine: false,
  kind: 'honor',
  period: 'all',
};

export const hallPopulatedFixture: LearningHallData = {
  asOf: '2026-12-09T17:00:00+07:00',
  leaders: [hallLeaderWeekCard, hallLeaderMonthCard],
  journeys: [hallJourneyRecallCard, hallJourneyWeeklyGoalCard],
  records: [hallRecordXpCard, hallRecordLongestStreakCard],
  nextCursor: 'hall-cursor-2',
};

export const hallEmptyFixture: LearningHallData = {
  asOf: '2026-12-09T17:00:00+07:00',
  leaders: [],
  journeys: [],
  records: [],
  nextCursor: null,
};

/** Recent learning activity feed — 7 items with duplicate people to verify compact 5 distinct people rule. */
export const activityFeedFixture: LearningActivityData = {
  asOf: '2026-12-09T17:15:00+07:00',
  items: [
    {
      id: 'act-1',
      person: personMinhAnh,
      group: 'level_journey',
      milestone: 20,
      value: 20,
      unit: 'Level',
      achievedAt: '2026-12-09T16:50:00+07:00',
      publishedAt: '2026-12-09T16:55:00+07:00',
      asOf: '2026-12-09T17:15:00+07:00',
      isMine: false,
      kind: 'milestone',
      period: null,
    },
    {
      id: 'act-2-dup-minh-anh',
      person: personMinhAnh,
      group: 'active_time',
      milestone: null,
      value: 1200,
      unit: 'giây',
      achievedAt: '2026-12-09T16:20:00+07:00',
      publishedAt: '2026-12-09T16:25:00+07:00',
      asOf: '2026-12-09T17:15:00+07:00',
      isMine: false,
      kind: 'session',
      period: null,
    },
    {
      id: 'act-3',
      person: personMe,
      group: 'weekly_goals',
      milestone: 1,
      value: 3,
      unit: 'ngày học',
      achievedAt: '2026-12-09T15:40:00+07:00',
      publishedAt: '2026-12-09T15:45:00+07:00',
      asOf: '2026-12-09T17:15:00+07:00',
      isMine: true,
      kind: 'milestone',
      period: 'week',
    },
    {
      id: 'act-4',
      person: personGiaHuy,
      group: 'streak_rhythm',
      milestone: 7,
      value: 7,
      unit: 'ngày',
      achievedAt: '2026-12-09T14:10:00+07:00',
      publishedAt: '2026-12-09T14:15:00+07:00',
      asOf: '2026-12-09T17:15:00+07:00',
      isMine: false,
      kind: 'milestone',
      period: null,
    },
    {
      id: 'act-5',
      person: personThaoVy,
      group: 'repair',
      milestone: 10,
      value: 10,
      unit: 'mục tiêu',
      achievedAt: '2026-12-09T13:00:00+07:00',
      publishedAt: '2026-12-09T13:05:00+07:00',
      asOf: '2026-12-09T17:15:00+07:00',
      isMine: false,
      kind: 'milestone',
      period: null,
    },
    {
      id: 'act-6',
      person: personQuocBao,
      group: 'recall',
      milestone: 10,
      value: 10,
      unit: 'mục tiêu',
      achievedAt: '2026-12-09T11:30:00+07:00',
      publishedAt: '2026-12-09T11:35:00+07:00',
      asOf: '2026-12-09T17:15:00+07:00',
      isMine: false,
      kind: 'milestone',
      period: null,
    },
    {
      id: 'act-7-sixth-person',
      person: personKhanhLinh,
      group: 'words',
      milestone: 50,
      value: 50,
      unit: 'từ/cụm',
      achievedAt: '2026-12-09T09:15:00+07:00',
      publishedAt: '2026-12-09T09:20:00+07:00',
      asOf: '2026-12-09T17:15:00+07:00',
      isMine: false,
      kind: 'milestone',
      period: null,
    },
  ],
  nextCursor: 'activity-cursor-2',
};

export const activityEmptyFixture: LearningActivityData = {
  asOf: '2026-12-09T17:15:00+07:00',
  items: [],
  nextCursor: null,
};

/** Share preview fixtures */
export const sharePreviewStandardFixture: LearningSharePreviewData = {
  sourceRef: 'ach-level-20',
  sourceKind: 'achievement',
  surface: 'feed',
  sourceRevision: 1,
  privacyVersion: 4,
  card: {
    id: 'preview-card-1',
    person: personMe,
    group: 'level_journey',
    milestone: 20,
    value: 20,
    unit: 'Level',
    achievedAt: '2026-12-09T16:00:00+07:00',
    publishedAt: '2026-12-09T17:15:00+07:00',
    asOf: '2026-12-09T17:15:00+07:00',
    isMine: true,
    kind: 'milestone',
    period: null,
  },
  sensitive: false,
};

export const sharePreviewSensitiveFixture: LearningSharePreviewData = {
  sourceRef: 'ach-repair-10',
  sourceKind: 'achievement',
  surface: 'hall',
  sourceRevision: 2,
  privacyVersion: 4,
  card: {
    id: 'preview-card-2',
    person: personMe,
    group: 'repair',
    milestone: 10,
    value: 10,
    unit: 'mục tiêu',
    achievedAt: '2026-12-09T15:30:00+07:00',
    publishedAt: '2026-12-09T17:15:00+07:00',
    asOf: '2026-12-09T17:15:00+07:00',
    isMine: true,
    kind: 'milestone',
    period: null,
  },
  sensitive: true,
};

/** Public profile fixtures */
export const publicProfileFullFixture: LearningPublicProfileData = {
  person: personMinhAnh,
  badges: [
    { group: 'level_journey', milestone: 20 },
    { group: 'streak_rhythm', milestone: 30 },
    { group: 'recall', milestone: 10 },
  ],
  avatarFrame: 20,
  titleLevel: 20,
};

/** Profile with >3 badges in payload to verify strict max-3 UI enforcement. */
export const publicProfileOverflowBadgesFixture: LearningPublicProfileData = {
  person: personGiaHuy,
  badges: [
    { group: 'level_journey', milestone: 20 },
    { group: 'streak_rhythm', milestone: 7 },
    { group: 'active_time', milestone: 10 },
    { group: 'words', milestone: 50 },
    { group: 'founder', milestone: 1 },
  ],
  avatarFrame: 50,
  titleLevel: 50,
};

export const publicProfileMinimalFixture: LearningPublicProfileData = {
  person: personMe,
  badges: [],
  avatarFrame: null,
  titleLevel: null,
};

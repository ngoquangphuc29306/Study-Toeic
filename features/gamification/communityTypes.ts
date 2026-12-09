import type { ProgressPeriod } from './types';
export type RankingCriterion = 'xp' | 'time' | 'regularity';
export type CommunityPerson = { userId: string; displayName: string; level: number; avatarUrl: string | null };
export type RankingEntry = CommunityPerson & { entryId: string; value: number; rank: number; delta: number | null };
export type LearningLeaderboardData = {
  status: 'ready' | 'updating'; criterion: RankingCriterion; period: ProgressPeriod; generation: number;
  asOf: string | null; top: RankingEntry[]; entries: RankingEntry[]; me: RankingEntry | null;
  nearby: RankingEntry[]; nextCursor: string | null; participating: boolean;
};
export type LearningPublicCard = {
  id: string; person: CommunityPerson; group: string; milestone: number | null; value: number | null;
  unit: string; achievedAt: string; publishedAt: string; asOf: string; isMine: boolean;
  kind: 'milestone' | 'session' | 'honor'; period: 'week' | 'month' | 'all' | null;
  recordState?: 'current' | 'past';
};
export type LearningHallData = { asOf: string; leaders: LearningPublicCard[]; journeys: LearningPublicCard[];
  records: LearningPublicCard[]; nextCursor: string | null };
export type LearningActivityData = { asOf: string; items: LearningPublicCard[]; nextCursor: string | null };
export type LearningSharePreviewData = { sourceRef: string; sourceKind: 'achievement' | 'goal' | 'session' | 'entry' | 'record';
  surface: 'feed' | 'hall'; sourceRevision: number; privacyVersion: number; card: LearningPublicCard;
  sensitive: boolean };
export type LearningPublicProfileData = { person: CommunityPerson; badges: { group: string; milestone: number }[];
  avatarFrame: number | null; titleLevel: number | null };
export type CommunitySection = 'leaderboard' | 'hall' | 'activity' | 'share' | 'profile';
export type LearningShareSource = {
  sourceRef: string; sourceKind: LearningSharePreviewData['sourceKind']; group: string; milestone: number | null;
  value: number | null; unit: string; achievedAt: string; published: boolean; revoked: boolean; blocked: string | null;
};
export type LearningShareSourcesData = { items: LearningShareSource[]; nextCursor: string | null };

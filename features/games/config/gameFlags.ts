/**
 * Staged rollout feature flags for EasyTOEIC Game (Phase 18.3).
 * Default enabled; any stage can be paused cleanly via `NEXT_PUBLIC_GAME_FLAG_*=false`
 * without affecting saved history, weekly scores, or ongoing practice/exam flows.
 */

export interface GameFeatureFlags {
  solo: boolean;
  friends: boolean;
  quick: boolean;
  leaderboard: boolean;
}

function parseFlag(raw: string | undefined, defaultValue = true): boolean {
  if (raw === undefined || raw === '') return defaultValue;
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'false' || normalized === '0' || normalized === 'off') return false;
  if (normalized === 'true' || normalized === '1' || normalized === 'on') return true;
  return defaultValue;
}

export function readGameFeatureFlags(
  env: Record<string, string | undefined> = {
    NEXT_PUBLIC_GAME_FLAG_SOLO: process.env.NEXT_PUBLIC_GAME_FLAG_SOLO,
    NEXT_PUBLIC_GAME_FLAG_FRIENDS: process.env.NEXT_PUBLIC_GAME_FLAG_FRIENDS,
    NEXT_PUBLIC_GAME_FLAG_QUICK: process.env.NEXT_PUBLIC_GAME_FLAG_QUICK,
    NEXT_PUBLIC_GAME_FLAG_LEADERBOARD: process.env.NEXT_PUBLIC_GAME_FLAG_LEADERBOARD,
  },
): GameFeatureFlags {
  return {
    solo: parseFlag(env.NEXT_PUBLIC_GAME_FLAG_SOLO, true),
    friends: parseFlag(env.NEXT_PUBLIC_GAME_FLAG_FRIENDS, true),
    quick: parseFlag(env.NEXT_PUBLIC_GAME_FLAG_QUICK, true),
    leaderboard: parseFlag(env.NEXT_PUBLIC_GAME_FLAG_LEADERBOARD, true),
  };
}

export const GAME_FLAGS: GameFeatureFlags = readGameFeatureFlags();

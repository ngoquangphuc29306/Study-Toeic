import { describe, expect, it } from 'vitest';
import { readGameFeatureFlags } from './gameFlags';

describe('gameFlags (Phase 18.3)', () => {
  it('defaults all rollout stages to enabled when env vars are unset', () => {
    expect(readGameFeatureFlags({})).toEqual({
      solo: true,
      friends: true,
      quick: true,
      leaderboard: true,
    });
  });

  it('allows independently pausing any stage without affecting other stages', () => {
    expect(
      readGameFeatureFlags({
        NEXT_PUBLIC_GAME_FLAG_SOLO: 'true',
        NEXT_PUBLIC_GAME_FLAG_FRIENDS: 'false',
        NEXT_PUBLIC_GAME_FLAG_QUICK: '0',
        NEXT_PUBLIC_GAME_FLAG_LEADERBOARD: 'off',
      }),
    ).toEqual({
      solo: true,
      friends: false,
      quick: false,
      leaderboard: false,
    });
  });
});

import { describe, expect, it } from 'vitest';
import { inferPresenceActivity } from './invitations';

describe('invitations presence activity (Phase 15.1)', () => {
  it('classifies exam, practice, game, and idle paths accurately', () => {
    expect(inferPresenceActivity('/app/toeic-tests/123/exam')).toBe('exam');
    expect(inferPresenceActivity('/app/toeic-tests/123/practice')).toBe('practice');
    expect(inferPresenceActivity('/app/games/play/abc')).toBe('game');
    expect(inferPresenceActivity('/app')).toBe('idle');
  });
});

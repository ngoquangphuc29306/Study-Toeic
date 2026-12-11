import { describe, expect, it } from 'vitest';
import { getInitialDisplayName } from './initialDisplayName';

describe('initial profile name', () => {
  it('prefers the existing email signup name', () => {
    expect(getInitialDisplayName({ display_name: '  Tên đã chọn  ', full_name: 'Google Name' })).toBe('Tên đã chọn');
  });
  it('uses Google full_name or name without asking the learner', () => {
    expect(getInitialDisplayName({ full_name: '  Nguyễn An  ' })).toBe('Nguyễn An');
    expect(getInitialDisplayName({ display_name: ' ', full_name: 123, name: 'An' })).toBe('An');
  });
  it('allows missing metadata and bounds provider names to the profile limit', () => {
    expect(getInitialDisplayName(undefined)).toBeNull();
    expect(getInitialDisplayName({ name: ' ' })).toBeNull();
    const name = getInitialDisplayName({ full_name: '🌸'.repeat(100) })!;
    expect(Array.from(name)).toHaveLength(80);
    expect(name).not.toContain('\uFFFD');
  });
});

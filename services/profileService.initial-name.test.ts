import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({ getUser: vi.fn(), from: vi.fn(), upsert: vi.fn(), single: vi.fn() }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: { getUser: mock.getUser }, from: mock.from }) }));
vi.mock('@/features/games/server/avatarUrls', () => ({ signAvatarUrls: vi.fn().mockResolvedValue({}), invalidateAvatarUrls: vi.fn() }));
import { ensureCurrentProfile } from './profileService';

beforeEach(() => {
  vi.clearAllMocks();
  mock.getUser.mockResolvedValue({ data: { user: { id: 'existing-user', email: 'an@example.com', user_metadata: { full_name: 'Google An' } } }, error: null });
  mock.upsert.mockResolvedValue({ error: null });
  mock.from.mockReturnValue({ upsert: mock.upsert, select: () => ({ eq: () => ({ single: mock.single }) }) });
});

describe('profile initialization after Google authentication', () => {
  it('initializes the provider name using the authenticated user ID', async () => {
    mock.single.mockResolvedValue({ data: { id: 'existing-user', display_name: 'Google An', avatar_path: null }, error: null });
    const profile = await ensureCurrentProfile();
    expect(profile.displayName).toBe('Google An');
    expect(mock.upsert).toHaveBeenCalledWith({ id: 'existing-user', display_name: 'Google An' }, { onConflict: 'id', ignoreDuplicates: true });
  });

  it('returns an existing customized profile instead of replacing it with Google metadata', async () => {
    mock.single.mockResolvedValue({ data: { id: 'existing-user', display_name: 'Tên tôi đã chọn', avatar_path: 'existing-user/avatar.png' }, error: null });
    const profile = await ensureCurrentProfile();
    expect(profile.id).toBe('existing-user');
    expect(profile.displayName).toBe('Tên tôi đã chọn');
    expect(profile.avatarPath).toBe('existing-user/avatar.png');
    expect(mock.upsert.mock.calls[0][1]).toEqual({ onConflict: 'id', ignoreDuplicates: true });
  });
});

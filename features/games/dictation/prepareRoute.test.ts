import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ user: vi.fn(), prepare: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: mocks.user } }) }));
vi.mock('./prepare', () => ({ prepareDictation: mocks.prepare }));
import { POST } from '@/app/api/games/dictation/prepare/route';
beforeEach(() => { vi.clearAllMocks(); mocks.user.mockResolvedValue({ data: { user: { id: 'learner' } } }); });
const request = (body: unknown, origin = 'http://localhost:3000') => new Request('http://localhost:3000/api/games/dictation/prepare', {
  method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body),
});
it('requires authentication and a same-origin request before preparing audio', async () => {
  expect((await POST(request({ testId: null, length: 5 }, 'https://other.example'))).status).toBe(403);
  mocks.user.mockResolvedValue({ data: { user: null } });
  expect((await POST(request({ testId: null, length: 5 }))).status).toBe(401);
  expect(mocks.prepare).not.toHaveBeenCalled();
});
it('validates scope and returns only preparation counts', async () => {
  expect((await POST(request({ testId: 'invalid', length: 5 }))).status).toBe(400);
  expect(mocks.prepare).not.toHaveBeenCalled();
  mocks.prepare.mockResolvedValue({ ready: 5, processed: 0 });
  const response = await POST(request({ testId: null, length: 5 }));
  expect(await response.json()).toEqual({ ready: 5, processed: 0 });
  expect(response.headers.get('cache-control')).toBe('private, no-store');
});
it('reports provider limits without returning keys, transcript or internal errors', async () => {
  mocks.prepare.mockRejectedValue(new Error('DICTATION_RATE_LIMITED'));
  const response = await POST(request({ testId: null, length: 5 }));
  expect(response.status).toBe(429);
  expect((await response.json()).message).toContain('giới hạn');
});

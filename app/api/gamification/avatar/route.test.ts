import { beforeEach, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ access: vi.fn(), create: vi.fn(), rpc: vi.fn(), download: vi.fn() }));
vi.mock('@/features/gamification/server/previewAccess', () => ({ personalPreviewAccess: mock.access }));
vi.mock('@supabase/supabase-js', () => ({ createClient: mock.create }));
import { GET } from './route';
const user = '11111111-1111-4111-8111-111111111111';
const url = `http://localhost/api/gamification/avatar?user=${user}&surface=profile`;
beforeEach(() => {
  vi.clearAllMocks(); vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key'); vi.stubEnv('SUPABASE_URL', 'https://test.example');
  mock.access.mockResolvedValue({ userId: user });
  mock.create.mockReturnValue({ rpc: mock.rpc, storage: { from: () => ({ download: mock.download }) } });
  mock.rpc.mockResolvedValue({ data: `${user}/avatar.png`, error: null });
  mock.download.mockResolvedValue({ data: new Blob(['image'], { type: 'image/png' }), error: null });
});
it('never creates a privileged client when preview is disabled', async () => {
  mock.access.mockResolvedValue(null); expect((await GET(new Request(url))).status).toBe(404); expect(mock.create).not.toHaveBeenCalled();
});
it('streams only authorized images without persistent caching or storage paths', async () => {
  const response = await GET(new Request(url)); expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toContain('no-store'); expect(response.headers.get('content-type')).toBe('image/png');
  expect(await response.text()).toBe('image'); expect(mock.rpc).toHaveBeenCalledTimes(2);
});
it('rejects path traversal and consent revoked while downloading', async () => {
  mock.rpc.mockResolvedValueOnce({ data: `${user}/../avatar.png`, error: null });
  expect((await GET(new Request(url))).status).toBe(404); expect(mock.download).not.toHaveBeenCalled();
  mock.rpc.mockResolvedValueOnce({ data: `${user}/avatar.png`, error: null }).mockResolvedValueOnce({ data: null, error: null });
  expect((await GET(new Request(url))).status).toBe(404);
});
it('rejects non-image and oversized downloads', async () => {
  mock.download.mockResolvedValueOnce({ data: new Blob(['x'], { type: 'text/html' }), error: null });
  expect((await GET(new Request(url))).status).toBe(404);
  mock.download.mockResolvedValueOnce({ data: new Blob([new Uint8Array(2097153)], { type: 'image/png' }), error: null });
  expect((await GET(new Request(url))).status).toBe(404);
});

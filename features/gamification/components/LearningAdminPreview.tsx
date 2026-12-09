'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { createPersonalPreviewService, PersonalPreviewAccessError, PersonalPreviewRequestError } from '../services/personalPreviewService';
import type { LearningAdminInspection, LearningAdjustmentChange, LearningAdjustmentPreview } from '../types';
import { AchievementAdminPanel } from './AchievementAdminPanel';

export function LearningAdminPreview({ userId }: { userId: string }) {
  return <AdminController key={userId} userId={userId} />;
}
function AdminController({ userId }: { userId: string }) {
  const api = useMemo(() => createPersonalPreviewService(userId), [userId]);
  const [inspection, setInspection] = useState<LearningAdminInspection | null>(null);
  const [loading, setLoading] = useState(false); const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const active = useRef(false); const closed = useRef(false); const sequence = useRef(0);
  const pending = useRef<{ token: string; key: string; preview: LearningAdjustmentPreview; attempted: boolean } | null>(null);
  const owned = () => active.current && !closed.current;
  function close() { closed.current = true; ++sequence.current; setExpired(true); setInspection(null); pending.current = null; }
  useEffect(() => {
    active.current = true; closed.current = false;
    const client = createClient();
    const check = (id: string | undefined) => { if (active.current && !closed.current && id !== userId) close(); };
    const { data } = client.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => check(session?.user.id));
    void client.auth.getSession().then(({ data }: { data: { session: Session | null } }) => check(data.session?.user.id)).catch(() => { if (active.current) close(); });
    return () => { active.current = false; ++sequence.current; data.subscription.unsubscribe(); };
  }, [userId]);
  function failed(cause: unknown) {
    if (!owned()) return;
    if (cause instanceof PersonalPreviewAccessError) close();
    else setError(cause instanceof Error ? cause.message : 'Chưa thể đọc thành tích.');
  }
  async function inspect(subject: string) {
    if (!owned()) throw new Error('Tài khoản đã thay đổi.');
    if (pending.current?.attempted) throw new Error('Lần điều chỉnh trước chưa xác định kết quả; hãy xem lại và thử cùng yêu cầu.');
    const current = ++sequence.current; pending.current = null; setInspection(null); setLoading(true); setError(null);
    try { const result = await api.inspect(subject); if (owned() && current === sequence.current) setInspection(result); }
    catch (cause) { if (current === sequence.current) failed(cause); throw cause; }
    finally { if (owned() && current === sequence.current) setLoading(false); }
  }
  async function preview(change: LearningAdjustmentChange) {
    if (!owned() || inspection?.subjectId !== change.subjectId) throw new Error('Hãy tra cứu đúng tài khoản trước khi xem trước.');
    if (pending.current?.attempted) {
      const old = pending.current;
      if (['subjectId','objectKind','objectId','action','reason'].some(key => old.preview[key as keyof LearningAdjustmentChange] !== change[key as keyof LearningAdjustmentChange]))
        throw new Error('Hãy thử lại đúng yêu cầu trước để xác định kết quả, rồi mới thay đổi nguồn.');
      return { token: old.token, before: old.preview.before, after: old.preview.after };
    }
    const current = ++sequence.current; pending.current = null;
    let result: LearningAdjustmentPreview;
    try { result = await api.previewAdjustment(change); }
    catch (cause) { failed(cause); throw cause; }
    if (!owned() || current !== sequence.current) throw new Error('Tài khoản hoặc nguồn tra cứu đã thay đổi.');
    const token = crypto.randomUUID();
    pending.current = { token, key: crypto.randomUUID(), preview: result, attempted: false };
    return { token, before: result.before, after: result.after };
  }
  async function apply(token: string) {
    const saved = pending.current;
    if (!owned() || !saved || saved.token !== token) throw new Error('Hãy lấy bản xem trước mới.');
    saved.attempted = true;
    try {
      await api.applyAdjustment(saved.preview, saved.preview.expectedVersion, saved.key, saved.preview.expectedFingerprint);
      if (!owned() || pending.current !== saved) return;
      pending.current = null;
      // A failed refresh cannot turn an acknowledged correction into a failed write.
      try { await inspect(saved.preview.subjectId); } catch { /* Separate read error stays visible. */ }
    } catch (cause) {
      if (cause instanceof PersonalPreviewRequestError && cause.code === 'VERSION_CONFLICT') pending.current = null;
      failed(cause); throw cause;
    }
  }
  const summary = inspection?.summary;
  return <AchievementAdminPanel key={expired ? 'closed' : userId} loading={loading}
    error={expired ? 'Phiên truy cập đã kết thúc. Hãy quay lại trang học.' : error}
    accountSummary={summary && !expired ? { userId: inspection!.subjectId, accountVersion: summary.sourceVersion,
      totalXp: summary.totalXp, level: summary.level, activeMs: summary.activeMs, learningDays: summary.learningDays,
      freezeCount: summary.freezeCount } : null}
    history={expired ? [] : (inspection?.adjustments ?? []).map(item => ({ id: String(item.id), objectKind: String(item.object_kind),
      objectId: String(item.object_key), action: String((item.after_state as { request?: { action?: string } })?.request?.action ?? ''),
      reason: String(item.reason), actorLabel: item.actor_id ? String(item.actor_id) : null, createdAt: String(item.created_at) }))}
    onInspect={inspect} onPreview={preview} onApply={apply} />;
}

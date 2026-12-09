'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Eye,
  Lock,
  RefreshCw,
  Share2,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../../hooks/use-prefers-reduced-motion';
import { motionTokens } from '../../../lib/animation/motionTokens';
import type { CommunityPerson, LearningSharePreviewData } from '../communityTypes';

export interface SharePreviewProps {
  data: LearningSharePreviewData | null;
  loading: boolean;
  error: string | null;
  onPublish: (preview: LearningSharePreviewData) => Promise<void>;
  onCancel: () => void;
  onRetry: () => void;
  accessExpired?: boolean;
}

const SURFACE_LABELS: Record<LearningSharePreviewData['surface'], string> = {
  feed: 'Hoạt động cộng đồng (7 ngày)',
  hall: 'Đại sảnh vinh danh',
};

const GROUP_LABELS: Record<string, string> = {
  level_journey: 'Hành trình tích lũy',
  streak_rhythm: 'Nhịp học riêng',
  active_time: 'Thời gian vun đắp',
  recall: 'Nhớ lại sau khoảng nghỉ',
  repair: 'Gỡ từng nút thắt',
  words: 'Từng từ một',
  synonyms: 'Kết nối nghĩa',
  games: 'Chơi để luyện',
  toeic: 'Từng câu TOEIC',
  weekly_goals: 'Giữ lời với mình',
  founder: 'Người đồng hành đầu tiên',
};

function getInitials(displayName: string): string {
  const parts = displayName
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function formatDateTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(parsed);
  } catch {
    return iso;
  }
}

function PreviewAvatar({ person }: { person: CommunityPerson }) {
  const [imgError, setImgError] = useState(false);
  const hasAvatar = Boolean(person.avatarUrl && person.avatarUrl.trim().length > 0 && !imgError);

  if (hasAvatar) {
    return (
      <img
        src={person.avatarUrl!}
        alt={`Ảnh đại diện của ${person.displayName}`}
        onError={() => setImgError(true)}
        className="h-11 w-11 shrink-0 rounded-full border border-[#FCE7F3] object-cover"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#FBCFE8] bg-[#FFF1F2] text-sm font-semibold text-[#9D174D]"
    >
      {getInitials(person.displayName)}
    </span>
  );
}

export function SharePreview({
  data,
  loading,
  error,
  onPublish,
  onCancel,
  onRetry,
  accessExpired = false,
}: SharePreviewProps) {
  const headingId = useId();
  const sensitiveCheckboxId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const hasRevealedRef = useRef(false);
  const prefersReducedMotion = usePrefersReducedMotion();

  const previewKey = data
    ? `${data.sourceRef}:${data.sourceRevision}:${data.surface}:${data.privacyVersion}`
    : '';
  const [acknowledgedKey, setAcknowledgedKey] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [publishedKey, setPublishedKey] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);

  const sensitiveAcknowledged = Boolean(previewKey && acknowledgedKey === previewKey);
  const isPublished = Boolean(previewKey && publishedKey === previewKey);

  useEffect(() => {
    if (hasRevealedRef.current || !sectionRef.current) return;
    hasRevealedRef.current = true;

    const ctx = gsap.context(() => {
      const blocks = sectionRef.current?.querySelectorAll<HTMLElement>('[data-motion-reveal]');
      if (!blocks || blocks.length === 0) return;
      if (prefersReducedMotion) {
        gsap.set(blocks, { clearProps: 'opacity,transform' });
        return;
      }
      gsap.fromTo(
        blocks,
        { opacity: 0, y: motionTokens.distance.medium },
        {
          opacity: 1,
          y: 0,
          duration: motionTokens.duration.normal,
          ease: motionTokens.ease.standard,
          clearProps: 'opacity,transform',
        },
      );
    }, sectionRef);

    return () => ctx.revert();
  }, [prefersReducedMotion]);

  const handlePublish = async () => {
    if (!data || publishing) return;
    if (data.sensitive && !sensitiveAcknowledged) return;

    setPublishError(null);
    setPublishing(true);
    try {
      await onPublish(data);
      setPublishedKey(previewKey);
    } catch (err) {
      const message =
        err instanceof Error && err.message.trim().length > 0
          ? err.message
          : 'Chưa thể chia sẻ thẻ lúc này. Nội dung xem trước vẫn được giữ để bạn thử lại.';
      setPublishError(message);
    } finally {
      setPublishing(false);
    }
  };

  const canConfirmPublish = Boolean(
    data && !publishing && !isPublished && (!data.sensitive || sensitiveAcknowledged),
  );

  return (
    <section
      ref={sectionRef}
      aria-labelledby={headingId}
      className="soft-card p-5 sm:p-6 space-y-5 text-[#4A4A4A]"
    >
      {/* Header */}
      <div data-motion-reveal className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#BE185D]">
            <Eye className="h-4 w-4 text-[#EC4899]" aria-hidden={true} />
            <span>Xem trước công khai</span>
          </div>
          <h2 id={headingId} className="text-xl font-bold text-[#1F2937]">
            Xem trước thẻ chia sẻ
          </h2>
          <p className="text-sm text-[#4B5563]">
            Kiểm tra nội dung sẽ hiển thị trước khi bạn xác nhận đăng. Chia sẻ không cộng thêm XP
            và bạn có thể gỡ bất cứ lúc nào.
          </p>
        </div>

        <button
          type="button"
          onClick={onCancel}
          aria-label="Đóng xem trước chia sẻ"
          className="toeic-pressable inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-[#FCE7F3] bg-white text-[#4B5563] hover:bg-[#FFF1F2] hover:text-[#9D174D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] focus-visible:ring-offset-2"
        >
          <X className="h-5 w-5" aria-hidden={true} />
        </button>
      </div>

      {/* Fail-closed states */}
      {accessExpired ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-[#FBCFE8] bg-[#FFF1F2] p-6 text-center space-y-3"
        >
          <Lock className="mx-auto h-6 w-6 text-[#BE185D]" aria-hidden={true} />
          <h3 className="text-base font-semibold text-[#1F2937]">
            Phiên xem trước đã hết hạn
          </h3>
          <p className="text-sm text-[#4B5563]">
            Quyền chia sẻ hoặc phiên đăng nhập đã thay đổi. Vui lòng tải lại bản xem trước mới.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={onRetry}
              className="toeic-pressable inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#EC4899] px-4 py-2 text-sm font-semibold text-white hover:bg-[#DB2777] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] focus-visible:ring-offset-2"
            >
              <RefreshCw className="h-4 w-4" aria-hidden={true} />
              Tải lại xem trước
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="toeic-pressable inline-flex min-h-[44px] items-center rounded-xl border border-[#FBCFE8] bg-white px-4 py-2 text-sm font-semibold text-[#9D174D] hover:bg-[#FFF9FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] focus-visible:ring-offset-2"
            >
              Đóng
            </button>
          </div>
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-rose-700 mt-0.5" aria-hidden={true} />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-rose-900">
                Không thể tạo bản xem trước chia sẻ
              </p>
              <p className="text-sm text-rose-800">{error}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRetry}
              className="toeic-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-4 py-2 text-sm font-semibold text-rose-900 hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] focus-visible:ring-offset-2"
            >
              <RefreshCw className="h-4 w-4" aria-hidden={true} />
              Thử lại
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="toeic-pressable inline-flex min-h-[44px] items-center rounded-xl border border-[#FCE7F3] bg-white px-4 py-2 text-sm font-semibold text-[#4B5563] hover:bg-[#FFF9FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] focus-visible:ring-offset-2"
            >
              Hủy
            </button>
          </div>
        </div>
      ) : loading && !data ? (
        <div
          role="status"
          aria-live="polite"
          aria-busy="true"
          className="rounded-2xl border border-[#FCE7F3] bg-[#FFF9FA] p-6 space-y-3"
        >
          <p className="text-sm font-medium text-[#4B5563]">Đang chuẩn bị thẻ xem trước...</p>
          <div className="h-28 rounded-xl bg-[#FCE7F3]/50" aria-hidden="true" />
        </div>
      ) : data ? (
        <div data-motion-reveal className="space-y-4">
          {/* Exact public card preview */}
          <div
            data-share-preview-card
            className="rounded-2xl border-2 border-[#FBCFE8] bg-gradient-to-br from-[#FFF1F2] via-white to-[#FFF9FA] p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FCE7F3] px-3 py-1 text-xs font-semibold text-[#9D174D]">
                {data.surface === 'hall' ? (
                  <Award className="h-3.5 w-3.5" aria-hidden={true} />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" aria-hidden={true} />
                )}
                Nơi hiển thị: {SURFACE_LABELS[data.surface]}
              </span>
              <span className="text-xs text-[#6B7280] tabular-nums">
                Đạt lúc {formatDateTime(data.card.achievedAt)}
              </span>
            </div>

            <div className="flex items-center gap-3.5">
              <PreviewAvatar person={data.card.person} />
              <div className="min-w-0">
                <p className="truncate text-base font-bold text-[#1F2937]">
                  {data.card.person.displayName}
                </p>
                <p className="text-xs text-[#6B7280] tabular-nums">Lv.{data.card.person.level}</p>
              </div>
            </div>

            <div className="rounded-xl border border-[#FCE7F3] bg-white p-3.5 space-y-1">
              <p className="text-sm font-bold text-[#831843]">
                {GROUP_LABELS[data.card.group] ?? data.card.group}
              </p>
              <p className="text-sm text-[#374151] tabular-nums">
                {data.card.milestone !== null
                  ? `Mốc ${data.card.milestone.toLocaleString('vi-VN')} ${data.card.unit}`
                  : data.card.value !== null
                    ? `${data.card.value.toLocaleString('vi-VN')} ${data.card.unit}`
                    : 'Ghi nhận thành tích học tập'}
              </p>
            </div>
          </div>

          {/* Sensitive content acknowledgment */}
          {data.sensitive && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <ShieldAlert
                  className="h-5 w-5 shrink-0 text-amber-800 mt-0.5"
                  aria-hidden={true}
                />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-amber-950">
                    Xác nhận nội dung có yếu tố học tập nhạy cảm
                  </p>
                  <p className="text-xs text-amber-900">
                    Thẻ này gắn với quá trình khắc phục hoặc mục tiêu riêng tư. Hệ thống không hiển
                    thị chi tiết lỗi sai, nhưng cần bạn xác nhận lại trước khi công khai.
                  </p>
                </div>
              </div>

              <label
                htmlFor={sensitiveCheckboxId}
                className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-amber-200 bg-white px-3.5 py-2.5 text-sm font-medium text-[#1F2937]"
              >
                <input
                  id={sensitiveCheckboxId}
                  type="checkbox"
                  checked={sensitiveAcknowledged}
                  disabled={publishing || isPublished}
                  onChange={(e) => setAcknowledgedKey(e.target.checked ? previewKey : null)}
                  className="h-5 w-5 rounded border-amber-400 text-[#EC4899] focus:ring-2 focus:ring-[#EC4899]"
                />
                <span>Tôi đã kiểm tra nội dung thẻ và đồng ý hiển thị công khai.</span>
              </label>
            </div>
          )}

          {/* Publish error — preserves preview and checkbox state */}
          {publishError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 flex items-start gap-2.5"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-700 mt-0.5" aria-hidden={true} />
              <span>{publishError}</span>
            </div>
          )}

          {/* Confirmed success ONLY after ACK */}
          {isPublished && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 flex items-center gap-2.5"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden={true} />
              <span>Đã chia sẻ thành công. Thẻ của bạn đã được ghi nhận theo phiên bản mới nhất.</span>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onCancel}
              disabled={publishing}
              className="toeic-pressable inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#FBCFE8] bg-white px-4 py-2.5 text-sm font-semibold text-[#4B5563] hover:bg-[#FFF9FA] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] focus-visible:ring-offset-2"
            >
              {isPublished ? 'Hoàn tất' : 'Hủy'}
            </button>
            <button
              type="button"
              disabled={!canConfirmPublish}
              aria-busy={publishing}
              onClick={handlePublish}
              className="toeic-pressable inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#EC4899] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#DB2777] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] focus-visible:ring-offset-2"
            >
              <Share2 className="h-4 w-4" aria-hidden={true} />
              {publishing
                ? 'Đang đăng chia sẻ...'
                : isPublished
                  ? 'Đã chia sẻ'
                  : 'Xác nhận chia sẻ'}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

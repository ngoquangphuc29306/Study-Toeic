'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Gamepad2,
  LoaderCircle,
  RefreshCcw,
  ShieldCheck,
  Undo2,
  X,
} from 'lucide-react';
import {
  getGameContribution,
  previewGameContribution,
  setGameContribution,
  type GameContributionConsent,
  type GameContributionPreviewRow,
} from '../content/contributions';

const PAGE_SIZE = 30;

export function GameContributionModal({
  collectionId,
  collectionTitle,
  onClose,
}: {
  collectionId: string;
  collectionTitle: string;
  onClose: () => void;
}) {
  const [consent, setConsent] = useState<GameContributionConsent>({
    existing: false,
    future: false,
  });
  const [savedConsent, setSavedConsent] = useState<GameContributionConsent>({
    existing: false,
    future: false,
  });
  const [previewRows, setPreviewRows] = useState<GameContributionPreviewRow[]>([]);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = useCallback(
    async (pageIndex: number) => {
      setLoading(true);
      setError(null);
      try {
        const [currentConsent, rows] = await Promise.all([
          getGameContribution(collectionId),
          previewGameContribution(collectionId, {
            limit: PAGE_SIZE,
            offset: pageIndex * PAGE_SIZE,
          }),
        ]);
        setConsent(currentConsent);
        setSavedConsent(currentConsent);
        setPreviewRows(rows);
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : 'Không thể tải cài đặt đóng góp cho kho Game.',
        );
      } finally {
        setLoading(false);
      }
    },
    [collectionId],
  );

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void loadData(page);
    });
    return () => {
      active = false;
    };
  }, [loadData, page]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, saving]);

  const isDirty =
    consent.existing !== savedConsent.existing ||
    consent.future !== savedConsent.future;
  const isCurrentlySharing = savedConsent.existing || savedConsent.future;

  const handleSave = async (next: GameContributionConsent, successText: string) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await setGameContribution(collectionId, next);
      setConsent(next);
      setSavedConsent(next);
      const refreshedRows = await previewGameContribution(collectionId, {
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      setPreviewRows(refreshedRows);
      setNotice(successText);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Không thể lưu cài đặt đóng góp. Vui lòng thử lại.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
      onMouseDown={() => {
        if (!saving) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-contribution-title"
        onMouseDown={(event) => event.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl"
      >
        {/* Header */}
        <header className="flex items-start justify-between gap-3 border-b border-line bg-canvas-2 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent text-on-accent shadow-xs">
              <Gamepad2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="game-contribution-title"
                className="truncate text-base font-extrabold text-ink"
              >
                Đóng góp từ vào kho Game
              </h2>
              <p className="truncate text-xs font-semibold text-accent-text/80">
                Bộ từ vựng: {collectionTitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Đóng hộp thoại đóng góp"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ink-2 transition hover:bg-tint hover:text-accent-text disabled:opacity-40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Privacy Notice */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-ok-text/80 bg-ok-bg/55 p-3.5 text-xs leading-5 text-ok-text">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ok-text" aria-hidden="true" />
            <p>
              <strong>Bảo vệ quyền riêng tư:</strong> Chỉ xuất{' '}
              <strong>từ tiếng Anh, loại từ và nghĩa tiếng Việt</strong> sau khi được duyệt.{' '}
              Không bao giờ hiển thị tên tài khoản, tên bộ từ, ghi chú, câu ví dụ cá nhân hay URL.
              Bạn có thể thu hồi bất kỳ lúc nào.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-2xl border border-rose-fg/30 bg-rose-bg px-4 py-3 text-xs font-semibold text-rose-fg"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={() => void loadData(page)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-surface px-2.5 py-1 font-bold text-rose-fg hover:bg-rose-bg"
              >
                <RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Thử lại
              </button>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-2xl border border-ok-text/30 bg-ok-bg px-4 py-2.5 text-xs font-bold text-ok-text"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-ok-text" aria-hidden="true" />
              <span>{notice}</span>
            </div>
          )}

          {loading ? (
            <div className="flex min-h-40 items-center justify-center gap-2 text-sm text-ink-2" role="status">
              <LoaderCircle className="h-5 w-5 animate-spin text-accent-text" aria-hidden="true" />
              Đang tải thông tin đóng góp…
            </div>
          ) : (
            <>
              {/* Consent Toggles */}
              <div className="space-y-2.5 rounded-2xl border border-line bg-canvas-2 p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-extrabold text-ink">
                      Chia sẻ các từ hiện có trong bộ này
                    </p>
                    <p className="text-xs text-ink-2">
                      Gửi các từ hiện tại vào hàng chờ duyệt để dùng chung cho các trò chơi từ vựng.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={consent.existing}
                    aria-label="Chia sẻ các từ hiện có trong bộ này"
                    disabled={saving}
                    onClick={() =>
                      setConsent((prev) => ({ ...prev, existing: !prev.existing }))
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full px-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50 ${
                      consent.existing ? 'bg-accent' : 'bg-tint-2'
                    }`}
                  >
                    <span
                      className={`size-5 rounded-full bg-surface shadow-xs transition-transform ${
                        consent.existing ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="border-t border-line pt-2.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-extrabold text-ink">
                      Tự động chia sẻ từ sẽ thêm sau này
                    </p>
                    <p className="text-xs text-ink-2">
                      Từ mới thêm vào bộ này sẽ tự động gửi duyệt mà không cần bật lại từng từ.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={consent.future}
                    aria-label="Tự động chia sẻ từ sẽ thêm sau này"
                    disabled={saving}
                    onClick={() =>
                      setConsent((prev) => ({ ...prev, future: !prev.future }))
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full px-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50 ${
                      consent.future ? 'bg-accent' : 'bg-tint-2'
                    }`}
                  >
                    <span
                      className={`size-5 rounded-full bg-surface shadow-xs transition-transform ${
                        consent.future ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Public Field Preview */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-accent-text">
                    Xem trước dữ liệu sẽ dùng cho Game ({previewRows.length} mục trên trang này)
                  </h3>
                  <div className="flex items-center gap-1.5 text-xs">
                    {page > 0 && (
                      <button
                        type="button"
                        onClick={() => setPage((p) => Math.max(0, p - 1))}
                        className="rounded-lg border border-line bg-surface px-2 py-1 font-bold text-accent-text hover:bg-tint"
                      >
                        Trang trước
                      </button>
                    )}
                    {previewRows.length === PAGE_SIZE && (
                      <button
                        type="button"
                        onClick={() => setPage((p) => p + 1)}
                        className="rounded-lg border border-line bg-surface px-2 py-1 font-bold text-accent-text hover:bg-tint"
                      >
                        Trang sau
                      </button>
                    )}
                  </div>
                </div>

                {previewRows.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-line bg-canvas-2 p-6 text-center text-xs text-ink-2">
                    Bộ từ vựng này chưa có thẻ nào để xem trước.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-line">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-canvas-2 text-[11px] font-extrabold text-accent-text">
                        <tr>
                          <th className="px-3 py-2.5">Từ tiếng Anh</th>
                          <th className="px-3 py-2.5">Loại từ</th>
                          <th className="px-3 py-2.5">Nghĩa tiếng Việt</th>
                          <th className="px-3 py-2.5 text-right">Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line bg-surface">
                        {previewRows.map((row) => (
                          <tr key={row.cardId}>
                            <td className="px-3 py-2 font-extrabold text-ink">
                              {row.word}
                            </td>
                            <td className="px-3 py-2 italic text-ink-2">
                              {row.partOfSpeech || '—'}
                            </td>
                            <td className="px-3 py-2 text-ink">{row.meaning}</td>
                            <td className="px-3 py-2 text-right">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                                  row.shared
                                    ? 'bg-ok-bg text-ok-text ring-1 ring-ok-text/30'
                                    : 'bg-tint text-ink-2'
                                }`}
                              >
                                {row.shared ? 'Đang chia sẻ' : 'Chưa chia sẻ'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-canvas-2 px-5 py-3.5">
          <div>
            {isCurrentlySharing && (
              <button
                type="button"
                disabled={saving || loading}
                onClick={() =>
                  void handleSave(
                    { existing: false, future: false },
                    'Đã thu hồi quyền đóng góp của bộ từ vựng này.',
                  )
                }
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-rose-fg/30 bg-surface px-3 text-xs font-bold text-rose-fg transition hover:bg-rose-bg disabled:opacity-50"
              >
                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                Thu hồi đóng góp
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="min-h-9 rounded-xl border border-line bg-surface px-4 text-xs font-bold text-ink-2 hover:bg-tint disabled:opacity-50"
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={saving || loading || !isDirty}
              onClick={() =>
                void handleSave(
                  consent,
                  consent.existing || consent.future
                    ? 'Đã cập nhật cài đặt đóng góp vào kho Game.'
                    : 'Đã tắt chia sẻ cho bộ từ vựng này.',
                )
              }
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-extrabold text-on-accent shadow-xs transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving && <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              Lưu cài đặt
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}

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
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#FBCFE8] bg-white shadow-2xl"
      >
        {/* Header */}
        <header className="flex items-start justify-between gap-3 border-b border-[#FCE7F3] bg-[#FFF9FB] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#EC4899] to-[#F472B6] text-white shadow-xs">
              <Gamepad2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="game-contribution-title"
                className="truncate text-base font-extrabold text-[#493B42]"
              >
                Đóng góp từ vào kho Game
              </h2>
              <p className="truncate text-xs font-semibold text-[#9D174D]/80">
                Bộ từ vựng: {collectionTitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Đóng hộp thoại đóng góp"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#7A5969] transition hover:bg-[#FFF1F2] hover:text-[#9D174D] disabled:opacity-40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Privacy Notice */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200/80 bg-emerald-50/55 p-3.5 text-xs leading-5 text-emerald-900">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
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
              className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={() => void loadData(page)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-bold text-rose-700 hover:bg-rose-100"
              >
                <RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Thử lại
              </button>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{notice}</span>
            </div>
          )}

          {loading ? (
            <div className="flex min-h-40 items-center justify-center gap-2 text-sm text-[#7A5969]" role="status">
              <LoaderCircle className="h-5 w-5 animate-spin text-[#EC4899]" aria-hidden="true" />
              Đang tải thông tin đóng góp…
            </div>
          ) : (
            <>
              {/* Consent Toggles */}
              <div className="space-y-2.5 rounded-2xl border border-[#FCE7F3] bg-[#FFF9FB] p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-extrabold text-[#493B42]">
                      Chia sẻ các từ hiện có trong bộ này
                    </p>
                    <p className="text-xs text-[#7A5969]">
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
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full px-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] disabled:opacity-50 ${
                      consent.existing ? 'bg-[#EC4899]' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`size-5 rounded-full bg-white shadow-xs transition-transform ${
                        consent.existing ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="border-t border-[#FCE7F3] pt-2.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-extrabold text-[#493B42]">
                      Tự động chia sẻ từ sẽ thêm sau này
                    </p>
                    <p className="text-xs text-[#7A5969]">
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
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full px-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] disabled:opacity-50 ${
                      consent.future ? 'bg-[#EC4899]' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`size-5 rounded-full bg-white shadow-xs transition-transform ${
                        consent.future ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Public Field Preview */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#9D174D]">
                    Xem trước dữ liệu sẽ dùng cho Game ({previewRows.length} mục trên trang này)
                  </h3>
                  <div className="flex items-center gap-1.5 text-xs">
                    {page > 0 && (
                      <button
                        type="button"
                        onClick={() => setPage((p) => Math.max(0, p - 1))}
                        className="rounded-lg border border-[#FBCFE8] bg-white px-2 py-1 font-bold text-[#9D174D] hover:bg-[#FFF1F2]"
                      >
                        Trang trước
                      </button>
                    )}
                    {previewRows.length === PAGE_SIZE && (
                      <button
                        type="button"
                        onClick={() => setPage((p) => p + 1)}
                        className="rounded-lg border border-[#FBCFE8] bg-white px-2 py-1 font-bold text-[#9D174D] hover:bg-[#FFF1F2]"
                      >
                        Trang sau
                      </button>
                    )}
                  </div>
                </div>

                {previewRows.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#FBCFE8] bg-[#FFF9FB] p-6 text-center text-xs text-[#7A5969]">
                    Bộ từ vựng này chưa có thẻ nào để xem trước.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-[#FCE7F3]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FFF9FB] text-[11px] font-extrabold text-[#9D174D]">
                        <tr>
                          <th className="px-3 py-2.5">Từ tiếng Anh</th>
                          <th className="px-3 py-2.5">Loại từ</th>
                          <th className="px-3 py-2.5">Nghĩa tiếng Việt</th>
                          <th className="px-3 py-2.5 text-right">Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#FCE7F3] bg-white">
                        {previewRows.map((row) => (
                          <tr key={row.cardId}>
                            <td className="px-3 py-2 font-extrabold text-[#493B42]">
                              {row.word}
                            </td>
                            <td className="px-3 py-2 italic text-[#7A5969]">
                              {row.partOfSpeech || '—'}
                            </td>
                            <td className="px-3 py-2 text-[#493B42]">{row.meaning}</td>
                            <td className="px-3 py-2 text-right">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                                  row.shared
                                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                    : 'bg-slate-100 text-slate-500'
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
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#FCE7F3] bg-[#FFF9FB] px-5 py-3.5">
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
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 text-xs font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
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
              className="min-h-9 rounded-xl border border-[#FBCFE8] bg-white px-4 text-xs font-bold text-[#7A5969] hover:bg-[#FFF1F2] disabled:opacity-50"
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
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#EC4899] to-[#F472B6] px-4 text-xs font-extrabold text-white shadow-xs transition hover:from-[#DB2777] hover:to-[#EC4899] disabled:cursor-not-allowed disabled:opacity-50"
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

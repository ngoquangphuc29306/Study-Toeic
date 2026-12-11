'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, BookOpen, FolderHeart, Globe, LoaderCircle, X } from 'lucide-react';
import type { GameCatalogEntry } from '../config/gameCatalog';
import {
  GameSessionError,
  startGameSolo,
  type GameSourceScope,
} from '../services/gameSessionService';

interface SourceOptionItem {
  id: string;
  label: string;
}

type SourceTab = 'shared' | 'test' | 'collection';

export function GameSetupModal({
  game,
  onClose,
}: {
  game: GameCatalogEntry;
  onClose: () => void;
}) {
  const router = useRouter();
  const [sourceTab, setSourceTab] = useState<SourceTab>('shared');
  const [tests, setTests] = useState<SourceOptionItem[]>([]);
  const [collections, setCollections] = useState<SourceOptionItem[]>([]);
  const [selectedTestId, setSelectedTestId] = useState<string>('');
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>('');
  const [loadingSources, setLoadingSources] = useState(false);
  const [sourceLoadError, setSourceLoadError] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  const [startingLength, setStartingLength] = useState<number | null>(null);
  const [error, setError] = useState<{ code?: string; message: string } | null>(null);
  const requestKeysRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    // Warm the play screen's code while the player picks a length, so the route is ready
    // as soon as the session has been created.
    void import('./GameShell').catch(() => undefined);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && startingLength === null) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, startingLength]);

  useEffect(() => {
    if (sourceTab === 'shared') return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      if (sourceTab === 'test' && tests.length === 0) {
        setLoadingSources(true);
        setSourceLoadError(false);
        void import('@/features/toeic-tests/services/toeicTestReadService')
          .then(({ listPublishedToeicTests }) => listPublishedToeicTests({ limit: 50, offset: 0 }))
          .then((list) => {
            if (!active) return;
            const mapped = [...list]
              .sort((a, b) => b.year - a.year || a.name.localeCompare(b.name, 'en', { numeric: true, sensitivity: 'base' }))
              .map((t) => ({ id: t.id, label: `${t.year} · ${t.name}` }));
            setTests(mapped);
            if (mapped[0]) setSelectedTestId(mapped[0].id);
          })
          .catch(() => {
            if (active) {
              setTests([]);
              setSourceLoadError(true);
            }
          })
          .finally(() => {
            if (active) setLoadingSources(false);
          });
      } else if (sourceTab === 'collection' && collections.length === 0) {
        setLoadingSources(true);
        setSourceLoadError(false);
        void import('@/services/vocabService')
          .then(({ getCollections }) => getCollections())
          .then((list) => {
            if (!active) return;
            const mapped = list.map((c) => ({ id: c.id, label: c.title }));
            setCollections(mapped);
            if (mapped[0]) setSelectedCollectionId(mapped[0].id);
          })
          .catch(() => {
            if (active) {
              setCollections([]);
              setSourceLoadError(true);
            }
          })
          .finally(() => {
            if (active) setLoadingSources(false);
          });
      }
    });
    return () => {
      active = false;
    };
  }, [collections.length, retryToken, sourceTab, tests.length]);

  const activeScope = useMemo<GameSourceScope | null>(() => {
    if (sourceTab === 'shared') return { type: 'shared' };
    if (sourceTab === 'test') {
      return selectedTestId ? { type: 'test', testId: selectedTestId } : null;
    }
    return selectedCollectionId ? { type: 'collection', collectionId: selectedCollectionId } : null;
  }, [selectedCollectionId, selectedTestId, sourceTab]);

  const handleStart = async (length: number) => {
    if (startingLength !== null) return;
    if (!activeScope) {
      setError({ message: 'Vui lòng chọn một nguồn học liệu hợp lệ trước khi bắt đầu.' });
      return;
    }
    setStartingLength(length);
    setError(null);
    const sig = `${game.kind}:${JSON.stringify(activeScope)}:${length}`;
    let requestId = requestKeysRef.current.get(sig);
    if (!requestId) {
      requestId = crypto.randomUUID();
      requestKeysRef.current.set(sig, requestId);
    }

    try {
      const sessionId = await startGameSolo({
        kind: game.kind,
        scope: activeScope,
        length,
        requestId,
      });
      router.push(`/app/games/play/${sessionId}`);
    } catch (cause) {
      if (cause instanceof GameSessionError) {
        setError({ code: cause.code, message: cause.message });
      } else {
        setError({ message: 'Chưa thể tạo ván chơi lúc này. Vui lòng thử lại.' });
      }
      setStartingLength(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
      onMouseDown={() => {
        if (startingLength === null) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-setup-title"
        onMouseDown={(event) => event.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="game-setup-title" className="text-xl font-black tracking-tight text-ink">
              Tự luyện · {game.title}
            </h2>
            <p className="mt-1 text-xs font-medium leading-5 text-ink-2">
              Chơi bao nhiêu {game.unitLabel}? Luyện một mình, vẫn lưu lịch sử và tính điểm tuần.
            </p>
          </div>
          <button
            type="button"
            disabled={startingLength !== null}
            onClick={onClose}
            aria-label="Đóng hộp thoại chọn độ dài"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-ink-2 transition hover:bg-tint hover:text-accent-text disabled:opacity-40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Source Selector */}
        <div className="mt-4 space-y-2.5">
          <div
            className="flex flex-wrap gap-1.5 rounded-2xl border border-line bg-canvas-2 p-1"
            role="tablist"
            aria-label="Chọn nguồn học liệu"
          >
            <button
              type="button"
              role="tab"
              aria-selected={sourceTab === 'shared'}
              onClick={() => {
                setSourceTab('shared');
                setError(null);
              }}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-extrabold transition ${
                sourceTab === 'shared'
                  ? 'bg-surface text-accent-text shadow-2xs ring-1 ring-tint-2'
                  : 'text-ink-2 hover:text-accent-text'
              }`}
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              Kho chung
            </button>
            {game.supportsEtsTestFilter && (
              <button
                type="button"
                role="tab"
                aria-selected={sourceTab === 'test'}
                onClick={() => {
                  setSourceTab('test');
                  setError(null);
                }}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-extrabold transition ${
                  sourceTab === 'test'
                    ? 'bg-surface text-accent-text shadow-2xs ring-1 ring-tint-2'
                    : 'text-ink-2 hover:text-accent-text'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Theo đề ETS
              </button>
            )}
            {game.supportsPersonalCollection && (
              <button
                type="button"
                role="tab"
                aria-selected={sourceTab === 'collection'}
                onClick={() => {
                  setSourceTab('collection');
                  setError(null);
                }}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-extrabold transition ${
                  sourceTab === 'collection'
                    ? 'bg-surface text-accent-text shadow-2xs ring-1 ring-tint-2'
                    : 'text-ink-2 hover:text-accent-text'
                }`}
              >
                <FolderHeart className="h-3.5 w-3.5" aria-hidden="true" />
                Bộ từ của tôi
              </button>
            )}
          </div>

          {sourceTab === 'test' && (
            <div>
              {loadingSources ? (
                <p className="text-xs text-ink-2">Đang tải danh sách đề ETS…</p>
              ) : sourceLoadError ? (
                <div className="rounded-xl border border-dashed border-rose-fg/30 bg-rose-bg p-2.5 text-xs text-rose-fg">
                  <p className="font-bold">Không tải được danh sách đề ETS. Kiểm tra kết nối mạng.</p>
                  <button
                    type="button"
                    onClick={() => setRetryToken((n) => n + 1)}
                    className="mt-1.5 font-extrabold underline underline-offset-2"
                  >
                    Thử lại
                  </button>
                </div>
              ) : tests.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line bg-canvas-2 p-2.5 text-xs text-ink-2">
                  Chưa có đề ETS khả dụng. Bạn có thể chuyển sang Kho chung để chơi ngay.
                </p>
              ) : (
                <select
                  aria-label="Chọn đề ETS"
                  value={selectedTestId}
                  onChange={(e) => setSelectedTestId(e.target.value)}
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-bold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {tests.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {sourceTab === 'collection' && (
            <div>
              {loadingSources ? (
                <p className="text-xs text-ink-2">Đang tải bộ từ vựng của bạn…</p>
              ) : sourceLoadError ? (
                <div className="rounded-xl border border-dashed border-rose-fg/30 bg-rose-bg p-2.5 text-xs text-rose-fg">
                  <p className="font-bold">Không tải được bộ từ vựng của bạn. Kiểm tra kết nối mạng.</p>
                  <button
                    type="button"
                    onClick={() => setRetryToken((n) => n + 1)}
                    className="mt-1.5 font-extrabold underline underline-offset-2"
                  >
                    Thử lại
                  </button>
                </div>
              ) : collections.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line bg-canvas-2 p-3 text-xs text-ink-2">
                  <p className="font-bold text-ink">Bạn chưa có bộ từ vựng cá nhân nào.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSourceTab('shared');
                      setError(null);
                    }}
                    className="mt-1.5 font-extrabold text-accent-text underline underline-offset-2"
                  >
                    Dùng Kho chung để chơi ngay
                  </button>
                </div>
              ) : (
                <select
                  aria-label="Chọn bộ từ vựng của bạn"
                  value={selectedCollectionId}
                  onChange={(e) => setSelectedCollectionId(e.target.value)}
                  className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-bold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {collections.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>

        {game.kind === 'collocation' && (
          <p className="mt-2 text-xs leading-5 text-ink-2">
            Trò này dùng mục từ ghi cả cụm tiếng Anh và nghĩa tiếng Việt. Từ đơn chưa tạo được câu điền cụm.
          </p>
        )}

        {/* 2x2 Length Picker Grid */}
        {game.kind === 'dictation' && startingLength !== null && (
          <p role="status" className="mt-3 text-xs leading-5 text-ink-2">
            Đang chuẩn bị audio khớp từng câu. Lần đầu với nguồn mới có thể mất khoảng một phút; câu đã chuẩn bị sẽ được dùng lại.
          </p>
        )}
        <div className="mt-4 grid grid-cols-2 gap-3" role="group" aria-label="Chọn độ dài ván">
          {game.lengths.map((option, index) => {
            const isPrimary = index === 0;
            const isBusy = startingLength === option.length;
            return (
              <button
                key={option.length}
                type="button"
                disabled={startingLength !== null || !activeScope}
                onClick={() => void handleStart(option.length)}
                className={`flex min-h-[84px] flex-col items-center justify-center rounded-2xl border px-3 py-3 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-55 ${
                  isPrimary
                    ? 'border-transparent bg-accent text-on-accent shadow-[0_8px_20px_rgba(236,72,153,0.28)] hover:bg-accent'
                    : 'border-line bg-canvas-2 text-ink hover:border-accent/50 hover:bg-tint'
                }`}
              >
                {isBusy ? (
                  <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" />
                ) : (
                  <>
                    <span className="text-2xl font-black leading-none tabular-nums">
                      {option.length}
                    </span>
                    <span
                      className={`mt-1 text-xs font-semibold tabular-nums ${
                        isPrimary ? 'text-accent-text' : 'text-ink-2'
                      }`}
                    >
                      {game.unitLabel} · ~{option.estimatedMinutes} phút
                    </span>
                  </>
                )}
              </button>
            );
          })}
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 space-y-2 rounded-2xl border border-rose-fg/30 bg-rose-bg p-3 text-xs text-rose-fg"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-fg" aria-hidden="true" />
              <p className="font-semibold leading-5">{error.message}</p>
            </div>
            {error.code === 'INSUFFICIENT_CONTENT' && sourceTab !== 'shared' && (
              <button
                type="button"
                onClick={() => {
                  setSourceTab('shared');
                  setError(null);
                }}
                className="rounded-lg bg-surface px-2.5 py-1 text-[11px] font-extrabold text-rose-fg ring-1 ring-rose-fg/30 hover:bg-rose-bg"
              >
                Chuyển sang Kho chung
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

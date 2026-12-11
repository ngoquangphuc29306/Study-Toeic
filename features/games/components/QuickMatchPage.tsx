'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  LoaderCircle,
  MessageCircle,
  Play,
  Send,
  User,
  X,
} from 'lucide-react';
import { getGameCatalogEntry, type GameKind } from '../config/gameCatalog';
import { QUICK_CHAT_PRESETS, type GameLobbyState } from '../server/lobbyTypes';
import {
  getLobbyState,
  joinQuickMatch,
  leaveLobby,
  sendLobbyMessage,
  startLobbyNow,
} from '../server/matchmaking';
import { startGameSolo } from '../services/gameSessionService';
import { useAvatarUrls } from '../hooks/useAvatarUrls';
import { PlayerAvatarCircle } from './PlayerAvatarCircle';
import { useGameNavigationGuard } from '../hooks/useGameNavigationGuard';

export function QuickMatchPage({
  kind,
  length,
}: {
  kind: GameKind;
  length: number;
}) {
  const router = useRouter();
  const game = useMemo(() => getGameCatalogEntry(kind), [kind]);
  const validLength = useMemo(
    () =>
      game.lengths.some((opt) => opt.length === length) ? length : game.standardLength,
    [game.lengths, game.standardLength, length],
  );

  const [lobby, setLobby] = useState<GameLobbyState | null>(null);
  const { resolve: resolveAvatarUrl, markFailed: markAvatarFailed } = useAvatarUrls(
    lobby?.members.map((m) => m.avatarPath) ?? [],
  );
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(true);
  const [canceling, setCanceling] = useState(false);
  const [startingNow, setStartingNow] = useState(false);
  const [switchingSolo, setSwitchingSolo] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [waitExtended, setWaitExtended] = useState(false);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [chatDraft, setChatDraft] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  const lobbyIdRef = useRef<string | null>(null);
  const joinRef = useRef<Promise<GameLobbyState> | null>(null);
  const navigationExitRef = useRef(false);
  const leaveForNavigation = useCallback(async () => {
    navigationExitRef.current = true;
    try {
      const joined = await joinRef.current?.catch(() => null);
      const id = lobbyIdRef.current ?? joined?.id;
      if (id) await leaveLobby(id);
    } catch (cause) { navigationExitRef.current = false; throw cause; }
  }, []);
  useGameNavigationGuard(!canceling ? leaveForNavigation : null);
  const startedRef = useRef(false);

  const applyLobby = useCallback(
    (next: GameLobbyState) => {
      if (navigationExitRef.current) return;
      lobbyIdRef.current = next.id;
      const serverMs = Date.parse(next.serverTime);
      if (Number.isFinite(serverMs)) {
        setClockOffsetMs(serverMs - Date.now());
      }
      setLobby(next);
      setError(null);
      if (next.status === 'started' && next.sessionId && !startedRef.current) {
        startedRef.current = true;
        router.replace(`/app/games/play/${next.sessionId}`);
      }
    },
    [router],
  );

  // Enter quick-match queue atomically on mount
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      joinRef.current = joinQuickMatch(kind, validLength);
      void joinRef.current
        .then((next) => {
          if (active && !navigationExitRef.current) applyLobby(next);
        })
        .catch((cause) => {
          if (active) {
            setError(
              cause instanceof Error
                ? cause.message
                : 'Không thể ghép đối thủ lúc này. Hãy thử lại.',
            );
          }
        })
        .finally(() => {
          if (active) setJoining(false);
        });
    });
    return () => {
      active = false;
    };
  }, [applyLobby, kind, validLength]);

  // Poll lobby every 1.5s + resync immediately on tab visibilitychange (Plan 13.3)
  const syncLobby = useCallback(async () => {
    const id = lobbyIdRef.current;
    if (!id || startedRef.current) return;
    try {
      const next = await getLobbyState(id);
      applyLobby(next);
    } catch {
      // Transient polling errors are retried on the next tick
    }
  }, [applyLobby]);

  useEffect(() => {
    if (!lobby || lobby.status === 'started' || lobby.status === 'closed') return;
    const pollId = window.setInterval(() => {
      void syncLobby();
    }, 1500);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncLobby();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(pollId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [lobby, syncLobby]);

  // Elapsed wait timer + countdown tick
  useEffect(() => {
    if (!lobby || lobby.status === 'started' || lobby.status === 'closed') return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [lobby]);

  const countdownEndsAt = lobby?.countdownEndsAt ?? null;
  const countdownSec = useMemo(() => {
    if (!countdownEndsAt) return null;
    const endMs = Date.parse(countdownEndsAt);
    if (!Number.isFinite(endMs)) return null;
    return Math.max(0, Math.ceil((endMs - (nowMs + clockOffsetMs)) / 1000));
  }, [clockOffsetMs, countdownEndsAt, nowMs]);

  const handleCancel = async () => {
    if (canceling) return;
    setCanceling(true);
    try {
      if (lobbyIdRef.current) {
        await leaveLobby(lobbyIdRef.current);
      }
    } catch {
      // Navigate back cleanly even if lobby already closed
    } finally {
      router.push('/app/games');
    }
  };

  const handleStartNow = async () => {
    if (!lobby || startingNow) return;
    setStartingNow(true);
    setError(null);
    try {
      const next = await startLobbyNow(lobby.id);
      applyLobby(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể bắt đầu ván lúc này.');
      setStartingNow(false);
    }
  };

  const handleSwitchToSolo = async () => {
    if (switchingSolo) return;
    setSwitchingSolo(true);
    setError(null);
    try {
      if (lobbyIdRef.current) {
        await leaveLobby(lobbyIdRef.current).catch(() => undefined);
      }
      const sessionId = await startGameSolo({
        kind,
        scope: { type: 'shared' },
        length: validLength,
        requestId: crypto.randomUUID(),
      });
      startedRef.current = true;
      router.replace(`/app/games/play/${sessionId}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể mở ván tự luyện.');
      setSwitchingSolo(false);
    }
  };

  const handleSendChat = async (text: string) => {
    const clean = text.trim();
    if (!lobby || !clean || sendingChat) return;
    setSendingChat(true);
    try {
      const next = await sendLobbyMessage(lobby.id, clean);
      applyLobby(next);
      setChatDraft('');
    } catch {
      // Ignore transient chat send failure
    } finally {
      setSendingChat(false);
    }
  };

  if (joining) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-canvas-2 via-canvas to-tint p-6">
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface px-5 py-4 text-sm font-bold text-ink-2 shadow-xs"
        >
          <LoaderCircle className="h-5 w-5 animate-spin text-accent-text" aria-hidden="true" />
          Đang vào hàng chờ ghép đối thủ…
        </div>
      </main>
    );
  }

  if (error && !lobby) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-canvas-2 via-canvas to-tint p-6">
        <section
          role="alert"
          className="w-full max-w-md rounded-3xl border border-rose-fg/30 bg-surface p-6 text-center shadow-xs"
        >
          <AlertTriangle className="mx-auto h-9 w-9 text-rose-fg" aria-hidden="true" />
          <h1 className="mt-3 text-lg font-black text-ink">Không thể ghép đối thủ</h1>
          <p className="mt-1.5 text-sm text-ink-2">{error}</p>
          <div className="mt-5 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => void handleSwitchToSolo()}
              className="min-h-10 rounded-xl bg-accent px-4 text-xs font-extrabold text-on-accent"
            >
              Chơi tự luyện
            </button>
            <button
              type="button"
              onClick={() => router.push('/app/games')}
              className="min-h-10 rounded-xl border border-line bg-surface px-4 text-xs font-bold text-accent-text"
            >
              Về sảnh Game
            </button>
          </div>
        </section>
      </main>
    );
  }

  const members = lobby?.members ?? [];
  const hasMatch = members.length >= 2;
  const me = members.find((m) => m.isMe);
  const show60sPrompt = !hasMatch && elapsedSec >= 60 && !waitExtended;

  return (
    <main
      id="main-content"
      className="flex min-h-screen items-center justify-center bg-gradient-to-b from-canvas-2 via-canvas to-tint px-4 py-8"
    >
      <div className="w-full max-w-4xl">
        {!hasMatch ? (
          /* Searching View — 1 player (Ảnh 2) */
          <section
            aria-label="Đang tìm đối thủ"
            className="mx-auto max-w-md rounded-3xl border border-line bg-surface p-8 text-center shadow-[0_14px_36px_rgba(236,72,153,0.1)]"
          >
            <div className="flex items-center justify-center gap-5">
              <div className="flex flex-col items-center">
                <PlayerAvatarCircle
                  avatarUrl={resolveAvatarUrl(me?.avatarPath)}
                  displayName={me?.displayName ?? 'Bạn'}
                  sizeClassName="h-16 w-16 text-lg shadow-[0_8px_20px_rgba(236,72,153,0.35)]"
                  fallbackClassName="bg-accent"
                  onImgError={() => markAvatarFailed(me?.avatarPath)}
                />
                <span className="mt-2 text-xs font-bold text-ink">Bạn</span>
              </div>

              <span className="text-lg font-black italic text-accent-text">VS</span>

              <div className="flex flex-col items-center">
                <div className="grid h-16 w-16 animate-pulse place-items-center rounded-full border-2 border-line bg-canvas-2 text-xl font-black text-accent-text">
                  ?
                </div>
                <span className="mt-2 text-xs font-bold text-ink-2">Bạn chơi</span>
              </div>
            </div>

            <h1 className="mt-6 text-xl font-black text-ink">Đang tìm bạn chơi...</h1>
            <p className="mt-1 text-xs font-semibold text-ink-2 tabular-nums">
              So tài {game.title} ({validLength} {game.unitLabel}) · đã chờ {elapsedSec}s
            </p>

            <div className="mx-auto mt-4 h-1.5 w-48 overflow-hidden rounded-full bg-tint">
              <div className="h-full w-1/3 animate-pulse rounded-full bg-accent" />
            </div>

            {show60sPrompt && (
              <div className="mt-5 rounded-2xl border border-no-text/30 bg-no-bg p-3.5 text-xs text-no-text">
                <p className="font-bold">Chưa có bạn cùng mức {validLength} {game.unitLabel} lúc này.</p>
                <div className="mt-2.5 flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setWaitExtended(true)}
                    className="rounded-xl border border-no-text/30 bg-surface px-3 py-1.5 font-extrabold text-no-text hover:bg-no-bg"
                  >
                    Tiếp tục chờ
                  </button>
                  <button
                    type="button"
                    disabled={switchingSolo}
                    onClick={() => void handleSwitchToSolo()}
                    className="rounded-xl bg-accent px-3 py-1.5 font-extrabold text-on-accent hover:bg-accent-hover"
                  >
                    Chơi tự luyện ngay
                  </button>
                </div>
              </div>
            )}

            {error && (
              <p role="alert" className="mt-4 text-xs font-bold text-rose-fg">
                {error}
              </p>
            )}

            <div className="mt-6 flex items-center justify-center gap-2.5">
              <button
                type="button"
                disabled={canceling}
                onClick={() => void handleCancel()}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-4 text-xs font-extrabold text-ink shadow-2xs hover:bg-tint"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Huỷ
              </button>
              <button
                type="button"
                disabled={switchingSolo}
                onClick={() => void handleSwitchToSolo()}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-canvas-2 px-4 text-xs font-bold text-accent-text hover:bg-tint"
              >
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                Tự luyện
              </button>
            </div>
          </section>
        ) : (
          /* Matched Countdown + 8-Slot Grid + Lobby Chat (Ảnh 3) */
          <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
            <section
              aria-label="Phòng ghép đối thủ"
              className="rounded-3xl border border-line bg-surface p-6 text-center shadow-[0_12px_32px_rgba(236,72,153,0.1)]"
            >
              <div className="mx-auto grid max-w-sm grid-cols-3 gap-y-5">
                {Array.from({ length: 8 }).map((_, idx) => {
                  const member = members[idx];
                  if (member) {
                    return (
                      <div key={member.userId} className="flex flex-col items-center">
                        <PlayerAvatarCircle
                          avatarUrl={resolveAvatarUrl(member.avatarPath)}
                          displayName={member.displayName}
                          sizeClassName="h-14 w-14 text-sm"
                          fallbackClassName={
                            member.isMe
                              ? 'bg-accent'
                              : 'bg-sky-fg'
                          }
                          onImgError={() => markAvatarFailed(member.avatarPath)}
                        />
                        <span className="mt-1.5 max-w-[96px] truncate text-xs font-bold text-ink">
                          {member.isMe ? 'Bạn' : member.displayName}
                        </span>
                      </div>
                    );
                  }
                  return (
                    <div key={`slot-${idx}`} className="flex flex-col items-center opacity-55">
                      <div className="grid h-14 w-14 place-items-center rounded-full border border-dashed border-line bg-canvas-2 text-sm font-bold text-ink-3">
                        ?
                      </div>
                      <span className="mt-1.5 text-[11px] font-semibold text-ink-3">Chờ…</span>
                    </div>
                  );
                })}
              </div>

              <h1 className="mt-6 text-xl font-black text-ink tabular-nums">
                Đã có {members.length} người
                {countdownSec !== null ? ` · vào ván sau ${countdownSec}s` : ''}
              </h1>
              <p className="mt-1 text-xs font-semibold text-ink-2">
                So tài {game.title} ({validLength} {game.unitLabel}) · tối đa 8 người
              </p>
              <p className="mt-2 text-[11px] font-medium text-ink-3">
                Đang gom thêm người cùng chơi — đủ 8 người hoặc hết đếm ngược sẽ vào ván ngay.
              </p>

              {error && (
                <p role="alert" className="mt-3 text-xs font-bold text-rose-fg">
                  {error}
                </p>
              )}

              <div className="mt-5 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  disabled={startingNow}
                  onClick={() => void handleStartNow()}
                  className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-ink px-5 text-xs font-extrabold text-canvas shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
                >
                  {startingNow ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  )}
                  Bắt đầu ngay
                </button>
                <button
                  type="button"
                  disabled={canceling}
                  onClick={() => void handleCancel()}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-2xl border border-line bg-surface px-4 text-xs font-bold text-ink hover:bg-tint"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Huỷ
                </button>
              </div>
            </section>

            {/* Lobby Chat Panel (Ảnh 3) */}
            <aside
              aria-label="Chat sảnh chờ"
              className="flex h-[380px] flex-col justify-between rounded-3xl border border-line bg-surface p-4 shadow-[0_12px_32px_rgba(236,72,153,0.08)]"
            >
              <div className="flex items-center gap-1.5 border-b border-line pb-2.5 text-xs font-extrabold text-ink">
                <MessageCircle className="h-4 w-4 text-accent-text" aria-hidden="true" />
                Chat sảnh chờ
              </div>

              <div className="my-3 flex-1 space-y-2 overflow-y-auto pr-1 text-xs">
                {(lobby?.messages ?? []).length === 0 ? (
                  <p className="text-ink-3">Chào nhau một câu cho vui nào!</p>
                ) : (
                  (lobby?.messages ?? []).map((msg) => (
                    <div key={msg.id} className="rounded-xl bg-canvas-2 px-3 py-1.5">
                      <span className="font-extrabold text-accent-text">{msg.displayName}: </span>
                      <span className="font-medium text-ink">{msg.body}</span>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_CHAT_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={sendingChat}
                      onClick={() => void handleSendChat(preset)}
                      className="rounded-full border border-line bg-canvas-2 px-2.5 py-1 text-[11px] font-bold text-ink-2 hover:border-accent/50 hover:text-accent-text"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSendChat(chatDraft);
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    type="text"
                    maxLength={200}
                    value={chatDraft}
                    onChange={(e) => setChatDraft(e.target.value)}
                    placeholder="Nhắn cả sảnh..."
                    aria-label="Nhắn tin vào sảnh chờ"
                    className="min-h-9 flex-1 rounded-xl border border-line bg-canvas px-3 text-xs font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  />
                  <button
                    type="submit"
                    disabled={sendingChat || !chatDraft.trim()}
                    aria-label="Gửi tin nhắn"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-on-accent disabled:opacity-45"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </form>
              </div>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}

'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useGameNavigationGuard } from '../hooks/useGameNavigationGuard';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Crown,
  LoaderCircle,
  LogOut,
  MessageCircle,
  Play,
  Send,
  Users,
} from 'lucide-react';
import { GAME_CATALOG, getGameCatalogEntry, type GameKind } from '../config/gameCatalog';
import { QUICK_CHAT_PRESETS, type GameLobbyState } from '../server/lobbyTypes';
import {
  getLobbyState,
  leaveLobby,
  sendLobbyMessage,
  startLobbyNow,
} from '../server/matchmaking';
import {
  joinFriendRoom,
  toggleLobbyReady,
  updateFriendRoomSettings,
} from '../server/rooms';
import { sendGameInvitations } from '../server/invitations';
import { useAvatarUrls } from '../hooks/useAvatarUrls';
import { PlayerAvatarCircle } from './PlayerAvatarCircle';
import { RoomInvite } from './RoomInvite';

export function FriendRoomPage({ code }: { code: string }) {
  const router = useRouter();
  const cleanCode = code.trim().toUpperCase();
  const [lobby, setLobby] = useState<GameLobbyState | null>(null);
  const { resolve: resolveAvatarUrl, markFailed: markAvatarFailed } = useAvatarUrls(
    lobby?.members.map((m) => m.avatarPath) ?? [],
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);
  const [chatDraft, setChatDraft] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [inviteNotice, setInviteNotice] = useState<string | null>(null);
  const [invitingIdle, setInvitingIdle] = useState(false);

  const lobbyIdRef = useRef<string | null>(null);
  const startedRef = useRef(false);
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
  useGameNavigationGuard(leaveForNavigation);

  const applyLobby = useCallback(
    (next: GameLobbyState) => {
      if (navigationExitRef.current) return;
      lobbyIdRef.current = next.id;
      setLobby(next);
      setError(null);
      if (next.status === 'started' && next.sessionId && !startedRef.current) {
        startedRef.current = true;
        router.replace(`/app/games/play/${next.sessionId}`);
      }
    },
    [router],
  );

  // Join or reconnect to friend room on mount
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      joinRef.current = joinFriendRoom(cleanCode);
      void joinRef.current
        .then((next) => {
          if (active && !navigationExitRef.current) applyLobby(next);
        })
        .catch((cause) => {
          if (active) {
            setError(
              cause instanceof Error
                ? cause.message
                : 'Phòng không tồn tại, đã đủ người hoặc đã đóng.',
            );
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    });
    return () => {
      active = false;
    };
  }, [applyLobby, cleanCode]);

  const syncLobby = useCallback(async () => {
    const id = lobbyIdRef.current;
    if (!id || startedRef.current) return;
    try {
      const next = await getLobbyState(id);
      applyLobby(next);
    } catch {
      // Retry on next poll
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

  const game = useMemo(
    () => getGameCatalogEntry(lobby?.kind ?? 'grammar'),
    [lobby?.kind],
  );

  const me = lobby?.members.find((m) => m.isMe) ?? null;
  const isHost = Boolean(me?.isHost);
  const memberCount = lobby?.members.length ?? 0;
  const allGuestsReady = (lobby?.members ?? [])
    .filter((m) => !m.isHost)
    .every((m) => m.ready);
  const canStart = isHost && memberCount >= 2 && allGuestsReady;

  const handleChangeGame = async (nextKind: GameKind) => {
    if (!lobby || !isHost || busyAction) return;
    const nextEntry = getGameCatalogEntry(nextKind);
    setBusyAction(true);
    setError(null);
    try {
      const next = await updateFriendRoomSettings(
        lobby.id,
        nextEntry.kind,
        nextEntry.standardLength,
      );
      applyLobby(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể đổi trò chơi.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleChangeLength = async (nextLength: number) => {
    if (!lobby || !isHost || busyAction) return;
    setBusyAction(true);
    setError(null);
    try {
      const next = await updateFriendRoomSettings(lobby.id, lobby.kind, nextLength);
      applyLobby(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể đổi số câu.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleReady = async () => {
    if (!lobby || !me || isHost || busyAction) return;
    setBusyAction(true);
    setError(null);
    try {
      const next = await toggleLobbyReady(lobby.id, !me.ready);
      applyLobby(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể cập nhật trạng thái sẵn sàng.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleStart = async () => {
    if (!lobby || !canStart || busyAction) return;
    setBusyAction(true);
    setError(null);
    try {
      const next = await startLobbyNow(lobby.id);
      applyLobby(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Chưa thể bắt đầu ván.');
      setBusyAction(false);
    }
  };

  const handleLeave = async () => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      if (lobbyIdRef.current) {
        await leaveLobby(lobbyIdRef.current);
      }
    } catch {
      // Navigate back regardless
    } finally {
      router.push('/app/games');
    }
  };

  const handleInviteIdle = async () => {
    if (!lobby || invitingIdle) return;
    setInvitingIdle(true);
    setInviteNotice(null);
    try {
      const sent = await sendGameInvitations(lobby.id);
      setInviteNotice(
        sent > 0
          ? `Đã gửi lời mời tới ${sent} bạn đang rảnh!`
          : 'Chưa có bạn nào đang rảnh hoặc vừa mới mời gần đây.',
      );
    } catch (cause) {
      setInviteNotice(cause instanceof Error ? cause.message : 'Không thể gửi lời mời lúc này.');
    } finally {
      setInvitingIdle(false);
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
      // Ignore transient failure
    } finally {
      setSendingChat(false);
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#FFF7FA] via-[#FFFBFD] to-[#FFF1F6] p-6">
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-[#FBCFE8] bg-white px-5 py-4 text-sm font-bold text-[#7A5969] shadow-xs"
        >
          <LoaderCircle className="h-5 w-5 animate-spin text-[#EC4899]" aria-hidden="true" />
          Đang vào phòng {cleanCode}…
        </div>
      </main>
    );
  }

  if (error && !lobby) {
    const isAuthError = /privilege|auth|đăng nhập|jwt/i.test(error);
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#FFF7FA] via-[#FFFBFD] to-[#FFF1F6] p-6">
        <section
          role="alert"
          className="w-full max-w-md rounded-3xl border border-rose-200 bg-white p-6 text-center shadow-xs"
        >
          <AlertTriangle className="mx-auto h-9 w-9 text-rose-500" aria-hidden="true" />
          <h1 className="mt-3 text-lg font-black text-[#493B42]">
            {isAuthError ? 'Cần đăng nhập để vào phòng' : 'Không thể tham gia phòng'}
          </h1>
          <p className="mt-1.5 text-sm text-[#7A5969]">
            {isAuthError
              ? 'Đăng nhập xong bạn sẽ được đưa thẳng về phòng chơi này.'
              : error}
          </p>
          <div className="mt-5 flex justify-center gap-2">
            {isAuthError && (
              <Link
                href={`/login?next=${encodeURIComponent(`/app/games/room/${cleanCode}`)}`}
                className="inline-flex min-h-10 items-center rounded-xl bg-gradient-to-r from-[#EC4899] to-[#F472B6] px-4 text-xs font-extrabold text-white"
              >
                Đăng nhập
              </Link>
            )}
            <Link
              href="/app/games"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#FBCFE8] bg-white px-4 text-xs font-bold text-[#9D174D]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Về sảnh Game
            </Link>
          </div>
        </section>
      </main>
    );
  }

  if (!lobby) return null;

  return (
    <main
      id="main-content"
      className="min-h-screen bg-gradient-to-b from-[#FFF7FA] via-[#FFFBFD] to-[#FFF1F6] px-4 py-6 sm:px-6"
    >
      <div className="mx-auto max-w-4xl space-y-4">
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => void handleLeave()}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#FBCFE8] bg-white px-3 text-xs font-bold text-[#9D174D] shadow-2xs hover:bg-[#FFF1F2]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Game
          </button>
          <span className="text-xs font-extrabold text-[#7A5969]">
            Phòng bạn bè · <span className="text-[#EC4899]">{game.title}</span> ({lobby.length}{' '}
            {game.unitLabel})
          </span>
        </header>

        <div className="grid gap-5 lg:grid-cols-[1fr_290px]">
          {/* Left Room Card (Ảnh 5) */}
          <section
            aria-label="Sảnh phòng bạn bè"
            className="space-y-4 rounded-3xl border border-[#FBCFE8] bg-white p-5 shadow-[0_10px_28px_rgba(236,72,153,0.08)] sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <h1 className="flex items-center gap-2 text-base font-black text-[#493B42]">
                <Users className="h-4 w-4 text-[#EC4899]" aria-hidden="true" />
                Chờ bạn vào
              </h1>
              <span className="text-xs font-extrabold tabular-nums text-[#7A5969]">
                {memberCount}/8 người
              </span>
            </div>

            {/* Member Roster */}
            <ul className="space-y-2" aria-label="Danh sách thành viên trong phòng">
              {lobby.members.map((member) => (
                <li
                  key={member.userId}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-[#FCE7F3] bg-[#FFFBFD] px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <PlayerAvatarCircle
                      avatarUrl={resolveAvatarUrl(member.avatarPath)}
                      displayName={member.displayName}
                      sizeClassName="h-8 w-8 text-xs"
                      fallbackClassName={
                        member.isMe
                          ? 'bg-gradient-to-br from-[#EC4899] to-[#F472B6]'
                          : 'bg-gradient-to-br from-sky-500 to-indigo-500'
                      }
                      onImgError={() => markAvatarFailed(member.avatarPath)}
                    />
                    <span className="truncate text-xs font-extrabold text-[#493B42]">
                      {member.isMe ? `Bạn (${member.displayName})` : member.displayName}
                    </span>
                  </div>

                  {member.isHost ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-700">
                      <Crown className="h-3 w-3" aria-hidden="true" />
                      chủ phòng
                    </span>
                  ) : member.ready ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700">
                      <Check className="h-3 w-3" aria-hidden="true" />
                      Sẵn sàng
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-500">
                      Đang chờ
                    </span>
                  )}
                </li>
              ))}
            </ul>

            {/* Game & Length Controls (Interactive for Host, Read-only for Guests) */}
            <div className="space-y-3 rounded-2xl border border-[#FCE7F3] bg-[#FFF9FB] p-4">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#9D174D]">
                  TRÒ CHƠI {!isHost && '(chủ phòng chọn)'}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {GAME_CATALOG.map((entry) => {
                    const active = entry.kind === lobby.kind;
                    return (
                      <button
                        key={entry.kind}
                        type="button"
                        disabled={!isHost || busyAction}
                        onClick={() => void handleChangeGame(entry.kind)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                          active
                            ? 'border-[#EC4899] bg-[#EC4899] text-white shadow-2xs'
                            : 'border-[#FBCFE8] bg-white text-[#493B42] hover:bg-[#FFF1F2] disabled:opacity-70'
                        }`}
                      >
                        {entry.title}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#9D174D]">
                  SỐ {game.unitLabel.toUpperCase()}
                </span>
                {game.lengths.map((opt) => {
                  const active = opt.length === lobby.length;
                  return (
                    <button
                      key={opt.length}
                      type="button"
                      disabled={!isHost || busyAction}
                      onClick={() => void handleChangeLength(opt.length)}
                      className={`min-w-[40px] rounded-xl border px-2.5 py-1 text-xs font-extrabold tabular-nums transition ${
                        active
                          ? 'border-[#EC4899] bg-[#EC4899] text-white shadow-2xs'
                          : 'border-[#FBCFE8] bg-white text-[#493B42] hover:bg-[#FFF1F2] disabled:opacity-70'
                      }`}
                    >
                      {opt.length}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="text-xs font-medium text-[#7A5969]">
              {lobby.length} {game.unitLabel} {game.title}. Ai chọn đúng và nhanh hơn thì thắng. Cả phòng làm cùng bộ câu.
            </p>

            {error && (
              <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                {error}
              </p>
            )}

            {/* Primary Start / Ready Button + Leave */}
            <div className="space-y-2 pt-1">
              {isHost ? (
                <button
                  type="button"
                  disabled={!canStart || busyAction}
                  onClick={() => void handleStart()}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#EC4899] to-[#F472B6] px-5 text-sm font-extrabold text-white shadow-sm transition hover:from-[#DB2777] hover:to-[#EC4899] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busyAction ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  )}
                  {memberCount < 2
                    ? 'Chờ thêm người...'
                    : !allGuestsReady
                      ? 'Chờ mọi người sẵn sàng...'
                      : `Bắt đầu ván (${memberCount} người)`}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleToggleReady()}
                  className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl px-5 text-sm font-extrabold transition ${
                    me?.ready
                      ? 'border border-emerald-400 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      : 'bg-gradient-to-r from-[#EC4899] to-[#F472B6] text-white shadow-sm hover:from-[#DB2777] hover:to-[#EC4899]'
                  }`}
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  {me?.ready ? 'Đã sẵn sàng (bấm để huỷ)' : 'Tôi đã sẵn sàng'}
                </button>
              )}

              {inviteNotice && (
                <p role="status" className="rounded-xl bg-[#FFF9FB] px-3 py-2 text-center text-xs font-bold text-[#9D174D]">
                  {inviteNotice}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={invitingIdle || memberCount >= 8}
                  onClick={() => void handleInviteIdle()}
                  className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[#FBCFE8] bg-[#FFF9FB] px-3 text-xs font-extrabold text-[#9D174D] hover:bg-[#FFF1F2] disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  Mời bạn đang rảnh
                </button>
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleLeave()}
                  className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[#FCE7F3] bg-white px-3 text-xs font-bold text-[#7A5969] hover:bg-[#FFF1F2] hover:text-[#9D174D]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Rời phòng
                </button>
              </div>
            </div>
          </section>

          {/* Right Column: Room Invite Code + QR + Quick Chat */}
          <div className="space-y-4">
            {lobby.code && <RoomInvite code={lobby.code} />}

            <section
              aria-label="Chat phòng chơi"
              className="flex flex-col rounded-3xl border border-[#FBCFE8] bg-white p-4 shadow-[0_8px_24px_rgba(236,72,153,0.06)]"
            >
              <div className="flex items-center gap-1.5 border-b border-[#FCE7F3] pb-2 text-xs font-extrabold text-[#493B42]">
                <MessageCircle className="h-4 w-4 text-[#EC4899]" aria-hidden="true" />
                Chat phòng
              </div>

              <div className="my-2.5 max-h-36 space-y-1.5 overflow-y-auto text-xs">
                {lobby.messages.length === 0 ? (
                  <p className="text-[#9B8591]">Nhắn nhanh trước khi vào ván…</p>
                ) : (
                  lobby.messages.map((msg) => (
                    <div key={msg.id} className="rounded-xl bg-[#FFF9FB] px-2.5 py-1.5">
                      <span className="font-extrabold text-[#9D174D]">{msg.displayName}: </span>
                      <span className="text-[#493B42]">{msg.body}</span>
                    </div>
                  ))
                )}
              </div>

              <div className="flex flex-wrap gap-1">
                {QUICK_CHAT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={sendingChat}
                    onClick={() => void handleSendChat(preset)}
                    className="rounded-full border border-[#FCE7F3] bg-[#FFF9FB] px-2 py-0.5 text-[10px] font-bold text-[#7A5969] hover:border-[#F9A8D4] hover:text-[#9D174D]"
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
                className="mt-2 flex gap-1.5"
              >
                <input
                  type="text"
                  maxLength={200}
                  value={chatDraft}
                  onChange={(e) => setChatDraft(e.target.value)}
                  placeholder="Nhắn cả phòng..."
                  aria-label="Nhắn tin vào phòng bạn bè"
                  className="min-h-8 flex-1 rounded-xl border border-[#FCE7F3] bg-[#FFFBFD] px-2.5 text-xs font-semibold text-[#493B42] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
                />
                <button
                  type="submit"
                  disabled={sendingChat || !chatDraft.trim()}
                  aria-label="Gửi tin nhắn phòng"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-r from-[#EC4899] to-[#F472B6] text-white disabled:opacity-45"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </form>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}

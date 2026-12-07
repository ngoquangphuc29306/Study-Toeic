'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Bell,
  BellOff,
  BookA,
  CloudRain,
  Crosshair,
  Headphones,
  History,
  Link2,
  PenLine,
  Puzzle,
  Sparkles,
  Swords,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GAME_CATALOG, type GameCatalogEntry, type GameKind } from '../config/gameCatalog';
import { GAME_FLAGS } from '../config/gameFlags';
import { setGameInvitePref } from '../server/invitations';
import { GameSetupModal } from './GameSetupModal';
import { QuickMatchSetupModal } from './QuickMatchSetupModal';
import { CreateRoomModal } from './CreateRoomModal';

type InvitePref = 'quiet' | 'always' | 'off';

const INVITE_PREF_LABELS: Record<InvitePref, string> = {
  quiet: 'Không làm phiền khi luyện',
  always: 'Nhận mọi lúc',
  off: 'Tắt lời mời',
};

const SOUND_KEY = 'easytoeic.game.sfx';
const INVITE_KEY = 'easytoeic.game.invitePref';

function readStoredBool(key: string, fallback: boolean): boolean {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return fallback;
  } catch {
    return fallback;
  }
}

function readStoredInvitePref(): InvitePref {
  if (typeof window === 'undefined') return 'quiet';
  try {
    const raw = window.localStorage.getItem(INVITE_KEY);
    if (raw === 'quiet' || raw === 'always' || raw === 'off') return raw;
    return 'quiet';
  } catch {
    return 'quiet';
  }
}

function GameIcon({ kind }: { kind: GameKind }) {
  const cls = 'h-4 w-4';
  switch (kind) {
    case 'grammar':
      return <PenLine className={cls} aria-hidden="true" />;
    case 'dictation':
      return <Headphones className={cls} aria-hidden="true" />;
    case 'blast':
      return <Crosshair className={cls} aria-hidden="true" />;
    case 'quiz':
      return <BookA className={cls} aria-hidden="true" />;
    case 'rain':
      return <CloudRain className={cls} aria-hidden="true" />;
    case 'matching':
      return <Link2 className={cls} aria-hidden="true" />;
    case 'collocation':
      return <Sparkles className={cls} aria-hidden="true" />;
    case 'sentence':
      return <Puzzle className={cls} aria-hidden="true" />;
  }
}

function GameMiniPreview({ kind }: { kind: GameKind }) {
  switch (kind) {
    case 'grammar':
      return (
        <div className="flex h-28 flex-col items-center justify-center gap-2 rounded-2xl bg-[#FFF6FA] px-3 text-center">
          <p className="text-xs font-bold text-[#493B42]">
            Please <span className="inline-block w-12 border-b-2 border-[#EC4899]" /> the form.
          </p>
          <div className="grid grid-cols-2 gap-1.5 text-[10px] font-bold">
            <span className="rounded-lg bg-white px-2.5 py-1 text-slate-600 shadow-2xs">completion</span>
            <span className="rounded-lg bg-[#EC4899] px-2.5 py-1 text-white shadow-2xs">complete</span>
            <span className="rounded-lg bg-white px-2.5 py-1 text-slate-600 shadow-2xs">completely</span>
            <span className="rounded-lg bg-white px-2.5 py-1 text-slate-600 shadow-2xs">completed</span>
          </div>
        </div>
      );
    case 'dictation':
      return (
        <div className="flex h-28 flex-col items-center justify-center gap-2.5 rounded-2xl bg-teal-50/60 px-3 text-center">
          <div className="flex items-center gap-1.5">
            <Headphones className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />
            <div className="flex items-center gap-0.5">
              {[10, 18, 12, 22, 16, 20, 11, 17, 13, 19, 12].map((h, i) => (
                <span key={i} style={{ height: `${h}px` }} className="w-1 rounded-full bg-teal-400/80" />
              ))}
            </div>
          </div>
          <p className="text-xs font-semibold text-slate-700">
            Thanks for <span className="rounded bg-teal-100 px-1.5 py-0.5 font-bold text-teal-800">letting</span> me know|
          </p>
        </div>
      );
    case 'blast':
      return (
        <div className="flex h-28 flex-col items-center justify-center gap-2 rounded-2xl bg-orange-50/70 px-3">
          <span className="rounded-full bg-white px-3 py-0.5 text-[11px] font-extrabold text-[#493B42] shadow-2xs">
            hóa đơn
          </span>
          <div className="flex items-center gap-3 text-[10px] font-extrabold">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-100 text-orange-800">step</span>
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-orange-500 to-rose-500 text-white shadow-sm">
              invoice
            </span>
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-100 text-orange-800">jar</span>
          </div>
        </div>
      );
    case 'quiz':
      return (
        <div className="flex h-28 flex-col items-center justify-center gap-2 rounded-2xl bg-fuchsia-50/65 px-3">
          <p className="text-sm font-black text-[#493B42]">trigger</p>
          <div className="grid grid-cols-2 gap-1.5 text-[10px] font-bold">
            <span className="rounded-lg bg-fuchsia-600 px-2.5 py-1 text-white">gây ra</span>
            <span className="rounded-lg bg-white px-2.5 py-1 text-slate-600 shadow-2xs">lãng phí</span>
            <span className="rounded-lg bg-white px-2.5 py-1 text-slate-600 shadow-2xs">trì hoãn</span>
            <span className="rounded-lg bg-white px-2.5 py-1 text-slate-600 shadow-2xs">giữ lại</span>
          </div>
        </div>
      );
    case 'rain':
      return (
        <div className="flex h-28 flex-col items-center justify-between rounded-2xl bg-sky-50/70 px-3 py-3">
          <span className="rounded-full bg-white px-3 py-1 text-[11px] font-bold text-sky-900 shadow-2xs">
            ra ngoài ↓
          </span>
          <div className="flex items-center gap-1.5 font-mono text-xs font-black tracking-widest text-sky-800">
            <span>H E A D</span>
            <span className="text-sky-400">_ _ _</span>
          </div>
        </div>
      );
    case 'matching':
      return (
        <div className="flex h-28 flex-col items-center justify-center gap-1.5 rounded-2xl bg-emerald-50/65 px-3 text-[10px] font-bold">
          <div className="flex w-full max-w-[200px] items-center justify-between gap-2">
            <span className="flex-1 rounded-lg border border-sky-200 bg-sky-50 py-1 text-center text-sky-800">register</span>
            <span className="h-0.5 w-4 bg-sky-300" />
            <span className="flex-1 rounded-lg border border-sky-200 bg-sky-50 py-1 text-center text-sky-800">đăng ký</span>
          </div>
          <div className="flex w-full max-w-[200px] items-center justify-between gap-2">
            <span className="flex-1 rounded-lg border border-amber-200 bg-amber-50 py-1 text-center text-amber-800">carry</span>
            <span className="h-0.5 w-4 bg-amber-300" />
            <span className="flex-1 rounded-lg border border-amber-200 bg-amber-50 py-1 text-center text-amber-800">mang theo</span>
          </div>
        </div>
      );
    case 'collocation':
      return (
        <div className="flex h-28 flex-col items-center justify-center gap-2 rounded-2xl bg-amber-50/70 px-3">
          <p className="text-xs font-black text-[#493B42]">
            <span className="rounded-md bg-amber-200/80 px-2 py-0.5 text-amber-900">make</span> a decision
          </p>
          <div className="flex items-center gap-1.5 text-[10px] font-bold">
            <span className="rounded-lg bg-white px-2 py-0.5 text-slate-600 shadow-2xs">do</span>
            <span className="rounded-lg bg-amber-600 px-2 py-0.5 text-white">make</span>
            <span className="rounded-lg bg-white px-2 py-0.5 text-slate-600 shadow-2xs">take</span>
            <span className="rounded-lg bg-white px-2 py-0.5 text-slate-600 shadow-2xs">have</span>
          </div>
        </div>
      );
    case 'sentence':
      return (
        <div className="flex h-28 flex-col items-center justify-center gap-2 rounded-2xl bg-lime-50/75 px-3">
          <div className="flex items-center gap-1 text-[10px] font-extrabold text-white">
            <span className="rounded-full bg-lime-600 px-2 py-0.5">She</span>
            <span className="rounded-full bg-lime-600 px-2 py-0.5">is</span>
            <span className="rounded-full bg-lime-600 px-2 py-0.5">pouring</span>
            <span className="rounded-full bg-lime-200 px-2 py-0.5 text-lime-900">…</span>
          </div>
          <div className="flex flex-wrap justify-center gap-1 text-[10px] font-semibold text-slate-600">
            <span className="rounded bg-white px-1.5 py-0.5 shadow-2xs">coffee</span>
            <span className="rounded bg-white px-1.5 py-0.5 shadow-2xs">for</span>
            <span className="rounded bg-white px-1.5 py-0.5 shadow-2xs">guests.</span>
          </div>
        </div>
      );
  }
}

export function GameLobbyPage({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const Container = embedded ? 'section' : 'main';
  const [selectedGame, setSelectedGame] = useState<GameCatalogEntry | null>(null);
  const [quickMatchGame, setQuickMatchGame] = useState<GameCatalogEntry | null>(null);
  const [createRoomOpen, setCreateRoomOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => readStoredBool(SOUND_KEY, true));
  const [invitePref, setInvitePref] = useState<InvitePref>(() => readStoredInvitePref());
  const [roomCode, setRoomCode] = useState('');
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SOUND_KEY, String(next));
      } catch {
        // Ignore private browsing storage errors
      }
      return next;
    });
  };

  const cycleInvitePref = () => {
    const order: InvitePref[] = ['quiet', 'always', 'off'];
    setInvitePref((prev) => {
      const next = order[(order.indexOf(prev) + 1) % order.length] ?? 'quiet';
      try {
        window.localStorage.setItem(INVITE_KEY, next);
      } catch {
        // Ignore private browsing storage errors
      }
      void setGameInvitePref(next).catch(() => undefined);
      return next;
    });
  };

  return (
    <Container
      id={embedded ? undefined : 'main-content'}
      className={
        embedded
          ? 'overflow-x-hidden py-2'
          : 'min-h-screen overflow-x-hidden bg-gradient-to-b from-[#FFF7FA] via-[#FFFBFD] to-[#FFF1F6] px-4 py-6 sm:px-6 lg:px-8'
      }
    >
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Top Back Link (standalone only) */}
        {!embedded && (
          <div className="flex items-center justify-between gap-3">
            <Link
              href="/app"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#FBCFE8] bg-white px-3 text-xs font-bold text-[#9D174D] shadow-2xs transition hover:bg-[#FFF1F2]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Về EasyTOEIC
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FBCFE8] bg-white px-3 py-1 text-[11px] font-extrabold tracking-wider text-[#EC4899]">
              ● CHƠI LÀ ÔN
            </span>
          </div>
        )}

        {/* Hero & Utility Bar */}
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-[#493B42] sm:text-4xl">
              Khu <span className="text-[#EC4899]">Game</span> TOEIC
            </h1>
            <p className="mt-1.5 text-sm font-medium text-[#7A5969]">
              Ôn phản xạ từ vựng, ngữ pháp và nghe chép — đúng hơn, nhanh hơn thì điểm càng cao.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={cycleInvitePref}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#FBCFE8] bg-white px-3 text-xs font-bold text-[#493B42] shadow-2xs transition hover:bg-[#FFF1F2]"
              title="Đổi chế độ nhận lời mời chơi Game"
            >
              {invitePref === 'off' ? (
                <BellOff className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              ) : (
                <Bell className="h-3.5 w-3.5 text-[#EC4899]" aria-hidden="true" />
              )}
              <span>{INVITE_PREF_LABELS[invitePref]}</span>
            </button>

            <Link
              href="/app/games/history"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#FBCFE8] bg-white px-3 text-xs font-bold text-[#493B42] shadow-2xs transition hover:bg-[#FFF1F2]"
            >
              <History className="h-3.5 w-3.5 text-[#EC4899]" aria-hidden="true" />
              <span>Lịch sử chơi</span>
            </Link>

            {GAME_FLAGS.leaderboard && (
              <Link
                href="/app/games/leaderboard"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#FBCFE8] bg-white px-3 text-xs font-bold text-[#493B42] shadow-2xs transition hover:bg-[#FFF1F2]"
              >
                <Trophy className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                <span>Bảng xếp hạng tuần</span>
              </Link>
            )}

            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={!soundEnabled}
              aria-label={soundEnabled ? 'Tắt hiệu ứng âm thanh Game' : 'Bật hiệu ứng âm thanh Game'}
              title={soundEnabled ? 'Đang bật hiệu ứng âm thanh (độc lập với audio bài nghe)' : 'Đang tắt hiệu ứng âm thanh'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#FBCFE8] bg-white text-[#9D174D] shadow-2xs transition hover:bg-[#FFF1F2]"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4 text-slate-400" aria-hidden="true" />
              )}
            </button>
          </div>
        </section>

        {bannerNotice && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-2xl border border-[#FBCFE8] bg-white px-4 py-3 text-xs font-semibold text-[#9D174D] shadow-2xs"
          >
            <span>{bannerNotice}</span>
            <button
              type="button"
              onClick={() => setBannerNotice(null)}
              className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-extrabold hover:bg-[#FFF1F2]"
            >
              Đã hiểu
            </button>
          </div>
        )}

        {/* 8 Game Cards Grid */}
        <section
          aria-label="Danh sách 8 trò chơi TOEIC"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          {GAME_CATALOG.map((game) => (
            <article
              key={game.kind}
              className="group flex flex-col justify-between rounded-3xl border border-[#FCE7F3] bg-white p-4 shadow-[0_6px_20px_rgba(236,72,153,0.06)] transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-[#F9A8D4] hover:shadow-[0_12px_28px_rgba(236,72,153,0.13)]"
            >
              <div className="space-y-3">
                <GameMiniPreview kind={game.kind} />
                <div className="flex items-start gap-2.5">
                  <span
                    className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${game.accentBg} ${game.accentText} ${game.accentBorder}`}
                  >
                    <GameIcon kind={game.kind} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-black text-[#493B42]">{game.title}</h2>
                    <p className="mt-0.5 text-xs font-medium text-[#7A5969]">{game.subtitle}</p>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!GAME_FLAGS.solo) {
                      setBannerNotice('Chế độ Tự luyện đang tạm dừng nhận ván mới để bảo trì. Lịch sử và điểm của bạn vẫn được giữ nguyên.');
                      return;
                    }
                    if (game.playable) {
                      setSelectedGame(game);
                    } else {
                      setBannerNotice(
                        `Trò ${game.title} đang hoàn thiện giao diện chơi và sẽ mở sau. Thử các trò khác ngay bây giờ!`,
                      );
                    }
                  }}
                  aria-disabled={!game.playable}
                  className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-extrabold text-white shadow-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] ${
                    game.playable ? game.buttonBg : 'bg-slate-300 hover:bg-slate-400'
                  }`}
                >
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{game.playable ? 'Tự luyện' : 'Sắp mở'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!GAME_FLAGS.quick) {
                      setBannerNotice('Chế độ So tài đang tạm dừng nhận ván mới để bảo trì. Bạn có thể chơi Tự luyện ngay bây giờ!');
                      return;
                    }
                    setQuickMatchGame(game);
                  }}
                  className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[#FCE7F3] bg-[#FFF9FB] px-2.5 text-xs font-bold text-[#9D174D] transition hover:bg-[#FFF1F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
                >
                  <Swords className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>So tài</span>
                </button>
              </div>
            </article>
          ))}
        </section>

        {/* Bottom Play With Friends Bar */}
        <section
          aria-label="Chơi với bạn bè"
          className="flex flex-col gap-3 rounded-3xl border border-[#FBCFE8] bg-white p-4 shadow-[0_6px_20px_rgba(236,72,153,0.06)] sm:flex-row sm:items-center sm:justify-between sm:px-5"
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FFF1F2] text-[#EC4899]">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-[#493B42]">Chơi với bạn bè</h2>
              <p className="text-xs font-medium text-[#7A5969]">
                Tạo phòng rồi gửi mã mời, link hoặc QR cho bạn bè. 2–8 người cùng chơi.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!GAME_FLAGS.friends) {
                  setBannerNotice('Phòng bạn bè đang tạm dừng tạo mới để bảo trì.');
                  return;
                }
                setCreateRoomOpen(true);
              }}
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#FBCFE8] bg-[#FFF9FB] px-3.5 text-xs font-extrabold text-[#9D174D] transition hover:bg-[#FFF1F2]"
            >
              + Tạo phòng chơi
            </button>
            <input
              type="text"
              maxLength={6}
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="MÃ MỜI"
              aria-label="Nhập mã mời phòng chơi"
              className="min-h-10 w-28 rounded-xl border border-[#FCE7F3] bg-[#FFF9FB] px-3 text-center font-mono text-xs font-extrabold tracking-widest text-[#493B42] placeholder:text-[#B89AA8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
            />
            <button
              type="button"
              disabled={roomCode.length < 6}
              onClick={() => router.push(`/app/games/room/${roomCode}`)}
              className="inline-flex min-h-10 items-center justify-center rounded-xl bg-gradient-to-r from-[#EC4899] to-[#F472B6] px-4 text-xs font-extrabold text-white shadow-xs transition hover:from-[#DB2777] hover:to-[#EC4899] disabled:cursor-not-allowed disabled:opacity-45"
            >
              Tham gia
            </button>
          </div>
        </section>
      </div>

      {selectedGame && (
        <GameSetupModal game={selectedGame} onClose={() => setSelectedGame(null)} />
      )}
      {quickMatchGame && (
        <QuickMatchSetupModal
          game={quickMatchGame}
          onClose={() => setQuickMatchGame(null)}
        />
      )}
      {createRoomOpen && <CreateRoomModal onClose={() => setCreateRoomOpen(false)} />}
    </Container>
  );
}

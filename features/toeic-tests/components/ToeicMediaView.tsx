'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import type { ToeicTestMode, ToeicTestPart } from '../types';
import type { ToeicMediaClient } from '../services/toeicMediaClient';
import {
  getToeicMediaPlaybackPolicy,
  type ToeicMediaPlaybackPolicy,
} from '../services/toeicMediaPlaybackPolicy';

interface ToeicMediaViewProps {
  testId: string;
  path: string | null;
  kind: 'audio' | 'image';
  alt?: string;
  mediaClient: ToeicMediaClient;
  mode?: ToeicTestMode;
  part?: ToeicTestPart;
  mediaKey?: string;
  autoPlay?: boolean;
  policy?: ToeicMediaPlaybackPolicy;
  onMediaLoading?: () => void;
  onMediaReady?: () => void;
  onPlaybackStart?: () => void;
  onPlaybackEnd?: () => void;
  onPlaybackError?: (error: Error) => void;
  onTimeUpdate?: (currentTime: number) => void;
}

function formatSeconds(value: number) {
  if (!Number.isFinite(value)) return '00:00';
  return `${Math.floor(value / 60).toString().padStart(2, '0')}:${Math.floor(value % 60).toString().padStart(2, '0')}`;
}

export function ToeicMediaView({
  testId,
  path,
  kind,
  alt = 'Nội dung hình ảnh của câu hỏi',
  mediaClient,
  mode = 'practice',
  part = 5,
  mediaKey,
  autoPlay = false,
  policy,
  onMediaLoading,
  onMediaReady,
  onPlaybackStart,
  onPlaybackEnd,
  onPlaybackError,
  onTimeUpdate,
}: ToeicMediaViewProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [zoomed, setZoomed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [ended, setEnded] = useState(false);
  const [internalStarted, setInternalStarted] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const startedRef = useRef(false);
  const endedRef = useRef(false);
  const restoringSeekRef = useRef(false);
  const lastAllowedTimeRef = useRef(0);

  const effectivePolicy = useMemo(
    () => policy ?? getToeicMediaPlaybackPolicy({ mode, part, hasStarted: internalStarted, hasEnded: ended }),
    [ended, internalStarted, mode, part, policy],
  );

  const load = useCallback(async () => {
    if (!path || !mountedRef.current) return;
    const requestId = ++requestIdRef.current;
    setState('loading');
    onMediaLoading?.();
    try {
      const result = await mediaClient.get(testId, path);
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setUrl(result.signedUrl);
      setState('ready');
      onMediaReady?.();
    } catch (cause) {
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setUrl(null);
      setState('error');
      onPlaybackError?.(cause instanceof Error ? cause : new Error('Unable to load TOEIC media'));
    }
  }, [mediaClient, onMediaLoading, onMediaReady, onPlaybackError, path, testId]);

  useEffect(() => {
    mountedRef.current = true;
    startedRef.current = false;
    endedRef.current = false;
    // The media key is a real external lifecycle boundary; reset local
    // presentation state when a new source is mounted.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(null);
    setState('idle');
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setEnded(false);
    lastAllowedTimeRef.current = 0;
    if (path) void Promise.resolve().then(load);
    const audio = audioRef.current;
    return () => {
      mountedRef.current = false;
      requestIdRef.current += 1;
      audio?.pause();
    };
  }, [load, mediaKey, path]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || kind !== 'audio') return;
    audio.playbackRate = effectivePolicy.forcePlaybackRate ?? speed;
  }, [effectivePolicy.forcePlaybackRate, kind, speed, url]);

  useEffect(() => {
    if (!autoPlay || !url || !audioRef.current || !effectivePolicy.canPlay) return;
    void audioRef.current.play().catch(() => {
      // Autoplay can be blocked by the browser. The user can start playback
      // with the visible button; this is not an application error.
      setPlaying(false);
    });
  }, [autoPlay, effectivePolicy.canPlay, url]);

  useEffect(() => {
    if (!zoomed) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setZoomed(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [zoomed]);

  const toggle = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      if (!effectivePolicy.canPlay) return;
      try {
        await audio.play();
      } catch {
        setPlaying(false);
      }
    } else if (effectivePolicy.canPause) {
      audio.pause();
    }
  }, [effectivePolicy.canPlay, effectivePolicy.canPause]);

  const seekBy = useCallback((deltaSeconds: number) => {
    const audio = audioRef.current;
    if (!audio || !effectivePolicy.canSeek) return;
    const maxTime = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : Infinity;
    audio.currentTime = Math.max(0, Math.min(maxTime, audio.currentTime + deltaSeconds));
  }, [effectivePolicy.canSeek]);

  const restart = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !effectivePolicy.canSeek) return;
    audio.currentTime = 0;
    if (audio.paused) void toggle();
  }, [effectivePolicy.canSeek, toggle]);

  const practiceControls = kind === 'audio' && mode === 'practice' && part <= 4;
  useEffect(() => {
    if (!practiceControls || !url) return;
    const blocked = (event: KeyboardEvent) =>
      event.defaultPrevented ||
      document.querySelector('[aria-modal="true"]:not(dialog), dialog[open]') ||
      (event.target instanceof Element &&
        event.target.closest('textarea, input:not([type="range"]), select, [contenteditable="true"], [role="dialog"], [data-toeic-interactive-editor]'));
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || blocked(event) || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === ' ' || event.code === 'Space') {
        if (event.target instanceof Element && event.target.closest('button, a, summary')) return;
        event.preventDefault();
        void toggle();
        return;
      }
      if (event.key === '[') {
        event.preventDefault();
        seekBy(-5);
        return;
      }
      if (event.key === ']') {
        event.preventDefault();
        seekBy(5);
        return;
      }
      if (event.key === '0') {
        event.preventDefault();
        restart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [practiceControls, restart, seekBy, toggle, url]);

  if (!path) return null;
  if (state === 'loading' || state === 'idle') {
    return kind === 'audio' ? (
      <div
        data-toeic-media-skeleton="audio"
        className="min-h-[88px] animate-pulse rounded-2xl border border-[#FCE7F3] bg-[#FFF8FA] p-3"
        aria-live="polite"
      >
        <span className="sr-only">Đang tải media…</span>
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 shrink-0 rounded-xl bg-pink-100" />
          <div className="h-4 flex-1 rounded-md bg-pink-100" />
          <div className="h-4 w-20 rounded bg-pink-100" />
        </div>
      </div>
    ) : (
      <div
        data-toeic-media-skeleton="image"
        className="flex min-h-48 animate-pulse items-center justify-center rounded-xl border border-[#FCE7F3] bg-[#FFF8FA] p-3 text-sm text-pink-900/70"
        aria-live="polite"
      >
        Đang tải hình ảnh…
      </div>
    );
  }
  if (state === 'error') return <div className="flex items-center justify-between gap-3 rounded-xl border border-[#FBCFE8] bg-[#FFF1F2] p-3 text-sm text-[#9D174D]" role="alert"><span>Không thể tải media của câu hỏi.</span><button type="button" onClick={() => { mediaClient.clear(); void load(); }} className="min-h-9 rounded-lg bg-white px-3 font-bold text-[#DB2777] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]">Thử lại</button></div>;
  if (!url) return null;

  if (kind === 'audio') {
    const cycleSpeed = () => {
      if (!effectivePolicy.canChangeSpeed) return;
      setSpeed((value) => {
        const values = [0.8, 1, 1.2, 1.5];
        const index = values.indexOf(value);
        return values[(index + 1) % values.length] ?? 1;
      });
    };
    const restoreLockedSeek = () => {
      const audio = audioRef.current;
      if (!audio || effectivePolicy.canSeek || restoringSeekRef.current) return;
      restoringSeekRef.current = true;
      audio.currentTime = lastAllowedTimeRef.current;
      window.requestAnimationFrame(() => { restoringSeekRef.current = false; });
    };
    return <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#FCE7F3] bg-white px-3 py-2.5 shadow-[0_3px_10px_rgba(236,72,153,0.05)]" aria-label="Điều khiển audio"><audio ref={audioRef} preload="metadata" src={url} muted={muted} onPlay={() => { if (!effectivePolicy.canPlay) { audioRef.current?.pause(); return; } startedRef.current = true; setInternalStarted(true); setPlaying(true); onPlaybackStart?.(); }} onPause={(event) => { setPlaying(false); if (!event.currentTarget.ended && !effectivePolicy.canPause && startedRef.current && !endedRef.current) void audioRef.current?.play().catch(() => undefined); }} onEnded={() => { if (endedRef.current) return; endedRef.current = true; setEnded(true); setPlaying(false); onPlaybackEnd?.(); }} onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)} onTimeUpdate={(event) => { const time = event.currentTarget.currentTime; setCurrentTime(time); lastAllowedTimeRef.current = time; onTimeUpdate?.(time); }} onSeeking={restoreLockedSeek} onRateChange={(event) => { const forced = effectivePolicy.forcePlaybackRate; if (forced !== null && event.currentTarget.playbackRate !== forced) event.currentTarget.playbackRate = forced; }} onError={() => { setState('error'); onPlaybackError?.(new Error('Không thể phát audio. Hãy thử tải lại.')); }} /><button type="button" onClick={() => void toggle()} disabled={playing ? !effectivePolicy.canPause : !effectivePolicy.canPlay} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F472B6] text-white shadow-sm transition-colors hover:bg-[#EC4899] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" aria-label={playing ? effectivePolicy.canPause ? 'Tạm dừng audio' : 'Đang phát phần nghe' : 'Phát audio'}>{playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="ml-0.5 h-4 w-4" aria-hidden="true" />}</button><span className="sr-only">Audio TOEIC</span>
        <div className="relative flex min-w-24 flex-1 items-center">
          {practiceControls && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 h-5 overflow-hidden rounded-md bg-pink-100" style={{maskImage: 'repeating-linear-gradient(to right, black 0 5px, transparent 5px 7px)'}}>
            <div className="h-full bg-pink-500" style={{width: `${duration > 0 ? 100 * currentTime / duration : 0}%`}} />
          </div>}
          <input type="range" min="0" max={duration || 0} step="0.1" value={Math.min(currentTime, duration || 0)} onChange={(event) => { if (!effectivePolicy.canSeek) return; const next = Number(event.target.value); if (audioRef.current) audioRef.current.currentTime = next; setCurrentTime(next); }} onPointerDown={(event) => { if (!effectivePolicy.canSeek) event.preventDefault(); }} onKeyDown={(event) => { if (!effectivePolicy.canSeek) event.preventDefault(); }} disabled={!effectivePolicy.canSeek} aria-readonly={!effectivePolicy.canSeek} className={`relative w-full accent-[#F472B6] disabled:cursor-not-allowed ${practiceControls ? "h-8 cursor-pointer opacity-0 focus-visible:opacity-100" : "h-1.5"}`} aria-label="Tiến độ audio" /></div>
        <span className="font-mono text-xs tabular-nums text-slate-600">{formatSeconds(currentTime)} / {formatSeconds(duration)}</span>
        <button type="button" onClick={cycleSpeed} disabled={!effectivePolicy.canChangeSpeed} className="min-h-9 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-bold text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] disabled:cursor-not-allowed disabled:opacity-50" aria-label="Đổi tốc độ audio">{effectivePolicy.forcePlaybackRate ?? speed}x</button>
        <button type="button" onClick={() => { if (effectivePolicy.canMute) setMuted((value) => !value); }} disabled={!effectivePolicy.canMute} className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg text-pink-900/80 hover:bg-pink-50 hover:text-pink-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] disabled:cursor-not-allowed disabled:opacity-50" aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}>{muted ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}</button>
      {practiceControls && <>
        <div className="flex w-full flex-wrap gap-2 border-t border-pink-100 pt-2">
          {[3, 5].map(seconds => <button key={seconds} type="button" onClick={() => seekBy(-seconds)} className="rounded-lg px-2 py-1 text-sm font-semibold text-pink-800 hover:bg-pink-50">↶ {seconds}s</button>)}
          <button type="button" onClick={() => seekBy(5)} className="rounded-lg px-2 py-1 text-sm font-semibold text-pink-800 hover:bg-pink-50">↷ 5s</button>
          <button type="button" onClick={() => restart()} className="rounded-lg px-2 py-1 text-sm font-semibold text-pink-800 hover:bg-pink-50">Nghe lại từ đầu</button>
        </div>
        <p className="w-full text-xs text-slate-600"><kbd>Space</kbd> Phát/dừng · <kbd>[</kbd>/<kbd>]</kbd> Tua ±5s · <kbd>0</kbd> Nghe lại · <kbd>{part === 2 ? '1–3' : '1–4'}</kbd> Chọn đáp án</p>
      </>}
    </section>;
  }

  return <><figure className="relative mx-auto w-fit max-w-full overflow-hidden rounded-xl"><img src={url} alt={alt} onError={() => setState('error')} className="max-h-[min(44dvh,25rem)] w-full rounded-xl object-contain" /><button type="button" onClick={() => setZoomed(true)} className="toeic-pressable absolute right-4 top-4 inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-slate-200 bg-white/95 text-slate-700 shadow-sm backdrop-blur hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]" aria-label="Phóng to hình ảnh"><Maximize2 className="h-4 w-4" aria-hidden="true" /></button></figure>{zoomed && <div className="toeic-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4" role="dialog" aria-modal="true" aria-label="Hình ảnh phóng to" onClick={() => setZoomed(false)}><div className="toeic-modal-panel relative max-h-[88dvh] max-w-full" onClick={(event) => event.stopPropagation()}><button type="button" onClick={() => setZoomed(false)} className="toeic-pressable absolute right-3 top-3 z-10 inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl bg-white/95 text-slate-800 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]" aria-label="Đóng hình ảnh phóng to"><X className="h-4 w-4" aria-hidden="true" /></button><img src={url} alt={alt} className="max-h-[88dvh] max-w-full rounded-2xl object-contain shadow-2xl" /></div></div>}</>;
}

'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  AlertTriangle,
  Bell,
  CalendarDays,
  CheckCircle2,
  Clock,
  Info,
  Repeat,
  Target,
  XCircle,
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../../hooks/use-prefers-reduced-motion';
import { motionTokens } from '../../../lib/animation/motionTokens';
import type {
  GoalChange,
  GoalMetric,
  LearningGoal,
  LearningReminder,
} from '../types';

export interface GoalSettingsProps {
  dayGoal: LearningGoal | null;
  weekGoal: LearningGoal | null;
  nextWeekGoal: LearningGoal | null;
  newWordsSupported: boolean;
  reminder: LearningReminder;
  onSaveGoal: (change: GoalChange) => Promise<void>;
  onSaveReminder: (reminder: LearningReminder) => Promise<void>;
}

const WEEKDAY_OPTIONS: readonly { day: number; label: string; fullLabel: string }[] = [
  { day: 1, label: 'T2', fullLabel: 'Thứ Hai' },
  { day: 2, label: 'T3', fullLabel: 'Thứ Ba' },
  { day: 3, label: 'T4', fullLabel: 'Thứ Tư' },
  { day: 4, label: 'T5', fullLabel: 'Thứ Năm' },
  { day: 5, label: 'T6', fullLabel: 'Thứ Sáu' },
  { day: 6, label: 'T7', fullLabel: 'Thứ Bảy' },
  { day: 7, label: 'CN', fullLabel: 'Chủ Nhật' },
];

type CanonicalFocus = 'vocabulary' | 'grammar' | 'listening' | 'reading';

const FOCUS_WHITELIST: readonly CanonicalFocus[] = [
  'vocabulary',
  'grammar',
  'listening',
  'reading',
];

const FOCUS_PRESETS: readonly { value: '' | CanonicalFocus; label: string }[] = [
  { value: '', label: 'Không chọn trọng tâm' },
  { value: 'vocabulary', label: 'Từ vựng TOEIC' },
  { value: 'grammar', label: 'Ngữ pháp TOEIC' },
  { value: 'listening', label: 'Luyện nghe (Listening)' },
  { value: 'reading', label: 'Luyện đọc (Reading)' },
];

function toCanonicalFocus(focus: string | null | undefined): '' | CanonicalFocus {
  if (focus && (FOCUS_WHITELIST as readonly string[]).includes(focus)) {
    return focus as CanonicalFocus;
  }
  return '';
}

function getFocusLabel(focus: string): string {
  const preset = FOCUS_PRESETS.find((item) => item.value === focus);
  return preset ? preset.label : focus;
}

type DayGoalDraftMode = 'none' | 'active_minutes' | 'new_words';

function getInitialDayMode(dayGoal: LearningGoal | null): DayGoalDraftMode {
  if (!dayGoal || dayGoal.status === 'cancelled') return 'none';
  if (dayGoal.metric === 'new_words') return 'new_words';
  return 'active_minutes';
}

export function GoalSettings({
  dayGoal,
  weekGoal,
  nextWeekGoal,
  newWordsSupported,
  reminder,
  onSaveGoal,
  onSaveReminder,
}: GoalSettingsProps) {
  const sectionHeadingId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const hasRevealedRef = useRef(false);
  const prefersReducedMotion = usePrefersReducedMotion();
  const dayTargetInputId = useId();
  const weekDaysInputId = useId();
  const weekFocusSelectId = useId();
  const reminderTimeId = useId();
  const reminderHelpId = useId();

  // Daily goal local draft (never auto-enabled when dayGoal is null)
  const [dayMode, setDayMode] = useState<DayGoalDraftMode>(() =>
    getInitialDayMode(dayGoal),
  );
  const [dayTarget, setDayTarget] = useState<number>(() => {
    if (dayGoal && dayGoal.status !== 'cancelled') return dayGoal.target;
    return 10;
  });
  const [dayBusy, setDayBusy] = useState(false);
  const [dayError, setDayError] = useState<string | null>(null);
  const [daySavedNotice, setDaySavedNotice] = useState<string | null>(null);

  // Weekly goal local draft (scheduled nextWeekGoal takes precedence for editing)
  const activeWeekTargetSource = nextWeekGoal ?? (weekGoal && weekGoal.status !== 'cancelled' ? weekGoal : null);
  const [weekEnabled, setWeekEnabled] = useState<boolean>(() => activeWeekTargetSource !== null);
  const [weekTargetDays, setWeekTargetDays] = useState<number>(() =>
    activeWeekTargetSource ? Math.min(7, Math.max(1, activeWeekTargetSource.target)) : 3,
  );
  const [weekFocus, setWeekFocus] = useState<'' | CanonicalFocus>(() =>
    toCanonicalFocus(activeWeekTargetSource?.focus),
  );
  const [weekRepeat, setWeekRepeat] = useState<boolean>(() => activeWeekTargetSource?.repeatWeekly ?? false);
  const [weekBusy, setWeekBusy] = useState(false);
  const [weekError, setWeekError] = useState<string | null>(null);
  const [weekSavedNotice, setWeekSavedNotice] = useState<string | null>(null);

  // Reminder local draft (off by default per BR-NOTICE-02)
  const [reminderEnabled, setReminderEnabled] = useState<boolean>(() => reminder.enabled);
  const [reminderDays, setReminderDays] = useState<number[]>(() => [...reminder.days]);
  const [reminderTime, setReminderTime] = useState<string>(() => reminder.time ?? '20:00');
  const [reminderPaused, setReminderPaused] = useState<boolean>(() => reminder.paused);
  const [reminderBusy, setReminderBusy] = useState(false);
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [reminderSavedNotice, setReminderSavedNotice] = useState<string | null>(null);

  const hasActiveDayGoal = dayGoal !== null && dayGoal.status !== 'cancelled';
  const hasExistingUnsupportedNewWordsGoal =
    hasActiveDayGoal && dayGoal.metric === 'new_words' && !newWordsSupported;
  const hasActiveWeekGoal = weekGoal !== null && weekGoal.status !== 'cancelled';

  // Restrained one-time first-entry reveal for setting cards
  useEffect(() => {
    if (hasRevealedRef.current || !sectionRef.current) return;
    hasRevealedRef.current = true;

    const ctx = gsap.context(() => {
      const cards = sectionRef.current?.querySelectorAll<HTMLElement>('[data-motion-reveal]');
      if (!cards || cards.length === 0) return;
      if (prefersReducedMotion) {
        gsap.set(cards, { clearProps: 'opacity,transform' });
        return;
      }
      gsap.fromTo(
        cards,
        { opacity: 0, y: motionTokens.distance.medium },
        {
          opacity: 1,
          y: 0,
          duration: motionTokens.duration.normal,
          ease: motionTokens.ease.standard,
          stagger: 0.05,
          clearProps: 'opacity,transform',
        },
      );
    }, sectionRef);

    return () => ctx.revert();
  }, [prefersReducedMotion]);

  // Short save-status / error notice transition without remounting form drafts
  useEffect(() => {
    if (
      !sectionRef.current ||
      (!dayError &&
        !daySavedNotice &&
        !weekError &&
        !weekSavedNotice &&
        !reminderError &&
        !reminderSavedNotice)
    ) {
      return;
    }

    const ctx = gsap.context(() => {
      const notices = sectionRef.current?.querySelectorAll<HTMLElement>('[data-motion-status]');
      if (!notices || notices.length === 0) return;
      if (prefersReducedMotion) {
        gsap.set(notices, { clearProps: 'opacity,transform' });
        return;
      }
      gsap.fromTo(
        notices,
        { opacity: 0, y: motionTokens.distance.small },
        {
          opacity: 1,
          y: 0,
          duration: motionTokens.duration.fast,
          ease: motionTokens.ease.standard,
          clearProps: 'opacity,transform',
        },
      );
    }, sectionRef);

    return () => ctx.revert();
  }, [
    dayError,
    daySavedNotice,
    prefersReducedMotion,
    reminderError,
    reminderSavedNotice,
    weekError,
    weekSavedNotice,
  ]);

  const handleSelectDayMode = (mode: DayGoalDraftMode) => {
    if (mode === 'new_words' && !newWordsSupported) return;
    setDayMode(mode);
    setDayError(null);
    setDaySavedNotice(null);
    if (mode === 'active_minutes' && (dayTarget < 1 || dayMode === 'new_words')) {
      setDayTarget(10);
    } else if (mode === 'new_words' && (dayTarget < 1 || dayMode === 'active_minutes')) {
      setDayTarget(5);
    }
  };

  const handleSaveDayGoal = async (event: React.FormEvent) => {
    event.preventDefault();
    if (dayBusy) return;
    setDayError(null);
    setDaySavedNotice(null);

    if (dayMode === 'none') {
      if (!hasActiveDayGoal || !dayGoal) {
        setDaySavedNotice('Mục tiêu ngày hiện đang tắt.');
        return;
      }
      setDayBusy(true);
      try {
        await onSaveGoal({
          periodKind: 'day',
          metric: dayGoal.metric,
          target: dayGoal.target,
          focus: null,
          repeatWeekly: false,
          action: 'cancel',
          expectedRevision: dayGoal.revision,
        });
        setDaySavedNotice('Đã tắt mục tiêu ngày.');
      } catch (err) {
        setDayError(
          err instanceof Error && err.message.trim()
            ? err.message
            : 'Chưa thể cập nhật mục tiêu ngày. Lựa chọn của bạn vẫn được giữ nguyên.',
        );
      } finally {
        setDayBusy(false);
      }
      return;
    }

    if (dayMode === 'new_words' && !newWordsSupported) {
      setDayError(
        'Chưa hỗ trợ cập nhật mục tiêu từ mới do chưa đủ lịch sử xác minh. Mục tiêu hiện tại vẫn được giữ nguyên; bạn có thể chủ động chuyển sang Phút học chủ động hoặc Không đặt.',
      );
      return;
    }

    const sanitizedTarget = Math.max(1, Math.floor(dayTarget));
    const metric: GoalMetric = dayMode;

    setDayBusy(true);
    try {
      await onSaveGoal({
        periodKind: 'day',
        metric,
        target: sanitizedTarget,
        focus: null,
        repeatWeekly: false,
        action: 'set',
        expectedRevision: dayGoal?.revision ?? 0,
      });
      setDaySavedNotice('Đã lưu mục tiêu ngày.');
    } catch (err) {
      setDayError(
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Không thể lưu mục tiêu ngày. Lựa chọn của bạn vẫn được giữ để bạn thử lại.',
      );
    } finally {
      setDayBusy(false);
    }
  };

  const handleSaveWeekGoal = async (event: React.FormEvent) => {
    event.preventDefault();
    if (weekBusy) return;
    setWeekError(null);
    setWeekSavedNotice(null);

    if (!weekEnabled) {
      setWeekError('Hãy bật mục tiêu tuần hoặc dùng nút hủy/tắt lặp bên dưới.');
      return;
    }

    const clampedDays = Math.min(7, Math.max(1, Math.floor(weekTargetDays)));
    const expectedRevision = nextWeekGoal?.revision ?? 0;
    const normalizedFocus: CanonicalFocus | null = weekFocus ? weekFocus : null;

    setWeekBusy(true);
    try {
      await onSaveGoal({
        periodKind: 'week',
        metric: 'learning_days',
        target: clampedDays,
        focus: normalizedFocus,
        repeatWeekly: weekRepeat,
        action: 'set',
        expectedRevision,
      });
      setWeekSavedNotice('Đã lưu kế hoạch mục tiêu tuần.');
    } catch (err) {
      setWeekError(
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Không thể lưu mục tiêu tuần. Lựa chọn của bạn vẫn được giữ nguyên.',
      );
    } finally {
      setWeekBusy(false);
    }
  };

  const handleStopRepeatWeek = async () => {
    if (!hasActiveWeekGoal || !weekGoal || weekBusy) return;
    setWeekBusy(true);
    setWeekError(null);
    setWeekSavedNotice(null);
    try {
      await onSaveGoal({
        periodKind: 'week',
        metric: 'learning_days',
        target: weekGoal.target,
        focus: weekGoal.focus,
        repeatWeekly: false,
        action: 'stop_repeat',
        expectedRevision: weekGoal.revision,
      });
      setWeekRepeat(false);
      setWeekSavedNotice('Đã tắt tự động lặp lại. Mục tiêu tuần hiện tại vẫn được giữ nguyên.');
    } catch (err) {
      setWeekError(
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Không thể tắt lặp lại lúc này. Vui lòng thử lại.',
      );
    } finally {
      setWeekBusy(false);
    }
  };

  const handleCancelCurrentWeek = async () => {
    if (!hasActiveWeekGoal || !weekGoal || weekBusy) return;
    setWeekBusy(true);
    setWeekError(null);
    setWeekSavedNotice(null);
    try {
      await onSaveGoal({
        periodKind: 'week',
        metric: 'learning_days',
        target: weekGoal.target,
        focus: weekGoal.focus,
        repeatWeekly: false,
        action: 'cancel',
        expectedRevision: weekGoal.revision,
      });
      setWeekSavedNotice('Đã hủy mục tiêu tuần hiện tại.');
    } catch (err) {
      setWeekError(
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Không thể hủy mục tiêu tuần lúc này. Vui lòng thử lại.',
      );
    } finally {
      setWeekBusy(false);
    }
  };

  const toggleReminderDay = (day: number) => {
    setReminderError(null);
    setReminderSavedNotice(null);
    setReminderDays((prev) =>
      prev.includes(day)
        ? prev.filter((d) => d !== day)
        : [...prev, day].sort((a, b) => a - b),
    );
  };

  const handleSaveReminder = async (event: React.FormEvent) => {
    event.preventDefault();
    if (reminderBusy) return;
    setReminderError(null);
    setReminderSavedNotice(null);

    if (reminderEnabled && reminderDays.length === 0) {
      setReminderError('Vui lòng chọn ít nhất một ngày trong tuần khi bật nhắc học.');
      return;
    }

    setReminderBusy(true);
    try {
      await onSaveReminder({
        enabled: reminderEnabled,
        days: reminderEnabled ? reminderDays : [],
        time: reminderEnabled ? (reminderTime || '20:00') : null,
        paused: reminderEnabled ? reminderPaused : false,
      });
      setReminderSavedNotice('Đã lưu cài đặt nhắc học.');
    } catch (err) {
      setReminderError(
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Không thể lưu lịch nhắc học. Lựa chọn của bạn vẫn được giữ để bạn thử lại.',
      );
    } finally {
      setReminderBusy(false);
    }
  };

  return (
    <section
      ref={sectionRef}
      aria-labelledby={sectionHeadingId}
      data-reduced-motion={prefersReducedMotion ? 'true' : 'false'}
      className="space-y-5 text-left"
    >
      <div className="space-y-1">
        <h2
          id={sectionHeadingId}
          className="text-lg sm:text-xl font-black tracking-tight text-ink"
        >
          Mục tiêu & Nhắc học tự nguyện
        </h2>
        <p className="text-sm text-ink-2">
          Mọi mục tiêu và lịch nhắc đều mặc định tắt — bạn có thể chọn nhịp học phù hợp với mình và thay đổi bất cứ lúc nào.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Daily Goal Form */}
        <form
          data-motion-reveal=""
          onSubmit={handleSaveDayGoal}
          aria-label="Cài đặt mục tiêu ngày"
          className="rounded-2xl border border-line bg-surface p-5 space-y-4 motion-safe:transition-[border-color,box-shadow] motion-safe:duration-200 motion-reduce:transition-none hover:border-accent/50"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5">
              <h3 className="text-base font-bold text-ink flex items-center gap-2">
                <Clock aria-hidden="true" className="w-4 h-4 text-accent-text" />
                <span>Mục tiêu ngày (tùy chọn)</span>
              </h3>
              <p className="text-xs text-ink-2">
                Chọn tối đa một chỉ tiêu: số phút học chủ động (gợi ý 10 phút) hoặc số từ mới hợp lệ lần đầu (gợi ý 5 từ).
              </p>
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-xs font-bold text-ink-2 mb-1.5">
              Loại mục tiêu ngày
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label
                className={`min-h-[44px] flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer motion-safe:transition-[background-color,border-color,color] motion-safe:duration-150 motion-reduce:transition-none focus-within:ring-2 focus-within:ring-accent/40 ${
                  dayMode === 'none'
                    ? 'border-accent bg-tint text-accent-text'
                    : 'border-line bg-surface text-ink-2 hover:bg-canvas'
                }`}
              >
                <input
                  type="radio"
                  name="dayGoalMode"
                  value="none"
                  checked={dayMode === 'none'}
                  onChange={() => handleSelectDayMode('none')}
                  className="accent-[#DB2777]"
                />
                <span>Không đặt</span>
              </label>

              <label
                className={`min-h-[44px] flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer motion-safe:transition-[background-color,border-color,color] motion-safe:duration-150 motion-reduce:transition-none focus-within:ring-2 focus-within:ring-accent/40 ${
                  dayMode === 'active_minutes'
                    ? 'border-accent bg-tint text-accent-text'
                    : 'border-line bg-surface text-ink-2 hover:bg-canvas'
                }`}
              >
                <input
                  type="radio"
                  name="dayGoalMode"
                  value="active_minutes"
                  checked={dayMode === 'active_minutes'}
                  onChange={() => handleSelectDayMode('active_minutes')}
                  className="accent-[#DB2777]"
                />
                <span>Phút học chủ động</span>
              </label>

              <label
                className={`min-h-[44px] flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold motion-safe:transition-[background-color,border-color,color] motion-safe:duration-150 motion-reduce:transition-none focus-within:ring-2 focus-within:ring-accent/40 ${
                  !newWordsSupported
                    ? dayMode === 'new_words'
                      ? 'border-no-text/30 bg-no-bg text-no-text cursor-not-allowed'
                      : 'border-line bg-canvas-2 text-ink-2 cursor-not-allowed'
                    : dayMode === 'new_words'
                      ? 'border-accent bg-tint text-accent-text cursor-pointer'
                      : 'border-line bg-surface text-ink-2 hover:bg-canvas cursor-pointer'
                }`}
              >
                <input
                  type="radio"
                  name="dayGoalMode"
                  value="new_words"
                  checked={dayMode === 'new_words'}
                  disabled={!newWordsSupported}
                  onChange={() => handleSelectDayMode('new_words')}
                  className="accent-[#DB2777]"
                />
                <span>Từ mới hợp lệ</span>
              </label>
            </div>
          </fieldset>

          {!newWordsSupported && (
            <div className="flex items-start gap-2 rounded-xl border border-line bg-canvas-2 p-3 text-xs text-ink-2">
              <Info aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0 text-ink-2" />
              <p>
                {hasExistingUnsupportedNewWordsGoal ? (
                  <>
                    <strong>Đang có mục tiêu từ mới (chưa xác định tiến độ)</strong> vì hệ thống chưa đủ lịch sử xác minh từ học lần đầu. Mục tiêu này không bị tự động hủy và tạm thời chưa thể cập nhật số từ — bạn có thể chủ động chuyển sang <strong>Phút học chủ động</strong> hoặc <strong>Không đặt</strong> nếu muốn thay đổi.
                  </>
                ) : (
                  <>
                    <strong>Chưa hỗ trợ</strong> mục tiêu từ mới vì hệ thống chưa đủ lịch sử xác minh từ học lần đầu. Không hiển thị tiến độ từ mới giả định.
                  </>
                )}
              </p>
            </div>
          )}

          {dayMode !== 'none' && (
            <div className="space-y-1.5">
              <label
                htmlFor={dayTargetInputId}
                className="block text-xs font-bold text-ink-2"
              >
                {dayMode === 'active_minutes'
                  ? 'Số phút mục tiêu mỗi ngày (gợi ý 10 phút)'
                  : 'Số từ mới mỗi ngày (gợi ý 5 từ)'}
              </label>
              <input
                id={dayTargetInputId}
                type="number"
                min={1}
                max={dayMode === 'active_minutes' ? 300 : 200}
                inputMode="numeric"
                value={dayTarget}
                disabled={dayMode === 'new_words' && !newWordsSupported}
                onChange={(e) => {
                  setDayTarget(Number(e.target.value));
                  setDayError(null);
                  setDaySavedNotice(null);
                }}
                className="w-full max-w-[180px] min-h-[44px] rounded-xl border border-line bg-surface px-3.5 py-2 text-base font-bold text-ink tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:border-line disabled:bg-canvas-2 disabled:text-ink-2 disabled:cursor-not-allowed"
              />
              <p className="text-xs text-ink-2">
                Đổi mục tiêu trong ngày sẽ tính lại từ đầu ngày hôm nay, không sửa hồi tố ngày cũ.
              </p>
            </div>
          )}

          {dayError && (
            <div role="alert" data-motion-status="" className="flex items-start gap-2 rounded-xl border border-rose-fg/30 bg-rose-bg p-3 text-xs text-rose-fg">
              <AlertTriangle aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{dayError}</span>
            </div>
          )}

          {daySavedNotice && (
            <div role="status" aria-live="polite" data-motion-status="" className="flex items-center gap-2 rounded-xl border border-ok-text/30 bg-ok-bg p-2.5 text-xs font-semibold text-ok-text">
              <CheckCircle2 aria-hidden="true" className="w-4 h-4 shrink-0" />
              <span>{daySavedNotice}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={dayBusy}
            aria-busy={dayBusy || undefined}
            className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-2.5 text-sm font-bold text-on-accent hover:bg-accent-hover disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
          >
            <span>{dayBusy ? 'Đang lưu...' : 'Lưu mục tiêu ngày'}</span>
          </button>
        </form>

        {/* 2. Weekly Goal Form */}
        <form
          data-motion-reveal=""
          onSubmit={handleSaveWeekGoal}
          aria-label="Cài đặt mục tiêu tuần"
          className="rounded-2xl border border-line bg-surface p-5 space-y-4 motion-safe:transition-[border-color,box-shadow] motion-safe:duration-200 motion-reduce:transition-none hover:border-accent/50"
        >
          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-ink flex items-center gap-2">
                <Target aria-hidden="true" className="w-4 h-4 text-accent-text" />
                <span>Mục tiêu tuần (1–7 ngày học)</span>
              </h3>
              {weekGoal?.status === 'orientation' && (
                <span className="inline-flex items-center rounded-full border border-sky-fg/30 bg-sky-bg px-2.5 py-0.5 text-xs font-semibold text-sky-fg">
                  Tuần làm quen
                </span>
              )}
            </div>
            <p className="text-xs text-ink-2">
              Thay đổi mục tiêu tuần áp dụng từ thứ Hai tới. Tuần thiết lập giữa kỳ là tuần làm quen và không cộng vào huy hiệu tuần.
            </p>
          </div>

          {nextWeekGoal && (
            <div className="rounded-xl border border-line bg-canvas-2 px-3 py-2 text-xs text-accent-text">
              Đã lên lịch tuần tới ({nextWeekGoal.startsOn}):{' '}
              <strong className="tabular-nums">{nextWeekGoal.target} ngày học</strong>
              {nextWeekGoal.focus ? ` · ${getFocusLabel(nextWeekGoal.focus)}` : ''}
              {nextWeekGoal.repeatWeekly ? ' · Lặp lại hàng tuần' : ''}
            </div>
          )}

          <label className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-canvas-2 px-4 py-3 min-h-[48px] transition hover:border-accent/40 cursor-pointer">
            <span className="text-xs sm:text-sm font-bold text-ink">
              Bật kế hoạch mục tiêu tuần (gợi ý 3 ngày)
            </span>
            <span className="relative inline-flex shrink-0 items-center">
              <input
                type="checkbox"
                role="switch"
                checked={weekEnabled}
                onChange={(e) => {
                  setWeekEnabled(e.target.checked);
                  setWeekError(null);
                  setWeekSavedNotice(null);
                }}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className="h-6 w-11 rounded-full border border-line bg-tint transition-colors duration-200 peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-surface shadow-xs transition-transform duration-200 peer-checked:translate-x-5"
              />
            </span>
          </label>

          {weekEnabled && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label
                  htmlFor={weekDaysInputId}
                  className="block text-xs font-bold text-ink-2"
                >
                  Số ngày học có ý nghĩa mỗi tuần (1–7)
                </label>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chọn số ngày học mỗi tuần">
                  {[1, 2, 3, 4, 5, 6, 7].map((days) => {
                    const active = weekTargetDays === days;
                    return (
                      <button
                        key={days}
                        id={days === weekTargetDays ? weekDaysInputId : undefined}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setWeekTargetDays(days);
                          setWeekError(null);
                          setWeekSavedNotice(null);
                        }}
                        className={`toeic-pressable min-h-[44px] min-w-[44px] rounded-xl border text-sm font-bold tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer ${
                          active
                            ? 'border-accent bg-accent text-on-accent'
                            : 'border-line bg-surface text-ink-2 hover:bg-tint'
                        }`}
                      >
                        {days}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={weekFocusSelectId}
                  className="block text-xs font-bold text-ink-2"
                >
                  Trọng tâm tuần (tùy chọn)
                </label>
                <select
                  id={weekFocusSelectId}
                  value={weekFocus}
                  onChange={(e) => {
                    setWeekFocus(toCanonicalFocus(e.target.value));
                    setWeekError(null);
                    setWeekSavedNotice(null);
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {FOCUS_PRESETS.map((preset) => (
                    <option key={preset.value || 'none'} value={preset.value}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={weekRepeat}
                  onChange={(e) => {
                    setWeekRepeat(e.target.checked);
                    setWeekError(null);
                    setWeekSavedNotice(null);
                  }}
                  className="h-4 w-4 accent-[#DB2777]"
                />
                <span>Tự động lặp lại vào các tuần tiếp theo</span>
              </label>
            </div>
          )}

          {weekError && (
            <div role="alert" data-motion-status="" className="flex items-start gap-2 rounded-xl border border-rose-fg/30 bg-rose-bg p-3 text-xs text-rose-fg">
              <AlertTriangle aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{weekError}</span>
            </div>
          )}

          {weekSavedNotice && (
            <div role="status" aria-live="polite" data-motion-status="" className="flex items-center gap-2 rounded-xl border border-ok-text/30 bg-ok-bg p-2.5 text-xs font-semibold text-ok-text">
              <CheckCircle2 aria-hidden="true" className="w-4 h-4 shrink-0" />
              <span>{weekSavedNotice}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            {weekEnabled && (
              <button
                type="submit"
                disabled={weekBusy}
                aria-busy={weekBusy || undefined}
                className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-2.5 text-sm font-bold text-on-accent hover:bg-accent-hover disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
              >
                <span>{weekBusy ? 'Đang lưu...' : 'Lưu mục tiêu tuần'}</span>
              </button>
            )}

            {hasActiveWeekGoal && weekGoal?.repeatWeekly && (
              <button
                type="button"
                onClick={handleStopRepeatWeek}
                disabled={weekBusy}
                aria-busy={weekBusy || undefined}
                className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-4 py-2.5 text-xs sm:text-sm font-semibold text-accent-text hover:bg-tint disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer"
              >
                <Repeat aria-hidden="true" className="w-4 h-4" />
                <span>Tắt lặp lại (giữ tuần này)</span>
              </button>
            )}

            {hasActiveWeekGoal && (
              <button
                type="button"
                onClick={handleCancelCurrentWeek}
                disabled={weekBusy}
                aria-busy={weekBusy || undefined}
                className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-1.5 rounded-2xl border border-rose-fg/30 bg-rose-bg px-4 py-2.5 text-xs sm:text-sm font-semibold text-rose-fg disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer"
              >
                <XCircle aria-hidden="true" className="w-4 h-4" />
                <span>Hủy mục tiêu tuần này</span>
              </button>
            )}
          </div>
        </form>
      </div>

      {/* 3. In-Website Learning Reminder (off by default, calm, honest limitations) */}
      <form
        data-motion-reveal=""
        onSubmit={handleSaveReminder}
        aria-label="Cài đặt nhắc học trong trang web"
        className="rounded-2xl border border-line bg-surface p-5 space-y-4 motion-safe:transition-[border-color,box-shadow] motion-safe:duration-200 motion-reduce:transition-none hover:border-accent/50"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="text-base font-bold text-ink flex items-center gap-2">
              <Bell aria-hidden="true" className="w-4 h-4 text-accent-text" />
              <span>Nhắc học nhẹ nhàng trong trang web</span>
            </h3>
            <p id={reminderHelpId} className="text-xs text-ink-2 leading-relaxed">
              Mặc định tắt. Khi bật, lời nhắc chỉ hiện trong trang web sau giờ bạn chọn khi bạn ghé lại trong ngày — không đảm bảo nhắc đúng phút khi đã đóng trang web, và tối đa 1 lần/ngày trên toàn tài khoản (tính chung với nhắc ôn SRS).
            </p>
          </div>

          <label className="inline-flex items-center gap-3 min-h-[44px] shrink-0 cursor-pointer">
            <span className={`text-xs sm:text-sm font-bold ${reminderEnabled ? 'text-accent-text' : 'text-ink-2'}`}>
              {reminderEnabled ? 'Đang bật' : 'Đang tắt'}
            </span>
            <span className="relative inline-flex shrink-0 items-center">
              <input
                type="checkbox"
                role="switch"
                aria-describedby={reminderHelpId}
                checked={reminderEnabled}
                onChange={(e) => {
                  setReminderEnabled(e.target.checked);
                  setReminderError(null);
                  setReminderSavedNotice(null);
                }}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className="h-6 w-11 rounded-full border border-line bg-tint transition-colors duration-200 peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-surface shadow-xs transition-transform duration-200 peer-checked:translate-x-5"
              />
            </span>
          </label>
        </div>

        {reminderEnabled && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <fieldset className="space-y-2">
              <legend className="text-xs font-bold text-ink-2 flex items-center gap-1.5">
                <CalendarDays aria-hidden="true" className="w-3.5 h-3.5 text-accent-text" />
                <span>Ngày nhắc trong tuần (giờ Việt Nam)</span>
              </legend>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAY_OPTIONS.map((item) => {
                  const selected = reminderDays.includes(item.day);
                  return (
                    <button
                      key={item.day}
                      type="button"
                      aria-pressed={selected}
                      aria-label={item.fullLabel}
                      onClick={() => toggleReminderDay(item.day)}
                      className={`toeic-pressable min-h-[44px] min-w-[44px] rounded-xl border text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer ${
                        selected
                          ? 'border-accent bg-accent text-on-accent'
                          : 'border-line bg-surface text-ink-2 hover:bg-tint'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <label
                  htmlFor={reminderTimeId}
                  className="block text-xs font-bold text-ink-2"
                >
                  Khung giờ nhắc (sau giờ này khi mở trang web)
                </label>
                <input
                  id={reminderTimeId}
                  type="time"
                  value={reminderTime}
                  onChange={(e) => {
                    setReminderTime(e.target.value);
                    setReminderError(null);
                    setReminderSavedNotice(null);
                  }}
                  className="min-h-[44px] rounded-xl border border-line bg-surface px-3.5 py-2 text-base font-bold text-ink tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                />
              </div>

              <label className="flex items-center gap-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={reminderPaused}
                  onChange={(e) => {
                    setReminderPaused(e.target.checked);
                    setReminderError(null);
                    setReminderSavedNotice(null);
                  }}
                  className="h-4 w-4 accent-[#DB2777]"
                />
                <span>Tạm dừng nhắc học (giữ nguyên ngày và giờ đã chọn)</span>
              </label>
            </div>
          </div>
        )}

        {reminderError && (
          <div role="alert" data-motion-status="" className="flex items-start gap-2 rounded-xl border border-rose-fg/30 bg-rose-bg p-3 text-xs text-rose-fg">
            <AlertTriangle aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{reminderError}</span>
          </div>
        )}

        {reminderSavedNotice && (
          <div role="status" aria-live="polite" data-motion-status="" className="flex items-center gap-2 rounded-xl border border-ok-text/30 bg-ok-bg p-2.5 text-xs font-semibold text-ok-text">
            <CheckCircle2 aria-hidden="true" className="w-4 h-4 shrink-0" />
            <span>{reminderSavedNotice}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={reminderBusy}
          aria-busy={reminderBusy || undefined}
          className="toeic-pressable min-h-[44px] scroll-my-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-2.5 text-sm font-bold text-on-accent hover:bg-accent-hover disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 cursor-pointer"
        >
          <span>{reminderBusy ? 'Đang lưu...' : 'Lưu cài đặt nhắc học'}</span>
        </button>
      </form>
    </section>
  );
}

export default GoalSettings;

"use client";

import { useEffect, useRef, useState } from "react";
import type { ToeicAttemptSession } from "../../attemptContracts";
import type { ToeicTestMode } from "../../types";
import { getRemainingToeicSeconds } from "../../timer";

export function formatToeicTime(seconds: number | null) {
  if (seconds === null) return "Không giới hạn";
  return `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
}

export function ToeicExamTimer({
  session,
  serverOffset,
  mode,
  onExpire,
}: {
  session: Pick<ToeicAttemptSession, "deadlineAt" | "remainingSeconds" | "status">;
  serverOffset: number;
  mode: ToeicTestMode;
  onExpire?: () => void;
}) {
  const { deadlineAt, remainingSeconds, status } = session;
  const isCountdown = Boolean(deadlineAt && status === "in_progress");
  const [tickState, setTickState] = useState<{
    deadlineAt: string | null;
    remaining: number | null;
  }>(() => ({
    deadlineAt,
    remaining: isCountdown
      ? getRemainingToeicSeconds({ deadlineAt }, Date.now(), serverOffset)
      : remainingSeconds,
  }));
  const expiredNotifiedRef = useRef(false);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    expiredNotifiedRef.current = false;
  }, [deadlineAt]);

  useEffect(() => {
    if (!deadlineAt || status !== "in_progress") return;

    const current = getRemainingToeicSeconds(
      { deadlineAt },
      Date.now(),
      serverOffset,
    );
    if (current === 0) {
      if (!expiredNotifiedRef.current) {
        expiredNotifiedRef.current = true;
        onExpireRef.current?.();
      }
      return;
    }

    const timer = window.setInterval(() => {
      const next = getRemainingToeicSeconds(
        { deadlineAt },
        Date.now(),
        serverOffset,
      );
      setTickState({ deadlineAt, remaining: next });
      if (next === 0) {
        window.clearInterval(timer);
        if (!expiredNotifiedRef.current) {
          expiredNotifiedRef.current = true;
          onExpireRef.current?.();
        }
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [deadlineAt, serverOffset, status]);

  const displayedRemaining = isCountdown
    ? tickState.deadlineAt === deadlineAt
      ? tickState.remaining
      : remainingSeconds
    : remainingSeconds;

  return (
    <div
      className={`rounded-xl px-3 py-2 text-sm font-black tabular-nums ${
        displayedRemaining !== null && displayedRemaining < 300
          ? "bg-[#FFF1F2] text-[#E11D48]"
          : mode === "exam"
            ? "bg-white text-[#1E3A5F]"
            : "bg-[#FFF8FA] text-[#9D174D]"
      }`}
      aria-label={
        displayedRemaining === null
          ? "Không giới hạn thời gian"
          : `Còn ${formatToeicTime(displayedRemaining)}`
      }
    >
      {formatToeicTime(displayedRemaining)}
    </div>
  );
}

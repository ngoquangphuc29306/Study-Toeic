import { useCallback, useEffect, useRef, useState } from 'react';
import { useLearningRollout } from '@/features/gamification/components/LearningRollout';
import { flushSynonymReceipts, saveSynonymReceipt } from '../services/synonymReceiptService';
import type { SynonymPracticeMode, SynonymPracticeResult, SynonymSessionAnswer } from '../types';

interface UseSynonymPracticeSessionOptions {
  enableGamification?: boolean;
  ownerId?: string;
  mode: SynonymPracticeMode;
  totalQuestions: number;
  onComplete: (result: SynonymPracticeResult) => void;
}

export function useSynonymPracticeSession({ mode, totalQuestions, onComplete, ownerId, enableGamification: requestedGamification }: UseSynonymPracticeSessionOptions) {
  const rollout = useLearningRollout(ownerId);
  const enableGamification = requestedGamification ?? rollout.enabled;
  const opportunities = useRef(new Map<string, string>());
  useEffect(() => {
    if (!enableGamification) return;
    const flush = () => { if (ownerId) void flushSynonymReceipts(ownerId).catch(() => undefined); };
    flush();
    window.addEventListener('online', flush);
    return () => window.removeEventListener('online', flush);
  }, [ownerId, enableGamification]);
  const [startedAt] = useState(() => Date.now());
  const scoreRef = useRef(0);
  const streakRef = useRef(0);
  const bestStreakRef = useRef(0);
  const answersRef = useRef<SynonymSessionAnswer[]>([]);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [answers, setAnswers] = useState<SynonymSessionAnswer[]>([]);

  const recordAnswer = useCallback((answer: SynonymSessionAnswer) => {
    let key = opportunities.current.get(answer.vocabularyId);
    if (!key) { key = crypto.randomUUID(); opportunities.current.set(answer.vocabularyId, key); }
    if (enableGamification && ownerId) void saveSynonymReceipt(ownerId, mode, answer, key).catch(() => undefined);
    answersRef.current = [...answersRef.current, answer];
    setAnswers(answersRef.current);
    if (answer.isCorrect) {
      scoreRef.current += 1;
      streakRef.current += 1;
      bestStreakRef.current = Math.max(bestStreakRef.current, streakRef.current);
      setScore(scoreRef.current);
      setBestStreak(bestStreakRef.current);
    } else {
      streakRef.current = 0;
    }
  }, [mode, ownerId, enableGamification]);

  const next = useCallback(() => {
    if (questionIndex + 1 < totalQuestions) {
      setQuestionIndex((current) => current + 1);
      return;
    }

    const elapsedSeconds = Math.max(0, Math.round((Date.now() - startedAt) / 1000));
    onComplete({
      mode,
      totalQuestions,
      correctAnswers: scoreRef.current,
      scorePercentage: totalQuestions ? Math.round((scoreRef.current / totalQuestions) * 100) : 0,
      elapsedSeconds,
      bestStreak: bestStreakRef.current,
      answers: answersRef.current,
      ...(enableGamification && ownerId ? { activityOwnerId: ownerId, activityKeys: [...opportunities.current.values()] } : {}),
    });
  }, [mode, onComplete, questionIndex, startedAt, totalQuestions, enableGamification, ownerId]);

  const finish = useCallback(() => {
    const elapsedSeconds = Math.max(0, Math.round((Date.now() - startedAt) / 1000));
    onComplete({
      mode,
      totalQuestions,
      correctAnswers: scoreRef.current,
      scorePercentage: totalQuestions ? Math.round((scoreRef.current / totalQuestions) * 100) : 0,
      elapsedSeconds,
      bestStreak: bestStreakRef.current,
      answers: answersRef.current,
      ...(enableGamification && ownerId ? { activityOwnerId: ownerId, activityKeys: [...opportunities.current.values()] } : {}),
    });
  }, [mode, onComplete, startedAt, totalQuestions, enableGamification, ownerId]);

  return {
    questionIndex,
    score,
    bestStreak,
    answers,
    recordAnswer,
    next,
    finish,
    progress: totalQuestions ? ((questionIndex + 1) / totalQuestions) * 100 : 0,
  };
}

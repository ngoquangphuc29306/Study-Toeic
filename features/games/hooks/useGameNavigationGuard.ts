'use client';
import { createContext, useContext, useEffect, type MutableRefObject } from 'react';

export type GameLeave = (() => Promise<void>) | null;
export const GameNavigationGuard = createContext<MutableRefObject<GameLeave> | null>(null);

export function useGameNavigationGuard(leave: GameLeave) {
  const guardRef = useContext(GameNavigationGuard);
  useEffect(() => {
    if (!guardRef) return;
    guardRef.current = leave;
    return () => { if (guardRef.current === leave) guardRef.current = null; };
  }, [guardRef, leave]);
}

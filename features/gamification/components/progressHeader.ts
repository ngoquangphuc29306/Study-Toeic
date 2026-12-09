'use client';
import { createContext, useContext } from 'react';
export type ProgressHeaderSummary = { currentStreak: number | null; freezeCount: number | null };
export const ProgressHeader = createContext<{ userId: string; update(summary: ProgressHeaderSummary): void } | null>(null);
export const useProgressHeader = () => useContext(ProgressHeader);

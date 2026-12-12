'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar, type NavbarTab } from '@/components/Navbar';
import { getDashboardMetrics } from '@/services/dashboardService';
import { KnowledgeProvider } from './KnowledgeProvider';
export function KnowledgeChrome({userId,children}:{userId:string;children:ReactNode}){
 const router=useRouter();const [metrics,setMetrics]=useState<{studyStreak:number;streakFreezeCount:number}|null>(null);
 useEffect(()=>{let active=true;void getDashboardMetrics().then(m=>{if(active)setMetrics({studyStreak:m.studyStreak,streakFreezeCount:m.streakFreezeCount??0});}).catch(()=>undefined);return()=>{active=false;};},[]);
 const navigate=(tab:NavbarTab)=>router.push(tab==='games'?'/app/games':tab==='dashboard'?'/app':`/app?tab=${tab}`);
 return <KnowledgeProvider key={userId} ownerId={userId}><Navbar activeTab="knowledge" setActiveTab={navigate} onNavigate={href=>router.push(href)} localProgressUserId={userId} currentStreak={metrics?.studyStreak??null} streakFreezeCount={metrics?.streakFreezeCount??null} trackForegroundTime={false}><main className="min-h-screen min-w-0 bg-canvas pb-20 text-ink lg:pb-6">{children}</main></Navbar></KnowledgeProvider>;
}

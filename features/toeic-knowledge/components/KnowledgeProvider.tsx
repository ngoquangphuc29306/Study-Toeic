'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { useKnowledgeState } from '../hooks/useKnowledgeState';
export type KnowledgeStateContext=ReturnType<typeof useKnowledgeState>;
export const KnowledgeContext=createContext<KnowledgeStateContext|null>(null);
export function useKnowledge(){const context=useContext(KnowledgeContext);if(!context)throw new Error('Missing knowledge provider');return context;}
export function KnowledgeProvider({ownerId,children}:{ownerId:string;children:ReactNode}){
 const [expired,setExpired]=useState(false);
 useEffect(()=>{
  let active=true;const auth=createClient().auth;
  const {data}=auth.onAuthStateChange((event:AuthChangeEvent,session:Session|null)=>{if(active&&(event==='SIGNED_OUT'||(session&&session.user.id!==ownerId)))setExpired(true);});
  void auth.getUser().then(({data}:{data:{user:User|null}})=>{if(active&&data.user&&data.user.id!==ownerId)setExpired(true);}).catch(()=>{/* Keep server-authorized content readable during a transient network failure. */});
  return()=>{active=false;data.subscription.unsubscribe();};
 },[ownerId]);
 if(expired)return <p role="status" className="p-8 text-ink">Tài khoản đã thay đổi. <a href="/login?next=%2Fapp%2Fknowledge" className="text-accent-text underline">Đăng nhập lại</a> để tiếp tục.</p>;
 return <StateProvider key={ownerId} ownerId={ownerId}>{children}</StateProvider>;
}
function StateProvider({ownerId,children}:{ownerId:string;children:ReactNode}){const state=useKnowledgeState(ownerId);return <KnowledgeContext.Provider value={state}>{children}</KnowledgeContext.Provider>;}

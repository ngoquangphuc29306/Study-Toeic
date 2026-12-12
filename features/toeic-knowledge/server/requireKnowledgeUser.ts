import 'server-only';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
export async function requireKnowledgeUser() {
  const client=await createClient();const {data,error}=await client.auth.getUser();
  if(error || !data.user)redirect('/login?next=%2Fapp%2Fknowledge');
  return {id:data.user.id};
}

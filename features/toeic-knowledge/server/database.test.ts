import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
it('enforces SQL ownership, independent fields, manual read and position CAS',async()=>{
 const db=new PGlite();
 try {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid primary key); CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE SQL STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$; GRANT USAGE ON SCHEMA auth TO authenticated; GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated; INSERT INTO auth.users VALUES ('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');`);
  await db.exec(await readFile('supabase/migrations/20261212010000_toeic_knowledge_user_state.sql','utf8'));
  await db.exec(`SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);`);
  const patch=async(action:string,value:boolean|null=null,section:string|null=null,version:number|null=null)=> (await db.query<{result:{status:string;state:Record<string,unknown>}}>('SELECT public.patch_toeic_knowledge_state($1,$2,$3,$4,$5,$6) AS result',['article-one',action,value,1,section,version])).rows[0].result;
  expect((await patch('favorite',true)).state.is_favorite).toBe(true);
  expect((await patch('position',null,'section-one',0)).status).toBe('ok');
  expect((await patch('position',null,'stale',0)).status).toBe('conflict');
  const read=await patch('read',true);expect(read.state.read_at).not.toBeNull();expect(read.state.is_favorite).toBe(true);expect(read.state.section_id).toBe('section-one');
  expect((await patch('read',false)).state.read_at).toBeNull();
  const competing=await Promise.all(Array.from({length:8},(_,i)=>patch('position',null,'section-'+i,1)));
  expect(competing.filter(result=>result.status==='ok')).toHaveLength(1);
  expect(competing.filter(result=>result.status==='conflict')).toHaveLength(7);
  await db.exec('BEGIN');await patch('favorite',false);await db.exec('ROLLBACK');
  expect((await db.query<{is_favorite:boolean}>('SELECT is_favorite FROM public.toeic_knowledge_user_state')).rows[0].is_favorite).toBe(true);
  await db.exec(`SELECT set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',false);`);
  expect((await db.query('SELECT * FROM public.toeic_knowledge_user_state')).rows).toHaveLength(0);
  await expect(db.exec(`INSERT INTO public.toeic_knowledge_user_state(user_id,article_id) VALUES('11111111-1111-4111-8111-111111111111','injected')`)).rejects.toThrow();
  await db.exec('RESET ROLE; SET ROLE anon');
  await expect(db.exec('SELECT * FROM public.toeic_knowledge_user_state')).rejects.toThrow();
 } finally {await db.close();}
},20000);

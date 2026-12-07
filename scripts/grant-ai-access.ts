import { createClient } from '@supabase/supabase-js';

// Run with:
//   node --env-file=.env.local --experimental-strip-types scripts/grant-ai-access.ts <email|uuid> [true|false]
// Grants (default) or revokes (pass "false") app_metadata.ai_access for one user.
// Must be run locally/server-side with SUPABASE_SERVICE_ROLE_KEY — never from the browser.

const identifier = process.argv[2];
const grantArg = process.argv[3];
if (!identifier || (grantArg !== undefined && grantArg !== 'true' && grantArg !== 'false'))
  throw new Error('Usage: scripts/grant-ai-access.ts <email|uuid> [true|false]');
const grant = grantArg !== 'false';

const client = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

async function resolveUserId(value: string): Promise<string> {
  if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)) return value;
  const email = value.trim().toLowerCase();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await client.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(`Cannot list users: ${error.message}`);
    const match = data.users.find((u) => u.email?.toLowerCase() === email);
    if (match) return match.id;
    if (data.users.length < 200) break;
  }
  throw new Error(`No user found with email ${value}`);
}

const userId = await resolveUserId(identifier);
const { data, error } = await client.auth.admin.updateUserById(userId, {
  app_metadata: { ai_access: grant },
});
if (error) throw new Error(`Update failed: ${error.message}`);

console.log(JSON.stringify({
  userId,
  email: data.user.email,
  ai_access: data.user.app_metadata?.ai_access ?? false,
}));

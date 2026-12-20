// Public browser configuration. This key is designed for client-side use; database access is restricted by RLS.
window.SONORA_SUPABASE_URL = 'https://dsadfyebhglnaqpxxmxu.supabase.co';
window.SONORA_SUPABASE_KEY = 'sb_publishable_4ArW6ENo7ew8Oocaiwx1Nw_aOh4VUhP';
window.sonoraSupabase = window.supabase.createClient(
  window.SONORA_SUPABASE_URL,
  window.SONORA_SUPABASE_KEY,
  { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
);

import { createClient } from '@supabase/supabase-js';

// 只在伺服器（app/api/*）使用。自動修正常見貼錯：結尾斜線、/rest/v1
export function admin() {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SERVICE_KEY || '').trim();
  if (!url || !key) throw new Error('missing SUPABASE_URL or SUPABASE_SERVICE_KEY');
  return createClient(url, key, { auth: { persistSession: false } });
}

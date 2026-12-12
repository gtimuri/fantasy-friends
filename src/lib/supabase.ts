import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Один общий браузерный клиент на всё приложение.
// Несколько createClient() с одним storage-ключом конфликтуют при обновлении
// токена (отсюда 401 после возврата в приложение на телефоне).
const globalForSupabase = globalThis as unknown as { __supabase?: SupabaseClient };

export const supabase: SupabaseClient =
  globalForSupabase.__supabase ??
  createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );

globalForSupabase.__supabase = supabase;

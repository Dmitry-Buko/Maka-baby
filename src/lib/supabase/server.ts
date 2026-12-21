import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function getSupabaseUrl(): string | undefined {
  return process.env.NEXT_PUBLIC_SUPABASE_URL;
}

function getSupabasePublicKey(): string | undefined {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

/**
 * Серверный клиент Supabase с service_role ключом (для Cron-диспетчера и фоновых задач).
 */
export function getSupabaseAdminClient(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Серверный клиент Supabase от имени авторизованного пользователя (соблюдает RLS).
 */
export function getSupabaseUserClient(accessToken: string): SupabaseClient | null {
  const url = getSupabaseUrl();
  const publicKey = getSupabasePublicKey();
  if (!url || !publicKey || !accessToken) return null;

  return createClient(url, publicKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Проверяет авторизацию для защищённых API-маршрутов:
 * принимает либо `CRON_SECRET`, либо валидный JWT пользователя Supabase.
 */
export async function isApiRequestAuthorized(request: Request): Promise<boolean> {
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) return false;

  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && token === cronSecret) {
    return true;
  }

  const userClient = getSupabaseUserClient(token);
  if (!userClient) return false;

  const { data, error } = await userClient.auth.getUser();
  return !error && Boolean(data.user);
}

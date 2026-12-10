import { createBrowserClient } from "@supabase/ssr";
import { getSupabasePublicKey } from "@/lib/supabase/config";

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = getSupabasePublicKey();
  if (!url || !key) throw new Error("Supabase URL/public key is missing.");
  return createBrowserClient(url, key, {
    cookieOptions: { secure: process.env.NODE_ENV === "production" },
  });
}

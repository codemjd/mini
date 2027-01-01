import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

// This is a public browser key. RLS, not key secrecy, protects user data.
const DEFAULT_SUPABASE_URL = "https://vqkkwptbvzlgxbwvtscz.supabase.co";
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_mZAWJnvL7eN8LAcbBR-U8g_67fajpNn";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || DEFAULT_SUPABASE_URL;
const supabasePublishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() || DEFAULT_SUPABASE_PUBLISHABLE_KEY;

export const supabase = createClient<Database>(supabaseUrl, supabasePublishableKey, {
  auth: {
    flowType: "pkce",
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

export const isSupabaseConfigured = true;

import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

export type SafeLensAsset = {
  id: string;
  name: string;
  type: "Video" | "Audio" | "Document" | "Image";
  size: string;
  updated: string;
  status: "Ready" | "Processing" | "Review";
  findings: number;
  owner: string;
  description: string;
  storage_path?: string;
  extracted_text?: string | null;
};

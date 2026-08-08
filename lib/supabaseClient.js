import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  // Geen throw hier: de app moet nog kunnen renderen (met duidelijke foutmeldingen bij
  // opslaan/laden) zodat je niet met een volledig kapotte pagina zit als de env vars
  // nog niet gezet zijn.
  console.warn(
    "Supabase env vars ontbreken. Kopieer .env.local.example naar .env.local en vul NEXT_PUBLIC_SUPABASE_URL en NEXT_PUBLIC_SUPABASE_ANON_KEY in."
  );
}

export const supabase = createClient(supabaseUrl || "https://placeholder.supabase.co", supabaseAnonKey || "placeholder");

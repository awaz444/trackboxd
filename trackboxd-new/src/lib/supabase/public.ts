import { createClient as createSupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const createServiceClient = () =>
  createSupabaseClient(supabaseUrl!, supabaseKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

// Cookie-free reads must still enforce anonymous visibility policies.
export const createPublicClient=()=>createSupabaseClient(supabaseUrl!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{
 auth:{persistSession:false,autoRefreshToken:false},
 global:{fetch:(url,init)=>fetch(url,{...init,cache:"no-store"})}
})

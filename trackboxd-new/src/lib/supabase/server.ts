
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const createClient = (cookieStore: ReturnType<typeof cookies>,key=supabaseKey) => {
  return createServerClient(
    supabaseUrl!,
    key!,
    {
      cookies: {
        async getAll() {
          const cookieValues = await cookieStore
          return cookieValues.getAll()
        },
        async setAll(cookiesToSet) {
          try {
            const cookieValues = await cookieStore
            cookiesToSet.forEach(({ name, value, options }) => cookieValues.set(name, value, options))
          } catch {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing
            // user sessions.
          }
        },
      },
    },
  );
};

export const createReader=(store:ReturnType<typeof cookies>)=>createClient(store,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)

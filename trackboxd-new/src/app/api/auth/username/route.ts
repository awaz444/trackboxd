import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createReader } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/public";

// Resolve the login identifier only on the server. Supabase sets the
// session cookies after password verification. No lookup result is returned.
export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return new Response(null, { status: 415 });
  const body = await request.json().catch(() => null);
  const denied = () => new NextResponse(null, { status: 401 });
  if (
    typeof body?.name !== "string" ||
    !body.name.trim() ||
    typeof body.password !== "string" ||
    !body.password
  )
    return denied();

  const { data } = await createServiceClient()
    .from("users")
    .select("email")
    .eq("name", body.name.trim())
    .maybeSingle();
  if (!data?.email) return denied();

  const { error } = await createReader(cookies()).auth.signInWithPassword({
    email: data.email,
    password: body.password,
  });
  if (error) return denied();
  return new NextResponse(null, { status: 204 });
}

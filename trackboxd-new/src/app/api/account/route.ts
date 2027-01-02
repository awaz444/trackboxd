import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createReader } from "@/lib/supabase/server";
import { createPublicClient, createServiceClient } from "@/lib/supabase/public";

function fail(message: string, status = 400) {
  return NextResponse.json({ message }, { status });
}

async function removeAccount(id: string) {
  const admin = createServiceClient();
  while (true) {
    const { data, error } = await admin
      .rpc("account_uploads", {
        account_id: id,
      })
      .limit(100);
    if (error || !Array.isArray(data)) {
      return fail("Could not check your uploads. Please contact support.", 503);
    }
    if (!data.length) break;
    for (const bucket of Array.from(
      new Set<string>(data.map((row) => row.bucket)),
    )) {
      const paths = data
        .filter((row) => row.bucket === bucket)
        .map((row) => row.path);
      const result = await admin.storage.from(bucket).remove(paths);
      if (result.error || result.data?.length !== paths.length)
        return fail("Could not remove all uploads. Please try again.", 503);
    }
  }
  const result = await admin.auth.admin.deleteUser(id);
  if (result.error)
    return fail(
      "Could not delete your account. Some uploads may have been removed. Please contact support.",
      503,
    );
  return NextResponse.json({ ok: true });
}

export async function POST(request: Request) {
  if (
    request.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("Invalid request.", 403);
  const body = await request.json().catch(() => null);
  if (
    !["password", "delete"].includes(body?.action) ||
    typeof body.currentPassword !== "string" ||
    !body.currentPassword ||
    (body.action === "delete" && body.confirmation !== "DELETE")
  )
    return fail("Check your confirmation and password.");
  if (
    body.action === "password" &&
    (typeof body.newPassword !== "string" ||
      body.newPassword.length < 8 ||
      body.newPassword === body.currentPassword)
  )
    return fail("Choose a different password with at least 8 characters.");

  const {
    data: { user },
  } = await createReader(cookies()).auth.getUser();
  if (!user?.email) return fail("Please sign in again.", 401);

  if (user.id !== body.accountId)
    return fail("Your signed-in account changed. Reload settings.", 409);

  // Verify the password without replacing the browser session. The only
  // possible target is the authenticated user, even if the email changed.
  const verifier = createPublicClient();
  const { data, error } = await verifier.auth.signInWithPassword({
    email: user.email,
    password: body.currentPassword,
  });
  if (error?.status === 429)
    return fail("Too many attempts. Try again later.", 429);
  if (error || data.user?.id !== user.id)
    return fail("Could not verify your current password.", 403);
  try {
    if (body.action === "delete") return await removeAccount(user.id);
    const result = await verifier.auth.updateUser({
      password: body.newPassword,
    });
    if (result.error)
      return fail("Could not update your password. Try a stronger password.");
    return NextResponse.json({ ok: true });
  } finally {
    await verifier.auth.signOut({ scope: "local" }).catch(() => {});
  }
}

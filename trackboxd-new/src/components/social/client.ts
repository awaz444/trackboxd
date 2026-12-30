export async function social<T = boolean>(
  op: string,
  params: Record<string, unknown> = {},
): Promise<T> {
  const res = await fetch("/api/social", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...params, op }),
    cache: "no-store",
  });
  if (!res.ok)
    throw new Error(
      res.status === 401
        ? "Sign in to continue."
        : (await res.json().catch(() => null))?.error || "Action unavailable",
    );
  return res.json();
}

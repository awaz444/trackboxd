import { GET as notifications } from "../route";
export async function GET() {
  const result = await notifications();
  if (!result.ok) return result;
  const rows: { is_read: boolean }[] = await result.json();
  return Response.json(
    { count: rows.filter((r) => !r.is_read).length },
    { headers: { "Cache-Control": "private,no-store" } },
  );
}

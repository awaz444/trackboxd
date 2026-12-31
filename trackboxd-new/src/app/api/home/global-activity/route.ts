import { NextResponse } from "next/server";
import { getGlobalActivity } from "@/lib/global-activity";

export const dynamic = "force-dynamic";


export async function GET() {
  const data = await getGlobalActivity();
  return NextResponse.json(data);
}

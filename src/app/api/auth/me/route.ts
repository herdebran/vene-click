import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";
export async function GET() {
  await ensureSeed();
  const u = await getSessionUser();
  if (!u) return NextResponse.json({ user: null });
  return NextResponse.json({ user: u });
}

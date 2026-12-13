import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { checkPromo } from "@/lib/promo";
import { hashIp } from "@/lib/documents";

export const runtime = "nodejs";

// Bron formasida "Qo'llash" bosilganda kodni tekshiradi. Kodlarni taxmin qilib ko'rishni sekinlatish uchun
// bitta IP'dan daqiqasiga 10 tagacha tekshiruv (Setting jadvalida emas, xotirada: bitta server nusxasi uchun yetarli).
const hits = new Map<string, number[]>();

export async function POST(req: Request) {
  const ip = hashIp(req);
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (list.length >= 10) return NextResponse.json({ error: "rate" }, { status: 429 });
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();

  let body: { code?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid" }, { status: 400 }); }
  const r = await checkPromo(body.code, prisma);
  if ("error" in r) return NextResponse.json(r, { status: 404 });
  return NextResponse.json(r);
}

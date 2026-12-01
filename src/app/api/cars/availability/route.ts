import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { BLOCKING_STATUSES } from "@/lib/busy";

export const dynamic = "force-dynamic";

// Tanlangan oraliqda band bo'lgan mashinalar (katalogdagi "sana bo'yicha bo'sh" filtri uchun). Shaxsiy ma'lumot yo'q.
// Sanasiz so'rov: hozir band mashinalar va qachongacha band ekani ({until: {slug: ISO}}), "5-dekabrgacha band" yozuvi uchun.
export async function GET(req: Request) {
  const u = new URL(req.url);
  if (!u.searchParams.has("start") && !u.searchParams.has("end")) return busyNow();
  const start = new Date(u.searchParams.get("start") ?? "");
  const end = new Date(u.searchParams.get("end") ?? "");
  if (isNaN(+start) || isNaN(+end) || end <= start || +end - +start > 90 * 86_400_000) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const rows = await prisma.booking.findMany({
    where: { status: { in: [...BLOCKING_STATUSES] }, startAt: { lt: end }, endAt: { gt: start } },
    select: { car: { select: { slug: true } } },
    distinct: ["carId"],
  });
  return NextResponse.json({ busy: rows.map((r) => r.car.slug) }, { headers: { "Cache-Control": "no-store" } });
}

/** Ketma-ket bronlar (orasida 3 soatdan kam bo'shliq) bitta band davr hisoblanadi. */
const GAP_MS = 3 * 3600_000;

async function busyNow() {
  const now = new Date();
  const rows = await prisma.booking.findMany({
    where: { status: { in: [...BLOCKING_STATUSES] }, endAt: { gt: now }, startAt: { lt: new Date(+now + 120 * 86_400_000) } },
    select: { startAt: true, endAt: true, car: { select: { slug: true } } },
    orderBy: { startAt: "asc" },
  });
  const bySlug = new Map<string, { startAt: Date; endAt: Date }[]>();
  for (const r of rows) {
    const list = bySlug.get(r.car.slug) ?? [];
    list.push(r);
    bySlug.set(r.car.slug, list);
  }
  const until: Record<string, string> = {};
  for (const [slug, list] of bySlug) {
    let end: Date | null = null;
    for (const r of list) {
      if (end === null) {
        if (r.startAt > now) break; // hozir band emas
        end = r.endAt;
      } else if (+r.startAt - +end < GAP_MS) {
        if (r.endAt > end) end = r.endAt;
      } else break;
    }
    if (end) until[slug] = end.toISOString();
  }
  return NextResponse.json({ until }, { headers: { "Cache-Control": "no-store" } });
}

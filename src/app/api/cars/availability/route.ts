import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { BLOCKING_STATUSES } from "@/lib/busy";

export const dynamic = "force-dynamic";

// Tanlangan oraliqda band bo'lgan mashinalar (katalogdagi "sana bo'yicha bo'sh" filtri uchun). Shaxsiy ma'lumot yo'q.
export async function GET(req: Request) {
  const u = new URL(req.url);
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

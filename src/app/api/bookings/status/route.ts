import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isBookingKey, keyMatches } from "@/lib/bookingKey";

export const runtime = "nodejs";

// Ilovadagi "Mening bronlarim": mijoz telefonida saqlangan {code, key} juftliklari bo'yicha bron holatini qaytaradi.
// Kalitsiz yoki noto'g'ri kalit bilan hech narsa qaytmaydi. Javobda shaxsiy ma'lumot (ism, telefon, manzil) yo'q:
// ular mijozning o'z telefonida bor.
const CODE_RE = /^BR-\d{6}$/;
const MAX_ITEMS = 30;

export async function POST(req: Request) {
  let body: { items?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid" }, { status: 400 }); }
  const items = (Array.isArray(body.items) ? body.items : [])
    .filter((x): x is { code: string; key: string } => !!x && typeof x === "object" && CODE_RE.test(String((x as { code?: unknown }).code)) && isBookingKey((x as { key?: unknown }).key))
    .slice(0, MAX_ITEMS);
  if (!items.length) return NextResponse.json({ bookings: [] });

  const rows = await prisma.booking.findMany({
    where: { code: { in: items.map((x) => x.code) } },
    select: {
      code: true, accessKey: true, status: true, startAt: true, endAt: true, days: true, totalPrice: true, pickupType: true, createdAt: true,
      car: { select: { slug: true, brand: true, model: true, images: true } },
    },
  });
  const keys = new Map(items.map((x) => [x.code, x.key]));
  const bookings = rows
    .filter((r) => keyMatches(r.accessKey, keys.get(r.code)))
    .map(({ accessKey: _k, car, ...r }) => ({ ...r, car: { slug: car.slug, brand: car.brand, model: car.model, image: car.images[0] ?? null } }));
  return NextResponse.json({ bookings }, { headers: { "Cache-Control": "no-store" } });
}

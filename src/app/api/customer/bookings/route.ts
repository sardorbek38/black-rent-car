import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { customerFromHeaders } from "@/lib/customer";

export const runtime = "nodejs";

// Akkauntdagi bronlar (har qanday qurilmadan). Faqat telefon raqami SMS bilan tasdiqlangan akkauntga.
// Har bronning maxfiy kaliti ham qaytadi: ilova uni "Mening bronlarim" va kvitansiya uchun saqlaydi.
export async function GET(req: Request) {
  const c = await customerFromHeaders(req);
  if (!c) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!c.phoneVerified) return NextResponse.json({ bookings: [] }, { headers: { "Cache-Control": "no-store" } });

  const rows = await prisma.booking.findMany({
    where: { customerId: c.id },
    orderBy: { createdAt: "desc" },
    take: 30,
    select: {
      id: true, code: true, accessKey: true, status: true, startAt: true, endAt: true, days: true, totalPrice: true,
      pickupType: true, address: true, createdAt: true,
      car: { select: { slug: true, brand: true, model: true, images: true } },
    },
  });
  // Kalitsiz eski bronlarga kalit beramiz (akkaunt egasi tasdiqlangan)
  for (const r of rows) {
    if (!r.accessKey) {
      r.accessKey = randomBytes(16).toString("hex");
      await prisma.booking.update({ where: { id: r.id }, data: { accessKey: r.accessKey } });
    }
  }
  const bookings = rows.map((r) => ({
    code: r.code, key: r.accessKey, status: r.status, startAt: r.startAt, endAt: r.endAt, days: r.days, totalPrice: r.totalPrice,
    pickupType: r.pickupType, address: r.address ?? "", createdAt: r.createdAt,
    car: { slug: r.car.slug, brand: r.car.brand, model: r.car.model, image: r.car.images[0] ?? null },
  }));
  return NextResponse.json({ bookings }, { headers: { "Cache-Control": "no-store" } });
}

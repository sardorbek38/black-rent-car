import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { buildXlsx, type Cell } from "@/lib/xlsx";
import { DAY_MS, addMonths, isYm, monthName, monthStart, tkDate } from "@/lib/tashkent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATUS = { NEW: "Yangi", CONFIRMED: "Tasdiqlangan", ACTIVE: "Ijarada", DONE: "Yakunlangan", CANCELLED: "Bekor qilingan" } as const;
const PAID = new Set(["CONFIRMED", "ACTIVE", "DONE"]);
const dt = (d: Date) => new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Tashkent" }).format(d);

// Oy bo'yicha Excel fayl: 1-varaq barcha bronlar (shu oyda boshlangan), 2-varaq mashinalar bo'yicha daromad.
export async function GET(req: Request) {
  if (!(await verifyToken((await cookies()).get(ADMIN_COOKIE)?.value))) return new NextResponse("Unauthorized", { status: 401 });
  const m = new URL(req.url).searchParams.get("m");
  const ym = isYm(m) ? m : tkDate().slice(0, 7);
  const mStart = monthStart(ym);
  const mEnd = monthStart(addMonths(ym, 1));
  const daysInMonth = Math.round((mEnd.getTime() - mStart.getTime()) / DAY_MS);

  const [bookings, cars] = await Promise.all([
    prisma.booking.findMany({ where: { startAt: { gte: mStart, lt: mEnd } }, include: { car: { select: { brand: true, model: true } } }, orderBy: { startAt: "asc" } }),
    prisma.car.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true, brand: true, model: true } }),
  ]);

  const rows: Cell[][] = [["Kod", "Holati", "Mashina", "Mijoz", "Telefon", "Olish", "Qaytarish", "Kun", "Summa (so'm)", "Promo-kod", "Chegirma (so'm)", "Joy", "Manzil", "Izoh", "Admin izohi", "Yuborilgan"]];
  for (const b of bookings)
    rows.push([b.code, STATUS[b.status], `${b.car.brand} ${b.car.model}`, b.name, b.phone, dt(b.startAt), dt(b.endAt), b.days, b.totalPrice, b.promoCode, b.discount,
      b.pickupType === "DELIVERY" ? "Yetkazish" : "Ofis", b.address, b.comment, b.adminNote, dt(b.createdAt)]);
  const paid = bookings.filter((b) => PAID.has(b.status));
  rows.push([], ["Jami (tasdiqlangan, ijaradagi, yakunlangan)", null, null, null, null, null, null, paid.reduce((s, b) => s + b.days, 0), paid.reduce((s, b) => s + (b.totalPrice ?? 0), 0), null, paid.reduce((s, b) => s + (b.discount ?? 0), 0)]);

  const carRows: Cell[][] = [["Mashina", "Ijaralar", "Ijara kunlari", "Bandlik %", "Daromad (so'm)"]];
  for (const c of cars) {
    const list = paid.filter((b) => b.carId === c.id);
    if (!list.length) continue;
    let ms = 0;
    for (const b of list) ms += Math.max(0, Math.min(b.endAt.getTime(), mEnd.getTime()) - Math.max(b.startAt.getTime(), mStart.getTime()));
    const busy = Math.min(daysInMonth, Math.round(ms / DAY_MS));
    carRows.push([`${c.brand} ${c.model}`, list.length, busy, Math.round((busy / daysInMonth) * 100), list.reduce((s, b) => s + (b.totalPrice ?? 0), 0)]);
  }
  carRows.push([], ["Jami", paid.length, null, null, paid.reduce((s, b) => s + (b.totalPrice ?? 0), 0)]);

  const file = buildXlsx([
    { name: `Bronlar ${monthName(ym)}`, rows, widths: [12, 15, 22, 22, 16, 17, 17, 6, 15, 12, 15, 11, 30, 30, 25, 17] },
    { name: "Mashinalar", rows: carRows, widths: [26, 10, 13, 11, 16] },
  ]);
  return new NextResponse(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="black-rent-car-${ym}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}

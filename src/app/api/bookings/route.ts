import { NextResponse } from "next/server";
import { randomBytes, randomInt } from "crypto";
import { prisma } from "@/lib/db";
import { formatSum, normalizePhone, prettyPhone, rentalDays, totalPrice } from "@/lib/format";
import { escapeHtml, notifyTelegram } from "@/lib/telegram";
import { findConflict, lockCar } from "@/lib/availability";
import { cleanPushToken } from "@/lib/push";
import { validPoint, yandexLink } from "@/lib/geo";
import { MAX_DOCS_PER_BOOKING, hashIp, isDocId } from "@/lib/documents";
import { authCustomer } from "@/lib/customer";
import { discountOf, normalizeCode, redeemPromo } from "@/lib/promo";

export const runtime = "nodejs";

type Body = {
  carId?: string; name?: string; phone?: string; startAt?: string; endAt?: string;
  pickupType?: string; address?: string; comment?: string; locale?: string; website?: string; pushToken?: string;
  lat?: number; lng?: number;
  returnType?: string; returnAddress?: string; returnLat?: number; returnLng?: number;
  // /api/documents qaytargan hujjat id'lari (ixtiyoriy)
  documents?: unknown;
  // Ilova profili (hujjatlari profilda bo'lsa, bronda qayta so'ralmaydi)
  customerId?: string; customerKey?: string;
  // Promo-kod (ixtiyoriy; eski ilova versiyasi yubormaydi)
  promoCode?: string;
};

const mapLink = (p: { lat: number; lng: number } | null) => (p ? ` (<a href="${yandexLink(p.lat, p.lng)}">xaritada</a>)` : "");

const bad = (field: string, status = 400) => NextResponse.json({ error: "invalid", field }, { status });

export async function POST(req: Request) {
  let body: Body;
  try { body = await req.json(); } catch { return bad("server"); }

  // honeypot: bot to'ldirgan bo'lsa, jim "muvaffaqiyat" qaytarmaymiz, shunchaki rad etamiz
  if (body.website) return bad("server");

  const name = (body.name ?? "").trim().slice(0, 80);
  if (name.length < 2) return bad("name");
  const phone = normalizePhone(body.phone ?? "");
  if (!phone) return bad("phone");

  const startAt = new Date(body.startAt ?? "");
  const endAt = new Date(body.endAt ?? "");
  if (isNaN(+startAt) || isNaN(+endAt) || endAt <= startAt) return bad("dates");
  if (startAt.getTime() < Date.now() - 60 * 60 * 1000) return bad("past");
  if (endAt.getTime() - startAt.getTime() > 90 * 86_400_000) return bad("dates");

  const pickupType = body.pickupType === "DELIVERY" ? "DELIVERY" : "OFFICE";
  const address = (body.address ?? "").trim().slice(0, 200) || null;
  if (pickupType === "DELIVERY" && !address) return bad("address");
  const point = pickupType === "DELIVERY" ? validPoint(body.lat, body.lng) : null;
  // Qaytarish joyi ixtiyoriy: eski ilova versiyasi yubormaydi
  const returnType = body.returnType === "DELIVERY" ? "DELIVERY" : body.returnType === "OFFICE" ? "OFFICE" : null;
  const returnAddress = returnType === "DELIVERY" ? (body.returnAddress ?? "").trim().slice(0, 200) || null : null;
  if (returnType === "DELIVERY" && !returnAddress) return bad("returnAddress");
  const returnPoint = returnType === "DELIVERY" ? validPoint(body.returnLat, body.returnLng) : null;
  const comment = (body.comment ?? "").trim().slice(0, 500) || null;
  const locale = body.locale === "ru" ? "ru" : "uz";
  const pushToken = cleanPushToken(body.pushToken);
  const docIds = Array.isArray(body.documents) ? [...new Set(body.documents.filter(isDocId))].slice(0, MAX_DOCS_PER_BOOKING) : [];

  const car = body.carId ? await prisma.car.findUnique({ where: { id: body.carId } }) : null;
  if (!car || !car.isVisible) return bad("server", 404);

  const recent = await prisma.booking.count({ where: { phone, createdAt: { gte: new Date(Date.now() - 60_000) } } });
  if (recent >= 3) return NextResponse.json({ error: "rate" }, { status: 429 });
  // Telefon raqamini almashtirib spam qilishning oldini olish: bitta IP'dan soatiga 10 tagacha bron.
  // Mobil operatorlarda ko'p odam bitta IP'da bo'lishi mumkin, shuning uchun chegara yumshoq.
  const ipHash = hashIp(req);
  const fromIp = await prisma.booking.count({ where: { ipHash, createdAt: { gte: new Date(Date.now() - 60 * 60_000) } } });
  if (fromIp >= 10) return NextResponse.json({ error: "rate" }, { status: 429 });
  const accessKey = randomBytes(16).toString("hex");
  const customer = await authCustomer(body.customerId, body.customerKey);

  const days = rentalDays(startAt, endAt);
  const fullPrice = totalPrice(car, days);
  const promoRaw = normalizeCode(body.promoCode);

  // Bir mashinani bir vaqtga ikki marta bron qilib bo'lmaydi. Qulf parallel so'rovlarni navbatga qo'yadi.
  const result = await prisma.$transaction(async (tx) => {
    await lockCar(tx, car.id);
    if (await findConflict(tx, car.id, startAt, endAt)) return "busy" as const;
    // Promo-kod: noto'g'ri bo'lsa bron yaratilmaydi, mijoz formada xatoni ko'radi
    const promo = promoRaw ? await redeemPromo(tx, promoRaw) : null;
    if (promo && "error" in promo) return { promoError: promo.error };
    const discount = promo ? discountOf(fullPrice, promo.percent) : null;
    const total = fullPrice != null && discount ? fullPrice - discount : fullPrice;
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = `BR-${randomInt(100000, 999999)}`;
      if (await tx.booking.findUnique({ where: { code }, select: { id: true } })) continue; // kod takrorlansa qayta urinamiz
      const created = await tx.booking.create({
        data: {
          code, accessKey, ipHash, customerId: customer?.id, carId: car.id, name, phone, startAt, endAt, pickupType, address, comment, days, totalPrice: total, locale, pushToken,
          promoCode: promo?.code ?? null, discount,
          lat: point?.lat, lng: point?.lng,
          returnType, retAddress: returnAddress, retLat: returnPoint?.lat, retLng: returnPoint?.lng,
        },
      });
      // Faqat hali hech bir bronga bog'lanmagan, yaqinda yuklangan hujjatlar
      if (docIds.length)
        await tx.bookingDocument.updateMany({
          where: { id: { in: docIds }, bookingId: null, createdAt: { gte: new Date(Date.now() - 86_400_000) } },
          data: { bookingId: created.id },
        });
      return created;
    }
    return null;
  });
  if (result === "busy") return bad("busy", 409);
  if (result && "promoError" in result) return NextResponse.json({ error: "invalid", field: "promo", reason: result.promoError }, { status: 400 });
  const booking = result;
  if (!booking) return bad("server", 500);
  const docs = docIds.length ? await prisma.bookingDocument.findMany({ where: { bookingId: booking.id }, select: { kind: true } }) : [];
  const CUSTOMER_STATUS = { NONE: "hujjat yo'q", PENDING: "tekshirilmoqda", VERIFIED: "✅ tasdiqlangan", REJECTED: "rad etilgan" } as const;
  const docLine = customer && customer.status !== "NONE"
    ? `📎 Profil hujjatlari: ${CUSTOMER_STATUS[customer.status]} (admin panelda)`
    : docs.length
      ? `📎 Hujjatlar: ${docs.map((d) => (d.kind === "LICENSE" ? "prava" : "pasport")).join(", ")} (admin panelda)`
      : "📎 Hujjat yuklanmagan";

  const black = await prisma.blacklist.findUnique({ where: { phone } });
  const fmt = (d: Date) => new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Tashkent" }).format(d);
  await notifyTelegram(
    [
      black ? `⛔️ <b>DIQQAT: mijoz qora ro'yxatda!</b> Sabab: ${escapeHtml(black.reason)}` : "",
      `🚗 <b>Yangi bron #${booking.code}</b>`,
      `<b>${escapeHtml(car.brand)} ${escapeHtml(car.model)}</b>`,
      `📅 ${fmt(startAt)} → ${fmt(endAt)} (${days} kun)`,
      `👤 ${escapeHtml(name)}`,
      `📞 ${prettyPhone(phone)}`,
      pickupType === "DELIVERY" ? `📍 Yetkazish: ${escapeHtml(address ?? "")}${mapLink(point)}` : "📍 Ofisdan oladi",
      returnType === "DELIVERY" ? `↩️ Qaytarish: ${escapeHtml(returnAddress ?? "")}${mapLink(returnPoint)}` : returnType === "OFFICE" ? "↩️ Ofisga qaytaradi" : "",
      comment ? `💬 ${escapeHtml(comment)}` : "",
      docLine,
      `💰 ${booking.totalPrice ? `${formatSum(booking.totalPrice)} so'm` : "narx belgilanmagan"}`,
      booking.promoCode ? `🏷 Promo-kod: ${booking.promoCode}${booking.discount ? ` (−${formatSum(booking.discount)} so'm)` : ""}` : "",
      `🌐 Til: ${locale}`,
    ].filter(Boolean).join("\n"),
  );

  // key: mijoz o'z bronini ko'rishi uchun maxfiy kalit (sayt bron sahifasi va ilovadagi "Mening bronlarim")
  return NextResponse.json({ code: booking.code, key: accessKey }, { status: 201 });
}

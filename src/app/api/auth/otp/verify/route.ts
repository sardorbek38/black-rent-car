import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashIp } from "@/lib/documents";
import { normalizePhone } from "@/lib/format";
import { checkOtp } from "@/lib/otp";
import { customerFromHeaders, customerView, hashKey, newCustomerKey, newSession } from "@/lib/customer";

export const runtime = "nodejs";

/**
 * Kodni tekshiradi va akkauntga kiritadi. Javob: {id, key, customer} - ilova ularni saqlaydi.
 * - Shu raqamli akkaunt bor bo'lsa, unga kiradi (boshqa telefondan kirish ham shu).
 * - Yo'q bo'lsa, shu qurilmadagi profil (x-customer-id/key) akkauntga aylanadi: hujjatlari saqlanib qoladi.
 * - Ikkalasi ham bor bo'lsa, qurilmadagi profilning bronlari va hujjatlari akkauntga ko'chadi.
 * - Shu raqam bilan qilingan barcha bronlar akkauntga bog'lanadi (raqam egasi tasdiqlandi).
 */
export async function POST(req: Request) {
  let body: { phone?: string; code?: string; name?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid" }, { status: 400 }); }
  const phone = normalizePhone(body.phone ?? "");
  const code = String(body.code ?? "").replace(/\D/g, "");
  if (!phone || code.length !== 6) return NextResponse.json({ error: "invalid" }, { status: 400 });

  const check = await checkOtp(phone, code);
  if (check !== "ok") return NextResponse.json({ error: check }, { status: check === "too_many" ? 429 : 400 });

  const name = (body.name ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  const device = await customerFromHeaders(req);
  let account = await prisma.customer.findFirst({ where: { phone, phoneVerified: true }, orderBy: { createdAt: "asc" } });

  if (!account && device) {
    // Qurilmaning eski kaliti endi ishlamaydi: kirish faqat sessiya kalitlari bilan
    account = await prisma.customer.update({
      where: { id: device.id },
      data: { phone, phoneVerified: true, keyHash: hashKey(newCustomerKey()), ...(name.length >= 2 ? { name } : {}) },
    });
  } else if (!account) {
    // keyHash majburiy maydon: tasodifiy kalit, hech kimga berilmaydi (kirish faqat sessiya kalitlari bilan)
    account = await prisma.customer.create({ data: { name: name.length >= 2 ? name : "", phone, phoneVerified: true, keyHash: hashKey(newCustomerKey()), ipHash: hashIp(req) } });
  } else if (device && device.id !== account.id && !device.phoneVerified) {
    await mergeInto(device.id, account.id);
  }
  if (!account.name && name.length >= 2) account = await prisma.customer.update({ where: { id: account.id }, data: { name } });

  await prisma.booking.updateMany({ where: { phone, customerId: null }, data: { customerId: account.id } });
  const key = await newSession(account.id);
  return NextResponse.json({ id: account.id, key, customer: await customerView(account.id) });
}

/** Qurilmadagi (tasdiqlanmagan) profilni akkauntga qo'shadi va o'chiradi */
async function mergeInto(fromId: string, toId: string) {
  await prisma.booking.updateMany({ where: { customerId: fromId }, data: { customerId: toId } });
  const [from, to] = await Promise.all([
    prisma.customer.findUnique({ where: { id: fromId }, select: { status: true, documents: { where: { bookingId: null }, select: { id: true, kind: true } } } }),
    prisma.customer.findUnique({ where: { id: toId }, select: { status: true, documents: { where: { bookingId: null }, select: { kind: true } } } }),
  ]);
  if (from && to) {
    const have = new Set(to.documents.map((d) => d.kind));
    const move = from.documents.filter((d) => !have.has(d.kind)).map((d) => d.id);
    if (move.length) {
      await prisma.bookingDocument.updateMany({ where: { id: { in: move } }, data: { customerId: toId } });
      // Akkauntda hujjat yo'q edi: yangi hujjatlarni admin tekshiradi
      if (to.status === "NONE") await prisma.customer.update({ where: { id: toId }, data: { status: from.status === "VERIFIED" ? "VERIFIED" : "PENDING" } });
    }
  }
  const { removeDocument } = await import("@/lib/documents");
  const left = await prisma.bookingDocument.findMany({ where: { customerId: fromId, bookingId: null } });
  for (const d of left) await removeDocument(d);
  await prisma.customer.delete({ where: { id: fromId } }).catch(() => {});
}

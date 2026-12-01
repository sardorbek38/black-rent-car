import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { normalizePhone } from "@/lib/format";
import { hashIp } from "@/lib/documents";
import { customerFromHeaders, customerView, hashKey, newCustomerKey } from "@/lib/customer";

export const runtime = "nodejs";

// Ilova profili: yaratish yoki ism/telefonni yangilash. Ro'yxatdan o'tish, parol, SMS yo'q.
// Birinchi marta: {name, phone} -> {id, key}. Keyin: sarlavhada x-customer-id va x-customer-key.
export async function POST(req: Request) {
  let body: { name?: string; phone?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid" }, { status: 400 }); }
  const name = (body.name ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  if (name.length < 2) return NextResponse.json({ error: "invalid", field: "name" }, { status: 400 });
  const phone = normalizePhone(body.phone ?? "");
  if (!phone) return NextResponse.json({ error: "invalid", field: "phone" }, { status: 400 });

  const existing = await customerFromHeaders(req);
  if (existing) {
    // Telefon raqami o'zgarsa, admin hujjatlarni qayta tekshirishi kerak emas: hujjat egasi o'sha odam
    // Akkauntning (SMS bilan tasdiqlangan) raqami faqat qayta kirish orqali o'zgaradi: bu yerda faqat ism
    await prisma.customer.update({ where: { id: existing.id }, data: existing.phoneVerified ? { name } : { name, phone } });
    return NextResponse.json({ customer: await customerView(existing.id) });
  }

  const ipHash = hashIp(req);
  const recent = await prisma.customer.count({ where: { ipHash, createdAt: { gte: new Date(Date.now() - 60 * 60_000) } } });
  if (recent >= 10) return NextResponse.json({ error: "rate" }, { status: 429 });
  const key = newCustomerKey();
  const c = await prisma.customer.create({ data: { name, phone, keyHash: hashKey(key), ipHash } });
  return NextResponse.json({ id: c.id, key, customer: await customerView(c.id) }, { status: 201 });
}

export async function GET(req: Request) {
  const c = await customerFromHeaders(req);
  if (!c) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ customer: await customerView(c.id) }, { headers: { "Cache-Control": "no-store" } });
}

// "Akkauntdan chiqish / ma'lumotlarni o'chirish": profil va uning hujjatlari serverdan ham o'chadi
export async function DELETE(req: Request) {
  const c = await customerFromHeaders(req);
  if (!c) return NextResponse.json({ ok: true });
  const { removeDocument } = await import("@/lib/documents");
  const docs = await prisma.bookingDocument.findMany({ where: { customerId: c.id, bookingId: null } });
  for (const d of docs) await removeDocument(d);
  await prisma.customer.delete({ where: { id: c.id } }).catch(() => {});
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isDocId, removeDocument } from "@/lib/documents";
import { customerFromHeaders, customerView } from "@/lib/customer";
import { escapeHtml, notifyTelegram } from "@/lib/telegram";
import { prettyPhone } from "@/lib/format";
import { siteUrl } from "@/lib/site";

export const runtime = "nodejs";

// /api/documents ga yuklangan suratni profilga bog'laydi (bir turdagi eski hujjat almashtiriladi)
// va profilni admin tekshiruviga yuboradi.
export async function POST(req: Request) {
  const c = await customerFromHeaders(req);
  if (!c) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let body: { docId?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid" }, { status: 400 }); }
  if (!isDocId(body.docId)) return NextResponse.json({ error: "invalid" }, { status: 400 });

  const doc = await prisma.bookingDocument.findFirst({
    where: { id: body.docId, bookingId: null, customerId: null, createdAt: { gte: new Date(Date.now() - 86_400_000) } },
  });
  if (!doc) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const old = await prisma.bookingDocument.findMany({ where: { customerId: c.id, kind: doc.kind, bookingId: null } });
  await prisma.bookingDocument.update({ where: { id: doc.id }, data: { customerId: c.id } });
  for (const o of old) await removeDocument(o);
  // Bronga allaqachon ko'rsatilgan eski hujjatlar bron bilan birga qoladi; ulardan faqat profil aloqasini uzamiz
  await prisma.bookingDocument.updateMany({ where: { customerId: c.id, kind: doc.kind, id: { not: doc.id }, bookingId: { not: null } }, data: { customerId: null } });

  const kinds = await prisma.bookingDocument.findMany({ where: { customerId: c.id }, select: { kind: true } });
  const complete = new Set(kinds.map((k) => k.kind)).size === 2;
  await prisma.customer.update({ where: { id: c.id }, data: { status: complete ? "PENDING" : "NONE", adminNote: null } });
  if (complete)
    await notifyTelegram(
      `🪪 <b>Hujjatlarni tekshirish kerak</b>\n👤 ${escapeHtml(c.name)} · ${prettyPhone(c.phone)}\nTasdiqlash: ${siteUrl}/admin/customers`,
    );
  return NextResponse.json({ customer: await customerView(c.id) });
}

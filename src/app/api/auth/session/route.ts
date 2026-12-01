import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashKey } from "@/lib/customer";

export const runtime = "nodejs";

// Shu qurilmadan chiqish: faqat shu qurilma kaliti o'chadi, akkaunt, bronlar va hujjatlar saqlanib qoladi
export async function DELETE(req: Request) {
  const id = req.headers.get("x-customer-id");
  const key = req.headers.get("x-customer-key");
  if (typeof id === "string" && typeof key === "string" && /^[a-f0-9]{48}$/.test(key)) {
    await prisma.customerSession.deleteMany({ where: { customerId: id, keyHash: hashKey(key) } });
  }
  return NextResponse.json({ ok: true });
}

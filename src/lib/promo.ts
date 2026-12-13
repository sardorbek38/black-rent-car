// Promo-kodlar: bron narxidan foiz chegirma. Sayt, ilova va admin panel ishlatadi.
import type { Prisma } from "@prisma/client";
import { prisma } from "./db";

type Db = Prisma.TransactionClient | typeof prisma;

export const normalizeCode = (raw: unknown) => (typeof raw === "string" ? raw.trim().toUpperCase().replace(/\s+/g, "") : "");
export const isCode = (s: string) => /^[A-Z0-9_-]{3,20}$/.test(s);

export type PromoError = "invalid" | "expired" | "used";

/** Kod hozir ishlaydimi. Ishlasa foizini qaytaradi. */
export async function checkPromo(raw: unknown, db: Db = prisma): Promise<{ code: string; percent: number } | { error: PromoError }> {
  const code = normalizeCode(raw);
  if (!isCode(code)) return { error: "invalid" };
  const p = await db.promoCode.findUnique({ where: { code } });
  if (!p || !p.active) return { error: "invalid" };
  if (p.validUntil && p.validUntil < new Date()) return { error: "expired" };
  if (p.maxUses != null && p.uses >= p.maxUses) return { error: "used" };
  return { code: p.code, percent: p.percent };
}

/** Bron yaratilayotganda kodni band qiladi: ishlatilish sonini oshiradi. Limit to'lgan bo'lsa null. */
export async function redeemPromo(tx: Prisma.TransactionClient, raw: unknown) {
  const ok = await checkPromo(raw, tx);
  if ("error" in ok) return ok;
  const p = await tx.promoCode.findUnique({ where: { code: ok.code }, select: { maxUses: true } });
  const n = await tx.promoCode.updateMany({
    where: { code: ok.code, ...(p?.maxUses != null && { uses: { lt: p.maxUses } }) },
    data: { uses: { increment: 1 } },
  });
  return n.count ? ok : ({ error: "used" } as const);
}

export { discountOf } from "./format";

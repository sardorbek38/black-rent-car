import { createHash, randomBytes, timingSafeEqual } from "crypto";
import { prisma } from "./db";

// Ilova profili uchun yordamchilar. Kalit telefonda turadi, bazada faqat uning hash'i.
export const newCustomerKey = () => randomBytes(24).toString("hex");
export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

const ID_RE = /^c[a-z0-9]{20,32}$/;
const KEY_RE = /^[a-f0-9]{48}$/;

/** So'rov sarlavhalaridan (x-customer-id, x-customer-key) yoki body'dan mijozni topadi. Noto'g'ri bo'lsa null. */
export async function authCustomer(id: unknown, key: unknown) {
  if (typeof id !== "string" || typeof key !== "string" || !ID_RE.test(id) || !KEY_RE.test(key)) return null;
  const c = await prisma.customer.findUnique({ where: { id } });
  if (!c) return null;
  const a = Buffer.from(c.keyHash), b = Buffer.from(hashKey(key));
  return a.length === b.length && timingSafeEqual(a, b) ? c : null;
}

export const customerFromHeaders = (req: Request) => authCustomer(req.headers.get("x-customer-id"), req.headers.get("x-customer-key"));

/** Mijozga ko'rsatiladigan ma'lumot (hujjat havolasisiz) */
export async function customerView(id: string) {
  const c = await prisma.customer.findUnique({
    where: { id },
    select: { id: true, name: true, phone: true, status: true, adminNote: true, documents: { select: { kind: true, createdAt: true } } },
  });
  if (!c) return null;
  return { ...c, documents: c.documents.map((d) => ({ kind: d.kind, uploadedAt: d.createdAt })) };
}

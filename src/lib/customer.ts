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
  const h = hashKey(key);
  const a = Buffer.from(c.keyHash), b = Buffer.from(h);
  if (a.length === b.length && timingSafeEqual(a, b)) return c;
  // Akkauntga SMS kod bilan kirgan qurilmalar: har birining o'z kaliti bor
  const s = await prisma.customerSession.findUnique({ where: { keyHash: h }, select: { id: true, customerId: true, lastUsedAt: true } });
  if (!s || s.customerId !== c.id) return null;
  if (Date.now() - s.lastUsedAt.getTime() > 86_400_000) await prisma.customerSession.update({ where: { id: s.id }, data: { lastUsedAt: new Date() } }).catch(() => {});
  return c;
}

/** Yangi qurilma kaliti (akkauntga kirish). Kalit faqat bir marta, javobda qaytadi. */
export async function newSession(customerId: string) {
  const key = newCustomerKey();
  await prisma.customerSession.create({ data: { customerId, keyHash: hashKey(key) } });
  return key;
}

export const customerFromHeaders = (req: Request) => authCustomer(req.headers.get("x-customer-id"), req.headers.get("x-customer-key"));

/** Mijozga ko'rsatiladigan ma'lumot (hujjat havolasisiz) */
export async function customerView(id: string) {
  const c = await prisma.customer.findUnique({
    where: { id },
    select: { id: true, name: true, phone: true, phoneVerified: true, status: true, adminNote: true, documents: { select: { kind: true, createdAt: true } } },
  });
  if (!c) return null;
  return { ...c, documents: c.documents.map((d) => ({ kind: d.kind, uploadedAt: d.createdAt })) };
}

import { createHash, randomInt, timingSafeEqual } from "crypto";
import { prisma } from "./db";

// Telefon raqamini SMS kod bilan tasdiqlash. Kod 6 xonali, 5 daqiqa amal qiladi, 5 ta urinish.
export const OTP_TTL_MS = 5 * 60_000;
export const OTP_RESEND_MS = 60_000;
export const OTP_MAX_ATTEMPTS = 5;

const hashCode = (phone: string, code: string) =>
  createHash("sha256").update(`${process.env.ADMIN_SECRET ?? ""}:otp:${phone}:${code}`).digest("hex");

/**
 * Do'kon tekshiruvi (Google Play / App Store) va demo uchun sinov raqami: OTP_TEST_PHONE ga
 * har doim OTP_TEST_CODE kodi ishlaydi, SMS yuborilmaydi. Ikkalasi berilmasa o'chiq.
 */
export function testCodeFor(phone: string) {
  const p = process.env.OTP_TEST_PHONE?.replace(/\D/g, "");
  const code = process.env.OTP_TEST_CODE;
  return p && code && /^\d{6}$/.test(code) && phone.replace(/\D/g, "") === (p.length === 9 ? `998${p}` : p) ? code : null;
}

export async function createOtp(phone: string, ipHash: string, fixed?: string) {
  const code = fixed ?? String(randomInt(0, 1_000_000)).padStart(6, "0");
  await prisma.otpCode.create({ data: { phone, codeHash: hashCode(phone, code), ipHash, expiresAt: new Date(Date.now() + OTP_TTL_MS) } });
  return code;
}

export type OtpCheck = "ok" | "wrong" | "expired" | "too_many";

/** Oxirgi yuborilgan kodni tekshiradi. To'g'ri bo'lsa kod ishlatilgan deb belgilanadi (qayta ishlamaydi). */
export async function checkOtp(phone: string, code: string): Promise<OtpCheck> {
  // Faqat oxirgi yuborilgan kod ishlaydi: yangi kod olinsa eskilari yaroqsiz
  const row = await prisma.otpCode.findFirst({ where: { phone }, orderBy: { createdAt: "desc" } });
  if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) return "expired";
  if (row.attempts >= OTP_MAX_ATTEMPTS) return "too_many";
  const a = Buffer.from(row.codeHash), b = Buffer.from(hashCode(phone, code));
  if (a.length === b.length && timingSafeEqual(a, b)) {
    // Bir vaqtda ikki so'rov kelsa ham kod faqat bir marta ishlaydi
    const { count } = await prisma.otpCode.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
    return count ? "ok" : "expired";
  }
  const next = await prisma.otpCode.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } });
  return next.attempts >= OTP_MAX_ATTEMPTS ? "too_many" : "wrong";
}

/** Eski kodlarni tozalash (1 kundan eski) */
export const cleanupOtps = () => prisma.otpCode.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 86_400_000) } } });

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashIp } from "@/lib/documents";
import { normalizePhone } from "@/lib/format";
import { cleanupOtps, createOtp, OTP_RESEND_MS, testCodeFor } from "@/lib/otp";
import { sendSms, smsEnabled, smsText } from "@/lib/sms";

export const runtime = "nodejs";

// Ishlab chiqish paytida (SMS xizmati ulanmagan) kod javobda qaytadi. Production'da hech qachon.
const devMode = () => process.env.NODE_ENV !== "production" || process.env.OTP_DEV === "1";
const loginEnabled = () => smsEnabled() || devMode() || !!process.env.OTP_TEST_PHONE;

/** Ilova kirish tugmasini ko'rsatish-ko'rsatmasligini shu yerdan biladi */
export async function GET() {
  return NextResponse.json({ enabled: loginEnabled() }, { headers: { "Cache-Control": "no-store" } });
}

// Kirish: telefon raqamiga 6 xonali kod yuboradi
export async function POST(req: Request) {
  let body: { phone?: string; locale?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid" }, { status: 400 }); }
  const phone = normalizePhone(body.phone ?? "");
  if (!phone) return NextResponse.json({ error: "invalid", field: "phone" }, { status: 400 });

  const ipHash = hashIp(req);
  const now = Date.now();
  const [last, perPhone, perIp] = await Promise.all([
    prisma.otpCode.findFirst({ where: { phone }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
    prisma.otpCode.count({ where: { phone, createdAt: { gte: new Date(now - 3_600_000) } } }),
    prisma.otpCode.count({ where: { ipHash, createdAt: { gte: new Date(now - 3_600_000) } } }),
  ]);
  if (last && now - last.createdAt.getTime() < OTP_RESEND_MS) {
    return NextResponse.json({ error: "wait", retryIn: Math.ceil((OTP_RESEND_MS - (now - last.createdAt.getTime())) / 1000) }, { status: 429 });
  }
  if (perPhone >= 5 || perIp >= 15) return NextResponse.json({ error: "rate" }, { status: 429 });

  const test = testCodeFor(phone);
  if (test) {
    await createOtp(phone, ipHash, test);
    return NextResponse.json({ ok: true, retryIn: OTP_RESEND_MS / 1000 });
  }
  if (!smsEnabled()) {
    if (!devMode()) return NextResponse.json({ error: "sms_unavailable" }, { status: 503 });
    const code = await createOtp(phone, ipHash);
    return NextResponse.json({ ok: true, retryIn: OTP_RESEND_MS / 1000, devCode: code });
  }

  const code = await createOtp(phone, ipHash);
  const sent = await sendSms(phone, smsText(code, body.locale === "ru" ? "ru" : "uz"));
  if (!sent) return NextResponse.json({ error: "sms_failed" }, { status: 502 });
  if (Math.random() < 0.05) cleanupOtps().catch(() => {});
  return NextResponse.json({ ok: true, retryIn: OTP_RESEND_MS / 1000 });
}

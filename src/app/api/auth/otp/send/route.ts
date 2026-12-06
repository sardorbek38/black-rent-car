import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashIp } from "@/lib/documents";
import { normalizePhone } from "@/lib/format";
import { cleanupOtps, createOtp, OTP_RESEND_MS, testCodeFor } from "@/lib/otp";
import { sendSms, smsEnabled, smsText } from "@/lib/sms";
import { botUsername, cleanupTgLogins, createLoginToken, ensureWebhook, gatewayEnabled, linkedChat, sendCodeToChat, sendViaGateway, telegramEnabled } from "@/lib/tgLogin";

export const runtime = "nodejs";

// Ishlab chiqish paytida (Telegram ham, SMS ham ulanmagan) kod javobda qaytadi. Production'da hech qachon.
const devMode = () => process.env.NODE_ENV !== "production" || process.env.OTP_DEV === "1";
const loginEnabled = () => telegramEnabled() || gatewayEnabled() || smsEnabled() || devMode() || !!process.env.OTP_TEST_PHONE;
// Kod qayerga boradi: Telegram bot (asosiy, bepul) yoki SMS (Eskiz ulangan bo'lsa)
const channel = () => (telegramEnabled() || gatewayEnabled() ? "telegram" : smsEnabled() ? "sms" : "dev");

/** Ilova kirish tugmasini va matnlarini shu yerdan biladi */
export async function GET() {
  return NextResponse.json({ enabled: loginEnabled(), via: channel() }, { headers: { "Cache-Control": "no-store" } });
}

/**
 * Kirish: raqamga 6 xonali kod.
 * Telegram: raqam botda oldin tasdiqlangan bo'lsa kod darhol o'sha chatga ketadi ({via:"telegram"}),
 * aks holda bir martalik bot havolasi qaytadi ({via:"bot", botUrl}): kodni bot kontakt ulashilgach yuboradi.
 */
export async function POST(req: Request) {
  let body: { phone?: string; locale?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid" }, { status: 400 }); }
  const phone = normalizePhone(body.phone ?? "");
  if (!phone) return NextResponse.json({ error: "invalid", field: "phone" }, { status: 400 });
  const locale = body.locale === "ru" || body.locale === "en" ? body.locale : "uz";

  const ipHash = hashIp(req);
  const now = Date.now();
  const hourAgo = new Date(now - 3_600_000);
  const [last, perPhone, perIp, links] = await Promise.all([
    prisma.otpCode.findFirst({ where: { phone }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
    prisma.otpCode.count({ where: { phone, createdAt: { gte: hourAgo } } }),
    prisma.otpCode.count({ where: { ipHash, createdAt: { gte: hourAgo } } }),
    telegramEnabled() ? prisma.telegramLogin.count({ where: { OR: [{ phone }, { ipHash }], createdAt: { gte: hourAgo } } }) : 0,
  ]);
  if (last && now - last.createdAt.getTime() < OTP_RESEND_MS) {
    return NextResponse.json({ error: "wait", retryIn: Math.ceil((OTP_RESEND_MS - (now - last.createdAt.getTime())) / 1000), via: channel() }, { status: 429 });
  }
  if (perPhone >= 5 || perIp >= 15 || links >= 20) return NextResponse.json({ error: "rate" }, { status: 429 });

  const test = testCodeFor(phone);
  if (test) {
    await createOtp(phone, ipHash, test);
    return NextResponse.json({ ok: true, retryIn: OTP_RESEND_MS / 1000 });
  }

  // 1) Telegram Gateway: kod botsiz, to'g'ridan-to'g'ri raqamning Telegram'iga keladi
  if (gatewayEnabled() && (await sendViaGateway(phone, ipHash))) {
    return NextResponse.json({ ok: true, via: "telegram", retryIn: OTP_RESEND_MS / 1000 });
  }

  // 2) Bot: raqam botda tasdiqlangan bo'lsa kod chatga, aks holda bot havolasi
  if (telegramEnabled()) {
    await ensureWebhook(new URL(req.url).origin).catch((e) => console.error("Telegram webhook", e));
    if (Math.random() < 0.05) { cleanupOtps().catch(() => {}); cleanupTgLogins().catch(() => {}); }
    const chat = await linkedChat(phone);
    if (chat && (await sendCodeToChat(chat, phone, ipHash, locale))) {
      return NextResponse.json({ ok: true, via: "telegram", botUrl: await botLink(), retryIn: OTP_RESEND_MS / 1000 });
    }
    const bot = await botUsername();
    if (!bot) return NextResponse.json({ error: "sms_failed" }, { status: 502 });
    const token = await createLoginToken(phone, ipHash);
    return NextResponse.json({ ok: true, via: "bot", botUrl: `https://t.me/${bot}?start=${token}`, retryIn: OTP_RESEND_MS / 1000 });
  }

  if (!smsEnabled()) {
    if (!devMode()) return NextResponse.json({ error: "sms_unavailable" }, { status: 503 });
    const code = await createOtp(phone, ipHash);
    return NextResponse.json({ ok: true, retryIn: OTP_RESEND_MS / 1000, devCode: code });
  }

  const code = await createOtp(phone, ipHash);
  const sent = await sendSms(phone, smsText(code));
  if (!sent) return NextResponse.json({ error: "sms_failed" }, { status: 502 });
  if (Math.random() < 0.05) cleanupOtps().catch(() => {});
  return NextResponse.json({ ok: true, via: "sms", retryIn: OTP_RESEND_MS / 1000 });
}

const botLink = async () => {
  const bot = await botUsername();
  return bot ? `https://t.me/${bot}` : undefined;
};

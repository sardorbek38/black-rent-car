import { NextResponse } from "next/server";
import { ensureWebhook, handleUpdate, telegramEnabled, tg, webhookSecret } from "@/lib/tgLogin";

export const runtime = "nodejs";

// Telegram bot shu manzilga xabarlarni yuboradi (webhook /api/auth/otp/send ichida avtomatik o'rnatiladi).
// Faqat Telegram biladigan maxfiy sarlavha bilan kelgan so'rovlar qabul qilinadi.
export async function POST(req: Request) {
  if (!telegramEnabled() || req.headers.get("x-telegram-bot-api-secret-token") !== webhookSecret()) {
    return new NextResponse("Forbidden", { status: 403 });
  }
  const update = (await req.json().catch(() => null)) as { message?: Parameters<typeof handleUpdate>[0] } | null;
  if (update?.message?.chat) {
    try {
      await handleUpdate(update.message);
    } catch (e) {
      // Xato bo'lsa ham 200 qaytaramiz: aks holda Telegram shu xabarni qayta-qayta yuboradi
      console.error("Telegram webhook xatosi", e);
    }
  }
  return NextResponse.json({ ok: true });
}

/**
 * Holatni tekshirish: botga webhook ulanganmi. Ochilganda webhook'ni qayta ulaydi (maxfiy narsa qaytarmaydi).
 * Brauzerda oching: /api/telegram/webhook
 */
export async function GET(req: Request) {
  if (!telegramEnabled()) return NextResponse.json({ ok: false, error: "TELEGRAM_BOT_TOKEN yo'q" });
  await ensureWebhook(new URL(req.url).origin, true);
  const info = await tg<{ url?: string; pending_update_count?: number; last_error_message?: string; last_error_date?: number }>("getWebhookInfo", {});
  const r = info.result ?? {};
  return NextResponse.json(
    { ok: !!r.url, url: r.url ?? null, pending: r.pending_update_count ?? 0, lastError: r.last_error_message ?? null, lastErrorAt: r.last_error_date ? new Date(r.last_error_date * 1000).toISOString() : null },
    { headers: { "Cache-Control": "no-store" } },
  );
}

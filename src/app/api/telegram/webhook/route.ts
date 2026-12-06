import { NextResponse } from "next/server";
import { handleUpdate, telegramEnabled, webhookSecret } from "@/lib/tgLogin";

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

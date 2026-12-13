import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { escapeHtml, notifyTelegram } from "@/lib/telegram";
import { TELEGRAM_DAYS, dueReminders, whenText } from "@/lib/reminders";
import { tkDate } from "@/lib/tashkent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Har kuni ertalab Vercel Schedules chaqiradi (vercel.json). Muddati yaqin sug'urta, texosmotr va
// moy almashtirishni egasining Telegramiga yozadi. Kuniga ko'pi bilan bir marta yuboradi, shuning uchun
// manzilni kimdir qayta-qayta ochsa ham xabar takrorlanmaydi. CRON_SECRET berilgan bo'lsa, u ham tekshiriladi.
const SENT_KEY = "reminders:lastSent";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new NextResponse("Unauthorized", { status: 401 });

  const today = tkDate();
  const last = await prisma.setting.findUnique({ where: { key: SENT_KEY } });
  if (last?.value === today) return NextResponse.json({ ok: true, skipped: "already_sent" });

  const due = await dueReminders(TELEGRAM_DAYS);
  if (!due.length) return NextResponse.json({ ok: true, sent: 0 });

  const lines = due.map((r) => `${r.daysLeft < 0 ? "🔴" : r.daysLeft <= 2 ? "🟠" : "🟡"} <b>${escapeHtml(r.car)}</b>: ${r.label}, ${whenText(r.daysLeft)} (${tkDate(r.date).split("-").reverse().join(".")})`);
  const ok = await notifyTelegram(["🔔 <b>Mashina eslatmalari</b>", ...lines, "", "Sanani yangilash: admin panel → Mashinalar"].join("\n"));
  if (ok) await prisma.setting.upsert({ where: { key: SENT_KEY }, update: { value: today }, create: { key: SENT_KEY, value: today } });
  return NextResponse.json({ ok, sent: ok ? due.length : 0 });
}
export const POST = GET;

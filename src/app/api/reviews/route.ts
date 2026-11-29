import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ipHash } from "@/lib/reviews";
import { escapeHtml, notifyTelegram } from "@/lib/telegram";
import { siteUrl } from "@/lib/site";

export const runtime = "nodejs";

type Body = { carId?: string; slug?: string; name?: string; rating?: number; text?: string; locale?: string; website?: string };

const bad = (field: string, status = 400) => NextResponse.json({ error: "invalid", field }, { status });

// Yangi sharh. Darhol ko'rinmaydi: admin /admin/reviews da tasdiqlaydi.
export async function POST(req: Request) {
  let body: Body;
  try { body = await req.json(); } catch { return bad("server"); }
  if (body.website) return bad("server"); // honeypot

  const name = (body.name ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
  if (name.length < 2) return bad("name");
  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return bad("rating");
  const text = (body.text ?? "").trim().slice(0, 1000);
  if (text.length < 5) return bad("text");
  const locale = body.locale === "ru" ? "ru" : "uz";

  const car = body.carId
    ? await prisma.car.findUnique({ where: { id: body.carId } })
    : body.slug ? await prisma.car.findUnique({ where: { slug: body.slug } }) : null;
  if (!car || !car.isVisible) return bad("server", 404);

  const hash = ipHash(req);
  const recent = await prisma.review.count({ where: { ipHash: hash, createdAt: { gte: new Date(Date.now() - 60 * 60_000) } } });
  if (recent >= 3) return NextResponse.json({ error: "rate" }, { status: 429 });

  await prisma.review.create({ data: { carId: car.id, name, rating, text, locale, ipHash: hash } });

  await notifyTelegram(
    [
      `⭐ <b>Yangi sharh</b>: ${escapeHtml(car.brand)} ${escapeHtml(car.model)}`,
      `${"★".repeat(rating)}${"☆".repeat(5 - rating)} · ${escapeHtml(name)}`,
      `💬 ${escapeHtml(text)}`,
      `Tasdiqlash: ${siteUrl}/admin/reviews`,
    ].join("\n"),
  );
  return NextResponse.json({ ok: true }, { status: 201 });
}

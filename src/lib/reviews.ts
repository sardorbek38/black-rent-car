import { createHash } from "crypto";
import { prisma } from "@/lib/db";

export type PublicReview = { id: string; name: string; rating: number; text: string; createdAt: string };

// Mashinaning tasdiqlangan sharhlari va o'rtacha bahosi
export async function carReviews(carId: string, take = 30) {
  const [list, agg] = await Promise.all([
    prisma.review.findMany({ where: { carId, status: "APPROVED" }, orderBy: { createdAt: "desc" }, take }),
    prisma.review.aggregate({ where: { carId, status: "APPROVED" }, _avg: { rating: true }, _count: true }),
  ]);
  return {
    reviews: list.map((r): PublicReview => ({ id: r.id, name: r.name, rating: r.rating, text: r.text, createdAt: r.createdAt.toISOString() })),
    average: agg._avg.rating ? Math.round(agg._avg.rating * 10) / 10 : null,
    count: agg._count,
  };
}

export function ipHash(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  return createHash("sha256").update(`${ip}|${process.env.ADMIN_SECRET ?? ""}`).digest("hex").slice(0, 32);
}

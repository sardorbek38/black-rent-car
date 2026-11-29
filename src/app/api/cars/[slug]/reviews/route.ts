import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { carReviews } from "@/lib/reviews";

export const dynamic = "force-dynamic";

// Mashinaning tasdiqlangan sharhlari: sayt va mobil ilova uchun
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const car = await prisma.car.findUnique({ where: { slug }, select: { id: true, isVisible: true } });
  if (!car || !car.isVisible) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(await carReviews(car.id), { headers: { "Cache-Control": "public, max-age=60" } });
}

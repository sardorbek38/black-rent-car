import Link from "next/link";
import type { ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { Icon } from "@/components/Icon";
import { Stars } from "@/components/Stars";
import { AdminShell } from "../AdminShell";
import { moderateReview } from "../actions";

export const dynamic = "force-dynamic";

const LABEL: Record<ReviewStatus, string> = { PENDING: "Tekshirish kutilmoqda", APPROVED: "Saytda", REJECTED: "Rad etilgan" };
const COLOR: Record<ReviewStatus, string> = { PENDING: "bg-gold text-ink", APPROVED: "bg-emerald-500/20 text-emerald-300", REJECTED: "bg-danger/15 text-danger" };
const fmt = (d: Date) => new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Tashkent" }).format(d);

export default async function AdminReviews({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const status = (Object.keys(LABEL) as ReviewStatus[]).find((s) => s === sp.status) ?? "PENDING";
  const [reviews, counts] = await Promise.all([
    prisma.review.findMany({ where: { status }, include: { car: { select: { brand: true, model: true, slug: true } } }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.review.groupBy({ by: ["status"], _count: true }),
  ]);
  const countOf = (s: ReviewStatus) => counts.find((c) => c.status === s)?._count ?? 0;
  const back = `/admin/reviews?status=${status}`;

  const btn = (id: string, op: string, label: string, icon: string, danger = false) => (
    <form action={moderateReview}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="op" value={op} />
      <input type="hidden" name="back" value={back} />
      <button className={danger ? "btn-ghost !border-danger/40 !px-4 !py-2 !text-xs !text-danger" : op === "APPROVED" ? "btn-gold !px-4 !py-2 !text-xs" : "btn-ghost !px-4 !py-2 !text-xs"}>
        <Icon name={icon} className="!text-[16px]" />{label}
      </button>
    </form>
  );

  return (
    <AdminShell active="reviews">
      <h1 className="font-display text-2xl font-bold">Sharhlar</h1>
      <p className="mt-1 text-xs text-muted">Mijozlar yozgan sharhlar avval shu yerga tushadi. &quot;Tasdiqlash&quot;ni bossangiz, sharh mashina sahifasida (saytda va ilovada) chiqadi.</p>

      <div className="mt-6 flex gap-2 overflow-x-auto pb-1">
        {(Object.keys(LABEL) as ReviewStatus[]).map((s) => (
          <Link key={s} href={`/admin/reviews?status=${s}`} className={`whitespace-nowrap rounded-full border px-4 py-2 text-xs font-bold ${status === s ? "border-gold/60 bg-gold/15 text-gold" : "border-line text-muted"}`}>
            {LABEL[s]} ({countOf(s)})
          </Link>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        {reviews.length === 0 && <p className="card p-10 text-center text-muted">Bu bo&apos;limda sharh yo&apos;q.</p>}
        {reviews.map((r) => (
          <div key={r.id} className={`card p-4 md:p-5 ${r.status === "PENDING" ? "border-gold/50" : ""}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display font-bold">{r.name}</span>
                  <Stars value={r.rating} />
                  <span className={`badge ${COLOR[r.status]}`}>{LABEL[r.status]}</span>
                </div>
                <p className="mt-1 text-xs text-dim">
                  <Link href={`/uz/cars/${r.car.slug}`} target="_blank" className="text-gold">{r.car.brand} {r.car.model}</Link> · {fmt(r.createdAt)} · til: {r.locale}
                </p>
              </div>
            </div>
            <p className="mt-3 whitespace-pre-line rounded-lg bg-raised p-3 text-sm">{r.text}</p>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
              {r.status !== "APPROVED" && btn(r.id, "APPROVED", "Tasdiqlash", "check_circle")}
              {r.status !== "REJECTED" && btn(r.id, "REJECTED", r.status === "APPROVED" ? "Saytdan olib tashlash" : "Rad etish", "block")}
              {btn(r.id, "delete", "O'chirish", "delete", true)}
            </div>
          </div>
        ))}
      </div>
    </AdminShell>
  );
}

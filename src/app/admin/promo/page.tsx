import { prisma } from "@/lib/db";
import { formatSum } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { AdminShell } from "../AdminShell";
import { savePromo, togglePromo } from "../actions";
import { SubmitButton } from "../ui";

export const dynamic = "force-dynamic";

const day = (d: Date) => new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeZone: "Asia/Tashkent" }).format(d);

export default async function PromoPage({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  const sp = await searchParams;
  const [codes, stats] = await Promise.all([
    prisma.promoCode.findMany({ orderBy: [{ active: "desc" }, { createdAt: "desc" }] }),
    prisma.booking.groupBy({ by: ["promoCode"], where: { promoCode: { not: null }, status: { in: ["CONFIRMED", "ACTIVE", "DONE"] } }, _sum: { totalPrice: true, discount: true }, _count: true }),
  ]);
  const now = new Date();
  const stat = (code: string) => stats.find((s) => s.promoCode === code);

  return (
    <AdminShell active="promo">
      <h1 className="font-display text-2xl font-bold">Promo-kodlar</h1>
      <p className="mt-1 text-xs text-muted">Mijoz saytda yoki ilovada bron qilayotganda kodni yozadi va narxdan foiz chegirma oladi. Kodni Instagram, Telegram kanal yoki doimiy mijozlarga tarqating.</p>

      <form action={savePromo} className="card mt-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <label><span className="label">Kod</span><input name="code" required pattern="[A-Za-z0-9_\-]{3,20}" maxLength={20} placeholder="BLACK10" className="field uppercase" /></label>
        <label><span className="label">Chegirma, %</span><input name="percent" required type="number" min={1} max={90} placeholder="10" className="field" /></label>
        <label><span className="label">Amal qiladi (gacha)</span><input name="validUntil" type="date" className="field" /></label>
        <label><span className="label">Necha marta</span><input name="maxUses" type="number" min={1} placeholder="cheksiz" className="field" /></label>
        <SubmitButton pendingText="Saqlanmoqda..."><Icon name="add" className="!text-[18px]" />Kod qo&apos;shish</SubmitButton>
        <label className="sm:col-span-2 lg:col-span-5"><span className="label">Izoh (faqat siz ko&apos;rasiz)</span><input name="note" maxLength={200} placeholder="Masalan: Instagram aksiyasi, yanvar" className="field" /></label>
      </form>
      {sp.err && <p className="mt-3 flex items-center gap-2 text-sm text-danger"><Icon name="error" className="!text-[18px]" />Kod 3-20 ta harf yoki raqam, chegirma 1 dan 90 foizgacha bo&apos;lsin.</p>}
      <p className="mt-2 text-xs text-dim">Mavjud kodni qayta yozsangiz, uning sozlamalari yangilanadi.</p>

      <div className="mt-5 space-y-2">
        {codes.length === 0 && <p className="card p-8 text-center text-muted">Hali promo-kod yo&apos;q.</p>}
        {codes.map((c) => {
          const expired = c.validUntil && c.validUntil < now;
          const full = c.maxUses != null && c.uses >= c.maxUses;
          const s = stat(c.code);
          const state = !c.active ? ["To'xtatilgan", "bg-raised text-muted"] : expired ? ["Muddati tugagan", "bg-danger/15 text-danger"] : full ? ["Limit tugagan", "bg-danger/15 text-danger"] : ["Ishlayapti", "bg-emerald-500/20 text-emerald-300"];
          return (
            <div key={c.code} className={`card flex flex-wrap items-center justify-between gap-3 p-4 ${!c.active ? "opacity-60" : ""}`}>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-lg font-bold tracking-wider">{c.code}</span>
                  <span className="badge bg-gold text-ink">−{c.percent}%</span>
                  <span className={`badge ${state[1]}`}>{state[0]}</span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  Ishlatildi: {c.uses}{c.maxUses != null ? ` / ${c.maxUses}` : ""} marta
                  {c.validUntil ? ` · ${day(c.validUntil)} gacha` : " · muddatsiz"}
                  {s ? ` · ${s._count} ta ijara, ${formatSum(s._sum.totalPrice ?? 0)} so'm tushum, ${formatSum(s._sum.discount ?? 0)} so'm chegirma` : ""}
                </p>
                {c.note && <p className="text-xs text-dim">{c.note}</p>}
              </div>
              <div className="flex gap-2">
                <form action={togglePromo}>
                  <input type="hidden" name="code" value={c.code} />
                  <input type="hidden" name="op" value={c.active ? "off" : "on"} />
                  <SubmitButton className="btn-ghost !px-4 !py-2 !text-xs" pendingText="...">{c.active ? "To'xtatish" : "Yoqish"}</SubmitButton>
                </form>
                {c.uses === 0 && (
                  <form action={togglePromo}>
                    <input type="hidden" name="code" value={c.code} />
                    <input type="hidden" name="op" value="delete" />
                    <SubmitButton className="grid h-9 w-9 place-items-center rounded-full border border-danger/40 text-danger hover:bg-danger/10" pendingText="">
                      <Icon name="delete" className="!text-[18px]" />
                    </SubmitButton>
                  </form>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </AdminShell>
  );
}

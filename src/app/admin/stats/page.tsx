import Link from "next/link";
import { prisma } from "@/lib/db";
import { formatSum } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { AdminShell } from "../AdminShell";
import { DAY_MS, addMonths, isYm, monthName, monthShort, monthStart, tkDate } from "@/lib/tashkent";

export const dynamic = "force-dynamic";

// Daromadga faqat haqiqiy ijaralar kiradi: tasdiqlangan, ijaradagi va yakunlangan bronlar.
// Bron qaysi oyda boshlangan bo'lsa, uning to'liq narxi o'sha oyga yoziladi.
const PAID = ["CONFIRMED", "ACTIVE", "DONE"] as const;
const HISTORY = 6;

const sum = (n: number) => `${formatSum(n)} so'm`;

export default async function AdminStats({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const sp = await searchParams;
  const current = tkDate().slice(0, 7);
  const ym = isYm(sp.m) && sp.m <= current ? sp.m : current;
  const prev = addMonths(ym, -1);
  const from = monthStart(addMonths(ym, -(HISTORY - 1)));
  const mStart = monthStart(ym);
  const mEnd = monthStart(addMonths(ym, 1));
  const daysInMonth = Math.round((mEnd.getTime() - mStart.getTime()) / DAY_MS);

  const [rows, cars, cancelled] = await Promise.all([
    prisma.booking.findMany({
      where: { status: { in: [...PAID] }, startAt: { lt: mEnd }, endAt: { gt: from } },
      select: { carId: true, startAt: true, endAt: true, days: true, totalPrice: true },
    }),
    prisma.car.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true, brand: true, model: true, isVisible: true } }),
    prisma.booking.count({ where: { status: "CANCELLED", startAt: { gte: mStart, lt: mEnd } } }),
  ]);

  const monthOf = (d: Date) => tkDate(d).slice(0, 7);
  const inMonth = (m: string) => rows.filter((b) => monthOf(b.startAt) === m);
  const revenue = (m: string) => inMonth(m).reduce((s, b) => s + (b.totalPrice ?? 0), 0);

  const thisRows = inMonth(ym);
  const thisRev = revenue(ym);
  const prevRev = revenue(prev);
  const change = prevRev > 0 ? Math.round(((thisRev - prevRev) / prevRev) * 100) : null;
  const priced = thisRows.filter((b) => b.totalPrice);
  const avg = priced.length ? Math.round(thisRev / priced.length) : 0;
  const noPrice = thisRows.length - priced.length;

  // Mashina shu oyda necha kun ijarada bo'lgani (oy chegarasidan chiqqan qismi hisoblanmaydi)
  const busyDays = (carId: string) => {
    let ms = 0;
    for (const b of rows) {
      if (b.carId !== carId) continue;
      const s = Math.max(b.startAt.getTime(), mStart.getTime());
      const e = Math.min(b.endAt.getTime(), mEnd.getTime());
      if (e > s) ms += e - s;
    }
    return Math.min(daysInMonth, Math.round(ms / DAY_MS));
  };

  const perCar = cars
    .map((c) => {
      const list = thisRows.filter((b) => b.carId === c.id);
      const busy = busyDays(c.id);
      return { ...c, count: list.length, revenue: list.reduce((s, b) => s + (b.totalPrice ?? 0), 0), busy, load: Math.round((busy / daysInMonth) * 100) };
    })
    .filter((c) => c.isVisible || c.count > 0)
    .sort((a, b) => b.revenue - a.revenue || b.busy - a.busy);
  const totalBusy = perCar.reduce((s, c) => s + c.busy, 0);
  const fleetLoad = perCar.length ? Math.round((totalBusy / (perCar.length * daysInMonth)) * 100) : 0;
  const best = perCar.find((c) => c.revenue > 0);

  const months = Array.from({ length: HISTORY }, (_, i) => addMonths(ym, i - (HISTORY - 1)));
  const history = months.map((m) => ({ m, value: revenue(m), count: inMonth(m).length }));
  const maxRev = Math.max(1, ...history.map((h) => h.value));

  const cards = [
    { label: `${monthName(ym)} daromadi`, value: sum(thisRev), icon: "account_balance_wallet", note: change === null ? `O'tgan oy: ${sum(prevRev)}` : `O'tgan oyga nisbatan ${change >= 0 ? "+" : ""}${change}%`, good: change === null ? undefined : change >= 0 },
    { label: "Ijaralar soni", value: String(thisRows.length), icon: "key", note: cancelled ? `Bekor qilingan: ${cancelled}` : "Bekor qilingan yo'q" },
    { label: "O'rtacha bron summasi", value: avg ? sum(avg) : "—", icon: "receipt_long", note: priced.length ? `${priced.length} ta narxli bron bo'yicha` : "Narxli bron yo'q" },
    { label: "Mashinalar bandligi", value: `${fleetLoad}%`, icon: "insights", note: `${totalBusy} ijara kuni / ${perCar.length} mashina` },
  ];

  return (
    <AdminShell active="stats">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">Daromad hisoboti</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/admin/stats?m=${prev}`} className="grid h-10 w-10 place-items-center rounded-full border border-line text-muted hover:text-fg" aria-label="Oldingi oy"><Icon name="chevron_left" /></Link>
          <span className="min-w-36 text-center font-display text-sm font-bold capitalize">{monthName(ym)}</span>
          {ym < current ? (
            <Link href={`/admin/stats?m=${addMonths(ym, 1)}`} className="grid h-10 w-10 place-items-center rounded-full border border-line text-muted hover:text-fg" aria-label="Keyingi oy"><Icon name="chevron_right" /></Link>
          ) : <span className="h-10 w-10" />}
          <a href={`/api/admin/export?m=${ym}`} className="btn-gold !px-4 !py-2 !text-xs" download><Icon name="upload_file" className="!text-[18px]" />Excel&apos;ga yuklab olish</a>
        </div>
      </div>
      <p className="mt-1 text-xs text-muted">Faqat tasdiqlangan, ijaradagi va yakunlangan bronlar hisoblanadi. Bron qaysi oyda boshlangan bo&apos;lsa, uning summasi o&apos;sha oyga yoziladi.</p>
      {noPrice > 0 && (
        <p className="mt-4 rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm text-gold">Bu oyda {noPrice} ta bronning narxi yo&apos;q, ular daromadga qo&apos;shilmadi. Mashinaga narx qo&apos;ying yoki bronni qo&apos;lda kiritganda summani yozing.</p>
      )}

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="card p-4">
            <Icon name={c.icon} className="text-gold" />
            <p className="mt-2 font-display text-xl font-bold">{c.value}</p>
            <p className="text-xs text-muted">{c.label}</p>
            <p className={`mt-1 text-xs ${c.good === true ? "text-emerald-300" : c.good === false ? "text-danger" : "text-dim"}`}>{c.note}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-5">
        <section className="card p-5 lg:col-span-2">
          <h2 className="font-display font-bold">Oxirgi {HISTORY} oy</h2>
          <div className="mt-5 flex h-48 items-end gap-2">
            {history.map((h) => (
              <Link key={h.m} href={`/admin/stats?m=${h.m}`} className="group flex h-full flex-1 flex-col justify-end text-center" title={`${monthName(h.m)}: ${sum(h.value)}, ${h.count} ta ijara`}>
                <span className="mb-1 text-[10px] text-dim group-hover:text-fg">{h.value ? `${Math.round(h.value / 1_000_000 * 10) / 10} mln` : ""}</span>
                <span className={`w-full rounded-t-md ${h.m === ym ? "bg-gold" : "bg-raised group-hover:bg-gold/40"}`} style={{ height: `${Math.max(2, (h.value / maxRev) * 100)}%` }} />
                <span className={`mt-2 text-xs capitalize ${h.m === ym ? "font-bold text-gold" : "text-muted"}`}>{monthShort(h.m)}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="card overflow-hidden lg:col-span-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 p-5 pb-3">
            <h2 className="font-display font-bold">Mashinalar bo&apos;yicha</h2>
            {best && <p className="text-xs text-muted">Eng ko&apos;p daromad: <span className="font-semibold text-gold">{best.brand} {best.model}</span></p>}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-y border-line text-left text-[10px] uppercase tracking-wider text-dim">
                  <th className="px-5 py-2 font-bold">Mashina</th>
                  <th className="px-3 py-2 font-bold">Ijara</th>
                  <th className="px-3 py-2 font-bold">Bandlik</th>
                  <th className="px-5 py-2 text-right font-bold">Daromad</th>
                </tr>
              </thead>
              <tbody>
                {perCar.length === 0 && <tr><td colSpan={4} className="px-5 py-8 text-center text-muted">Mashina yo&apos;q</td></tr>}
                {perCar.map((c) => (
                  <tr key={c.id} className="border-b border-line/60 last:border-0">
                    <td className="px-5 py-3 font-semibold">{c.brand} {c.model}{!c.isVisible && <span className="ml-2 text-xs font-normal text-dim">(yashirin)</span>}</td>
                    <td className="px-3 py-3 text-muted">{c.count} ta</td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <span className="h-1.5 w-20 overflow-hidden rounded-full bg-raised"><span className="block h-full bg-gold" style={{ width: `${c.load}%` }} /></span>
                        <span className="text-xs text-muted">{c.busy} kun</span>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-right font-semibold">{c.revenue ? sum(c.revenue) : <span className="text-dim">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}

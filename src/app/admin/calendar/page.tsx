import Link from "next/link";
import type { BookingStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { BLOCKING_STATUSES } from "@/lib/busy";
import { Icon } from "@/components/Icon";
import { AdminShell } from "../AdminShell";
import { DAY_MS, addDays, dayStart, isYmd, tkDate } from "@/lib/tashkent";

export const dynamic = "force-dynamic";

const SPAN = 14;
const WEEKDAY = ["Ya", "Du", "Se", "Ch", "Pa", "Ju", "Sh"];
const CELL: Record<string, string> = {
  NEW: "bg-gold text-ink",
  CONFIRMED: "bg-sky-500/30 text-sky-100",
  ACTIVE: "bg-emerald-500/30 text-emerald-100",
  CLASH: "bg-danger/80 text-ink",
};
const LABEL: Partial<Record<BookingStatus, string>> = { NEW: "Yangi (javob kutmoqda)", CONFIRMED: "Tasdiqlangan", ACTIVE: "Ijarada" };
const CAR_STATUS = { AVAILABLE: "", RENTED: "Ijarada", SERVICE: "Ta'mirda" } as const;

const time = (d: Date) => new Intl.DateTimeFormat("ru-RU", { timeStyle: "short", timeZone: "Asia/Tashkent" }).format(d);
const dm = (d: Date) => new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "2-digit", timeZone: "Asia/Tashkent" }).format(d);

type B = { id: string; code: string; carId: string; name: string; status: BookingStatus; startAt: Date; endAt: Date };
type Run = { kind: "free"; day: string } | { kind: "booking"; b: B; days: number; clash: boolean };

export default async function AdminCalendar({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const sp = await searchParams;
  const today = tkDate();
  const from = isYmd(sp.from) ? sp.from : today;
  const days = Array.from({ length: SPAN }, (_, i) => addDays(from, i));
  const winStart = dayStart(from);
  const winEnd = new Date(winStart.getTime() + SPAN * DAY_MS);

  const [cars, bookings] = await Promise.all([
    prisma.car.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true, brand: true, model: true, status: true, isVisible: true } }),
    prisma.booking.findMany({
      where: { status: { in: [...BLOCKING_STATUSES] }, startAt: { lt: winEnd }, endAt: { gt: winStart } },
      select: { id: true, code: true, carId: true, name: true, status: true, startAt: true, endAt: true },
      orderBy: { startAt: "asc" },
    }),
  ]);
  const shown = cars.filter((c) => c.isVisible || bookings.some((b) => b.carId === c.id));

  // Har bir kun uchun o'sha kunning ko'p qismini egallagan bron. Qo'shni kunlardagi bir xil bron bitta chiziq bo'ladi.
  function rowRuns(carId: string): Run[] {
    const list = bookings.filter((b) => b.carId === carId);
    const clash = new Set<string>();
    for (const a of list) for (const b of list) if (a.id < b.id && a.startAt < b.endAt && b.startAt < a.endAt) { clash.add(a.id); clash.add(b.id); }
    const runs: Run[] = [];
    for (const day of days) {
      const s = dayStart(day).getTime();
      const e = s + DAY_MS;
      let pick: B | null = null;
      let most = 0;
      for (const b of list) {
        const cover = Math.min(e, b.endAt.getTime()) - Math.max(s, b.startAt.getTime());
        if (cover > most) { most = cover; pick = b; }
      }
      const last = runs[runs.length - 1];
      if (!pick) runs.push({ kind: "free", day });
      else if (last?.kind === "booking" && last.b.id === pick.id) last.days++;
      else runs.push({ kind: "booking", b: pick, days: 1, clash: clash.has(pick.id) });
    }
    return runs;
  }

  return (
    <AdminShell active="calendar">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">Bandlik kalendari</h1>
        <div className="flex items-center gap-2">
          <Link href={`/admin/calendar?from=${addDays(from, -7)}`} className="grid h-10 w-10 place-items-center rounded-full border border-line text-muted hover:text-fg" aria-label="Bir hafta oldin"><Icon name="chevron_left" /></Link>
          <Link href="/admin/calendar" className={`rounded-full border px-4 py-2 text-xs font-bold ${from === today ? "border-gold/60 bg-gold/15 text-gold" : "border-line text-muted hover:text-fg"}`}>Bugun</Link>
          <Link href={`/admin/calendar?from=${addDays(from, 7)}`} className="grid h-10 w-10 place-items-center rounded-full border border-line text-muted hover:text-fg" aria-label="Bir hafta keyin"><Icon name="chevron_right" /></Link>
          <Link href="/admin/new" className="btn-gold !px-4 !py-2 !text-xs"><Icon name="add" className="!text-[18px]" />Bron qo&apos;shish</Link>
        </div>
      </div>
      <p className="mt-1 text-xs text-muted">Hamma mashinalar {SPAN} kun uchun. Bronni ochish uchun ustiga bosing. Bo&apos;sh katakni bossangiz, shu mashina va sanaga yangi bron qo&apos;shiladi.</p>
      <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted">
        {(["NEW", "CONFIRMED", "ACTIVE"] as const).map((s) => (
          <span key={s} className="flex items-center gap-1.5"><span className={`h-3 w-5 rounded ${CELL[s]}`} />{LABEL[s]}</span>
        ))}
        <span className="flex items-center gap-1.5"><span className={`h-3 w-5 rounded ${CELL.CLASH}`} />Sanalar ustma-ust</span>
      </div>

      <div className="card mt-4 overflow-x-auto p-0">
        <table className="w-full min-w-[900px] table-fixed border-collapse text-xs">
          <colgroup><col className="w-44" />{days.map((d) => <col key={d} />)}</colgroup>
          <thead>
            <tr className="border-b border-line">
              <th className="sticky left-0 z-10 bg-card px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-dim">Mashina</th>
              {days.map((d) => {
                const ofDay = new Date(dayStart(d).getTime() + 12 * 3_600_000);
                const wdx = new Date(`${d}T12:00:00Z`).getUTCDay();
                return (
                  <th key={d} className={`px-1 py-2 text-center font-semibold ${d === today ? "text-gold" : wdx === 0 || wdx === 6 ? "text-muted" : "text-fg"}`}>
                    <div className="text-[10px] font-normal text-dim">{WEEKDAY[wdx]}</div>
                    {dm(ofDay)}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && <tr><td colSpan={SPAN + 1} className="p-8 text-center text-muted">Mashina yo&apos;q</td></tr>}
            {shown.map((c) => (
              <tr key={c.id} className="border-b border-line/60 last:border-0">
                <th className="sticky left-0 z-10 bg-card px-3 py-2 text-left font-semibold">
                  <span className="block truncate">{c.brand} {c.model}</span>
                  {CAR_STATUS[c.status] && <span className={`text-[10px] font-bold uppercase ${c.status === "SERVICE" ? "text-danger" : "text-emerald-300"}`}>{CAR_STATUS[c.status]}</span>}
                </th>
                {rowRuns(c.id).map((r) =>
                  r.kind === "free" ? (
                    <td key={r.day} className={`h-12 border-l border-line/40 p-0.5 ${r.day === today ? "bg-gold/5" : ""}`}>
                      {r.day >= today && c.status !== "SERVICE" ? (
                        <Link href={`/admin/new?car=${c.id}&date=${r.day}`} className="grid h-full w-full place-items-center rounded text-transparent hover:bg-gold/10 hover:text-gold" aria-label={`${c.brand} ${c.model}, ${r.day}: bron qo'shish`}>
                          <Icon name="add" className="!text-[16px]" />
                        </Link>
                      ) : null}
                    </td>
                  ) : (
                    <td key={r.b.id + r.days} colSpan={r.days} className="h-12 border-l border-line/40 p-0.5">
                      <Link href={`/admin?q=${r.b.code}`} title={`#${r.b.code} · ${r.b.name}\n${dm(r.b.startAt)} ${time(r.b.startAt)} → ${dm(r.b.endAt)} ${time(r.b.endAt)}\n${LABEL[r.b.status] ?? ""}`}
                        className={`flex h-full flex-col justify-center overflow-hidden rounded px-2 leading-tight hover:ring-2 hover:ring-gold ${CELL[r.clash ? "CLASH" : r.b.status]}`}>
                        <span className="truncate font-bold">{r.b.name}</span>
                        <span className="truncate opacity-80">{time(r.b.startAt)} → {dm(r.b.endAt)} {time(r.b.endAt)}</span>
                      </Link>
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}

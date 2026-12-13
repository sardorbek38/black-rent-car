import Link from "next/link";
import { prisma } from "@/lib/db";
import { prettyPhone } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { AdminShell } from "../AdminShell";
import { addToBlacklist, removeFromBlacklist } from "../actions";
import { SubmitButton } from "../ui";

export const dynamic = "force-dynamic";

const fmt = (d: Date) => new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeZone: "Asia/Tashkent" }).format(d);

export default async function BlacklistPage() {
  const list = await prisma.blacklist.findMany({ orderBy: { createdAt: "desc" } });
  const counts = list.length
    ? await prisma.booking.groupBy({ by: ["phone"], where: { phone: { in: list.map((b) => b.phone) } }, _count: true })
    : [];
  return (
    <AdminShell active="bookings">
      <Link href="/admin" className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg"><Icon name="chevron_left" className="!text-[18px]" />Bronlar</Link>
      <h1 className="mt-2 font-display text-2xl font-bold">Qora ro&apos;yxat ({list.length})</h1>
      <p className="mt-1 text-xs text-muted">Bu raqamlar bron qilsa, bron bloklanmaydi, lekin admin panelda qizil belgi chiqadi va Telegram xabarida ogohlantiriladi.</p>

      <form action={addToBlacklist} className="card mt-5 flex flex-wrap items-end gap-3 p-4">
        <input type="hidden" name="back" value="/admin/blacklist" />
        <label className="min-w-48 flex-1"><span className="label">Telefon</span><input name="phone" required inputMode="tel" placeholder="+998 90 123 45 67" className="field" /></label>
        <label className="min-w-60 flex-[2]"><span className="label">Sabab</span><input name="reason" maxLength={300} placeholder="Masalan: mashinani urib qaytardi, to'lamadi" className="field" /></label>
        <SubmitButton pendingText="Qo'shilmoqda..."><Icon name="block" className="!text-[18px]" />Qo&apos;shish</SubmitButton>
      </form>

      <div className="mt-4 space-y-2">
        {list.length === 0 && <p className="card p-8 text-center text-muted">Qora ro&apos;yxat bo&apos;sh.</p>}
        {list.map((b) => (
          <div key={b.phone} className="card flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <Link href={`/admin?q=${encodeURIComponent(b.phone.slice(-9))}`} className="font-semibold hover:text-gold">{prettyPhone(b.phone)}</Link>
              <p className="text-sm text-danger">{b.reason}</p>
              <p className="text-xs text-dim">Qo&apos;shilgan: {fmt(b.createdAt)} · bronlari: {counts.find((c) => c.phone === b.phone)?._count ?? 0} ta</p>
            </div>
            <form action={removeFromBlacklist}>
              <input type="hidden" name="phone" value={b.phone} />
              <input type="hidden" name="back" value="/admin/blacklist" />
              <SubmitButton className="btn-ghost !px-4 !py-2 !text-xs" pendingText="...">Ro&apos;yxatdan chiqarish</SubmitButton>
            </form>
          </div>
        ))}
      </div>
    </AdminShell>
  );
}

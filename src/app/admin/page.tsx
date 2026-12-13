import Link from "next/link";
import type { BookingStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { formatSum, prettyPhone } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { RemindersBanner } from "./Reminders";
import { AdminShell } from "./AdminShell";
import { addToBlacklist, deleteBookingDocuments, removeFromBlacklist, updateBooking } from "./actions";
import { yandexLink } from "@/lib/geo";
import { DeleteDocsButton, SubmitButton } from "./ui";

export const dynamic = "force-dynamic";

const LABEL: Record<BookingStatus, string> = { NEW: "Yangi", CONFIRMED: "Tasdiqlandi", ACTIVE: "Ijarada", DONE: "Yakunlandi", CANCELLED: "Bekor qilindi" };
const COLOR: Record<BookingStatus, string> = {
  NEW: "bg-gold text-ink", CONFIRMED: "bg-sky-500/20 text-sky-300", ACTIVE: "bg-emerald-500/20 text-emerald-300",
  DONE: "bg-raised text-muted", CANCELLED: "bg-danger/15 text-danger",
};
// Bir bosishda holatni o'zgartirish tugmalari
const QUICK: Record<BookingStatus, { to: BookingStatus; label: string; icon: string; danger?: boolean }[]> = {
  NEW: [{ to: "CONFIRMED", label: "Tasdiqlash", icon: "check_circle" }, { to: "CANCELLED", label: "Bekor qilish", icon: "cancel", danger: true }],
  CONFIRMED: [{ to: "ACTIVE", label: "Mashina berildi", icon: "key" }, { to: "CANCELLED", label: "Bekor qilish", icon: "cancel", danger: true }],
  ACTIVE: [{ to: "DONE", label: "Qaytarildi", icon: "task_alt" }],
  DONE: [],
  CANCELLED: [],
};
function MapLink({ lat, lng }: { lat: number | null; lng: number | null }) {
  if (lat == null || lng == null) return null;
  return <a href={yandexLink(lat, lng)} target="_blank" rel="noreferrer" className="whitespace-nowrap text-xs font-bold text-gold">📍 xaritada</a>;
}

// Mijoz yuklagan prava/pasport suratlari. Rasm faqat admin cookie bilan ochiladigan manzildan keladi.
function Documents({ bookingId, docs, back }: { bookingId: string; docs: { id: string; kind: "LICENSE" | "PASSPORT" }[]; back: string }) {
  if (!docs.length) return <p className="mt-3 flex items-center gap-1.5 text-xs text-dim"><Icon name="id_card" className="!text-[16px]" />Hujjat yuklanmagan</p>;
  return (
    <div className="mt-3 rounded-lg border border-line p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-dim"><Icon name="lock" className="!text-[14px]" />Hujjatlar (faqat admin ko&apos;radi)</p>
        <DeleteDocsButton action={deleteBookingDocuments} id={bookingId} back={back} />
      </div>
      <div className="mt-2 flex flex-wrap gap-3">
        {docs.map((d) => (
          <a key={d.id} href={`/api/admin/documents/${d.id}`} target="_blank" rel="noreferrer" className="group block w-36">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/admin/documents/${d.id}`} alt={DOC_LABEL[d.kind]} loading="lazy" className="h-24 w-36 rounded-md border border-line bg-raised object-cover group-hover:border-gold" />
            <span className="mt-1 flex items-center gap-1 text-xs text-muted group-hover:text-gold">{DOC_LABEL[d.kind]}<Icon name="open_in_new" className="!text-[12px]" /></span>
          </a>
        ))}
      </div>
    </div>
  );
}
const DOC_LABEL = { LICENSE: "Haydovchilik guvohnomasi", PASSPORT: "Pasport" } as const;

const fmt = (d: Date) => new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Tashkent" }).format(d);

export default async function AdminBookings({ searchParams }: { searchParams: Promise<{ status?: string; clash?: string; q?: string }> }) {
  const sp = await searchParams;
  const status = (Object.keys(LABEL) as BookingStatus[]).find((s) => s === sp.status);
  // Qidiruv: BR-kod, telefon raqami (kamida 4 raqam) yoki ism bo'yicha
  const q = (sp.q ?? "").trim().slice(0, 60);
  const digits = q.replace(/\D/g, "");
  const search: Prisma.BookingWhereInput | undefined = !q ? undefined
    : /^br-?\d+$/i.test(q) ? { code: { contains: digits } }
    : digits.length >= 4 && /^[\d\s+()-]+$/.test(q) ? { phone: { contains: digits.length > 9 ? digits.slice(-9) : digits } }
    : { OR: [{ name: { contains: q, mode: "insensitive" } }, { code: { contains: q.toUpperCase() } }] };
  const startOfDay = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Tashkent" }) + "T00:00:00+05:00");
  const monthAgo = new Date(Date.now() - 30 * 86_400_000);

  const [bookings, counts, today, month, active] = await Promise.all([
    prisma.booking.findMany({ where: { ...(status && { status }), ...search }, include: { car: { select: { brand: true, model: true } }, documents: { select: { id: true, kind: true }, orderBy: { createdAt: "asc" } }, customer: { select: { status: true, documents: { select: { id: true, kind: true } } } } }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.booking.groupBy({ by: ["status"], _count: true }),
    prisma.booking.count({ where: { createdAt: { gte: startOfDay } } }),
    prisma.booking.count({ where: { createdAt: { gte: monthAgo } } }),
    prisma.booking.count({ where: { status: "ACTIVE" } }),
  ]);
  const black = new Map((await prisma.blacklist.findMany({ where: { phone: { in: [...new Set(bookings.map((b) => b.phone))] } } })).map((x) => [x.phone, x.reason]));
  const blackCount = await prisma.blacklist.count();
  const backParams = new URLSearchParams({ ...(status && { status }), ...(q && { q }) }).toString();
  const back = backParams ? `/admin?${backParams}` : "/admin";
  const withQ = (st?: BookingStatus) => { const p = new URLSearchParams({ ...(st && { status: st }), ...(q && { q }) }).toString(); return p ? `/admin?${p}` : "/admin"; };
  const clashCode = sp.clash && /^BR-\d{6}$/.test(sp.clash) ? sp.clash : null;
  const countOf = (s: BookingStatus) => counts.find((c) => c.status === s)?._count ?? 0;

  // Bir mashinaga tasdiqlangan bronlar ustma-ust tushsa ogohlantirish
  const live = bookings.filter((b) => b.status === "CONFIRMED" || b.status === "ACTIVE");
  const clash = new Set<string>();
  for (const a of live) for (const b of live)
    if (a.id < b.id && a.carId === b.carId && a.startAt < b.endAt && b.startAt < a.endAt) { clash.add(a.id); clash.add(b.id); }

  const stats = [
    { label: "Bugungi so'rovlar", value: today, icon: "today" },
    { label: "Yangi (javob kutmoqda)", value: countOf("NEW"), icon: "notifications_active" },
    { label: "Hozir ijarada", value: active, icon: "key" },
    { label: "30 kunda bronlar", value: month, icon: "insights" },
  ];

  return (
    <AdminShell active="bookings">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">Bronlar</h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/blacklist" className="btn-ghost !px-4 !py-2 !text-xs"><Icon name="block" className="!text-[18px]" />Qora ro&apos;yxat ({blackCount})</Link>
          <Link href="/admin/new" className="btn-gold !px-4 !py-2 !text-xs"><Icon name="add" className="!text-[18px]" />Bron qo&apos;shish</Link>
        </div>
      </div>
      <p className="mt-1 text-xs text-muted">Yangi, tasdiqlangan va ijaradagi bronlar mashina sanasini band qiladi: saytda va ilovada shu kunlar band ko'rinadi. Bekor qilsangiz, sana bo'shaydi.</p>
      {clashCode && (
        <p className="mt-4 flex items-center gap-2 rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
          <Icon name="error" className="!text-[18px]" />
          Saqlanmadi: bu mashina shu sanalarga #{clashCode} bron bilan allaqachon tasdiqlangan. Avval o&apos;sha bronni bekor qiling yoki sanani o&apos;zgartiring.
        </p>
      )}
      <RemindersBanner />
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="card p-4">
            <Icon name={s.icon} className="text-gold" />
            <p className="mt-2 font-display text-2xl font-bold">{s.value}</p>
            <p className="text-xs text-muted">{s.label}</p>
          </div>
        ))}
      </div>

      <form action="/admin" className="mt-6 flex gap-2">
        {status && <input type="hidden" name="status" value={status} />}
        <label className="relative flex-1">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 !text-[18px] text-dim" />
          <input name="q" defaultValue={q} placeholder="Qidirish: ism, telefon yoki BR-kod" className="field !py-2 !pl-10 text-sm" />
        </label>
        <button className="btn-ghost !px-4 !py-2 !text-xs">Qidirish</button>
        {q && <Link href={status ? `/admin?status=${status}` : "/admin"} className="btn-ghost !px-4 !py-2 !text-xs" aria-label="Qidiruvni tozalash"><Icon name="close" className="!text-[16px]" /></Link>}
      </form>

      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        <Link href={withQ()} className={`whitespace-nowrap rounded-full border px-4 py-2 text-xs font-bold ${!status ? "border-gold/60 bg-gold/15 text-gold" : "border-line text-muted"}`}>Barchasi</Link>
        {(Object.keys(LABEL) as BookingStatus[]).map((s) => (
          <Link key={s} href={withQ(s)} className={`whitespace-nowrap rounded-full border px-4 py-2 text-xs font-bold ${status === s ? "border-gold/60 bg-gold/15 text-gold" : "border-line text-muted"}`}>
            {LABEL[s]} ({countOf(s)})
          </Link>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        {bookings.length === 0 && <p className="card p-10 text-center text-muted">{q ? `"${q}" bo'yicha bron topilmadi.` : "Hozircha bron yo'q."}</p>}
        {bookings.map((b) => (
          <div key={b.id} className={`card p-4 md:p-5 ${black.has(b.phone) ? "!border-red-600/70" : b.status === "NEW" ? "border-gold/50" : ""}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display font-bold">#{b.code}</span>
                  <span className={`badge ${COLOR[b.status]}`}>{LABEL[b.status]}</span>
                  {clash.has(b.id) && <span className="badge bg-danger/20 text-danger">Sanalar ustma-ust!</span>}
                  {black.has(b.phone) && <span className="badge bg-red-600 text-white">Qora ro&apos;yxatda</span>}
                </div>
                <p className="mt-1 text-xs text-dim">Yuborildi: {fmt(b.createdAt)} · til: {b.locale}</p>
              </div>
              <div className="text-right">
                <p className="font-display text-lg font-bold text-gold">{b.totalPrice ? `${formatSum(b.totalPrice)} so'm` : "narx yo'q"}</p>
                {b.promoCode && <p className="text-xs text-muted">Promo {b.promoCode}{b.discount ? `: −${formatSum(b.discount)} so'm` : ""}</p>}
              </div>
            </div>
            <div className="mt-4 grid gap-3 text-sm md:grid-cols-4">
              <div><p className="text-[10px] font-bold uppercase tracking-wider text-dim">Mashina</p><p className="font-semibold">{b.car.brand} {b.car.model}</p></div>
              <div><p className="text-[10px] font-bold uppercase tracking-wider text-dim">Muddat</p><p>{fmt(b.startAt)} → {fmt(b.endAt)} <span className="text-muted">({b.days} kun)</span></p></div>
              <div><p className="text-[10px] font-bold uppercase tracking-wider text-dim">Mijoz</p><p>{b.name}</p><a href={`tel:${b.phone}`} className="font-semibold text-gold">{prettyPhone(b.phone)}</a></div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-dim">Joy</p>
                <p>{b.pickupType === "DELIVERY" ? `Yetkazish: ${b.address}` : "Ofisdan"} <MapLink lat={b.lat} lng={b.lng} /></p>
                {b.returnType && <p className="mt-1 text-muted">↩ {b.returnType === "DELIVERY" ? `Qaytarish: ${b.retAddress}` : "Ofisga qaytaradi"} <MapLink lat={b.retLat} lng={b.retLng} /></p>}
              </div>
            </div>
            {b.comment && <p className="mt-3 rounded-lg bg-raised p-3 text-sm text-muted">💬 {b.comment}</p>}
            {b.customer && b.customer.documents.length > 0 ? (
              <div className="mt-3 rounded-lg border border-line p-3">
                <p className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-dim">
                  <Icon name="badge" className="!text-[14px]" />Profil hujjatlari
                  <Link href="/admin/customers" className={`badge normal-case tracking-normal ${b.customer.status === "VERIFIED" ? "bg-emerald-500/20 text-emerald-300" : b.customer.status === "REJECTED" ? "bg-danger/15 text-danger" : "bg-gold text-ink"}`}>
                    {b.customer.status === "VERIFIED" ? "Tasdiqlangan" : b.customer.status === "REJECTED" ? "Rad etilgan" : "Tekshirish kerak"}
                  </Link>
                </p>
                <div className="mt-2 flex flex-wrap gap-3">
                  {b.customer.documents.map((d) => (
                    <a key={d.id} href={`/api/admin/documents/${d.id}`} target="_blank" rel="noreferrer" className="group block w-36">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/admin/documents/${d.id}`} alt={DOC_LABEL[d.kind]} loading="lazy" className="h-24 w-36 rounded-md border border-line bg-raised object-cover group-hover:border-gold" />
                      <span className="mt-1 block text-xs text-muted group-hover:text-gold">{DOC_LABEL[d.kind]}</span>
                    </a>
                  ))}
                </div>
              </div>
            ) : null}
            {b.documents.length > 0 || !b.customer?.documents.length ? <Documents bookingId={b.id} docs={b.documents} back={back} /> : null}
            {QUICK[b.status].length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                {QUICK[b.status].map((q) => (
                  <form key={q.to} action={updateBooking}>
                    <input type="hidden" name="id" value={b.id} />
                    <input type="hidden" name="status" value={q.to} />
                    <input type="hidden" name="back" value={back} />
                    <SubmitButton className={q.danger ? "btn-ghost !border-danger/40 !px-4 !py-2 !text-xs !text-danger" : "btn-gold !px-4 !py-2 !text-xs"}>
                      <Icon name={q.icon} className="!text-[16px]" />{q.label}
                    </SubmitButton>
                  </form>
                ))}
              </div>
            )}
            {black.has(b.phone) ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-600/50 bg-red-600/10 p-3 text-sm">
                <p className="flex items-center gap-2 text-danger"><Icon name="block" className="!text-[18px]" />Qora ro&apos;yxat sababi: {black.get(b.phone)}</p>
                <form action={removeFromBlacklist}>
                  <input type="hidden" name="phone" value={b.phone} />
                  <input type="hidden" name="back" value={back} />
                  <SubmitButton className="text-xs font-bold text-muted hover:text-fg" pendingText="...">Ro&apos;yxatdan chiqarish</SubmitButton>
                </form>
              </div>
            ) : (
              <details className="mt-3 text-sm">
                <summary className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-dim hover:text-danger"><Icon name="block" className="!text-[14px]" />Qora ro&apos;yxatga qo&apos;shish</summary>
                <form action={addToBlacklist} className="mt-2 flex flex-wrap gap-2">
                  <input type="hidden" name="phone" value={b.phone} />
                  <input type="hidden" name="back" value={back} />
                  <input name="reason" required maxLength={300} placeholder="Sabab: masalan, mashinani urib qaytardi" className="field !w-auto min-w-0 flex-1 !py-2 text-sm" />
                  <SubmitButton className="inline-flex items-center gap-1 rounded-full bg-red-600 px-4 py-2 text-xs font-bold uppercase text-white hover:bg-red-700" pendingText="...">Qo&apos;shish</SubmitButton>
                </form>
              </details>
            )}
            <form action={updateBooking} className="mt-3 flex flex-wrap items-center gap-2">
              <input type="hidden" name="id" value={b.id} />
              <input type="hidden" name="back" value={back} />
              <select name="status" defaultValue={b.status} className="field !w-auto !py-2 text-sm">
                {(Object.keys(LABEL) as BookingStatus[]).map((s) => <option key={s} value={s}>{LABEL[s]}</option>)}
              </select>
              <input name="adminNote" defaultValue={b.adminNote ?? ""} placeholder="Admin izohi" className="field !w-auto min-w-0 flex-1 !py-2 text-sm" />
              <SubmitButton className="btn-gold !px-5 !py-2 !text-xs" pendingText="Saqlanmoqda...">Saqlash</SubmitButton>
            </form>
          </div>
        ))}
      </div>
    </AdminShell>
  );
}

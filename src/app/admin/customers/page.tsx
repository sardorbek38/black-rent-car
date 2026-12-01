import Link from "next/link";
import type { CustomerStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { prettyPhone } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { AdminShell } from "../AdminShell";
import { verifyCustomer } from "../actions";

export const dynamic = "force-dynamic";

const CUSTOMER_LABEL: Record<CustomerStatus, string> = { PENDING: "Tekshirish kutilmoqda", VERIFIED: "Tasdiqlangan", REJECTED: "Rad etilgan", NONE: "Hujjat to'liq emas" };
const COLOR: Record<CustomerStatus, string> = { PENDING: "bg-gold text-ink", VERIFIED: "bg-emerald-500/20 text-emerald-300", REJECTED: "bg-danger/15 text-danger", NONE: "bg-raised text-muted" };
const DOC_LABEL = { LICENSE: "Haydovchilik guvohnomasi", PASSPORT: "Pasport" } as const;
const fmt = (d: Date) => new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Tashkent" }).format(d);

// Ilovada profilga bir marta yuklangan hujjatlarni tasdiqlash
export default async function AdminCustomers({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const status = (Object.keys(CUSTOMER_LABEL) as CustomerStatus[]).find((s) => s === sp.status) ?? "PENDING";
  const [customers, counts] = await Promise.all([
    prisma.customer.findMany({
      where: { status },
      include: { documents: { select: { id: true, kind: true }, orderBy: { createdAt: "asc" } }, _count: { select: { bookings: true } } },
      orderBy: { updatedAt: "desc" },
      take: 100,
    }),
    prisma.customer.groupBy({ by: ["status"], _count: true }),
  ]);
  const countOf = (s: CustomerStatus) => counts.find((c) => c.status === s)?._count ?? 0;
  const back = `/admin/customers?status=${status}`;

  return (
    <AdminShell active="customers">
      <h1 className="font-display text-2xl font-bold">Mijoz hujjatlari</h1>
      <p className="mt-1 text-xs text-muted">Mijoz ilovadagi profiliga prava va pasportni bir marta yuklaydi. Siz tasdiqlasangiz, keyingi bronlarida hujjat qayta so&apos;ralmaydi.</p>

      <div className="mt-6 flex gap-2 overflow-x-auto pb-1">
        {(["PENDING", "VERIFIED", "REJECTED", "NONE"] as CustomerStatus[]).map((s) => (
          <Link key={s} href={`/admin/customers?status=${s}`} className={`whitespace-nowrap rounded-full border px-4 py-2 text-xs font-bold ${status === s ? "border-gold/60 bg-gold/15 text-gold" : "border-line text-muted"}`}>
            {CUSTOMER_LABEL[s]} ({countOf(s)})
          </Link>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        {customers.length === 0 && <p className="card p-10 text-center text-muted">Bu bo&apos;limda mijoz yo&apos;q.</p>}
        {customers.map((c) => (
          <div key={c.id} className={`card p-4 md:p-5 ${c.status === "PENDING" ? "border-gold/50" : ""}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display font-bold">{c.name}</span>
                  <span className={`badge ${COLOR[c.status]}`}>{CUSTOMER_LABEL[c.status]}</span>
                  {c.phoneVerified && <span className="badge bg-emerald-500/10 text-emerald-300" title="Raqam SMS kod bilan tasdiqlangan">Akkaunt</span>}
                </div>
                <a href={`tel:${c.phone}`} className="mt-1 block font-semibold text-gold">{prettyPhone(c.phone)}</a>
                <p className="mt-1 text-xs text-dim">Yangilandi: {fmt(c.updatedAt)} · bronlar: {c._count.bookings}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-3">
              {c.documents.map((d) => (
                <a key={d.id} href={`/api/admin/documents/${d.id}`} target="_blank" rel="noreferrer" className="group block w-40">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/admin/documents/${d.id}`} alt={DOC_LABEL[d.kind]} loading="lazy" className="h-28 w-40 rounded-md border border-line bg-raised object-cover group-hover:border-gold" />
                  <span className="mt-1 flex items-center gap-1 text-xs text-muted group-hover:text-gold">{DOC_LABEL[d.kind]}<Icon name="open_in_new" className="!text-[12px]" /></span>
                </a>
              ))}
              {c.documents.length === 0 && <p className="text-xs text-dim">Hujjat yo&apos;q</p>}
            </div>
            {c.documents.length > 0 && (
              <form action={verifyCustomer} className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                <input type="hidden" name="id" value={c.id} />
                <input type="hidden" name="back" value={back} />
                <button name="op" value="VERIFIED" className="btn-gold !px-4 !py-2 !text-xs"><Icon name="verified" className="!text-[16px]" />Tasdiqlash</button>
                <input name="adminNote" defaultValue={c.adminNote ?? ""} placeholder="Rad etish sababi (mijozga ko'rinadi)" className="field !w-auto min-w-0 flex-1 !py-2 text-sm" />
                <button name="op" value="REJECTED" className="btn-ghost !border-danger/40 !px-4 !py-2 !text-xs !text-danger"><Icon name="cancel" className="!text-[16px]" />Rad etish</button>
              </form>
            )}
          </div>
        ))}
      </div>
    </AdminShell>
  );
}

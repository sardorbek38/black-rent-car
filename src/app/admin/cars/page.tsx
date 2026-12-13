import Image from "next/image";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { formatSum } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { RemindersBanner } from "../Reminders";
import { AdminShell } from "../AdminShell";
import { deleteCar } from "../actions";
import { DeleteCarButton } from "../ui";

export const dynamic = "force-dynamic";

const STATUS = { AVAILABLE: "Bo'sh", RENTED: "Ijarada", SERVICE: "Ta'mirda" } as const;

export default async function AdminCars() {
  const cars = await prisma.car.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, brand: true, model: true, images: true, pricePerDay: true, status: true, isVisible: true },
  });
  return (
    <AdminShell active="cars">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">Mashinalar ({cars.length})</h1>
        <Link href="/admin/cars/new" className="btn-gold"><Icon name="add" className="!text-[20px]" />Yangi mashina qo&apos;shish</Link>
      </div>
      {cars.some((c) => !c.pricePerDay) && (
        <p className="mt-4 rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm text-gold">Ba&apos;zi mashinalarda narx yo&apos;q. Saytda ular &quot;Narx so&apos;raladi&quot; deb ko&apos;rinadi.</p>
      )}
      <RemindersBanner />
      <p className="mt-3 text-xs text-muted">Mashinani tahrirlash va rasm yuklash uchun ustiga bosing. O&apos;chirish uchun qizil savatcha tugmasini bosing.</p>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {cars.map((c) => (
          <div key={c.id} className="card flex flex-wrap items-center gap-3 p-3 transition hover:border-gold/60">
            <Link href={`/admin/cars/${c.id}`} className="flex min-w-0 flex-1 items-center gap-4">
              <span className="relative h-16 w-28 shrink-0 overflow-hidden rounded-lg bg-raised sm:w-32">
                {c.images[0] ? <Image src={c.images[0]} alt="" fill sizes="128px" className="object-cover" />
                  : <span className="grid h-full place-items-center text-[10px] text-dim">rasm yo&apos;q</span>}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-display font-bold">{c.brand} {c.model}</span>
                <span className="mt-1 block text-sm text-gold">{c.pricePerDay ? `${formatSum(c.pricePerDay)} so'm/kun` : "narx yo'q"}</span>
                <span className="mt-1 flex gap-2 text-xs text-muted">
                  <span>{STATUS[c.status]}</span>
                  {!c.isVisible && <span className="text-danger">· yashirin</span>}
                </span>
              </span>
              <Icon name="edit" className="text-muted" />
            </Link>
            <DeleteCarButton action={deleteCar} id={c.id} name={`${c.brand} ${c.model}`} compact />
          </div>
        ))}
      </div>
    </AdminShell>
  );
}

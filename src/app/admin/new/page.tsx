import Link from "next/link";
import { prisma } from "@/lib/db";
import { Icon } from "@/components/Icon";
import { AdminShell } from "../AdminShell";
import { NewBookingForm } from "./Form";
import { addDays, isYmd, tkDate } from "@/lib/tashkent";

export const dynamic = "force-dynamic";

export default async function NewBooking({ searchParams }: { searchParams: Promise<{ car?: string; date?: string }> }) {
  const sp = await searchParams;
  const cars = await prisma.car.findMany({
    where: { status: { not: "SERVICE" } },
    orderBy: [{ isVisible: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, brand: true, model: true, pricePerDay: true, price3Days: true, price7Days: true },
  });
  const date = isYmd(sp.date) ? sp.date : tkDate();
  return (
    <AdminShell active="bookings">
      <Link href="/admin/calendar" className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg"><Icon name="chevron_left" className="!text-[18px]" />Kalendar</Link>
      <h1 className="mt-2 font-display text-2xl font-bold">Bronni qo&apos;lda qo&apos;shish</h1>
      <p className="mt-1 text-xs text-muted">Mijoz qo&apos;ng&apos;iroq qilsa yoki ofisga kelsa, shu yerda kiriting. Sana saytda va ilovada darhol band bo&apos;ladi.</p>
      <NewBookingForm
        cars={cars}
        initialCar={cars.some((c) => c.id === sp.car) ? sp.car! : cars[0]?.id ?? ""}
        initialStart={`${date}T10:00`}
        initialEnd={`${addDays(date, 1)}T10:00`}
      />
    </AdminShell>
  );
}

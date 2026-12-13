import Link from "next/link";
import { Icon } from "@/components/Icon";
import { PANEL_DAYS, dueReminders, whenText } from "@/lib/reminders";
import { tkDate } from "@/lib/tashkent";

/** Muddati yaqin sug'urta, texosmotr va moy almashtirish. Hech narsa bo'lmasa ko'rinmaydi. */
export async function RemindersBanner() {
  const due = await dueReminders(PANEL_DAYS);
  if (!due.length) return null;
  const late = due.some((r) => r.daysLeft < 0);
  return (
    <section className={`mt-4 rounded-xl border p-4 ${late ? "border-danger/50 bg-danger/10" : "border-gold/40 bg-gold/10"}`}>
      <p className={`flex items-center gap-2 text-sm font-bold ${late ? "text-danger" : "text-gold"}`}>
        <Icon name="notifications_active" className="!text-[18px]" />Mashina eslatmalari
      </p>
      <ul className="mt-2 space-y-1.5 text-sm">
        {due.map((r) => (
          <li key={r.carId + r.label}>
            <Link href={`/admin/cars/${r.carId}`} className="flex flex-wrap items-center gap-x-2 hover:text-gold">
              <span className={`h-2 w-2 rounded-full ${r.daysLeft < 0 ? "bg-danger" : r.daysLeft <= 2 ? "bg-orange-400" : "bg-gold"}`} />
              <span className="font-semibold">{r.car}</span>
              <span className="text-muted">{r.label}: {tkDate(r.date).split("-").reverse().join(".")}</span>
              <span className={r.daysLeft < 0 ? "font-bold text-danger" : "text-fg"}>({whenText(r.daysLeft)})</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

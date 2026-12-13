// Mashina hujjatlari va texnik xizmat muddatlari: sug'urta, texosmotr, moy almashtirish.
import { prisma } from "./db";
import { DAY_MS, dayStart, tkDate } from "./tashkent";

export const REMINDER_KINDS = [
  { key: "insuranceUntil", label: "Sug'urta" },
  { key: "inspectionUntil", label: "Texosmotr" },
  { key: "oilChangeAt", label: "Moy almashtirish" },
] as const;
export type ReminderKey = (typeof REMINDER_KINDS)[number]["key"];

/** Admin panelda shuncha kun oldin ko'rsatiladi */
export const PANEL_DAYS = 14;
/** Telegram'ga shuncha kun oldin har kuni yoziladi */
export const TELEGRAM_DAYS = 7;

export type Reminder = { carId: string; car: string; label: string; date: Date; daysLeft: number };

/** Muddati `withinDays` kun ichida tugaydigan yoki o'tib ketgan eslatmalar, eng shoshilinchi birinchi */
export async function dueReminders(withinDays: number): Promise<Reminder[]> {
  const today = dayStart(tkDate()).getTime();
  const limit = new Date(today + (withinDays + 1) * DAY_MS);
  const cars = await prisma.car.findMany({
    where: { OR: REMINDER_KINDS.map((k) => ({ [k.key]: { lt: limit } })) },
    select: { id: true, brand: true, model: true, isVisible: true, insuranceUntil: true, inspectionUntil: true, oilChangeAt: true },
  });
  const out: Reminder[] = [];
  for (const c of cars) {
    for (const k of REMINDER_KINDS) {
      const date = c[k.key];
      if (!date || date >= limit) continue;
      const daysLeft = Math.round((dayStart(tkDate(date)).getTime() - today) / DAY_MS);
      out.push({ carId: c.id, car: `${c.brand} ${c.model}`, label: k.label, date, daysLeft });
    }
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft);
}

export const whenText = (d: number) => (d < 0 ? `muddati ${-d} kun o'tib ketdi` : d === 0 ? "muddati bugun" : d === 1 ? "muddati ertaga" : `${d} kun qoldi`);

export function formatSum(n: number) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

export function rentalDays(start: Date, end: Date) {
  return Math.max(1, Math.ceil((end.getTime() - start.getTime()) / 86_400_000));
}

type Prices = { pricePerDay: number | null; price3Days: number | null; price7Days: number | null };

export function dailyRate(car: Prices, days: number) {
  if (days >= 7 && car.price7Days) return car.price7Days;
  if (days >= 3 && car.price3Days) return car.price3Days;
  return car.pricePerDay;
}

export function totalPrice(car: Prices, days: number) {
  const rate = dailyRate(car, days);
  return rate ? rate * days : null;
}

/** Promo-kod chegirmasi so'mda, 1000 ga yaxlitlangan (serverdagi formula bilan bir xil) */
export const discountOf = (total: number | null, percent: number) => (total ? Math.round((total * percent) / 100 / 1000) * 1000 : null);

/** "901234567" -> "90 123 45 67" */
export function formatPhoneLocal(digits: string) {
  const d = digits.replace(/\D/g, "").slice(0, 9);
  return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(" ");
}

const pad = (n: number) => String(n).padStart(2, "0");

export function formatDateTime(d: Date) {
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const MONTH_FULL = {
  uz: ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"],
  ru: ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};

/** "5-dekabrgacha band" / "Занят до 5 декабря" / "Booked until Dec 5". withTime: soati ham qo'shiladi. */
export function busyUntilText(until: Date, locale: "uz" | "ru" | "en", template: string, withTime = false) {
  const day = until.getDate();
  const m = MONTH_FULL[locale][until.getMonth()];
  const time = withTime ? `${pad(until.getHours())}:${pad(until.getMinutes())}` : "";
  let date: string;
  if (locale === "uz") date = withTime ? `${day}-${m}, ${time} ` : `${day}-${m}`;
  else if (locale === "ru") date = withTime ? `${day} ${m}, ${time}` : `${day} ${m}`;
  else date = withTime ? `${m} ${day}, ${time}` : `${m} ${day}`;
  return template.replace("{d}", date);
}

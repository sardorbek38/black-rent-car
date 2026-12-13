// Toshkent vaqti (UTC+5, yozgi vaqt yo'q) bilan sana hisoblari. Admin hisobot va kalendar ishlatadi.

export const TZ_OFFSET = "+05:00";
export const DAY_MS = 86_400_000;

/** Shu lahzaning Toshkentdagi sanasi: "2026-12-13" */
export const tkDate = (d: Date = new Date()) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Tashkent" });

/** "2026-12-13" -> o'sha kun Toshkentda 00:00 */
export const dayStart = (ymd: string) => new Date(`${ymd}T00:00:00${TZ_OFFSET}`);

/** "2026-12" -> oyning birinchi kuni Toshkentda 00:00 */
export const monthStart = (ym: string) => new Date(`${ym}-01T00:00:00${TZ_OFFSET}`);

/** "2026-12" ga n oy qo'shadi */
export function addMonths(ym: string, n: number) {
  const [y, m] = ym.split("-").map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}

/** "2026-12-13" ga n kun qo'shadi */
export const addDays = (ymd: string, n: number) => tkDate(new Date(dayStart(ymd).getTime() + n * DAY_MS + 12 * 3_600_000));

const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
export const monthName = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
};
export const monthShort = (ym: string) => MONTHS[Number(ym.split("-")[1]) - 1].slice(0, 3);

export const isYm = (s: unknown): s is string => typeof s === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(s);
export const isYmd = (s: unknown): s is string => typeof s === "string" && /^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(s) && !isNaN(+dayStart(s));

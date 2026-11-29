import { timingSafeEqual } from "crypto";

const KEY_RE = /^[a-f0-9]{32}$/;
export const isBookingKey = (v: unknown): v is string => typeof v === "string" && KEY_RE.test(v);

/** Bronning maxfiy kaliti mos keladimi (eski bronlarda kalit yo'q: ular hech kimga ochilmaydi). */
export function keyMatches(stored: string | null, given: unknown) {
  if (!stored || !isBookingKey(given)) return false;
  return timingSafeEqual(Buffer.from(stored), Buffer.from(given));
}

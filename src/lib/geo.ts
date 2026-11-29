// Xarita bilan ishlash uchun umumiy yordamchilar (OpenStreetMap: bepul, kalit kerak emas)

// Toshkent markazi: xarita shu yerdan ochiladi
export const TASHKENT: [number, number] = [41.3111, 69.2797];

// O'zbekiston atrofi: undan tashqaridagi nuqtani qabul qilmaymiz
const BOUNDS = { minLat: 37, maxLat: 46, minLng: 55.9, maxLng: 73.2 };

export function validPoint(lat: unknown, lng: unknown): { lat: number; lng: number } | null {
  const a = typeof lat === "string" ? Number(lat) : lat;
  const b = typeof lng === "string" ? Number(lng) : lng;
  if (typeof a !== "number" || typeof b !== "number" || !Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (a < BOUNDS.minLat || a > BOUNDS.maxLat || b < BOUNDS.minLng || b > BOUNDS.maxLng) return null;
  return { lat: Math.round(a * 1e6) / 1e6, lng: Math.round(b * 1e6) / 1e6 };
}

// Admin va Telegram uchun havolalar: Yandex Toshkentda ko'p ishlatiladi, Google ham qo'shimcha
export const yandexLink = (lat: number, lng: number) => `https://yandex.uz/maps/?pt=${lng},${lat}&z=17&l=map`;
export const googleLink = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat},${lng}`;

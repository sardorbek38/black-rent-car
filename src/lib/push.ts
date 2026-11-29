import { prisma } from "@/lib/db";

// Expo Push Notifications: bepul xizmat. Ilova Expo push token beradi, biz shu tokenga xabar jo'natamiz.
// EXPO_ACCESS_TOKEN ixtiyoriy (Expo hisobida "Enhanced push security" yoqilgan bo'lsa kerak).

const TOKEN_RE = /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,100}\]$/;

export function cleanPushToken(v: unknown): string | null {
  return typeof v === "string" && TOKEN_RE.test(v.trim()) ? v.trim() : null;
}

const TEXT = {
  uz: {
    CONFIRMED: ["Broningiz tasdiqlandi ✅", "#{code} broningiz tasdiqlandi. Tez orada siz bilan bog'lanamiz."],
    ACTIVE: ["Ijara boshlandi 🚗", "#{code}: yo'lingiz bexatar bo'lsin!"],
    DONE: ["Ijara yakunlandi", "#{code}: Black Rent Car'ni tanlaganingiz uchun rahmat!"],
    CANCELLED: ["Bron bekor qilindi", "#{code} broningiz bekor qilindi. Savollar bo'lsa, bizga qo'ng'iroq qiling."],
  },
  ru: {
    CONFIRMED: ["Бронь подтверждена ✅", "Ваша бронь #{code} подтверждена. Скоро мы с вами свяжемся."],
    ACTIVE: ["Аренда началась 🚗", "#{code}: счастливого пути!"],
    DONE: ["Аренда завершена", "#{code}: спасибо, что выбрали Black Rent Car!"],
    CANCELLED: ["Бронь отменена", "Ваша бронь #{code} отменена. Если есть вопросы, позвоните нам."],
  },
} as const;

export async function sendStatusPush(bookingId: string) {
  try {
    const b = await prisma.booking.findUnique({ where: { id: bookingId }, select: { code: true, status: true, locale: true, pushToken: true } });
    if (!b?.pushToken || b.status === "NEW") return;
    const [title, body] = TEXT[b.locale === "ru" ? "ru" : "uz"][b.status];
    const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
    if (process.env.EXPO_ACCESS_TOKEN) headers.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;
    const res = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers,
      body: JSON.stringify({
        to: b.pushToken, title, body: body.replace("{code}", b.code), sound: "default", channelId: "bookings",
        data: { code: b.code, status: b.status },
      }),
      signal: AbortSignal.timeout(8000),
    });
    const json = (await res.json().catch(() => null)) as { data?: { status?: string; details?: { error?: string } } } | null;
    // Ilova o'chirilgan bo'lsa token yaroqsiz: keyin qayta urinmaslik uchun o'chiramiz
    if (json?.data?.details?.error === "DeviceNotRegistered") {
      await prisma.booking.update({ where: { id: bookingId }, data: { pushToken: null } });
    } else if (!res.ok || json?.data?.status === "error") {
      console.error("Push yuborilmadi", res.status, JSON.stringify(json));
    }
  } catch (e) {
    console.error("Push yuborilmadi", e);
  }
}

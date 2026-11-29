// Kompaniya kontaktlari (saytdagi src/lib/site.ts bilan bir xil).
// null = mijozdan hali olinmagan.
export const API_BASE = "https://black-rent-car.vercel.app";

export const site = {
  name: "Black Rent Car",
  phone: "+998 90 950 00 15",
  phoneHref: "tel:+998909500015",
  instagram: "black.rent.cars",
  instagramHref: "https://instagram.com/black.rent.cars",
  telegram: null as string | null, // [?] mijozdan so'ralishi kerak
  website: API_BASE,
};

// WhatsApp va Telegram'da yozish: Telegram nomi berilmaguncha ikkalasi ham telefon raqam orqali ochiladi
const digits = site.phoneHref.replace(/\D/g, "");
export const whatsappHref = `https://wa.me/${digits}`;
export const telegramHref = site.telegram ? `https://t.me/${site.telegram}` : `https://t.me/+${digits}`;

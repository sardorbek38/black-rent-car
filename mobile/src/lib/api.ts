import { Platform } from "react-native";
import { API_BASE } from "./site";
import { parseBusy, type BusyJson, type BusyRange } from "./busy";
import type { Car } from "./types";

async function getJson<T>(path: string, init?: RequestInit, timeoutMs = 10_000): Promise<{ status: number; data: T }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(API_BASE + path, { ...init, signal: ctrl.signal, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
    const data = (await res.json().catch(() => ({}))) as T;
    return { status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchCars(): Promise<Car[]> {
  const { status, data } = await getJson<{ cars?: Car[] }>("/api/cars");
  if (status !== 200 || !Array.isArray(data.cars)) throw new Error("cars_failed");
  return data.cars;
}

export async function fetchCar(slug: string): Promise<Car | null> {
  const { status, data } = await getJson<{ car?: Car }>(`/api/cars/${encodeURIComponent(slug)}`);
  return status === 200 && data.car ? data.car : null;
}

/** Mashinaning band vaqtlari. Yuklanmasa bo'sh ro'yxat: server baribir tekshiradi. */
export async function fetchBusy(slug: string): Promise<BusyRange[]> {
  try {
    const { status, data } = await getJson<{ busy?: BusyJson[] }>(`/api/cars/${encodeURIComponent(slug)}/busy`, { cache: "no-store" } as RequestInit);
    return status === 200 && Array.isArray(data.busy) ? parseBusy(data.busy) : [];
  } catch {
    return [];
  }
}

export type BookingInput = {
  carId: string;
  name: string;
  phone: string;
  startAt: string;
  endAt: string;
  pickupType: "OFFICE" | "DELIVERY";
  address?: string;
  lat?: number;
  lng?: number;
  returnType?: "OFFICE" | "DELIVERY";
  returnAddress?: string;
  returnLat?: number;
  returnLng?: number;
  comment?: string;
  locale: "uz" | "ru";
  pushToken?: string;
  documents?: string[];
  customerId?: string;
  customerKey?: string;
  promoCode?: string;
};

export type BookingError = "name" | "phone" | "dates" | "past" | "address" | "returnAddress" | "rate" | "server" | "network" | "busy" | "promo";

export async function createBooking(input: BookingInput): Promise<{ ok: true; code: string; key: string | null } | { ok: false; error: BookingError }> {
  try {
    const { status, data } = await getJson<{ code?: string; key?: string; error?: string; field?: string }>("/api/bookings", {
      method: "POST",
      body: JSON.stringify({ ...input, website: "" }),
    }, 20_000);
    if (status === 201 && data.code) return { ok: true, code: data.code, key: typeof data.key === "string" ? data.key : null };
    if (status === 429) return { ok: false, error: "rate" };
    if (status === 409) return { ok: false, error: "busy" };
    const field = data.field as BookingError | undefined;
    return { ok: false, error: field && ["name", "phone", "dates", "past", "address", "returnAddress", "promo"].includes(field) ? field : "server" };
  } catch {
    return { ok: false, error: "network" };
  }
}

export type PromoError = "invalid" | "expired" | "used" | "rate" | "network";
/** Promo-kodni tekshiradi: ishlasa foizini qaytaradi */
export async function checkPromo(code: string): Promise<{ ok: true; code: string; percent: number } | { ok: false; error: PromoError }> {
  try {
    const { status, data } = await getJson<{ code?: string; percent?: number; error?: string }>("/api/promo", { method: "POST", body: JSON.stringify({ code }) });
    if (status === 200 && data.code && typeof data.percent === "number") return { ok: true, code: data.code, percent: data.percent };
    if (status === 429) return { ok: false, error: "rate" };
    return { ok: false, error: data.error === "expired" || data.error === "used" ? data.error : "invalid" };
  } catch {
    return { ok: false, error: "network" };
  }
}

/** Xaritadagi nuqtaning manzili (sayt serveri orqali OpenStreetMap'dan) */
export async function reverseGeocode(lat: number, lng: number, locale: "uz" | "ru"): Promise<string | null> {
  try {
    const { data } = await getJson<{ address?: string | null }>(`/api/geocode?lat=${lat}&lng=${lng}&lang=${locale}`);
    return data.address ?? null;
  } catch {
    return null;
  }
}

export type Review = { id: string; name: string; rating: number; text: string; createdAt: string };
export type Reviews = { reviews: Review[]; average: number | null; count: number };

export async function fetchReviews(slug: string): Promise<Reviews | null> {
  try {
    const { status, data } = await getJson<Reviews>(`/api/cars/${encodeURIComponent(slug)}/reviews`);
    return status === 200 && Array.isArray(data.reviews) ? data : null;
  } catch {
    return null;
  }
}

export type ReviewError = "name" | "rating" | "text" | "rate" | "server" | "network";

export async function sendReview(input: { slug: string; name: string; rating: number; text: string; locale: "uz" | "ru" }): Promise<{ ok: true } | { ok: false; error: ReviewError }> {
  try {
    const { status, data } = await getJson<{ field?: string }>("/api/reviews", { method: "POST", body: JSON.stringify({ ...input, website: "" }) });
    if (status === 201) return { ok: true };
    if (status === 429) return { ok: false, error: "rate" };
    const field = data.field as ReviewError | undefined;
    return { ok: false, error: field && ["name", "rating", "text"].includes(field) ? field : "server" };
  } catch {
    return { ok: false, error: "network" };
  }
}

/** Prava/pasport suratini yuklaydi. Server faqat ichki id qaytaradi, u bron bilan yuboriladi. */
/** Hujjat suratini yuklaydi. Xato bo'lsa sababi qaytadi (foydalanuvchiga qisqa kod sifatida ko'rsatiladi).
 * Diqqat: Expo SDK 58'dagi global fetch (expo/fetch) FormData ichidagi {uri} faylni qo'llamaydi va xato beradi,
 * shuning uchun telefonda React Native'ning XMLHttpRequest'i ishlatiladi (u {uri} faylni o'zi o'qib yuboradi). */
export type UploadResult = { id: string } | { error: string };
export async function uploadDocument(uri: string, kind: "LICENSE" | "PASSPORT"): Promise<UploadResult> {
  const fd = new FormData();
  fd.append("kind", kind);
  const type = /\.png$/i.test(uri) ? "image/png" : "image/jpeg";
  if (Platform.OS === "web") {
    try { fd.append("file", await (await fetch(uri)).blob(), "doc.jpg"); } catch { return { error: "read" }; }
  } else {
    fd.append("file", { uri, name: type === "image/png" ? "doc.png" : "doc.jpg", type } as unknown as Blob);
  }
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", API_BASE + "/api/documents");
    xhr.setRequestHeader("Accept", "application/json");
    xhr.timeout = 60_000;
    xhr.onload = () => {
      let data: { id?: string; error?: string } = {};
      try { data = JSON.parse(xhr.responseText); } catch {}
      resolve(xhr.status === 201 && data.id ? { id: data.id } : { error: `${data.error ?? "http"}-${xhr.status}` });
    };
    xhr.onerror = () => resolve({ error: "network" });
    xhr.ontimeout = () => resolve({ error: "timeout" });
    try {
      xhr.send(fd);
    } catch {
      resolve({ error: "send" });
    }
  });
}

export type BookingStatus = "NEW" | "CONFIRMED" | "ACTIVE" | "DONE" | "CANCELLED";
export type BookingState = { code: string; status: BookingStatus; startAt: string; endAt: string; days: number; totalPrice: number | null };

/** "Mening bronlarim": telefonda saqlangan bronlarning hozirgi holati. null = internet/server xatosi. */
export async function fetchMyBookings(items: { code: string; key: string }[]): Promise<BookingState[] | null> {
  try {
    const { status, data } = await getJson<{ bookings?: BookingState[] }>("/api/bookings/status", { method: "POST", body: JSON.stringify({ items }) });
    return status === 200 && Array.isArray(data.bookings) ? data.bookings : null;
  } catch {
    return null;
  }
}

// ---------- Ilova profili (hujjatlar bir marta yuklanadi) ----------
export type CustomerCreds = { id: string; key: string };
export type CustomerStatus = "NONE" | "PENDING" | "VERIFIED" | "REJECTED";
export type CustomerInfo = { status: CustomerStatus; adminNote: string | null; documents: { kind: "LICENSE" | "PASSPORT"; uploadedAt: string }[] };

const credHeaders = (c: CustomerCreds) => ({ "x-customer-id": c.id, "x-customer-key": c.key });
const pickInfo = (x: CustomerInfo | undefined): CustomerInfo | null =>
  x && typeof x.status === "string" ? { status: x.status, adminNote: x.adminNote ?? null, documents: Array.isArray(x.documents) ? x.documents : [] } : null;

/** Profilni serverda yaratadi (creds yo'q bo'lsa) yoki ism/telefonni yangilaydi */
export async function syncCustomer(creds: CustomerCreds | null, name: string, phone: string): Promise<{ creds: CustomerCreds; info: CustomerInfo | null } | null> {
  try {
    const { status, data } = await getJson<{ id?: string; key?: string; customer?: CustomerInfo }>("/api/customer", {
      method: "POST", body: JSON.stringify({ name, phone }), headers: creds ? credHeaders(creds) : {},
    });
    if (status === 201 && data.id && data.key) return { creds: { id: data.id, key: data.key }, info: pickInfo(data.customer) };
    if (status === 200 && creds) return { creds, info: pickInfo(data.customer) };
    return null;
  } catch {
    return null;
  }
}

/** null = internet yo'q; "gone" = profil serverda yo'q (o'chirilgan) */
export async function fetchCustomer(creds: CustomerCreds): Promise<CustomerInfo | "gone" | null> {
  try {
    const { status, data } = await getJson<{ customer?: CustomerInfo }>("/api/customer", { headers: credHeaders(creds), cache: "no-store" } as RequestInit);
    if (status === 401) return "gone";
    return status === 200 ? pickInfo(data.customer) : null;
  } catch {
    return null;
  }
}

export async function attachCustomerDoc(creds: CustomerCreds, docId: string): Promise<CustomerInfo | null> {
  try {
    const { status, data } = await getJson<{ customer?: CustomerInfo }>("/api/customer/documents", { method: "POST", body: JSON.stringify({ docId }), headers: credHeaders(creds) });
    return status === 200 ? pickInfo(data.customer) : null;
  } catch {
    return null;
  }
}

export async function deleteCustomer(creds: CustomerCreds) {
  try { await getJson("/api/customer", { method: "DELETE", headers: credHeaders(creds) }); } catch {}
}

/** Hozir band mashinalar: slug -> qachongacha band (ISO). null = aniqlab bo'lmadi */
export async function fetchBusyUntil(): Promise<Record<string, string> | null> {
  try {
    const { status, data } = await getJson<{ until?: Record<string, string> }>("/api/cars/availability", { cache: "no-store" } as RequestInit);
    return status === 200 && data.until && typeof data.until === "object" ? data.until : null;
  } catch {
    return null;
  }
}

/** Tanlangan oraliqda band mashinalar (slug). null = aniqlab bo'lmadi */
export async function fetchBusyCars(start: Date, end: Date): Promise<string[] | null> {
  try {
    const { status, data } = await getJson<{ busy?: string[] }>(`/api/cars/availability?start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}`, { cache: "no-store" } as RequestInit);
    return status === 200 && Array.isArray(data.busy) ? data.busy : null;
  } catch {
    return null;
  }
}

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
};

export type BookingError = "name" | "phone" | "dates" | "past" | "address" | "returnAddress" | "rate" | "server" | "network" | "busy";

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
    return { ok: false, error: field && ["name", "phone", "dates", "past", "address", "returnAddress"].includes(field) ? field : "server" };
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
export async function uploadDocument(uri: string, kind: "LICENSE" | "PASSPORT"): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 60_000);
  try {
    const fd = new FormData();
    fd.append("kind", kind);
    fd.append("file", { uri, name: "doc.jpg", type: "image/jpeg" } as unknown as Blob);
    const res = await fetch(API_BASE + "/api/documents", { method: "POST", body: fd, signal: ctrl.signal });
    const data = (await res.json().catch(() => ({}))) as { id?: string };
    return res.status === 201 && data.id ? data.id : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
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

import { API_BASE } from "./site";
import type { BookingStatus, CustomerCreds, CustomerInfo } from "./api";

// Akkauntga kirish: telefon raqami + Telegram (yoki SMS) kod. Server: /api/auth/otp/*, /api/auth/session, /api/customer/bookings
async function call<T>(path: string, init?: RequestInit, timeoutMs = 15_000): Promise<{ status: number; data: T }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(API_BASE + path, { ...init, signal: ctrl.signal, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
    return { status: res.status, data: (await res.json().catch(() => ({}))) as T };
  } finally {
    clearTimeout(timer);
  }
}
const credHeaders = (c: CustomerCreds | null): Record<string, string> => (c ? { "x-customer-id": c.id, "x-customer-key": c.key } : {});

/** Kod qayerga boradi: Telegram bot, SMS yoki sinov rejimi */
export type Channel = "telegram" | "sms" | "dev";

/** Serverda kirish yoqilganmi va kod qayerga boradi. null = internet yo'q */
export async function loginEnabled(): Promise<{ enabled: boolean; via: Channel } | null> {
  try {
    const { status, data } = await call<{ enabled?: boolean; via?: Channel }>("/api/auth/otp/send", { cache: "no-store" } as RequestInit);
    return status === 200 ? { enabled: data.enabled === true, via: data.via ?? "sms" } : null;
  } catch {
    return null;
  }
}

export type SendError = "phone" | "wait" | "rate" | "sms" | "network";
/**
 * via "bot": raqam hali botda tasdiqlanmagan, botUrl ni ochish kerak (bot kontakt so'raydi, keyin kodni yuboradi).
 * via "telegram": kod darhol Telegram'ga yuborildi (botUrl botni ochish uchun).
 */
export type SendOk = { ok: true; retryIn: number; devCode?: string; via?: "bot" | "telegram" | "sms"; botUrl?: string };
export async function sendOtp(phone: string, locale: string): Promise<SendOk | { ok: false; error: SendError; retryIn?: number }> {
  try {
    const { status, data } = await call<{ ok?: boolean; retryIn?: number; devCode?: string; error?: string; via?: SendOk["via"]; botUrl?: string }>("/api/auth/otp/send", {
      method: "POST", body: JSON.stringify({ phone, locale }),
    });
    if (status === 200 && data.ok) return { ok: true, retryIn: data.retryIn ?? 60, devCode: data.devCode, via: data.via, botUrl: data.botUrl };
    if (status === 400) return { ok: false, error: "phone" };
    if (status === 429) return { ok: false, error: data.error === "wait" ? "wait" : "rate", retryIn: data.retryIn };
    return { ok: false, error: "sms" };
  } catch {
    return { ok: false, error: "network" };
  }
}

export type VerifyError = "wrong" | "expired" | "too_many" | "network";
export type LoginResult = { creds: CustomerCreds; name: string; phone: string; info: CustomerInfo | null };

export async function verifyOtp(phone: string, code: string, name: string, device: CustomerCreds | null): Promise<{ ok: true; res: LoginResult } | { ok: false; error: VerifyError }> {
  try {
    const { status, data } = await call<{ id?: string; key?: string; error?: string; customer?: CustomerInfo & { name?: string; phone?: string } }>("/api/auth/otp/verify", {
      method: "POST", body: JSON.stringify({ phone, code, name }), headers: credHeaders(device),
    });
    if (status === 200 && data.id && data.key && data.customer) {
      const cu = data.customer;
      return {
        ok: true,
        res: {
          creds: { id: data.id, key: data.key },
          name: cu.name ?? "",
          phone: String(cu.phone ?? phone).replace(/\D/g, "").slice(-9),
          info: { status: cu.status, adminNote: cu.adminNote ?? null, documents: Array.isArray(cu.documents) ? cu.documents : [] },
        },
      };
    }
    const e = data.error;
    return { ok: false, error: e === "expired" || e === "too_many" ? e : "wrong" };
  } catch {
    return { ok: false, error: "network" };
  }
}

export type AccountBooking = {
  code: string; key: string; status: BookingStatus; startAt: string; endAt: string; days: number; totalPrice: number | null;
  pickupType: "OFFICE" | "DELIVERY"; address: string; createdAt: string;
  car: { slug: string; brand: string; model: string; image: string | null };
};

/** Akkauntdagi barcha bronlar (boshqa telefondan qilinganlari ham). null = xato */
export async function fetchAccountBookings(creds: CustomerCreds): Promise<AccountBooking[] | null> {
  try {
    const { status, data } = await call<{ bookings?: AccountBooking[] }>("/api/customer/bookings", { headers: credHeaders(creds), cache: "no-store" } as RequestInit);
    return status === 200 && Array.isArray(data.bookings) ? data.bookings : null;
  } catch {
    return null;
  }
}

/** Shu qurilmadan chiqish (akkaunt saqlanadi) */
export async function endSession(creds: CustomerCreds) {
  try { await call("/api/auth/session", { method: "DELETE", headers: credHeaders(creds) }); } catch {}
}

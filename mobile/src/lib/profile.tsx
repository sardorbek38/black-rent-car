import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { attachCustomerDoc, deleteCustomer, fetchCustomer, fetchMyBookings, syncCustomer, uploadDocument, type BookingStatus, type CustomerCreds, type CustomerInfo } from "./api";

// Mijoz profili SMS'siz va ro'yxatdan o'tishsiz: ism, telefon va bronlar ro'yxati faqat shu telefonda saqlanadi.
// Bron holati serverdan har bir bronning maxfiy kaliti bilan olinadi (kalitsiz hech kim ko'ra olmaydi).
const PROFILE_KEY = "brc.profile";
const BOOKINGS_KEY = "brc.bookings";
const EXTRA_KEY = "brc.profileExtra"; // avatar, sevimlilar, push sozlamasi, server profili
const MAX_SAVED = 30;

type Extra = { avatar: string | null; favorites: string[]; pushEnabled: boolean; creds: CustomerCreds | null; info: CustomerInfo | null };
const emptyExtra: Extra = { avatar: null, favorites: [], pushEnabled: true, creds: null, info: null };

export type Profile = { name: string; phone: string }; // phone: 9 ta raqam, +998 siz

export type SavedBooking = {
  code: string;
  key: string;
  slug: string;
  carName: string;
  image: string | null;
  start: string;
  end: string;
  days: number;
  total: number | null;
  pickup: "OFFICE" | "DELIVERY";
  address: string;
  createdAt: string;
  status: BookingStatus;
};

type Ctx = {
  ready: boolean;
  profile: Profile;
  saveProfile: (p: Profile) => void;
  bookings: SavedBooking[];
  addBooking: (b: SavedBooking) => void;
  refreshBookings: () => Promise<boolean>;
  refreshing: boolean;
  clearAll: () => Promise<void>;
  avatar: string | null;
  setAvatar: (uri: string | null) => void;
  favorites: string[];
  toggleFavorite: (slug: string) => void;
  pushEnabled: boolean;
  setPushEnabled: (v: boolean) => void;
  creds: CustomerCreds | null;
  info: CustomerInfo | null;
  /** Hujjat suratini profilga yuklaydi. false = xato (internet yoki profil to'ldirilmagan) */
  /** null = muvaffaqiyatli, aks holda xato kodi */
  uploadProfileDoc: (kind: "LICENSE" | "PASSPORT", uri: string) => Promise<string | null>;
  refreshInfo: () => Promise<void>;
};

const ProfileCtx = createContext<Ctx | null>(null);
const empty: Profile = { name: "", phone: "" };

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile>(empty);
  const [bookings, setBookings] = useState<SavedBooking[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [extra, setExtra] = useState<Extra>(emptyExtra);
  const latest = useRef(bookings);
  latest.current = bookings;
  const extraRef = useRef(extra);
  extraRef.current = extra;
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const updateExtra = useCallback((patch: Partial<Extra>) => {
    const next = { ...extraRef.current, ...patch };
    extraRef.current = next;
    setExtra(next);
    AsyncStorage.setItem(EXTRA_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const [p, b, x] = await Promise.all([AsyncStorage.getItem(PROFILE_KEY), AsyncStorage.getItem(BOOKINGS_KEY), AsyncStorage.getItem(EXTRA_KEY)]);
        if (x) {
          const v = JSON.parse(x) as Partial<Extra>;
          const e: Extra = {
            avatar: typeof v.avatar === "string" ? v.avatar : null,
            favorites: Array.isArray(v.favorites) ? v.favorites.filter((f) => typeof f === "string") : [],
            pushEnabled: v.pushEnabled !== false,
            creds: v.creds && typeof v.creds.id === "string" && typeof v.creds.key === "string" ? v.creds : null,
            info: v.info ?? null,
          };
          extraRef.current = e;
          setExtra(e);
        }
        if (p) {
          const v = JSON.parse(p) as Partial<Profile>;
          setProfile({ name: String(v.name ?? ""), phone: String(v.phone ?? "").replace(/\D/g, "").slice(0, 9) });
        }
        if (b) {
          const list = JSON.parse(b);
          if (Array.isArray(list)) setBookings(list.filter((x) => x && typeof x.code === "string" && typeof x.key === "string"));
        }
      } catch {}
      setReady(true);
    })();
  }, []);

  const persist = useCallback((list: SavedBooking[]) => {
    setBookings(list);
    AsyncStorage.setItem(BOOKINGS_KEY, JSON.stringify(list)).catch(() => {});
  }, []);

  /** Server profili: yo'q bo'lsa yaratadi, bo'lsa ism/telefonni yangilaydi. Internet bo'lmasa jim o'tadi. */
  const ensureCustomer = useCallback(async (p: Profile): Promise<CustomerCreds | null> => {
    if (p.name.length < 2 || p.phone.length !== 9) return extraRef.current.creds;
    const r = await syncCustomer(extraRef.current.creds, p.name, `+998${p.phone}`);
    if (r) updateExtra({ creds: r.creds, ...(r.info ? { info: r.info } : {}) });
    return r?.creds ?? extraRef.current.creds;
  }, [updateExtra]);

  const saveProfile = useCallback((p: Profile) => {
    const v = { name: p.name.trim().slice(0, 80), phone: p.phone.replace(/\D/g, "").slice(0, 9) };
    const changed = v.name !== profileRef.current.name || v.phone !== profileRef.current.phone;
    profileRef.current = v;
    setProfile(v);
    AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(v)).catch(() => {});
    if (changed || !extraRef.current.creds) ensureCustomer(v).catch(() => {});
  }, [ensureCustomer]);

  const refreshInfo = useCallback(async () => {
    const creds = extraRef.current.creds;
    if (!creds) return;
    const r = await fetchCustomer(creds);
    if (r === "gone") updateExtra({ creds: null, info: null });
    else if (r) updateExtra({ info: r });
  }, [updateExtra]);

  const uploadProfileDoc = useCallback(async (kind: "LICENSE" | "PASSPORT", uri: string) => {
    const creds = extraRef.current.creds ?? (await ensureCustomer(profileRef.current));
    if (!creds) return "profile";
    const up = await uploadDocument(uri, kind);
    if ("error" in up) return up.error;
    const info = await attachCustomerDoc(creds, up.id);
    if (!info) return "attach";
    updateExtra({ info });
    return null;
  }, [ensureCustomer, updateExtra]);

  const toggleFavorite = useCallback((slug: string) => {
    const f = extraRef.current.favorites;
    updateExtra({ favorites: f.includes(slug) ? f.filter((x) => x !== slug) : [slug, ...f] });
  }, [updateExtra]);
  const setAvatar = useCallback((uri: string | null) => updateExtra({ avatar: uri }), [updateExtra]);
  const setPushEnabled = useCallback((v: boolean) => updateExtra({ pushEnabled: v }), [updateExtra]);

  const addBooking = useCallback((b: SavedBooking) => {
    persist([b, ...latest.current.filter((x) => x.code !== b.code)].slice(0, MAX_SAVED));
  }, [persist]);

  /** Serverdan holatlarni yangilaydi. false = internet yo'q yoki server javob bermadi. */
  const refreshBookings = useCallback(async () => {
    const list = latest.current;
    if (!list.length) return true;
    setRefreshing(true);
    try {
      const fresh = await fetchMyBookings(list.map((x) => ({ code: x.code, key: x.key })));
      if (!fresh) return false;
      const byCode = new Map(fresh.map((x) => [x.code, x]));
      persist(latest.current.map((x) => {
        const f = byCode.get(x.code);
        return f ? { ...x, status: f.status, start: f.startAt, end: f.endAt, days: f.days, total: f.totalPrice } : x;
      }));
      return true;
    } finally {
      setRefreshing(false);
    }
  }, [persist]);

  /** Chiqish: telefondagi hamma narsa va serverdagi profil (hujjatlari bilan) o'chadi. Bronlar bekor qilinmaydi. */
  const clearAll = useCallback(async () => {
    const creds = extraRef.current.creds;
    profileRef.current = empty;
    setProfile(empty);
    setBookings([]);
    extraRef.current = emptyExtra;
    setExtra(emptyExtra);
    await AsyncStorage.multiRemove([PROFILE_KEY, BOOKINGS_KEY, EXTRA_KEY]).catch(() => {});
    if (creds) await deleteCustomer(creds);
  }, []);

  const value = useMemo(
    () => ({
      ready, profile, saveProfile, bookings, addBooking, refreshBookings, refreshing, clearAll,
      avatar: extra.avatar, setAvatar, favorites: extra.favorites, toggleFavorite, pushEnabled: extra.pushEnabled, setPushEnabled,
      creds: extra.creds, info: extra.info, uploadProfileDoc, refreshInfo,
    }),
    [ready, profile, saveProfile, bookings, addBooking, refreshBookings, refreshing, clearAll, extra, setAvatar, toggleFavorite, setPushEnabled, uploadProfileDoc, refreshInfo],
  );
  return <ProfileCtx.Provider value={value}>{children}</ProfileCtx.Provider>;
}

export function useProfile() {
  const v = useContext(ProfileCtx);
  if (!v) throw new Error("ProfileProvider missing");
  return v;
}

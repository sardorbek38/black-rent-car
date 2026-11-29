import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { fetchMyBookings, type BookingStatus } from "./api";

// Mijoz profili SMS'siz va ro'yxatdan o'tishsiz: ism, telefon va bronlar ro'yxati faqat shu telefonda saqlanadi.
// Bron holati serverdan har bir bronning maxfiy kaliti bilan olinadi (kalitsiz hech kim ko'ra olmaydi).
const PROFILE_KEY = "brc.profile";
const BOOKINGS_KEY = "brc.bookings";
const MAX_SAVED = 30;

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
};

const ProfileCtx = createContext<Ctx | null>(null);
const empty: Profile = { name: "", phone: "" };

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile>(empty);
  const [bookings, setBookings] = useState<SavedBooking[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(bookings);
  latest.current = bookings;

  useEffect(() => {
    (async () => {
      try {
        const [p, b] = await Promise.all([AsyncStorage.getItem(PROFILE_KEY), AsyncStorage.getItem(BOOKINGS_KEY)]);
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

  const saveProfile = useCallback((p: Profile) => {
    const v = { name: p.name.trim().slice(0, 80), phone: p.phone.replace(/\D/g, "").slice(0, 9) };
    setProfile(v);
    AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(v)).catch(() => {});
  }, []);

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

  const clearAll = useCallback(async () => {
    setProfile(empty);
    setBookings([]);
    await AsyncStorage.multiRemove([PROFILE_KEY, BOOKINGS_KEY]).catch(() => {});
  }, []);

  const value = useMemo(
    () => ({ ready, profile, saveProfile, bookings, addBooking, refreshBookings, refreshing, clearAll }),
    [ready, profile, saveProfile, bookings, addBooking, refreshBookings, refreshing, clearAll],
  );
  return <ProfileCtx.Provider value={value}>{children}</ProfileCtx.Provider>;
}

export function useProfile() {
  const v = useContext(ProfileCtx);
  if (!v) throw new Error("ProfileProvider missing");
  return v;
}

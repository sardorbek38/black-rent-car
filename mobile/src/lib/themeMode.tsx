import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Appearance } from "react-native";
import { applyScheme, currentScheme, type Scheme, type ThemeMode } from "./theme";

const KEY = "brc.themeMode";

type Ctx = {
  /** Foydalanuvchi tanlovi: tizimga qarab, kunduzgi yoki tungi */
  mode: ThemeMode;
  /** Hozir ko'rinib turgan rejim */
  scheme: Scheme;
  setMode: (m: ThemeMode) => void;
  /** Rejim har almashganda oshadi: shu kalit bilan ekranlar qayta chiziladi */
  rev: number;
  /** Rejimni foydalanuvchi o'zi almashtirganmi (qayta chizilgandan keyin Profilga qaytarish uchun) */
  takeUserChange: () => boolean;
};

const ThemeModeContext = createContext<Ctx>({ mode: "system", scheme: "light", setMode: () => {}, rev: 0, takeUserChange: () => false });

const resolve = (m: ThemeMode): Scheme => (m === "system" ? (Appearance.getColorScheme() === "dark" ? "dark" : "light") : m);

export function ThemeModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("system");
  const [ready, setReady] = useState(false);
  const [rev, setRev] = useState(0);
  const userChange = useRef(false);

  const apply = useCallback((m: ThemeMode) => {
    if (applyScheme(resolve(m))) setRev((r) => r + 1);
  }, []);

  // Saqlangan tanlovni o'qish (ekran chizilishidan oldin)
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        const m: ThemeMode = v === "light" || v === "dark" ? v : "system";
        setModeState(m);
        apply(m);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, [apply]);

  // "Avtomatik" rejimda telefon sozlamasi almashsa, ilova ham almashadi
  useEffect(() => {
    if (mode !== "system") return;
    const sub = Appearance.addChangeListener(() => apply("system"));
    return () => sub.remove();
  }, [mode, apply]);

  const setMode = useCallback((m: ThemeMode) => {
    setModeState(m);
    AsyncStorage.setItem(KEY, m).catch(() => {});
    userChange.current = true;
    apply(m);
  }, [apply]);

  const takeUserChange = useCallback(() => {
    const v = userChange.current;
    userChange.current = false;
    return v;
  }, []);

  const value = useMemo(() => ({ mode, scheme: currentScheme(), setMode, rev, takeUserChange }), [mode, setMode, rev, takeUserChange]);
  if (!ready) return null;
  return <ThemeModeContext.Provider value={value}>{children}</ThemeModeContext.Provider>;
}

export const useThemeMode = () => useContext(ThemeModeContext);

import { Appearance } from "react-native";

// Ikki rejim:
// - Kunduzgi: Figma'dagi "Black Rent Car · Mobil ilova" dizayni — och iliq fon #F6F7F3, oq kartalar,
//   qora (#181A17) matn va tugmalar, laym (#D0F574) urg'u.
// - Tungi: brendning qora-oltin uslubi (v0) — qora fon #0A0A0A, #141414 kartalar, oltin #D4AF37 urg'u.
// Kalit nomlari eski ekranlar buzilmasligi uchun saqlangan: "primary" asosiy tugma rangi,
// "lime" urg'u fonlari (tungi rejimda oltin).
const light = {
  surface: "#F6F7F3", // ekran foni
  lowest: "#FFFFFF",
  low: "#FFFFFF", // karta
  container: "#F0F2EC", // kulrang ichki maydon (input, sana katagi, ikkilamchi tugma)
  high: "#E9ECE4",
  highest: "#DFE3D8",
  onSurface: "#181A17", // asosiy matn
  onVariant: "#6E726B", // kulrang matn
  outline: "#9A9E96",
  outlineVariant: "#DCE0D6",
  primary: "#181A17", // asosiy tugma / urg'u
  primaryContainer: "#181A17",
  primaryFixed: "#2A2D28",
  onPrimary: "#FFFFFF",
  secondary: "#181A17",
  secondaryContainer: "#E7F7B8",
  onSecondaryContainer: "#181A17",
  lime: "#D0F574", // faol menyu, qadam raqami, "Mavjud", urg'u fonlari
  limeSoft: "#EEF9CF",
  onLime: "#181A17",
  ink: "#181A17", // to'q kartalar (bosh sahifa banneri, logo)
  error: "#C4413B",
  errorSoft: "#F7E6E4",
  green: "#4C9A2A",
  greenText: "#3F6B34",
  greenSoft: "#E3EFDB",
  amberSoft: "#FBEFC9",
  amberText: "#7A5A12",
  glass: "rgba(24,26,23,0.55)", // rasm ustidagi belgilar
  glassBorder: "rgba(255,255,255,0.7)",
  goldTint: "#F0F2EC", // ikonka katakchalari foni
  goldBorder: "#181A17",
  hairline: "rgba(24,26,23,0.08)",
  goldHairline: "rgba(24,26,23,0.08)",
  muted40: "rgba(110,114,107,0.4)",
  // shisha sarlavha va menyu
  glassBg: "rgba(255,255,255,0.96)",
  glassBgWeb: "rgba(255,255,255,0.82)",
  glassBgIos: "rgba(255,255,255,0.6)",
  glassEdge: "rgba(255,255,255,0.9)",
  floatBg: "rgba(255,255,255,0.88)", // rasm ustidagi dumaloq tugmalar
  sheet: "#FFFFFF", // pastki panel (Bron qilish)
  switchOn: "#181A17",
  knob: "#FFFFFF",
  knobOn: "#D0F574",
  shadow: "#181A17",
};

export type Palette = typeof light;

const dark: Palette = {
  surface: "#0A0A0A",
  lowest: "#0A0A0A",
  low: "#141414",
  container: "#1E1E1E",
  high: "#242424",
  highest: "#2E2E2E",
  onSurface: "#FFFFFF",
  onVariant: "#8C8C8C",
  outline: "#8C8C8C",
  outlineVariant: "#3A3A3A",
  primary: "#D4AF37", // oltin tugma
  primaryContainer: "#D4AF37",
  primaryFixed: "#E6C65C",
  onPrimary: "#0A0A0A",
  secondary: "#D4AF37",
  secondaryContainer: "rgba(212,175,55,0.15)",
  onSecondaryContainer: "#D4AF37",
  lime: "#D4AF37",
  limeSoft: "#2A2312",
  onLime: "#0A0A0A",
  ink: "#161616",
  error: "#E5484D",
  errorSoft: "#2C1416",
  green: "#3DD68C",
  greenText: "#3DD68C",
  greenSoft: "#11281C",
  amberSoft: "#2A2312",
  amberText: "#E6C65C",
  glass: "rgba(10,10,10,0.7)",
  glassBorder: "rgba(212,175,55,0.3)",
  goldTint: "rgba(212,175,55,0.12)",
  goldBorder: "rgba(212,175,55,0.6)",
  hairline: "rgba(255,255,255,0.08)",
  goldHairline: "rgba(212,175,55,0.18)",
  muted40: "rgba(140,140,140,0.4)",
  glassBg: "rgba(20,20,20,0.96)",
  glassBgWeb: "rgba(20,20,20,0.8)",
  glassBgIos: "rgba(20,20,20,0.6)",
  glassEdge: "rgba(255,255,255,0.08)",
  floatBg: "rgba(14,14,14,0.78)",
  sheet: "#141414",
  switchOn: "#D4AF37",
  knob: "#8C8C8C",
  knobOn: "#0A0A0A",
  shadow: "#000000",
};

export type Scheme = "light" | "dark";
export type ThemeMode = "system" | Scheme;

/** Hozirgi ranglar. Rejim almashganda shu obyektning qiymatlari almashtiriladi. */
export const c: Palette = { ...(Appearance.getColorScheme() === "dark" ? dark : light) };

let scheme: Scheme = Appearance.getColorScheme() === "dark" ? "dark" : "light";
let version = 0;

export const currentScheme = () => scheme;

/** Ranglarni tanlangan rejimga o'tkazadi. O'zgargan bo'lsa true qaytaradi. */
export function applyScheme(next: Scheme): boolean {
  if (next === scheme) return false;
  scheme = next;
  Object.assign(c, next === "dark" ? dark : light);
  version++;
  return true;
}

/**
 * Rangga bog'liq uslublar: birinchi murojaatda hisoblanadi va rejim almashganda qayta hisoblanadi.
 * `StyleSheet.create({...})` o'rniga `themed(() => ({...}))` ishlatiladi.
 */
export function themed<T extends object>(make: () => T): T {
  let cache: T | null = null;
  let at = -1;
  const cur = (): T => {
    if (!cache || at !== version) { cache = make(); at = version; }
    return cache;
  };
  return new Proxy({} as T, {
    get: (_, k) => (cur() as Record<PropertyKey, unknown>)[k],
    has: (_, k) => k in cur(),
    ownKeys: () => Reflect.ownKeys(cur()),
    getOwnPropertyDescriptor: (_, k) => {
      const d = Object.getOwnPropertyDescriptor(cur(), k);
      return d ? { ...d, configurable: true } : undefined;
    },
  });
}

export const f = {
  heroItalic: "Inter_700Bold",
  extra: "Inter_700Bold",
  display: "Inter_700Bold",
  displaySemi: "Inter_600SemiBold",
  body: "Inter_400Regular",
  bodyMed: "Inter_500Medium",
  bodySemi: "Inter_600SemiBold",
};


// Yumshoq soya (kartalar fonda ajralib tursin)
export const shadowSoft = themed(() =>
  scheme === "dark"
    ? ({ shadowColor: "#000", shadowOpacity: 0.4, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 4 } as const)
    : ({ shadowColor: "#181A17", shadowOpacity: 0.06, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 2 } as const),
);
export const shadowGold = themed(() =>
  scheme === "dark"
    ? ({ shadowColor: c.primary, shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 6 } as const)
    : ({ shadowColor: "#181A17", shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 4 } as const),
);

export const t = themed(() => ({
  headlineLgMobile: { fontFamily: f.display, fontSize: 30, lineHeight: 36, letterSpacing: -0.8, color: c.onSurface },
  headlineMd: { fontFamily: f.display, fontSize: 24, lineHeight: 30, letterSpacing: -0.5, color: c.onSurface },
  headlineSm: { fontFamily: f.display, fontSize: 18, lineHeight: 24, letterSpacing: -0.3, color: c.onSurface },
  bodyMd: { fontFamily: f.body, fontSize: 15, lineHeight: 22, color: c.onSurface },
  bodySm: { fontFamily: f.body, fontSize: 13, lineHeight: 19, color: c.onVariant },
  labelLg: { fontFamily: f.bodyMed, fontSize: 14, lineHeight: 18, color: c.onSurface },
  labelMd: { fontFamily: f.bodyMed, fontSize: 12, lineHeight: 16, color: c.onSurface },
  labelSm: { fontFamily: f.bodyMed, fontSize: 11, lineHeight: 14, color: c.onSurface },
  // Figma: bo'lim sarlavhasi qalin ("Ommabop mashinalar", "Hujjatlarim")
  section: { fontFamily: f.display, fontSize: 19, lineHeight: 24, letterSpacing: -0.4, color: c.onSurface },
} as const));

export const r = { xl: 16, xxl: 24, card: 24 };

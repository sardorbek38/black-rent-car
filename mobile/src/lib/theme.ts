// Ranglar va shriftlar Figma'dagi "Black Rent Car · Mobil ilova" dizaynidan:
// och iliq fon #F6F7F3, oq kartalar, qora (#181A17) matn va tugmalar, laym (#D0F574) urg'u.
// Kalit nomlari eski ekranlar buzilmasligi uchun saqlangan: "primary" endi qora urg'u
// (tugma, ikonka, havola), laym esa "lime" orqali faqat fon sifatida ishlatiladi.
export const c = {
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
  primary: "#181A17", // qora tugma / urg'u
  primaryContainer: "#181A17",
  primaryFixed: "#2A2D28",
  onPrimary: "#FFFFFF",
  secondary: "#181A17",
  secondaryContainer: "#E7F7B8",
  onSecondaryContainer: "#181A17",
  lime: "#D0F574", // faol menyu, qadam raqami, "Mavjud", urg'u fonlari
  limeSoft: "#EEF9CF",
  onLime: "#181A17",
  ink: "#181A17", // to'q kartalar (bosh sahifa banneri)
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
};

export const f = {
  heroItalic: "Inter_700Bold",
  extra: "Inter_700Bold",
  display: "Inter_700Bold",
  displaySemi: "Inter_600SemiBold",
  body: "Inter_400Regular",
  bodyMed: "Inter_500Medium",
  bodySemi: "Inter_600SemiBold",
};

export const goldGradient = [c.primary, c.primary] as const;

// Yumshoq soya (oq kartalar och fonda ajralib tursin)
export const shadowSoft = { shadowColor: "#181A17", shadowOpacity: 0.06, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 2 } as const;
export const shadowGold = { shadowColor: "#181A17", shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 4 } as const;

export const t = {
  headlineLgMobile: { fontFamily: f.display, fontSize: 30, lineHeight: 36, letterSpacing: -0.8, color: c.onSurface },
  headlineMd: { fontFamily: f.display, fontSize: 24, lineHeight: 30, letterSpacing: -0.5, color: c.onSurface },
  headlineSm: { fontFamily: f.display, fontSize: 18, lineHeight: 24, letterSpacing: -0.3, color: c.onSurface },
  bodyMd: { fontFamily: f.body, fontSize: 15, lineHeight: 22, color: c.onSurface },
  bodySm: { fontFamily: f.body, fontSize: 13, lineHeight: 19, color: c.onVariant },
  labelLg: { fontFamily: f.bodyMed, fontSize: 14, lineHeight: 18, color: c.onSurface },
  labelMd: { fontFamily: f.bodyMed, fontSize: 12, lineHeight: 16, color: c.onSurface },
  labelSm: { fontFamily: f.bodyMed, fontSize: 11, lineHeight: 14, color: c.onSurface },
  // Figma: bo'lim sarlavhasi qalin, qora ("Ommabop mashinalar", "Hujjatlarim")
  section: { fontFamily: f.display, fontSize: 19, lineHeight: 24, letterSpacing: -0.4, color: c.onSurface },
} as const;

export const r = { xl: 16, xxl: 24, card: 24 };

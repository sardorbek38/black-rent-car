// Ranglar va shriftlar v0 dizaynidan (blackrent-eight.vercel.app):
// qora fon #0A0A0A, kartalar #141414, oltin #D4AF37, kulrang matn #8C8C8C, Inter shrifti.
// Kalit nomlari eski ekranlar buzilmasligi uchun saqlangan.
export const c = {
  surface: "#0A0A0A", // --background
  lowest: "#0A0A0A",
  low: "#141414", // --card
  container: "#1C1C1C", // --surface
  high: "#1C1C1C",
  highest: "#262626",
  onSurface: "#FFFFFF", // --foreground
  onVariant: "#8C8C8C", // --muted-foreground
  outline: "#8C8C8C",
  outlineVariant: "#3A3A3A",
  primary: "#D4AF37", // oltin
  primaryContainer: "#D4AF37",
  primaryFixed: "#E6C65C",
  onPrimary: "#0A0A0A",
  secondary: "#D4AF37",
  secondaryContainer: "rgba(212,175,55,0.15)",
  onSecondaryContainer: "#D4AF37",
  error: "#E5484D", // --destructive
  green: "#3DD68C",
  glass: "rgba(10,10,10,0.7)",
  glassBorder: "rgba(212,175,55,0.3)",
  goldTint: "rgba(212,175,55,0.12)", // bg-primary/12
  goldBorder: "rgba(212,175,55,0.6)", // border-primary/60
  hairline: "rgba(255,255,255,0.08)", // --border
  goldHairline: "rgba(255,255,255,0.08)",
  muted40: "rgba(140,140,140,0.4)",
};

export const f = {
  heroItalic: "Inter_600SemiBold",
  extra: "Inter_700Bold",
  display: "Inter_600SemiBold",
  displaySemi: "Inter_600SemiBold",
  body: "Inter_400Regular",
  bodyMed: "Inter_500Medium",
  bodySemi: "Inter_600SemiBold",
};

// v0'da oltin tugmalar bir tekis rangda
export const goldGradient = [c.primary, c.primary] as const;

// v0: shadow-soft va shadow-gold
export const shadowSoft = { shadowColor: "#000", shadowOpacity: 0.45, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 6 } as const;
export const shadowGold = { shadowColor: c.primary, shadowOpacity: 0.3, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 8 } as const;

export const t = {
  headlineLgMobile: { fontFamily: f.display, fontSize: 28, lineHeight: 34, letterSpacing: -0.5, color: c.onSurface },
  headlineMd: { fontFamily: f.display, fontSize: 24, lineHeight: 30, letterSpacing: -0.4, color: c.onSurface },
  headlineSm: { fontFamily: f.display, fontSize: 18, lineHeight: 24, letterSpacing: -0.3, color: c.onSurface },
  bodyMd: { fontFamily: f.body, fontSize: 15, lineHeight: 22, color: c.onSurface },
  bodySm: { fontFamily: f.body, fontSize: 13, lineHeight: 19, color: c.onVariant },
  labelLg: { fontFamily: f.bodyMed, fontSize: 14, lineHeight: 18, color: c.onSurface },
  labelMd: { fontFamily: f.bodyMed, fontSize: 12, lineHeight: 16, color: c.onSurface },
  labelSm: { fontFamily: f.bodyMed, fontSize: 11, lineHeight: 14, color: c.onSurface },
  // v0: text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground
  section: { fontFamily: f.display, fontSize: 13, letterSpacing: 2.3, textTransform: "uppercase" as const, color: c.onVariant },
} as const;

/** Mashinaning 2-rasmi (salon) va 3-rasmi uchun foydali radiuslar */
export const r = { xl: 16, xxl: 24, card: 28 };

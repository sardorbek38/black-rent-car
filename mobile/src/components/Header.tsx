import { router } from "expo-router";
import type { ReactNode } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useStore } from "../lib/store";
import { c, f, shadowSoft } from "../lib/theme";
import { Icon } from "./ui";

const CITY = { uz: "Toshkent", ru: "Ташкент", en: "Tashkent" } as const;

/** Til tugmasi: UZ → RU → EN (Figma: globus + til kodi, oq kapsula) */
export function LangButton() {
  const { locale, setLocale } = useStore();
  return (
    <Pressable
      accessibilityLabel="Tilni tanlash"
      onPress={() => setLocale(locale === "uz" ? "ru" : locale === "ru" ? "en" : "uz")}
      style={({ pressed }) => [s.lang, pressed && { opacity: 0.7 }]}
      hitSlop={6}
    >
      <Icon name="language" size={15} />
      <Text style={{ fontFamily: f.display, fontSize: 12, color: c.onSurface }}>{locale.toUpperCase()}</Text>
    </Pressable>
  );
}

/** BR logotipi: qora katak, laym harflar */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <View style={[s.logo, { width: size, height: size, borderRadius: Math.round(size * 0.28) }]}>
      <Text style={[s.logoText, { fontSize: Math.round(size * 0.4) }]}>BR</Text>
    </View>
  );
}

const goBack = () => (router.canGoBack() ? router.back() : router.replace("/"));

/** Figma: "Header / glass shell" — oq shisha kapsula: logo yoki orqaga tugmasi, nom, shahar · 24/7, til */
function Shell({ back }: { back?: boolean }) {
  const { locale } = useStore();
  return (
    <View style={s.shell}>
      {back ? (
        <Pressable accessibilityLabel="Orqaga" onPress={goBack} style={s.back} hitSlop={6}>
          <Icon name="arrow-back" size={20} />
        </Pressable>
      ) : <Logo />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.brand} numberOfLines={1}>Black Rent Car</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5, marginTop: 1 }}>
          <View style={s.dot} />
          <Text style={s.city} numberOfLines={1}>{CITY[locale]} • 24/7</Text>
        </View>
      </View>
      <LangButton />
    </View>
  );
}

/** Bosh sahifa: scroll ichida turadigan shisha sarlavha */
export function BrandHeader({ inline }: { inline?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingHorizontal: 16, paddingTop: inline ? 0 : insets.top + 8 }}>
      <Shell />
    </View>
  );
}

/** Bo'lim sahifalari (Mashinalar, Bronlarim, Profil): shisha sarlavha + katta nom */
export function PageHeader({ title, right, back }: { title: string; right?: ReactNode; back?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.page, { paddingTop: insets.top + 8 }]}>
      <Shell back={back} />
      <View style={s.titleRow}>
        <Text style={[s.pageTitle, title.length > 18 && { fontSize: 25, lineHeight: 30 }]} numberOfLines={2}>{title}</Text>
        {right}
      </View>
    </View>
  );
}

/** Ichki sahifalar: orqaga tugmali shisha sarlavha + katta nom */
export function BackHeader({ title, right }: { title: string; right?: ReactNode }) {
  return <PageHeader title={title} right={right} back />;
}

/** Faqat shisha sarlavha (sarlavhasiz) — ichki sahifalar uchun */
export function ShellHeader({ back = true }: { back?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingHorizontal: 16, paddingTop: insets.top + 8, paddingBottom: 8, backgroundColor: c.surface, zIndex: 10 }}>
      <Shell back={back} />
    </View>
  );
}

/** Rasm ustidagi dumaloq oq tugma */
export function FloatBack() {
  return (
    <Pressable accessibilityLabel="Orqaga" onPress={goBack} style={s.float} hitSlop={6}>
      <Icon name="arrow-back" size={20} />
    </Pressable>
  );
}

const glassBg = Platform.OS === "web"
  ? ({ backgroundColor: "rgba(255,255,255,0.82)", backdropFilter: "blur(20px) saturate(160%)", WebkitBackdropFilter: "blur(20px) saturate(160%)" } as object)
  : { backgroundColor: "rgba(255,255,255,0.96)" };

const s = StyleSheet.create({
  shell: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 22, paddingVertical: 8, paddingLeft: 8, paddingRight: 8, borderWidth: 1, borderColor: "rgba(255,255,255,0.9)", ...glassBg, ...shadowSoft },
  logo: { backgroundColor: c.ink, alignItems: "center", justifyContent: "center" },
  logoText: { fontFamily: f.extra, color: c.lime, letterSpacing: -0.8 },
  brand: { fontFamily: f.display, fontSize: 15, letterSpacing: -0.3, color: c.onSurface },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: c.green },
  city: { fontFamily: f.bodyMed, fontSize: 11, color: c.onVariant },
  lang: { flexDirection: "row", alignItems: "center", gap: 4, height: 38, paddingHorizontal: 12, borderRadius: 19, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.low },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.container, alignItems: "center", justifyContent: "center" },
  page: { paddingHorizontal: 16, paddingBottom: 12, backgroundColor: c.surface, zIndex: 10, gap: 14 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 4 },
  pageTitle: { flex: 1, fontFamily: f.display, fontSize: 30, lineHeight: 36, letterSpacing: -0.9, color: c.onSurface },
  float: { width: 42, height: 42, borderRadius: 21, backgroundColor: "rgba(255,255,255,0.92)", alignItems: "center", justifyContent: "center", ...shadowSoft },
});

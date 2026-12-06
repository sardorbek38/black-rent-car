import { router } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useStore } from "../lib/store";
import { c, f } from "../lib/theme";
import { Icon } from "./ui";

/** Til tugmasi: UZ → RU → EN (v0: dumaloq, ramkali tugma) */
export function LangButton() {
  const { locale, setLocale } = useStore();
  return (
    <Pressable
      accessibilityLabel="Tilni tanlash"
      onPress={() => setLocale(locale === "uz" ? "ru" : locale === "ru" ? "en" : "uz")}
      style={({ pressed }) => [s.round, pressed && { opacity: 0.7 }]}
      hitSlop={6}
    >
      <Text style={{ fontFamily: f.display, fontSize: 12, color: c.onSurface }}>{locale.toUpperCase()}</Text>
    </Pressable>
  );
}

/** v0: "BR" logotipi + BLACK / RENT CAR. Bosh sahifada scroll ichida turadi. */
export function BrandHeader({ inline }: { inline?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.brandRow, { paddingTop: inline ? 0 : insets.top + 12 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={s.logo}><Text style={s.logoText}>BR</Text></View>
        <View>
          <Text style={s.black}>BLACK</Text>
          <Text style={s.rent}>RENT CAR</Text>
        </View>
      </View>
      <LangButton />
    </View>
  );
}

/** v0: bo'lim sarlavhasi (Avtomobillar, Mening bronlarim, Profil) */
export function PageHeader({ title, right }: { title: string; right?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.page, { paddingTop: insets.top + 16 }]}>
      <Text style={s.pageTitle} numberOfLines={1}>{title}</Text>
      {right}
    </View>
  );
}

/** v0: dumaloq ramkali orqaga tugmasi + sarlavha */
export function BackHeader({ title, right }: { title: string; right?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.page, { paddingTop: insets.top + 16 }]}>
      <Pressable accessibilityLabel="Orqaga" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={s.back} hitSlop={6}>
        <Icon name="arrow-back" size={20} color={c.onSurface} />
      </Pressable>
      <Text style={s.pageTitle} numberOfLines={1}>{title}</Text>
      {right}
    </View>
  );
}

/** Rasm ustidagi dumaloq tugma (v0: bg-background/60 backdrop-blur) */
export function FloatBack() {
  return (
    <Pressable accessibilityLabel="Orqaga" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={s.float} hitSlop={6}>
      <Icon name="arrow-back" size={20} color={c.onSurface} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  brandRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20 },
  logo: { width: 36, height: 36, borderRadius: 12, borderWidth: 1, borderColor: "rgba(212,175,55,0.4)", backgroundColor: c.low, alignItems: "center", justifyContent: "center" },
  logoText: { fontFamily: f.extra, fontSize: 13, color: c.primary, letterSpacing: -0.6 },
  black: { fontFamily: f.display, fontSize: 15, letterSpacing: 4.2, color: c.onSurface, lineHeight: 16 },
  rent: { fontFamily: f.bodyMed, fontSize: 9, letterSpacing: 3.8, color: c.primary, marginTop: 4, lineHeight: 10 },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.low, alignItems: "center", justifyContent: "center" },
  dot: { position: "absolute", right: 10, top: 10, width: 6, height: 6, borderRadius: 3, backgroundColor: c.primary },
  page: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingBottom: 12, backgroundColor: c.surface, zIndex: 10 },
  pageTitle: { flex: 1, fontFamily: f.display, fontSize: 18, letterSpacing: -0.3, color: c.onSurface },
  back: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.low, alignItems: "center", justifyContent: "center" },
  float: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(10,10,10,0.6)", alignItems: "center", justifyContent: "center" },
});

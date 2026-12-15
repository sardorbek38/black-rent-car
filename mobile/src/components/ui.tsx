import { Feather, MaterialCommunityIcons, MaterialIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { ActivityIndicator, Animated, Easing, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { c, f, shadowGold, shadowSoft, t, themed } from "../lib/theme";

export type IconName = ComponentProps<typeof MaterialIcons>["name"];

// v0 dizayni lucide ikonkalaridan foydalanadi: ingichka chiziqli. Material nomlarini
// Feather (lucide bilan bir oila) yoki MaterialCommunityIcons'ning chiziqli variantiga almashtiramiz.
type Mapped = ["F", ComponentProps<typeof Feather>["name"]] | ["M", ComponentProps<typeof MaterialCommunityIcons>["name"]];
const MAP: Partial<Record<string, Mapped>> = {
  home: ["F", "home"], person: ["F", "user"], "account-circle": ["F", "user"], search: ["F", "search"], "search-off": ["F", "search"],
  favorite: ["M", "heart"], "favorite-border": ["F", "heart"], "arrow-back": ["F", "chevron-left"], "arrow-forward": ["F", "arrow-right"],
  "arrow-outward": ["F", "arrow-up-right"], "arrow-upward": ["F", "arrow-up"], "arrow-downward": ["F", "arrow-down"], "chevron-right": ["F", "chevron-right"],
  call: ["F", "phone"], "phone-forwarded": ["F", "phone"], send: ["F", "send"], check: ["F", "check"], done: ["F", "check"], "check-circle": ["F", "check-circle"],
  close: ["F", "x"], cancel: ["F", "x-circle"], star: ["M", "star"], "location-on": ["F", "map-pin"], "pin-drop": ["F", "map-pin"], map: ["F", "map"],
  "where-to-vote": ["M", "map-marker-check-outline"], tune: ["M", "car-shift-pattern"], "share": ["F", "share-2"], description: ["F", "file-text"],
  "photo-camera": ["F", "camera"], "photo-library": ["F", "image"], schedule: ["F", "clock"], timer: ["F", "clock"], "hourglass-top": ["F", "clock"],
  "local-shipping": ["F", "truck"], "notifications-active": ["F", "bell"], language: ["F", "globe"], translate: ["F", "globe"], logout: ["F", "log-out"],
  login: ["F", "log-in"], "credit-card": ["F", "credit-card"], redeem: ["F", "gift"], "error-outline": ["F", "alert-circle"], "lock-outline": ["F", "lock"],
  "verified-user": ["F", "shield"], verified: ["M", "check-decagram-outline"], edit: ["F", "edit-2"], "delete-outline": ["F", "trash-2"],
  "help-outline": ["F", "help-circle"], "support-agent": ["F", "headphones"], "headset-mic": ["F", "headphones"], support: ["F", "headphones"],
  chat: ["F", "message-circle"], "upload-file": ["F", "upload"], "workspace-premium": ["F", "award"], bolt: ["F", "zap"], "wifi-off": ["F", "wifi-off"],
  "filter-alt-off": ["M", "filter-off-outline"], flag: ["F", "flag"], "swap-vert": ["M", "swap-vertical"], "calendar-month": ["M", "calendar-blank-outline"],
  "calendar-today": ["M", "calendar-blank-outline"], "event-available": ["M", "calendar-check-outline"], "event-note": ["M", "calendar-check-outline"],
  "receipt-long": ["M", "receipt-text-outline"], "directions-car": ["M", "car-outline"], "electric-car": ["M", "car-electric-outline"],
  "local-gas-station": ["M", "gas-station-outline"], "airline-seat-recline-extra": ["F", "users"], "event-seat": ["F", "users"], badge: ["M", "card-account-details-outline"],
  storefront: ["M", "storefront-outline"], eco: ["M", "leaf"], work: ["F", "briefcase"], "diversity-3": ["F", "users"], devices: ["F", "smartphone"],
  "all-inclusive": ["M", "all-inclusive"], "check-box": ["M", "checkbox-marked"], "check-box-outline-blank": ["M", "checkbox-blank-outline"],
  viewport: ["F", "maximize-2"], "light-mode": ["F", "sun"], "dark-mode": ["F", "moon"], "brightness-auto": ["F", "smartphone"], "rate-review": ["F", "message-circle"],
};

export function Icon({ name, size = 18, color = c.onSurface, style }: { name: IconName; size?: number; color?: string; style?: StyleProp<TextStyle> }) {
  const m = MAP[name];
  if (m?.[0] === "F") return <Feather name={m[1]} size={size - 1} color={color} style={style} />;
  if (m?.[0] === "M") return <MaterialCommunityIcons name={m[1]} size={size} color={color} style={style} />;
  return <MaterialIcons name={name} size={size} color={color} style={style} />;
}

export function Txt({ children, style, numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  return <Text style={style} numberOfLines={numberOfLines}>{children}</Text>;
}

/** Yengil tebranish (faqat telefonda; web'da jim) */
export function tap(kind: "light" | "medium" | "success" = "light") {
  if (Platform.OS === "web") return;
  if (kind === "success") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  else Haptics.impactAsync(kind === "medium" ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** Ekranga silliq kirish: pastdan ko'tarilib paydo bo'ladi. delay bilan ketma-ket chiqarish mumkin. */
export function FadeIn({ children, delay = 0, style, distance = 14 }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle>; distance?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 420, delay, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== "web" }).start();
  }, [v, delay]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] });
  return <Animated.View style={[{ opacity: v, transform: [{ translateY }] }, style]}>{children}</Animated.View>;
}

/** Bosilganda biroz kichrayadigan karta/tugma (bahor effekti) */
export function PressScale({ children, onPress, style, scaleTo = 0.97, haptic = true, accessibilityLabel, flex }: {
  children: ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle>; scaleTo?: number; haptic?: boolean; accessibilityLabel?: string;
  /** qatorda teng bo'lib cho'zilsin */
  flex?: boolean;
}) {
  const v = useRef(new Animated.Value(1)).current;
  const to = (x: number) => Animated.spring(v, { toValue: x, useNativeDriver: Platform.OS !== "web", speed: 40, bounciness: 6 }).start();
  return (
    <Pressable
      style={flex ? { flex: 1 } : undefined}
      accessibilityLabel={accessibilityLabel}
      onPressIn={() => to(scaleTo)}
      onPressOut={() => to(1)}
      onPress={() => { if (haptic) tap(); onPress?.(); }}
    >
      <Animated.View style={[style, { transform: [{ scale: v }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Yuklanayotgan joy uchun miltillovchi skelet blok */
export function Skeleton({ width, height, radius = 10, style }: { width?: number | `${number}%`; height: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.ease), useNativeDriver: Platform.OS !== "web" }),
      Animated.timing(v, { toValue: 0.4, duration: 700, easing: Easing.inOut(Easing.ease), useNativeDriver: Platform.OS !== "web" }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v]);
  return <Animated.View style={[{ width: width ?? "100%", height, borderRadius: radius, backgroundColor: c.container, opacity: v }, style]} />;
}

/** Bo'lim sarlavhasi (Figma: qalin qora sarlavha, qadam raqami laym doirada) */
export function SectionTitle({ title, right, step }: { title: string; right?: ReactNode; step?: number }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 }}>
        {step ? (
          <View style={st.step}><Text style={{ fontFamily: f.display, fontSize: 13, color: c.onLime }}>{step}</Text></View>
        ) : null}
        <Text style={[t.section, { flexShrink: 1 }]} numberOfLines={1}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

/** Asosiy tugma (Figma: qora kapsula, oq matn) */
export function GoldButton({ label, onPress, icon, iconRight, loading, style, height = 56, textStyle, disabled }: {
  label: string; onPress?: () => void; icon?: IconName; iconRight?: IconName; loading?: boolean; style?: StyleProp<ViewStyle>; height?: number; textStyle?: StyleProp<TextStyle>; disabled?: boolean;
}) {
  return (
    <Pressable onPress={() => { tap("medium"); onPress?.(); }} disabled={loading || disabled} style={({ pressed }) => [st.gold, { height, opacity: disabled ? 0.4 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }, style]}>
      {loading ? <ActivityIndicator color={c.onPrimary} /> : icon ? <Icon name={icon} color={c.onPrimary} size={18} /> : null}
      <Text style={[{ fontFamily: f.bodySemi, fontSize: 15, color: c.onPrimary }, textStyle]} numberOfLines={1}>{label}</Text>
      {iconRight && !loading ? <Icon name={iconRight} color={c.onPrimary} size={17} /> : null}
    </Pressable>
  );
}

/** Ikkilamchi tugma (Figma: kulrang kapsula, qora matn) */
export function DarkButton({ label, onPress, icon, style, height = 56, iconColor = c.onSurface }: {
  label: string; onPress?: () => void; icon?: IconName; style?: StyleProp<ViewStyle>; height?: number; iconColor?: string;
}) {
  return (
    <Pressable onPress={() => { tap(); onPress?.(); }} style={({ pressed }) => [st.dark, { height, backgroundColor: pressed ? c.high : c.container, transform: [{ scale: pressed ? 0.98 : 1 }] }, style]}>
      {icon ? <Icon name={icon} color={iconColor} size={18} /> : null}
      <Text style={{ fontFamily: f.bodySemi, fontSize: 14, color: c.onSurface }} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

/** Rasm ustidagi belgi (Figma: oq ramkali shaffof kapsula, oq matn) */
export function GlassBadge({ label, icon }: { label: string; icon?: IconName }) {
  return (
    <View style={st.glass}>
      {icon ? <Icon name={icon} size={12} color="#fff" /> : null}
      <Text style={{ fontFamily: f.bodySemi, fontSize: 11, color: "#fff" }}>{label}</Text>
    </View>
  );
}

export function Dot({ color = c.primary, size = 6 }: { color?: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[st.card, style]}>{children}</View>;
}

export function IconCircle({ name, size = 40, bg = c.goldTint, iconSize = 20 }: { name: IconName; size?: number; bg?: string; iconSize?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: Math.round(size * 0.32), backgroundColor: bg, alignItems: "center", justifyContent: "center" }}>
      <Icon name={name} size={iconSize} color={c.onSurface} />
    </View>
  );
}

export const st = themed(() => StyleSheet.create({
  pill: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 999, paddingHorizontal: 16 },
  gold: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 999, paddingHorizontal: 22, backgroundColor: c.primary, ...shadowGold },
  dark: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 999, paddingHorizontal: 18 },
  shadowGold: { borderRadius: 16, ...shadowGold },
  glass: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: c.glass, borderWidth: 1, borderColor: c.glassBorder },
  card: { backgroundColor: c.low, borderRadius: 24, borderWidth: 1, borderColor: c.hairline, ...shadowSoft },
  hairline: { borderWidth: 1, borderColor: c.hairline },
  step: { width: 28, height: 28, borderRadius: 14, backgroundColor: c.lime, alignItems: "center", justifyContent: "center" },
}));

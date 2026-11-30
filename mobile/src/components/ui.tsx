import { MaterialIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { ActivityIndicator, Animated, Easing, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { c, f, goldGradient, t } from "../lib/theme";

export type IconName = ComponentProps<typeof MaterialIcons>["name"];

export function Icon({ name, size = 18, color = c.primary, style }: { name: IconName; size?: number; color?: string; style?: StyleProp<TextStyle> }) {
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
  return <Animated.View style={[{ width: width ?? "100%", height, borderRadius: radius, backgroundColor: c.high, opacity: v }, style]} />;
}

/** Bo'lim sarlavhasi: oltin chiziqcha + nom (+ o'ng tomonda ixtiyoriy element) */
export function SectionTitle({ title, right, step }: { title: string; right?: ReactNode; step?: number }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 }}>
        {step ? (
          <View style={st.step}><Text style={{ fontFamily: f.display, fontSize: 12, color: c.onPrimary }}>{step}</Text></View>
        ) : (
          <View style={{ width: 3, height: 18, borderRadius: 2, backgroundColor: c.primary }} />
        )}
        <Text style={[t.headlineSm, { fontFamily: f.display, fontSize: 17, letterSpacing: 0.3, flexShrink: 1 }]} numberOfLines={1}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

/** Oltin gradientli tugma (Stitch: from-primary-container to-primary) */
export function GoldButton({ label, onPress, icon, iconRight, loading, style, height = 48, textStyle }: {
  label: string; onPress?: () => void; icon?: IconName; iconRight?: IconName; loading?: boolean; style?: StyleProp<ViewStyle>; height?: number; textStyle?: StyleProp<TextStyle>;
}) {
  return (
    <Pressable onPress={() => { tap("medium"); onPress?.(); }} disabled={loading} style={({ pressed }) => [st.shadowGold, { transform: [{ scale: pressed ? 0.97 : 1 }] }, style]}>
      <LinearGradient colors={goldGradient} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={[st.pill, { height }]}>
        {loading ? <ActivityIndicator color={c.onPrimary} /> : icon ? <Icon name={icon} color={c.onPrimary} size={19} /> : null}
        <Text style={[t.labelLg, { fontFamily: f.display, color: c.onPrimary }, textStyle]}>{label}</Text>
        {iconRight && !loading ? <Icon name={iconRight} color={c.onPrimary} size={18} /> : null}
      </LinearGradient>
    </Pressable>
  );
}

/** To'q kulrang pill tugma (Stitch: bg-surface-container-high) */
export function DarkButton({ label, onPress, icon, style, height = 48, iconColor = c.primary }: {
  label: string; onPress?: () => void; icon?: IconName; style?: StyleProp<ViewStyle>; height?: number; iconColor?: string;
}) {
  return (
    <Pressable onPress={() => { tap(); onPress?.(); }} style={({ pressed }) => [st.pill, st.hairline, { height, backgroundColor: pressed ? c.highest : c.high, transform: [{ scale: pressed ? 0.98 : 1 }] }, style]}>
      {icon ? <Icon name={icon} color={iconColor} size={19} /> : null}
      <Text style={[t.labelLg, { color: c.onSurface }]}>{label}</Text>
    </Pressable>
  );
}

/** Rasm ustidagi shisha badge (Stitch: rgba(0,0,0,.45) + oq chegara) */
export function GlassBadge({ label, icon }: { label: string; icon?: IconName }) {
  return (
    <View style={st.glass}>
      {icon ? <Icon name={icon} size={13} /> : null}
      <Text style={[t.labelSm, { color: c.primary, fontFamily: f.display, textTransform: "uppercase" }]}>{label}</Text>
    </View>
  );
}

export function Dot({ color = c.primary, size = 6 }: { color?: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[st.card, style]}>{children}</View>;
}

export function IconCircle({ name, size = 40, bg = c.highest, iconSize = 20 }: { name: IconName; size?: number; bg?: string; iconSize?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}>
      <Icon name={name} size={iconSize} />
    </View>
  );
}

export const st = StyleSheet.create({
  pill: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 999, paddingHorizontal: 16 },
  shadowGold: { borderRadius: 999, shadowColor: c.primaryContainer, shadowOpacity: 0.25, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
  glass: { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: c.glass, borderWidth: 1, borderColor: c.glassBorder },
  card: { backgroundColor: c.low, borderRadius: 16, borderWidth: 1, borderColor: c.hairline },
  hairline: { borderWidth: 1, borderColor: c.hairline },
  step: { width: 24, height: 24, borderRadius: 12, backgroundColor: c.primary, alignItems: "center", justifyContent: "center" },
});

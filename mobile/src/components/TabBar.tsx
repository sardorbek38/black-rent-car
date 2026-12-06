import { BlurView } from "expo-blur";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import type { BottomTabBarProps } from "expo-router/tabs";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useProfile } from "../lib/profile";
import { c, f } from "../lib/theme";
import { Icon, tap, type IconName } from "./ui";

const ICONS: Record<string, IconName> = { index: "home", cars: "directions-car", bookings: "event-note", profile: "person" };
const BAR_H = 68;
const INSET = 5; // faol "kapsula" chetdan qancha ichkarida

// iOS 26+ da haqiqiy Apple Liquid Glass, qolgan joyda shisha effektining o'xshashi
const nativeGlass = Platform.OS === "ios" && isLiquidGlassAvailable();

/** Liquid Glass uslubidagi suzuvchi pastki menyu: shaffof shisha kapsula, faol bo'lim ostida siljiydigan oltin kapsula */
export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { bookings } = useProfile();
  const activeCount = bookings.filter((b) => b.status === "NEW" || b.status === "CONFIRMED" || b.status === "ACTIVE").length;
  const [width, setWidth] = useState(0);
  const itemW = width > 0 ? (width - INSET * 2) / state.routes.length : 0;
  const x = useRef(new Animated.Value(state.index)).current;

  useEffect(() => {
    Animated.spring(x, { toValue: state.index, useNativeDriver: true, damping: 18, stiffness: 180, mass: 0.8 }).start();
  }, [state.index, x]);

  return (
    <View pointerEvents="box-none" style={[s.wrap, { bottom: Math.max(insets.bottom, 12) + 4 }]}>
      <View style={s.shadow} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <View style={s.bar}>
          {nativeGlass ? (
            <GlassView glassEffectStyle="regular" colorScheme="dark" tintColor="rgba(10,10,10,0.35)" style={StyleSheet.absoluteFill} />
          ) : Platform.OS === "ios" ? (
            <BlurView intensity={60} tint="systemUltraThinMaterialDark" style={StyleSheet.absoluteFill} />
          ) : null}
          {/* shisha yaltirashi: yuqori chetda yorug' chiziq */}
          {nativeGlass ? null : <View pointerEvents="none" style={s.sheen} />}

          {itemW > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[s.active, { width: itemW, transform: [{ translateX: Animated.multiply(x, itemW) }] }]}
            />
          ) : null}

          {state.routes.map((route, i) => {
            const focused = state.index === i;
            const label = descriptors[route.key].options.title ?? route.name;
            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={label}
                onPress={() => {
                  const e = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                  if (!focused && !e.defaultPrevented) { tap(); navigateToTab(route.key); }
                }}
                style={({ pressed }) => [s.item, pressed && { transform: [{ scale: 0.94 }] }]}
              >
                <View>
                  <Icon name={ICONS[route.name] ?? "circle"} size={22} color={focused ? c.primary : "rgba(255,255,255,0.72)"} />
                  {route.name === "bookings" && activeCount > 0 ? <View style={s.badge}><Text style={s.badgeText}>{activeCount}</Text></View> : null}
                </View>
                <Text style={[s.label, focused ? s.labelOn : null]} numberOfLines={1}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

export const TAB_BAR_SPACE = 128;

const s = StyleSheet.create({
  wrap: { position: "absolute", left: 16, right: 16 },
  shadow: {
    borderRadius: BAR_H / 2,
    shadowColor: "#000", shadowOpacity: 0.5, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 14,
  },
  bar: {
    height: BAR_H, borderRadius: BAR_H / 2, overflow: "hidden", flexDirection: "row", alignItems: "center", paddingHorizontal: INSET,
    borderWidth: StyleSheet.hairlineWidth * 2, borderColor: "rgba(255,255,255,0.14)",
    backgroundColor: nativeGlass ? "transparent" : Platform.OS === "ios" ? "rgba(20,20,20,0.35)" : "rgba(24,24,24,0.92)",
    ...(Platform.OS === "web"
      ? ({ backdropFilter: "blur(28px) saturate(180%)", WebkitBackdropFilter: "blur(28px) saturate(180%)", backgroundColor: "rgba(24,24,24,0.62)" } as object)
      : null),
  },
  sheen: { position: "absolute", left: 28, right: 28, top: 0, height: 1, backgroundColor: "rgba(255,255,255,0.22)" },
  active: {
    position: "absolute", left: INSET, top: INSET, bottom: INSET, borderRadius: (BAR_H - INSET * 2) / 2,
    backgroundColor: "rgba(212,175,55,0.16)", borderWidth: 1, borderColor: "rgba(212,175,55,0.35)",
  },
  item: { flex: 1, height: "100%", alignItems: "center", justifyContent: "center", gap: 3 },
  label: { fontFamily: f.bodyMed, fontSize: 10.5, color: "rgba(255,255,255,0.72)" },
  labelOn: { fontFamily: f.display, color: c.primary },
  badge: { position: "absolute", top: -4, right: -10, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 4, backgroundColor: c.primary, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: "#141414" },
  badgeText: { fontFamily: f.display, fontSize: 9, color: c.onPrimary },
});

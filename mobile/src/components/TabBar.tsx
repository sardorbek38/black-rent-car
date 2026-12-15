import { BlurView } from "expo-blur";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import type { BottomTabBarProps } from "expo-router/tabs";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useProfile } from "../lib/profile";
import { c, currentScheme, f, themed } from "../lib/theme";
import { Icon, tap, type IconName } from "./ui";

const ICONS: Record<string, IconName> = { index: "home", cars: "directions-car", bookings: "event-note", profile: "person" };
const BAR_H = 68;
const INSET = 5; // faol "kapsula" chetdan qancha ichkarida

// iOS 26+ da haqiqiy Apple Liquid Glass, qolgan joyda shisha effektining o'xshashi
const nativeGlass = Platform.OS === "ios" && isLiquidGlassAvailable();

/** Figma: suzuvchi oq shisha menyu, faol bo'lim ostida siljiydigan laym kapsula */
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
            <GlassView glassEffectStyle="regular" colorScheme={currentScheme()} tintColor={currentScheme() === "dark" ? "rgba(20,20,20,0.55)" : "rgba(255,255,255,0.55)"} style={StyleSheet.absoluteFill} />
          ) : Platform.OS === "ios" ? (
            <BlurView intensity={60} tint={currentScheme() === "dark" ? "systemThinMaterialDark" : "systemThinMaterialLight"} style={StyleSheet.absoluteFill} />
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
                  <Icon name={ICONS[route.name] ?? "circle"} size={22} color={c.onSurface} />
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

const s = themed(() => StyleSheet.create({
  wrap: { position: "absolute", left: 16, right: 16 },
  shadow: {
    borderRadius: BAR_H / 2,
    shadowColor: c.shadow, shadowOpacity: currentScheme() === "dark" ? 0.5 : 0.12, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 10,
  },
  bar: {
    height: BAR_H, borderRadius: BAR_H / 2, overflow: "hidden", flexDirection: "row", alignItems: "center", paddingHorizontal: INSET,
    borderWidth: 1, borderColor: c.glassEdge,
    backgroundColor: nativeGlass ? "transparent" : Platform.OS === "ios" ? c.glassBgIos : c.glassBg,
    ...(Platform.OS === "web"
      ? ({ backdropFilter: "blur(28px) saturate(180%)", WebkitBackdropFilter: "blur(28px) saturate(180%)", backgroundColor: c.glassBgWeb } as object)
      : null),
  },
  sheen: { position: "absolute", left: 28, right: 28, top: 0, height: 1, backgroundColor: c.glassEdge },
  active: {
    position: "absolute", left: INSET, top: INSET, bottom: INSET, borderRadius: (BAR_H - INSET * 2) / 2,
    backgroundColor: c.lime,
  },
  item: { flex: 1, height: "100%", alignItems: "center", justifyContent: "center", gap: 3 },
  label: { fontFamily: f.bodyMed, fontSize: 11, color: c.onSurface },
  labelOn: { fontFamily: f.display, color: c.onLime },
  badge: { position: "absolute", top: -4, right: -10, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 4, backgroundColor: c.primary, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: c.low },
  badgeText: { fontFamily: f.display, fontSize: 9, color: c.onPrimary },
}));

import { BlurView } from "expo-blur";
import type { BottomTabBarProps } from "expo-router/tabs";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useProfile } from "../lib/profile";
import { c, f } from "../lib/theme";
import { Icon, tap, type IconName } from "./ui";

const ICONS: Record<string, IconName> = { index: "home", cars: "directions-car", bookings: "event-note", profile: "person" };

/** v0: pastki to'liq kenglikdagi menyu, faol bo'lim ikonkasi oltin "pill" ichida */
export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { bookings } = useProfile();
  const activeCount = bookings.filter((b) => b.status === "NEW" || b.status === "CONFIRMED" || b.status === "ACTIVE").length;
  return (
    <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
      {Platform.OS === "ios" ? <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} /> : null}
      {state.routes.map((route, i) => {
        const focused = state.index === i;
        const label = descriptors[route.key].options.title ?? route.name;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            onPress={() => {
              const e = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!focused && !e.defaultPrevented) { tap(); navigateToTab(route.key); }
            }}
            style={s.item}
          >
            <View style={[s.iconPill, focused && s.iconPillOn]}>
              <Icon name={ICONS[route.name] ?? "circle"} size={21} color={focused ? c.primary : c.onVariant} />
              {route.name === "bookings" && activeCount > 0 ? <View style={s.badge}><Text style={s.badgeText}>{activeCount}</Text></View> : null}
            </View>
            <Text style={[s.label, { color: focused ? c.primary : c.onVariant }]} numberOfLines={1}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const TAB_BAR_SPACE = 128;

const s = StyleSheet.create({
  bar: {
    position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingTop: 8, borderTopWidth: 1, borderTopColor: c.hairline, overflow: "hidden",
    backgroundColor: Platform.OS === "ios" ? "rgba(10,10,10,0.7)" : "rgba(10,10,10,0.95)",
    ...(Platform.OS === "web" ? ({ backdropFilter: "blur(24px)", backgroundColor: "rgba(10,10,10,0.9)" } as object) : null),
  },
  item: { flex: 1, alignItems: "center", gap: 4, paddingVertical: 6 },
  iconPill: { width: 56, height: 32, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  iconPillOn: { backgroundColor: "rgba(212,175,55,0.15)" },
  label: { fontFamily: f.bodyMed, fontSize: 11 },
  badge: { position: "absolute", top: 0, right: 10, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 4, backgroundColor: c.primary, alignItems: "center", justifyContent: "center" },
  badgeText: { fontFamily: f.display, fontSize: 9, color: c.onPrimary },
});

import { BlurView } from "expo-blur";
import type { BottomTabBarProps } from "expo-router/tabs";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useProfile } from "../lib/profile";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { c, t } from "../lib/theme";
import { Icon, tap, type IconName } from "./ui";

const ICONS: Record<string, IconName> = { index: "home", cars: "directions-car", bookings: "event-note", profile: "person" };

/** Stitch: suzuvchi shisha pill menyu, faol bo'lim oltin ramkada */
export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { bookings } = useProfile();
  const activeCount = bookings.filter((b) => b.status === "NEW" || b.status === "CONFIRMED" || b.status === "ACTIVE").length;
  return (
    <View pointerEvents="box-none" style={[s.outer, { bottom: Math.max(insets.bottom, 8) + 8 }]}>
      <View style={s.bar}>
        {/* Shisha effekt: iOS'da haqiqiy blur, Android'da shaffof qora qatlam (Android blur butun ekranni qayta chizadi) */}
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
              style={[s.item, focused && s.active]}
            >
              <View>
                <Icon name={ICONS[route.name] ?? "circle"} size={22} color={focused ? c.primary : c.onVariant} />
                {route.name === "bookings" && activeCount > 0 ? <View style={s.badge}><Text style={s.badgeText}>{activeCount}</Text></View> : null}
              </View>
              <Text style={[t.labelSm, { marginTop: 4, letterSpacing: 0.3, color: focused ? c.primary : c.onVariant }]} numberOfLines={1}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export const TAB_BAR_SPACE = 104;

const s = StyleSheet.create({
  outer: { position: "absolute", left: 16, right: 16 },
  bar: {
    height: 64, borderRadius: 999, flexDirection: "row", alignItems: "center", justifyContent: "space-around", paddingHorizontal: 4,
    overflow: "hidden",
    backgroundColor: Platform.OS === "ios" ? "rgba(20,20,20,0.55)" : Platform.OS === "web" ? "rgba(20,20,20,0.72)" : "rgba(18,18,18,0.9)",
    ...(Platform.OS === "web" ? ({ backdropFilter: "blur(18px) saturate(140%)" } as object) : null),
    borderWidth: 1, borderColor: "rgba(255,255,255,0.12)",
    shadowColor: "#000", shadowOpacity: 0.6, shadowRadius: 15, shadowOffset: { width: 0, height: 10 }, elevation: 12,
  },
  item: { flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", paddingHorizontal: 2, borderRadius: 999, borderWidth: 1, borderColor: "transparent" },
  active: { backgroundColor: c.goldTint, borderColor: c.goldBorder },
  badge: { position: "absolute", top: -4, right: -10, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 4, backgroundColor: c.primary, alignItems: "center", justifyContent: "center" },
  badgeText: { fontFamily: "Montserrat_700Bold", fontSize: 9, color: c.onPrimary },
});

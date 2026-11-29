import { Image } from "expo-image";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { BookingStatus } from "../lib/api";
import { formatDateTime, formatSum } from "../lib/format";
import type { Dict } from "../lib/i18n";
import { carImage } from "../lib/images";
import type { SavedBooking } from "../lib/profile";
import { site } from "../lib/site";
import { c, f, t } from "../lib/theme";
import { DarkButton, GoldButton, Icon, PressScale, type IconName } from "./ui";

export const STATUS_STYLE: Record<BookingStatus, { color: string; bg: string; icon: IconName }> = {
  NEW: { color: c.secondary, bg: "rgba(91,67,5,0.6)", icon: "hourglass-top" },
  CONFIRMED: { color: c.green, bg: "rgba(52,211,153,0.14)", icon: "check-circle" },
  ACTIVE: { color: c.primary, bg: c.goldTint, icon: "directions-car" },
  DONE: { color: c.outline, bg: c.high, icon: "flag" },
  CANCELLED: { color: c.error, bg: "rgba(255,180,171,0.1)", icon: "cancel" },
};

export const isActive = (b: SavedBooking) => b.status === "NEW" || b.status === "CONFIRMED" || b.status === "ACTIVE";

export function StatusPill({ status, d }: { status: BookingStatus; d: Dict }) {
  const st = STATUS_STYLE[status] ?? STATUS_STYLE.NEW;
  return (
    <View style={[s.pill, { backgroundColor: st.bg }]}>
      <Icon name={st.icon} size={13} color={st.color} />
      <Text style={[t.labelSm, { color: st.color, letterSpacing: 0.3 }]} numberOfLines={1}>{d.profile.status[status] ?? status}</Text>
    </View>
  );
}

/** "2 kun 5 soat" ko'rinishidagi qolgan vaqt (daqiqada yangilanadi) */
function useCountdown(target: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return Math.max(0, target - now);
}

function Countdown({ ms, d }: { ms: number; d: Dict }) {
  const days = Math.floor(ms / 86_400_000), hours = Math.floor((ms % 86_400_000) / 3_600_000), mins = Math.floor((ms % 3_600_000) / 60_000);
  const parts: [number, string][] = days > 0 ? [[days, d.bookingsTab.days], [hours, d.bookingsTab.hours]] : [[hours, d.bookingsTab.hours], [mins, d.bookingsTab.minutes]];
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      {parts.map(([v, u]) => (
        <View key={u} style={s.cdBox}>
          <Text style={{ fontFamily: f.extra, fontSize: 26, color: c.primary, lineHeight: 30 }}>{v}</Text>
          <Text style={[t.labelSm, { color: c.onVariant }]}>{u}</Text>
        </View>
      ))}
    </View>
  );
}

/** Bronlarim bo'limidagi katta "faol bron" kartasi */
export function ActiveBookingCard({ b, d }: { b: SavedBooking; d: Dict }) {
  const start = new Date(b.start).getTime(), end = new Date(b.end).getTime();
  const beforeStart = Date.now() < start && b.status !== "ACTIVE";
  const left = useCountdown(beforeStart ? start : end);
  return (
    <View style={s.hero}>
      <View style={{ height: 170 }}>
        <Image source={carImage(b.image ?? undefined)} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} />
        <LinearGradient colors={["rgba(0,0,0,0.3)", "transparent", c.low]} locations={[0, 0.4, 1]} style={StyleSheet.absoluteFill} />
        <View style={{ position: "absolute", top: 12, left: 12 }}><StatusPill status={b.status} d={d} /></View>
        <Text style={s.code}>#{b.code}</Text>
      </View>
      <View style={{ padding: 16, paddingTop: 4, gap: 14 }}>
        <Text style={[t.headlineMd, { fontSize: 22 }]} numberOfLines={1}>{b.carName}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={[t.labelSm, { color: c.outline, textTransform: "uppercase" }]}>{beforeStart ? d.bookingsTab.toPickup : d.bookingsTab.toReturn}</Text>
            <Text style={[t.bodySm, { marginTop: 2 }]} numberOfLines={2}>{d.profile.statusHint[b.status]}</Text>
          </View>
          <Countdown ms={left} d={d} />
        </View>
        <View style={s.timeline}>
          <View style={{ flex: 1 }}>
            <Text style={[t.labelSm, { color: c.outline, textTransform: "uppercase" }]}>{d.form.start}</Text>
            <Text style={[t.labelLg, { marginTop: 2 }]}>{formatDateTime(new Date(b.start))}</Text>
          </View>
          <Icon name="arrow-forward" size={18} color={c.outline} />
          <View style={{ flex: 1, alignItems: "flex-end" }}>
            <Text style={[t.labelSm, { color: c.outline, textTransform: "uppercase" }]}>{d.form.end}</Text>
            <Text style={[t.labelLg, { marginTop: 2 }]}>{formatDateTime(new Date(b.end))}</Text>
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <DarkButton label={d.bookingsTab.receipt} icon="receipt-long" onPress={() => router.push(`/receipt/${b.code}`)} style={{ flex: 1 }} />
          <GoldButton label={d.common.call} icon="call" onPress={() => Linking.openURL(site.phoneHref)} style={{ flex: 1 }} />
        </View>
      </View>
    </View>
  );
}

/** Tarixdagi ixcham bron qatori */
export function BookingRow({ b, d }: { b: SavedBooking; d: Dict }) {
  return (
    <PressScale onPress={() => router.push(`/receipt/${b.code}`)} style={s.row} scaleTo={0.98}>
      <Image source={carImage(b.image ?? undefined)} style={s.thumb} contentFit="cover" transition={250} />
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
          <Text style={[t.labelLg, { fontFamily: f.displaySemi, flexShrink: 1 }]} numberOfLines={1}>{b.carName}</Text>
          <Text style={[t.labelMd, { color: c.primary, fontFamily: f.display }]} numberOfLines={1}>{b.total ? formatSum(b.total) : ""}</Text>
        </View>
        <Text style={[t.bodySm, { fontSize: 12 }]} numberOfLines={1}>{formatDateTime(new Date(b.start))} — {formatDateTime(new Date(b.end))}</Text>
        <StatusPill status={b.status} d={d} />
      </View>
    </PressScale>
  );
}

const s = StyleSheet.create({
  pill: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  hero: { backgroundColor: c.low, borderRadius: 22, overflow: "hidden", borderWidth: 1, borderColor: c.goldHairline },
  code: { position: "absolute", top: 14, right: 14, fontFamily: f.display, fontSize: 12, color: c.onSurface, letterSpacing: 1, backgroundColor: c.glass, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: "hidden" },
  cdBox: { minWidth: 54, alignItems: "center", backgroundColor: c.container, borderRadius: 12, paddingVertical: 6, paddingHorizontal: 8, borderWidth: 1, borderColor: c.goldHairline },
  timeline: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: c.container, borderRadius: 14, padding: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: c.low, borderRadius: 16, padding: 10, borderWidth: 1, borderColor: c.hairline },
  thumb: { width: 84, height: 64, borderRadius: 10, backgroundColor: c.lowest },
});

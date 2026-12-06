import { Image } from "expo-image";
import { Pressable } from "react-native";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, Platform, StyleSheet, Text, View } from "react-native";
import type { BookingStatus } from "../lib/api";
import { formatSum } from "../lib/format";
import type { Dict } from "../lib/i18n";
import { carImage } from "../lib/images";
import type { SavedBooking } from "../lib/profile";
import { site } from "../lib/site";
import { c, f } from "../lib/theme";
import { DarkButton, GoldButton, Icon, PressScale, type IconName } from "./ui";

export const STATUS_STYLE: Record<BookingStatus, { color: string; bg: string; icon: IconName }> = {
  NEW: { color: c.primary, bg: c.goldTint, icon: "hourglass-top" },
  CONFIRMED: { color: c.green, bg: "rgba(61,214,140,0.12)", icon: "check-circle" },
  ACTIVE: { color: c.primary, bg: c.goldTint, icon: "directions-car" },
  DONE: { color: c.onVariant, bg: c.container, icon: "flag" },
  CANCELLED: { color: c.error, bg: "rgba(229,72,77,0.12)", icon: "cancel" },
};

export const isActive = (b: SavedBooking) => b.status === "NEW" || b.status === "CONFIRMED" || b.status === "ACTIVE";

/** v0: kichik holat belgisi (rounded-full px-2 text-[10px]) */
export function StatusPill({ status, d }: { status: BookingStatus; d: Dict }) {
  const st = STATUS_STYLE[status] ?? STATUS_STYLE.NEW;
  return (
    <View style={[s.pill, { backgroundColor: st.bg }]}>
      <Text style={{ fontFamily: f.bodyMed, fontSize: 10, color: st.color }} numberOfLines={1}>{d.profile.status[status] ?? status}</Text>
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
          <Text style={{ fontFamily: f.display, fontSize: 20, color: c.primary, lineHeight: 24, fontVariant: ["tabular-nums"] }}>{v}</Text>
          <Text style={{ fontFamily: f.body, fontSize: 10, color: c.onVariant }}>{u}</Text>
        </View>
      ))}
    </View>
  );
}

const shortDate = (iso: string) => {
  const v = new Date(iso);
  return `${v.getDate()}.${String(v.getMonth() + 1).padStart(2, "0")}, ${String(v.getHours()).padStart(2, "0")}:00`;
};

/** Faol bron (v0 uslubidagi katta karta) */
export function ActiveBookingCard({ b, d }: { b: SavedBooking; d: Dict }) {
  const start = new Date(b.start).getTime(), end = new Date(b.end).getTime();
  const beforeStart = Date.now() < start && b.status !== "ACTIVE";
  const left = useCountdown(beforeStart ? start : end);
  return (
    <View style={s.card}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={s.thumb}><Image source={carImage(b.image ?? undefined)} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} /></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <Text style={s.name} numberOfLines={1}>{b.carName}</Text>
            <StatusPill status={b.status} d={d} />
          </View>
          <Text style={s.code}>#{b.code}</Text>
          {b.total ? <Text style={s.total}>{formatSum(b.total)} <Text style={s.sum}>{d.common.sum}</Text></Text> : null}
        </View>
      </View>
      <View style={s.countRow}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: f.body, fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase", color: c.onVariant }}>{beforeStart ? d.bookingsTab.toPickup : d.bookingsTab.toReturn}</Text>
          <Text style={{ fontFamily: f.body, fontSize: 12, color: c.onSurface, marginTop: 2 }} numberOfLines={2}>{d.profile.statusHint[b.status]}</Text>
        </View>
        <Countdown ms={left} d={d} />
      </View>
      <View style={s.foot}>
        <View style={s.footItem}><Icon name="calendar-month" size={14} /><Text style={s.footText}>{shortDate(b.start)} — {shortDate(b.end)}</Text></View>
        {b.address ? <View style={[s.footItem, { flexShrink: 1 }]}><Icon name="location-on" size={14} /><Text style={s.footText} numberOfLines={1}>{b.address}</Text></View> : null}
      </View>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <DarkButton label={d.bookingsTab.receipt} icon="receipt-long" height={48} onPress={() => router.push(`/receipt/${b.code}`)} style={{ flex: 1 }} />
        <GoldButton label={d.common.call} icon="call" height={48} onPress={() => Linking.openURL(site.phoneHref)} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

/** Tarixdagi bron kartasi (v0: rasm + nom + holat + kod + summa, pastda sana va joy) */
export function BookingRow({ b, d }: { b: SavedBooking; d: Dict }) {
  return (
    <PressScale onPress={() => router.push(`/receipt/${b.code}`)} style={s.card} scaleTo={0.98}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={[s.thumb, { opacity: 0.7 }]}><Image source={carImage(b.image ?? undefined)} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} /></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <Text style={s.name} numberOfLines={1}>{b.carName}</Text>
            <StatusPill status={b.status} d={d} />
          </View>
          <Text style={s.code}>#{b.code}</Text>
          {b.total ? <Text style={s.total}>{formatSum(b.total)} <Text style={s.sum}>{d.common.sum}</Text></Text> : null}
        </View>
      </View>
      <View style={s.foot}>
        <View style={s.footItem}><Icon name="calendar-month" size={14} /><Text style={s.footText}>{shortDate(b.start)} — {shortDate(b.end)}</Text></View>
        {b.address ? <View style={[s.footItem, { flexShrink: 1 }]}><Icon name="location-on" size={14} /><Text style={s.footText} numberOfLines={1}>{b.address}</Text></View> : null}
      </View>
    </PressScale>
  );
}

/** v0: "Faol / Tarix" almashtirgich (soni bilan) */
export function BookingTabs({ tab, setTab, active, history, d }: { tab: "active" | "history"; setTab: (v: "active" | "history") => void; active: number; history: number; d: Dict }) {
  return (
    <View style={s.tabs}>
      {([["active", d.bookingsTab.active.split(" ")[0], active], ["history", d.bookingsTab.history, history]] as const).map(([k, label, n]) => {
        const on = tab === k;
        return (
          <Pressable key={k} onPress={() => setTab(k)} style={[s.tab, on && { backgroundColor: c.container }]}>
            <Text style={{ fontFamily: f.bodyMed, fontSize: 14, color: on ? c.onSurface : c.onVariant }}>{label}</Text>
            <Text style={[s.count, on && k === "active" ? { backgroundColor: c.primary, color: c.onPrimary } : { backgroundColor: c.container, color: c.onVariant }]}>{n}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  tabs: { flexDirection: "row", borderRadius: 16, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.low, padding: 4 },
  tab: { flex: 1, height: 40, borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  count: { fontFamily: f.bodyMed, fontSize: 11, paddingHorizontal: 6, borderRadius: 999, overflow: "hidden", fontVariant: ["tabular-nums"] },
  pill: { alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  card: { backgroundColor: c.low, borderRadius: 24, padding: 12, gap: 12, borderWidth: 1, borderColor: c.hairline },
  thumb: { width: 96, height: 64, borderRadius: 16, overflow: "hidden", backgroundColor: c.surface },
  name: { flexShrink: 1, fontFamily: f.display, fontSize: 14, color: c.onSurface },
  code: { fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }), fontSize: 11, color: c.onVariant, marginTop: 2 },
  total: { fontFamily: f.display, fontSize: 14, color: c.onSurface, marginTop: 4, fontVariant: ["tabular-nums"] },
  sum: { fontFamily: f.body, fontSize: 11, color: c.onVariant },
  countRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: c.container, borderRadius: 16, padding: 12 },
  cdBox: { minWidth: 48, alignItems: "center", backgroundColor: c.low, borderRadius: 12, paddingVertical: 6, paddingHorizontal: 8 },
  foot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, borderTopWidth: 1, borderTopColor: c.hairline, paddingTop: 12, paddingHorizontal: 4 },
  footItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  footText: { fontFamily: f.body, fontSize: 11, color: c.onVariant },
});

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
import { c, f, shadowSoft, themed } from "../lib/theme";
import { DarkButton, GoldButton, Icon, PressScale, type IconName } from "./ui";

export const STATUS_STYLE: Record<BookingStatus, { color: string; bg: string; icon: IconName }> = themed(() => ({
  NEW: { color: c.amberText, bg: c.amberSoft, icon: "hourglass-top" },
  CONFIRMED: { color: c.greenText, bg: c.greenSoft, icon: "check-circle" },
  ACTIVE: { color: c.onLime, bg: c.lime, icon: "directions-car" },
  DONE: { color: c.onVariant, bg: c.container, icon: "flag" },
  CANCELLED: { color: c.error, bg: c.errorSoft, icon: "cancel" },
}));

export const isActive = (b: SavedBooking) => b.status === "NEW" || b.status === "CONFIRMED" || b.status === "ACTIVE";

/** v0: kichik holat belgisi (rounded-full px-2 text-[10px]) */
export function StatusPill({ status, d }: { status: BookingStatus; d: Dict }) {
  const st = STATUS_STYLE[status] ?? STATUS_STYLE.NEW;
  return (
    <View style={[s.pill, { backgroundColor: st.bg }]}>
      <Text style={{ fontFamily: f.bodySemi, fontSize: 11, color: st.color }} numberOfLines={1}>{d.profile.status[status] ?? status}</Text>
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

function countdownText(ms: number, d: Dict) {
  const days = Math.floor(ms / 86_400_000), hours = Math.floor((ms % 86_400_000) / 3_600_000), mins = Math.floor((ms % 3_600_000) / 60_000);
  return days > 0 ? `${days} ${d.bookingsTab.days} ${hours} ${d.bookingsTab.hours}` : `${hours} ${d.bookingsTab.hours} ${mins} ${d.bookingsTab.minutes}`;
}

const shortDate = (iso: string) => {
  const v = new Date(iso);
  return `${v.getDate()}.${String(v.getMonth() + 1).padStart(2, "0")}, ${String(v.getHours()).padStart(2, "0")}:00`;
};

const dayMonth = (iso: string) => { const v = new Date(iso); return `${v.getDate()}.${String(v.getMonth() + 1).padStart(2, "0")}`; };

/** Faol bron (Figma "06 · Bronlarim": katta rasm, holat, qolgan vaqt, sanalar, Kvitansiya / Menejer) */
export function ActiveBookingCard({ b, d }: { b: SavedBooking; d: Dict }) {
  const start = new Date(b.start).getTime(), end = new Date(b.end).getTime();
  const beforeStart = Date.now() < start && b.status !== "ACTIVE";
  const left = useCountdown(beforeStart ? start : end);
  return (
    <View style={s.bigCard}>
      <View style={s.bigImg}>
        <Image source={carImage(b.image ?? undefined)} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} />
        <View style={{ position: "absolute", top: 12, left: 12 }}><StatusPill status={b.status} d={d} /></View>
      </View>
      <View style={{ paddingHorizontal: 10, paddingTop: 12, gap: 10 }}>
        <View style={{ gap: 2 }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
            <Text style={s.bigName} numberOfLines={1}>{b.carName}</Text>
            <Text style={s.code}>#{b.code}</Text>
          </View>
          <Text style={s.countdown}>{beforeStart ? d.bookingsTab.toPickup : d.bookingsTab.toReturn}: {countdownText(left, d)}</Text>
        </View>
        <View style={{ gap: 4 }}>
          <View style={s.line}><Icon name="calendar-month" size={14} color={c.onVariant} /><Text style={s.footText}>{shortDate(b.start)} — {shortDate(b.end)}</Text></View>
          {b.address ? <View style={s.line}><Icon name="location-on" size={14} color={c.onVariant} /><Text style={s.footText} numberOfLines={1}>{b.address}</Text></View> : null}
          {b.total ? <View style={s.line}><Icon name="credit-card" size={14} color={c.onVariant} /><Text style={s.footText}>{formatSum(b.total)} {d.common.sum}</Text></View> : null}
        </View>
        <Text style={{ fontFamily: f.body, fontSize: 12, lineHeight: 17, color: c.onVariant }} numberOfLines={2}>{d.profile.statusHint[b.status]}</Text>
      </View>
      <View style={{ flexDirection: "row", gap: 8, padding: 6, paddingTop: 12 }}>
        <GoldButton label={d.bookingsTab.receipt} icon="receipt-long" height={48} onPress={() => router.push(`/receipt/${b.code}`)} style={{ flex: 1 }} />
        <DarkButton label={d.bookingsTab.call.split(" ")[0]} icon="call" height={48} onPress={() => Linking.openURL(site.phoneHref)} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

/** Tarixdagi bron (Figma: kichik rasm, nom, sanalar, holat belgisi) */
export function BookingRow({ b, d }: { b: SavedBooking; d: Dict }) {
  return (
    <PressScale onPress={() => router.push(`/receipt/${b.code}`)} style={s.rowCard} scaleTo={0.98}>
      <View style={s.thumb}><Image source={carImage(b.image ?? undefined)} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} /></View>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <Text style={s.name} numberOfLines={1}>{b.carName}</Text>
        <Text style={s.footText} numberOfLines={1}>{dayMonth(b.start)} — {dayMonth(b.end)}{b.total ? ` · ${formatSum(b.total)} ${d.common.sum}` : ""}</Text>
        <StatusPill status={b.status} d={d} />
      </View>
      <Icon name="chevron-right" size={18} color={c.onVariant} />
    </PressScale>
  );
}

/** "Faol / Tarix" almashtirgich (soni bilan) */
export function BookingTabs({ tab, setTab, active, history, d }: { tab: "active" | "history"; setTab: (v: "active" | "history") => void; active: number; history: number; d: Dict }) {
  return (
    <View style={s.tabs}>
      {([["active", d.bookingsTab.active.split(" ")[0], active], ["history", d.bookingsTab.history, history]] as const).map(([k, label, n]) => {
        const on = tab === k;
        return (
          <Pressable key={k} onPress={() => setTab(k)} style={[s.tab, on && { backgroundColor: c.container }]}>
            <Text style={{ fontFamily: f.bodyMed, fontSize: 14, color: on ? c.onSurface : c.onVariant }}>{label}</Text>
            <Text style={[s.count, on && k === "active" ? { backgroundColor: c.lime, color: c.onLime } : { backgroundColor: c.container, color: c.onVariant }]}>{n}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  tabs: { flexDirection: "row", borderRadius: 999, backgroundColor: c.container, padding: 4 },
  tab: { flex: 1, height: 40, borderRadius: 999, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  count: { fontFamily: f.bodySemi, fontSize: 11, paddingHorizontal: 7, borderRadius: 999, overflow: "hidden", fontVariant: ["tabular-nums"] },
  pill: { alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  bigCard: { backgroundColor: c.low, borderRadius: 26, padding: 6, borderWidth: 1, borderColor: c.hairline, ...shadowSoft },
  bigImg: { aspectRatio: 16 / 9, borderRadius: 20, overflow: "hidden", backgroundColor: c.ink },
  bigName: { flexShrink: 1, fontFamily: f.display, fontSize: 22, letterSpacing: -0.5, color: c.onSurface },
  countdown: { fontFamily: f.bodySemi, fontSize: 14, color: c.greenText, marginTop: 2 },
  line: { flexDirection: "row", alignItems: "center", gap: 8 },
  rowCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: c.low, borderRadius: 22, padding: 8, paddingRight: 12, borderWidth: 1, borderColor: c.hairline, ...shadowSoft },
  thumb: { width: 92, height: 68, borderRadius: 16, overflow: "hidden", backgroundColor: c.ink },
  name: { flexShrink: 1, fontFamily: f.display, fontSize: 15, color: c.onSurface },
  code: { fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }), fontSize: 11, color: c.onVariant },
  footText: { flexShrink: 1, fontFamily: f.body, fontSize: 12, color: c.onVariant },
}));

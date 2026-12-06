import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { ActiveBookingCard, BookingRow, BookingTabs, isActive } from "../../components/BookingCards";
import { PageHeader } from "../../components/Header";
import { TAB_BAR_SPACE } from "../../components/TabBar";
import { FadeIn, Icon } from "../../components/ui";
import { authText } from "../../lib/authText";
import { useProfile } from "../../lib/profile";
import { useStore } from "../../lib/store";
import { c, f } from "../../lib/theme";

// Bronlarim: faol buyurtmalar (qolgan vaqt, kvitansiya) va yakunlangan ijaralar tarixi
export default function MyBookings() {
  const { t: d, locale } = useStore();
  const { ready, bookings, refreshBookings, refreshing, account } = useProfile();
  const [failed, setFailed] = useState(false);
  const reload = useCallback(async () => setFailed(!(await refreshBookings())), [refreshBookings]);
  useFocusEffect(useCallback(() => { if (ready) reload(); }, [ready, reload]));

  const active = bookings.filter(isActive).sort((a, b) => +new Date(a.start) - +new Date(b.start));
  const history = bookings.filter((b) => !isActive(b));
  const [tab, setTab] = useState<"active" | "history">("active");
  const list = tab === "active" ? active : history;

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <PageHeader title={d.profile.myBookings} />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, gap: 16, paddingBottom: TAB_BAR_SPACE }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={c.primary} colors={[c.primary]} progressBackgroundColor={c.low} />}
      >
        <BookingTabs tab={tab} setTab={setTab} active={active.length} history={history.length} d={d} />

        {failed && bookings.length ? (
          <Pressable onPress={reload} style={s.warn}>
            <Icon name="wifi-off" size={16} />
            <Text style={{ flex: 1, fontFamily: f.body, color: c.onVariant, fontSize: 12 }}>{d.profile.loadError}</Text>
            <Text style={{ fontFamily: f.bodyMed, fontSize: 12, color: c.primary }}>{d.common.retry}</Text>
          </Pressable>
        ) : null}

        {ready && !list.length ? (
          <FadeIn style={s.empty}>
            <Text style={{ fontFamily: f.body, fontSize: 14, color: c.onVariant, textAlign: "center" }}>{tab === "active" ? d.bookingsTab.noActive : d.bookingsTab.noHistory}</Text>
            <Pressable onPress={() => router.navigate("/cars")} style={s.smallGold}>
              <Text style={{ fontFamily: f.display, fontSize: 14, color: c.onPrimary }}>{d.profile.pickCar}</Text>
            </Pressable>
            {!account && !bookings.length ? (
              <Pressable onPress={() => router.push("/login")} hitSlop={6} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Icon name="login" size={15} />
                <Text style={{ fontFamily: f.bodyMed, fontSize: 13, color: c.primary }}>{authText(locale).bookingsHint}</Text>
              </Pressable>
            ) : null}
          </FadeIn>
        ) : null}

        {tab === "active"
          ? active.map((b, i) => <FadeIn key={b.code} delay={i * 60}><ActiveBookingCard b={b} d={d} /></FadeIn>)
          : history.map((b, i) => <FadeIn key={b.code} delay={i * 50}><BookingRow b={b} d={d} /></FadeIn>)}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  warn: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 16, backgroundColor: c.low, borderWidth: 1, borderColor: c.hairline, padding: 12 },
  empty: { alignItems: "center", gap: 16, borderRadius: 24, borderWidth: 1, borderStyle: "dashed", borderColor: "rgba(255,255,255,0.14)", paddingVertical: 48, paddingHorizontal: 24 },
  smallGold: { height: 44, paddingHorizontal: 20, borderRadius: 12, backgroundColor: c.primary, alignItems: "center", justifyContent: "center" },
});

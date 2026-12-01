import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { ActiveBookingCard, BookingRow, isActive } from "../../components/BookingCards";
import { BrandHeader } from "../../components/Header";
import { TAB_BAR_SPACE } from "../../components/TabBar";
import { FadeIn, GoldButton, Icon, IconCircle, SectionTitle } from "../../components/ui";
import { authText } from "../../lib/authText";
import { useProfile } from "../../lib/profile";
import { useStore } from "../../lib/store";
import { c, t } from "../../lib/theme";

// Bronlarim: faol buyurtmalar (qolgan vaqt, kvitansiya) va yakunlangan ijaralar tarixi
export default function MyBookings() {
  const { t: d, locale } = useStore();
  const { ready, bookings, refreshBookings, refreshing, account } = useProfile();
  const [failed, setFailed] = useState(false);
  const reload = useCallback(async () => setFailed(!(await refreshBookings())), [refreshBookings]);
  useFocusEffect(useCallback(() => { if (ready) reload(); }, [ready, reload]));

  const active = bookings.filter(isActive).sort((a, b) => +new Date(a.start) - +new Date(b.start));
  const history = bookings.filter((b) => !isActive(b));

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <BrandHeader />
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: TAB_BAR_SPACE }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={c.primary} colors={[c.primary]} progressBackgroundColor={c.low} />}
      >
        <FadeIn>
          <Text style={t.headlineLgMobile}>{d.bookingsTab.title}</Text>
          <Text style={[t.bodySm, { marginTop: 2 }]}>{d.bookingsTab.sub}</Text>
        </FadeIn>

        {failed && bookings.length ? (
          <Pressable onPress={reload} style={s.warn}>
            <Icon name="wifi-off" size={16} color={c.secondary} />
            <Text style={[t.bodySm, { flex: 1, color: c.secondary, fontSize: 12 }]}>{d.profile.loadError}</Text>
            <Text style={[t.labelMd, { color: c.primary, textDecorationLine: "underline" }]}>{d.common.retry}</Text>
          </Pressable>
        ) : null}

        {ready && !bookings.length ? (
          <FadeIn delay={80} style={s.empty}>
            <IconCircle name="event-note" size={64} iconSize={30} bg={c.container} />
            <Text style={[t.headlineSm, { textAlign: "center" }]}>{d.profile.noBookings}</Text>
            <Text style={[t.bodySm, { textAlign: "center", maxWidth: 280 }]}>{d.profile.noBookingsText}</Text>
            <GoldButton label={d.profile.pickCar} iconRight="arrow-forward" onPress={() => router.navigate("/cars")} style={{ alignSelf: "stretch", marginTop: 6 }} />
            {!account ? (
              <Pressable onPress={() => router.push("/login")} hitSlop={6} style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
                <Icon name="login" size={16} />
                <Text style={[t.labelLg, { color: c.primary }]}>{authText(locale).bookingsHint}</Text>
              </Pressable>
            ) : null}
          </FadeIn>
        ) : null}

        {bookings.length ? <SectionTitle title={d.bookingsTab.active} /> : null}
        {bookings.length && !active.length ? <Text style={t.bodySm}>{d.bookingsTab.noActive}</Text> : null}
        {active.map((b, i) => <FadeIn key={b.code} delay={60 + i * 60}><ActiveBookingCard b={b} d={d} /></FadeIn>)}

        {history.length ? <View style={{ marginTop: 8 }}><SectionTitle title={d.bookingsTab.history} /></View> : null}
        {history.map((b, i) => <FadeIn key={b.code} delay={100 + i * 50}><BookingRow b={b} d={d} /></FadeIn>)}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  warn: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, backgroundColor: c.low, borderWidth: 1, borderColor: c.goldBorder, padding: 12 },
  empty: { alignItems: "center", gap: 10, backgroundColor: c.low, borderRadius: 20, paddingVertical: 32, paddingHorizontal: 20, borderWidth: 1, borderColor: c.hairline },
});

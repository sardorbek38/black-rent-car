import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusPill } from "../../components/BookingCards";
import { BackHeader } from "../../components/Header";
import { DarkButton, GoldButton, Icon, type IconName } from "../../components/ui";
import { formatDateTime, formatSum } from "../../lib/format";
import { carImage } from "../../lib/images";
import { useProfile } from "../../lib/profile";
import { site, telegramHref } from "../../lib/site";
import { useStore } from "../../lib/store";
import { c, f, t, themed } from "../../lib/theme";

// Bron kvitansiyasi (telefonda saqlangan ma'lumotdan)
export default function Receipt() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { t: d } = useStore();
  const { bookings } = useProfile();
  const insets = useSafeAreaInsets();
  const b = bookings.find((x) => x.code === code);
  if (!b) return <View style={{ flex: 1, backgroundColor: c.surface }}><BackHeader title={d.done.receipt} /></View>;

  const rows: [IconName, string, string][] = [
    ["confirmation-number", d.done.id, `#${b.code}`],
    ["calendar-month", d.form.start, formatDateTime(new Date(b.start))],
    ["event-available", d.form.end, formatDateTime(new Date(b.end))],
    ["schedule", d.done.period.replace(":", ""), `${b.days} ${d.form.dayUnit}`],
    ["location-on", d.form.pickup, b.pickup === "DELIVERY" ? b.address : d.form.office],
  ];

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <BackHeader title={d.done.receipt} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 32 }}>
        <View style={s.card}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Image source={carImage(b.image ?? undefined)} style={s.thumb} contentFit="cover" />
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={[t.headlineSm, { fontFamily: f.display }]} numberOfLines={1}>{b.carName}</Text>
              <StatusPill status={b.status} d={d} />
            </View>
          </View>
          <View style={s.divider} />
          {rows.map(([icon, k, v]) => (
            <View key={k} style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Icon name={icon} size={16} color={c.outline} />
                <Text style={[t.bodySm, { color: c.outline }]}>{k}</Text>
              </View>
              <Text style={[t.bodySm, { fontFamily: f.bodyMed, color: c.onSurface, textAlign: "right", flex: 1 }]}>{v}</Text>
            </View>
          ))}
          <View style={s.divider} />
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View>
              <Text style={[t.labelSm, { color: c.outline, textTransform: "uppercase" }]}>{d.done.total}</Text>
              <Text style={[t.labelSm, { color: c.onVariant, fontFamily: f.body }]}>{d.done.totalNote}</Text>
            </View>
            <Text style={[t.headlineSm, { fontFamily: f.display, color: c.primary }]}>{b.total ? `${formatSum(b.total)} ${d.common.sum}` : d.form.managerSays}</Text>
          </View>
        </View>
        <Text style={[t.bodySm, { textAlign: "center" }]}>{d.profile.statusHint[b.status]}</Text>
        <GoldButton label={d.bookingsTab.call} icon="call" height={52} onPress={() => Linking.openURL(site.phoneHref)} />
        <DarkButton label="Telegram" icon="send" onPress={() => Linking.openURL(telegramHref).catch(() => {})} />
      </ScrollView>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  card: { backgroundColor: c.low, borderRadius: 20, padding: 18, gap: 14, borderWidth: 1, borderColor: c.goldHairline },
  thumb: { width: 96, height: 72, borderRadius: 12, backgroundColor: c.lowest },
  divider: { height: 1, backgroundColor: c.highest, borderStyle: "dashed" },
}));

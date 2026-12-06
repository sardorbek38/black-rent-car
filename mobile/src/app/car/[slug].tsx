import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Heart, PriceLine, gearbox } from "../../components/CarCards";
import { PhotoViewer } from "../../components/PhotoViewer";
import { BackHeader, FloatBack } from "../../components/Header";
import { MonthCalendar } from "../../components/DateSheet";
import { Reviews } from "../../components/Reviews";
import { DarkButton, FadeIn, Icon, tap, type IconName } from "../../components/ui";
import { busyUntilText, formatSum } from "../../lib/format";
import { carImage } from "../../lib/images";
import { API_BASE, site } from "../../lib/site";
import { fetchBusy } from "../../lib/api";
import type { BusyRange } from "../../lib/busy";
import { apiLocale } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { c, f, shadowGold, t } from "../../lib/theme";

export default function CarScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { t: d, locale, cars, busyUntil } = useStore();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);
  const car = cars.find((x) => x.slug === slug);
  const [busyList, setBusyList] = useState<BusyRange[]>([]);
  useEffect(() => { if (slug) fetchBusy(slug).then(setBusyList); }, [slug]);

  if (!car) {
    return (
      <View style={{ flex: 1, backgroundColor: c.surface }}>
        <BackHeader title={d.car.title} />
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 16 }}>
          <Text style={t.bodySm}>{d.cars.empty}</Text>
          <DarkButton label={d.common.back} icon="arrow-back" onPress={() => router.back()} style={{ alignSelf: "stretch" }} />
        </View>
      </View>
    );
  }

  const name = `${car.brand} ${car.model}`;
  const until = busyUntil[car.slug];
  const busy = !!until || car.status !== "AVAILABLE";
  const busyLabel = until ? busyUntilText(until, locale, d.common.busyUntil, true) : d.common.busy;
  const tbd = d.common.tbd;
  const tiles: { icon: IconName; label: string; value: string }[] = [
    { icon: "airline-seat-recline-extra", label: d.car.seats, value: String(car.seats) },
    { icon: "tune", label: d.car.gearbox, value: gearbox(car, d) },
    { icon: car.fuel === "ELECTRIC" ? "bolt" : "local-gas-station", label: d.car.fuel, value: car.fuel ? d.fuel[car.fuel] : tbd },
    { icon: "directions-car", label: d.car.body, value: d.bodyType[car.bodyType] },
    { icon: "workspace-premium", label: d.car.cls, value: d.carClass[car.carClass] },
    { icon: "calendar-today", label: d.car.year, value: car.year ? String(car.year) : tbd },
  ];
  // chegirma foizi faqat ikkala narx ma'lum bo'lsa
  const off = (v: number | null) => (v && car.pricePerDay ? Math.round((1 - v / car.pricePerDay) * 100) : 0);
  const rows: [string, number | null, number][] = [
    [d.car.day1, car.pricePerDay, 0],
    [d.car.day3, car.price3Days, off(car.price3Days)],
    [d.car.day7, car.price7Days, off(car.price7Days)],
  ];
  const perks: [IconName, string][] = [
    ["local-shipping", d.car.perkDelivery],
    ["timer", d.car.perkFast],
    ["support-agent", d.car.perkSupport],
    ["workspace-premium", d.car.guaranteeTitle],
  ];
  const galleryH = Math.round(width * 0.9);

  const share = () =>
    Share.share({ message: `${d.car.shareText.replace("{car}", name)}\n${API_BASE}/${apiLocale(locale)}/cars/${car.slug}\n${site.phone}` }).catch(() => {});

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 130 + insets.bottom }} keyboardShouldPersistTaps="handled">
        {/* Galereya */}
        <View style={{ height: galleryH, backgroundColor: c.surface }}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
            scrollEventThrottle={64}
          >
            {car.images.map((img, i) => (
              <Pressable key={img} onPress={() => setViewer(i)} style={{ width, height: galleryH }}>
                <Image source={carImage(img)} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} />
              </Pressable>
            ))}
          </ScrollView>
          <LinearGradient pointerEvents="none" colors={["transparent", c.surface]} style={s.fade} />
          <View style={[s.topBtns, { top: insets.top + 12 }]}>
            <FloatBack />
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Pressable accessibilityLabel={d.common.share} onPress={share} style={s.share}>
                <Icon name="share" size={18} color={c.onSurface} />
              </Pressable>
              <Heart slug={car.slug} size={19} />
            </View>
          </View>
          <View style={s.dots}>
            {car.images.map((img, i) => <View key={img} style={[s.dot, i === page && s.dotActive]} />)}
          </View>
        </View>

        <View style={{ paddingHorizontal: 20, gap: 28, paddingTop: 8 }}>
          {/* Sarlavha */}
          <FadeIn style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <Text style={s.classChip}>{d.carClass[car.carClass]}</Text>
              <View style={s.status}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: busy ? c.error : c.green }} />
                <Text style={{ fontFamily: f.bodyMed, fontSize: 12, color: busy ? c.error : c.onVariant }}>{busy ? busyLabel : d.common.available}</Text>
              </View>
            </View>
            <Text style={s.h1}>{name}</Text>
          </FadeIn>

          {/* Xususiyatlar */}
          <FadeIn delay={60} style={{ gap: 12 }}>
            <Text style={t.section}>{d.car.specs}</Text>
            <View style={s.grid}>
              {tiles.map((x) => (
                <View key={x.label} style={[s.tile, { width: Math.floor((width - 40 - 20) / 3) }]}>
                  <Icon name={x.icon} size={20} />
                  <View>
                    <Text style={{ fontFamily: f.display, fontSize: 14, color: c.onSurface }} numberOfLines={1}>{x.value}</Text>
                    <Text style={{ fontFamily: f.body, fontSize: 11, color: c.onVariant }} numberOfLines={1}>{x.label}</Text>
                  </View>
                </View>
              ))}
            </View>
          </FadeIn>

          {/* Tavsif */}
          <View style={{ gap: 8 }}>
            <Text style={t.section}>{d.car.about}</Text>
            <Text style={{ fontFamily: f.body, fontSize: 14, lineHeight: 22, color: "rgba(255,255,255,0.8)" }}>{locale === "uz" ? car.descriptionUz : car.descriptionRu}</Text>
          </View>

          {/* Narxlar */}
          <View style={{ gap: 12 }}>
            <Text style={t.section}>{d.car.prices.replace(":", "")}</Text>
            <View style={s.card}>
              {rows.map(([label, v, pct], i) => (
                <View key={label} style={[s.priceRow, i > 0 && s.rowLine]}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text style={{ fontFamily: f.body, fontSize: 14, color: c.onVariant }}>{label}</Text>
                    {pct > 0 ? <Text style={s.pct}>-{pct}%</Text> : null}
                  </View>
                  {v ? <PriceLine value={v} d={d} size={15} /> : <Text style={{ fontFamily: f.bodyMed, fontSize: 14, color: c.onVariant }}>{tbd}</Text>}
                </View>
              ))}
              <View style={[s.priceRow, s.rowLine]}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Icon name="verified-user" size={15} />
                  <Text style={{ fontFamily: f.body, fontSize: 14, color: c.onVariant }}>{d.car.deposit.replace(":", "")}</Text>
                </View>
                <Text style={{ fontFamily: f.bodyMed, fontSize: 14, color: car.deposit ? c.onSurface : c.onVariant }}>{car.deposit ? `${formatSum(car.deposit)} ${d.common.sum}` : tbd}</Text>
              </View>
              <Text style={{ fontFamily: f.body, fontSize: 12, color: c.onVariant, paddingTop: 8 }}>{car.pricePerDay ? d.car.depositNote : d.car.pricesNote}</Text>
            </View>
          </View>

          {/* Bandlik kalendari */}
          <View style={{ gap: 12 }}>
            <Text style={t.section}>{d.car.calendar}</Text>
            <MonthCalendar locale={locale} busy={busyList} />
          </View>

          {/* Afzalliklar */}
          <View style={{ gap: 12 }}>
            <Text style={t.section}>{d.car.perks.replace(":", "")}</Text>
            <View style={s.card}>
              {perks.map(([icon, label], i) => (
                <View key={label} style={[s.perk, i > 0 && s.rowLine]}>
                  <View style={s.perkIcon}><Icon name={icon} size={17} /></View>
                  <Text style={{ fontFamily: f.body, fontSize: 14, color: c.onSurface, flex: 1 }}>{label}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Sharhlar */}
          <Reviews slug={car.slug} locale={locale} d={d} />
        </View>
      </ScrollView>

      <PhotoViewer images={car.images} index={viewer} onClose={() => setViewer(null)} key={viewer ?? -1} />

      {/* Pastki panel (v0: narx + "Hozir bron qilish") */}
      <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}>
        <View style={{ flex: 1, minWidth: 0 }}>
          {car.pricePerDay ? (
            <>
              <Text style={{ fontFamily: f.display, fontSize: 20, color: c.onSurface, fontVariant: ["tabular-nums"] }} numberOfLines={1}>{formatSum(car.pricePerDay)}</Text>
              <Text style={{ fontFamily: f.body, fontSize: 11, color: c.onVariant }} numberOfLines={1}>{d.common.perDay}</Text>
            </>
          ) : <PriceLine value={null} d={d} size={14} />}
        </View>
        <Pressable accessibilityLabel={d.common.callFull} onPress={() => Linking.openURL(site.phoneHref)} style={s.round}>
          <Icon name="call" size={19} color={c.onSurface} />
        </Pressable>
        <Pressable onPress={() => { tap("medium"); router.push(`/book/${car.slug}`); }} style={({ pressed }) => [s.bookBtn, pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}>
          <Text style={{ fontFamily: f.display, fontSize: 14, color: c.onPrimary }} numberOfLines={1}>{d.car.bookNow}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 96 },
  topBtns: { position: "absolute", left: 20, right: 20, flexDirection: "row", justifyContent: "space-between" },
  share: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(10,10,10,0.6)", alignItems: "center", justifyContent: "center" },
  dots: { position: "absolute", bottom: 16, left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.4)" },
  dotActive: { width: 24, backgroundColor: c.primary },
  h1: { fontFamily: f.display, fontSize: 24, lineHeight: 30, letterSpacing: -0.5, color: c.onSurface },
  classChip: { fontFamily: f.bodyMed, fontSize: 11, color: c.primary, borderWidth: 1, borderColor: "rgba(212,175,55,0.3)", paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, overflow: "hidden" },
  status: { flexDirection: "row", alignItems: "center", gap: 6 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: { backgroundColor: c.low, borderRadius: 16, padding: 12, gap: 8, borderWidth: 1, borderColor: c.hairline },
  card: { backgroundColor: c.low, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 8, borderWidth: 1, borderColor: c.hairline },
  priceRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, paddingVertical: 12 },
  rowLine: { borderTopWidth: 1, borderTopColor: c.hairline },
  pct: { fontFamily: f.display, fontSize: 10, color: c.primary, backgroundColor: c.goldTint, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: "hidden" },
  perk: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  perkIcon: { width: 34, height: 34, borderRadius: 12, backgroundColor: c.goldTint, alignItems: "center", justifyContent: "center" },
  bar: { position: "absolute", left: 0, right: 0, bottom: 0, borderTopWidth: 1, borderTopColor: c.hairline, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingTop: 16, backgroundColor: "rgba(10,10,10,0.95)" },
  round: { width: 56, height: 56, borderRadius: 16, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.low, alignItems: "center", justifyContent: "center" },
  bookBtn: { height: 56, borderRadius: 16, backgroundColor: c.primary, paddingHorizontal: 24, alignItems: "center", justifyContent: "center", ...shadowGold },
});

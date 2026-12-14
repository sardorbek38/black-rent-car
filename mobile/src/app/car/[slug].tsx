import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Linking, Pressable, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Heart, PriceLine, gearbox } from "../../components/CarCards";
import { PhotoViewer } from "../../components/PhotoViewer";
import { BackHeader, ShellHeader } from "../../components/Header";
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
import { c, f, shadowSoft, t } from "../../lib/theme";

export default function CarScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { t: d, locale, cars, busyUntil } = useStore();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);
  const gallery = useRef<ScrollViewInstance>(null);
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
  const galleryW = width - 32;
  const galleryH = Math.round(galleryW * 0.68);

  const go = (i: number) => {
    const n = (i + car.images.length) % car.images.length;
    gallery.current?.scrollTo({ x: n * galleryW, animated: true });
    setPage(n);
  };
  const share = () =>
    Share.share({ message: `${d.car.shareText.replace("{car}", name)}\n${API_BASE}/${apiLocale(locale)}/cars/${car.slug}\n${site.phone}` }).catch(() => {});

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <ShellHeader />
      <ScrollView contentContainerStyle={{ paddingBottom: 130 + insets.bottom }} keyboardShouldPersistTaps="handled">
        {/* Galereya (Figma: yumaloq karta, ulashish va yurakcha, strelkalar) */}
        <View style={[s.gallery, { height: galleryH }]}>
          <ScrollView
            ref={gallery}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / galleryW))}
            scrollEventThrottle={64}
          >
            {car.images.map((img, i) => (
              <Pressable key={img} onPress={() => setViewer(i)} style={{ width: galleryW, height: galleryH }}>
                <Image source={carImage(img)} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} />
              </Pressable>
            ))}
          </ScrollView>
          <View style={s.topBtns}>
            <Pressable accessibilityLabel={d.common.share} onPress={share} style={s.share}>
              <Icon name="share" size={18} />
            </Pressable>
            <Heart slug={car.slug} size={19} />
          </View>
          {car.images.length > 1 ? (
            <>
              <Pressable accessibilityLabel="‹" onPress={() => go(page - 1)} style={[s.arrow, { left: 10 }]}><Icon name="arrow-back" size={20} /></Pressable>
              <Pressable accessibilityLabel="›" onPress={() => go(page + 1)} style={[s.arrow, { right: 10 }]}><Icon name="chevron-right" size={20} /></Pressable>
            </>
          ) : null}
          <View style={s.dots}>
            {car.images.map((img, i) => <View key={img} style={[s.dot, i === page && s.dotActive]} />)}
          </View>
        </View>

        <View style={{ paddingHorizontal: 16, gap: 22, paddingTop: 16 }}>
          {/* Sarlavha */}
          <FadeIn style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <Text style={s.classChip}>{d.carClass[car.carClass]}</Text>
              {car.year ? <Text style={{ fontFamily: f.bodySemi, fontSize: 14, color: c.onVariant }}>{car.year}</Text> : null}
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
            <View style={[s.card, s.grid]}>
              {tiles.map((x) => (
                <View key={x.label} style={[s.tile, { width: Math.floor((width - 32 - 34) / 3) }]}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                    <Icon name={x.icon} size={14} color={c.onVariant} />
                    <Text style={{ fontFamily: f.body, fontSize: 12, color: c.onVariant }} numberOfLines={1}>{x.label}</Text>
                  </View>
                  <Text style={{ fontFamily: f.display, fontSize: 15, color: c.onSurface }} numberOfLines={1}>{x.value}</Text>
                </View>
              ))}
            </View>
          </FadeIn>

          {/* Tavsif */}
          <View style={{ gap: 8 }}>
            <Text style={t.section}>{d.car.about}</Text>
            <Text style={{ fontFamily: f.body, fontSize: 14, lineHeight: 22, color: c.onVariant }}>{locale === "uz" ? car.descriptionUz : car.descriptionRu}</Text>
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
          <Icon name="call" size={20} />
        </Pressable>
        <Pressable onPress={() => { tap("medium"); router.push(`/book/${car.slug}`); }} style={({ pressed }) => [s.bookBtn, pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}>
          <Text style={{ fontFamily: f.bodySemi, fontSize: 15, color: c.onPrimary }} numberOfLines={1}>{d.common.book}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  gallery: { marginHorizontal: 16, marginTop: 4, borderRadius: 26, overflow: "hidden", backgroundColor: c.ink },
  topBtns: { position: "absolute", top: 12, right: 12, flexDirection: "row", gap: 8 },
  share: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.88)", alignItems: "center", justifyContent: "center" },
  arrow: { position: "absolute", top: "50%", marginTop: -20, width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.88)", alignItems: "center", justifyContent: "center" },
  dots: { position: "absolute", bottom: 12, left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.6)" },
  dotActive: { width: 18, backgroundColor: c.lime },
  h1: { fontFamily: f.display, fontSize: 30, lineHeight: 36, letterSpacing: -0.9, color: c.onSurface },
  classChip: { fontFamily: f.bodySemi, fontSize: 12, color: c.onLime, backgroundColor: c.lime, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, overflow: "hidden" },
  status: { flexDirection: "row", alignItems: "center", gap: 6 },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: 14, columnGap: 8, paddingVertical: 16 },
  tile: { gap: 4 },
  card: { backgroundColor: c.low, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 8, borderWidth: 1, borderColor: c.hairline, ...shadowSoft },
  priceRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, paddingVertical: 12 },
  rowLine: { borderTopWidth: 1, borderTopColor: c.hairline },
  pct: { fontFamily: f.display, fontSize: 10, color: c.onLime, backgroundColor: c.lime, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: "hidden" },
  perk: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  perkIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: c.container, alignItems: "center", justifyContent: "center" },
  bar: { position: "absolute", left: 0, right: 0, bottom: 0, borderTopLeftRadius: 26, borderTopRightRadius: 26, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 14, backgroundColor: "#fff", ...shadowSoft, shadowOffset: { width: 0, height: -4 } },
  round: { width: 54, height: 54, borderRadius: 27, backgroundColor: c.container, alignItems: "center", justifyContent: "center" },
  bookBtn: { height: 54, borderRadius: 999, backgroundColor: c.primary, paddingHorizontal: 28, alignItems: "center", justifyContent: "center" },
});

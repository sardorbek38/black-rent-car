import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CarouselCard } from "../../components/CarCards";
import { MONTH } from "../../components/DatePick";
import { RangeSheet, sheetText } from "../../components/DateSheet";
import { BrandHeader } from "../../components/Header";
import { OfflineBanner } from "../../components/OfflineBanner";
import { TAB_BAR_SPACE } from "../../components/TabBar";
import { DarkButton, FadeIn, GoldButton, Icon, PressScale, type IconName } from "../../components/ui";
import { carImage } from "../../lib/images";
import { useProfile } from "../../lib/profile";
import { site, telegramHref } from "../../lib/site";
import { useStore } from "../../lib/store";
import { c, f, shadowSoft, t, themed } from "../../lib/theme";

const pad = (n: number) => String(n).padStart(2, "0");

// Figma "01 · Bosh sahifa": salomlashish, qora banner, "Qachon kerak?" kartasi, afzalliklar, ommabop mashinalar
const TXT = {
  uz: { hi: "Salom", perks: ["24/7 xizmat", "5 daqiqa", "Yetkazish"] },
  ru: { hi: "Привет", perks: ["24/7 сервис", "5 минут", "Доставка"] },
  en: { hi: "Hello", perks: ["24/7 service", "5 minutes", "Delivery"] },
} as const;
const PERK_ICONS: IconName[] = ["schedule", "description", "local-shipping"];

export default function Home() {
  const { t: d, cars, loading, refresh, locale, range, setRange } = useStore();
  const { profile } = useProfile();
  const insets = useSafeAreaInsets();
  const [sheet, setSheet] = useState<"start" | "end" | null>(null);
  const [when, setWhen] = useState(() => {
    const n = new Date();
    const start = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 10, 0);
    return range ?? { start, end: new Date(start.getTime() + 2 * 86_400_000) };
  });
  const st = sheetText(locale);
  const tx = TXT[locale];
  const firstName = profile.name.trim().split(/\s+/)[0];
  // "Hujjatlar 5 daqiqada" → oq birinchi so'z, laym qolgani
  const [promoA, ...promoB] = d.home.promoTitle.split(" ");
  const heroCar = cars.find((x) => x.carClass === "PREMIUM") ?? cars[0];

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: TAB_BAR_SPACE, gap: 18 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={c.primary} />}
      >
        <BrandHeader inline />

        <FadeIn style={s.px}>
          <Text style={s.h1} numberOfLines={1}>{firstName ? `${tx.hi}, ${firstName}!` : d.home.title}</Text>
        </FadeIn>

        {/* Qora banner */}
        <FadeIn delay={40} style={s.px}>
          <PressScale onPress={() => router.navigate("/cars")} style={s.hero} scaleTo={0.985}>
            {heroCar ? <Image source={carImage(heroCar.images[0])} style={s.heroImg} contentFit="cover" transition={300} /> : null}
            <LinearGradient pointerEvents="none" colors={["rgba(24,26,23,0.95)", "rgba(24,26,23,0.55)", "rgba(24,26,23,0)"]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
            <View style={{ flex: 1, justifyContent: "space-between", padding: 18 }}>
              <Text style={s.heroTitle}>
                {promoA}{"\n"}<Text style={{ color: c.lime }}>{promoB.join(" ")}.</Text>
              </Text>
              <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 12 }}>
                <Text style={s.heroText} numberOfLines={2}>{d.home.promoText}</Text>
                <View style={s.heroBtn}><Icon name="arrow-outward" size={20} color={c.onLime} /></View>
              </View>
            </View>
          </PressScale>
        </FadeIn>

        {/* Qachon kerak? */}
        <FadeIn delay={80} style={s.px}>
          <View style={s.whenCard}>
            <Text style={s.cardTitle}>{d.when.title}</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {(["start", "end"] as const).map((k) => {
                const v = when[k];
                return (
                  <Pressable key={k} onPress={() => setSheet(k)} style={({ pressed }) => [s.dateBox, pressed && { backgroundColor: c.high }]}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Icon name="calendar-month" size={14} color={c.onVariant} />
                      <Text style={s.dateLabel} numberOfLines={1}>{k === "start" ? st.pickup : st.ret}</Text>
                    </View>
                    <Text style={s.dateValue} numberOfLines={1}>{v.getDate()} {MONTH[locale][v.getMonth()]} · {pad(v.getHours())}:00</Text>
                  </Pressable>
                );
              })}
            </View>
            <GoldButton label={d.when.find} iconRight="arrow-forward" height={54} onPress={() => { setRange(when); router.navigate("/cars"); }} />
          </View>
        </FadeIn>

        {/* Afzalliklar */}
        <View style={[s.px, { flexDirection: "row", gap: 8 }]}>
          {tx.perks.map((label, i) => (
            <View key={label} style={s.perk}>
              <Icon name={PERK_ICONS[i]} size={15} />
              <Text style={s.perkText} numberOfLines={1}>{label}</Text>
            </View>
          ))}
        </View>

        <View style={s.px}><OfflineBanner /></View>

        {/* Ommabop mashinalar */}
        <View style={{ gap: 12 }}>
          <View style={[s.px, { flexDirection: "row", alignItems: "center", justifyContent: "space-between" }]}>
            <Text style={t.section}>{d.home.famous}</Text>
            <Pressable onPress={() => router.navigate("/cars")} hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Text style={{ fontFamily: f.bodySemi, fontSize: 14, color: c.onSurface }}>{d.home.all}</Text>
              <Icon name="arrow-forward" size={16} />
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={292} decelerationRate="fast" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8, gap: 12 }}>
            {cars.map((car) => <CarouselCard key={car.slug} car={car} d={d} />)}
          </ScrollView>
        </View>

        {/* Aloqa */}
        <View style={[s.px, { gap: 12 }]}>
          <Text style={t.section}>{d.home.helpTitle}</Text>
          <PressScale onPress={() => router.push("/support")} style={s.help} scaleTo={0.98}>
            <View style={s.iconSqLg}><Icon name="support-agent" size={22} /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: f.display, fontSize: 15, color: c.onSurface }}>{d.home.helpBtn}</Text>
              <Text style={{ fontFamily: f.body, fontSize: 12, lineHeight: 17, color: c.onVariant, marginTop: 2 }}>{d.home.helpText}</Text>
            </View>
            <Icon name="chevron-right" size={20} color={c.onVariant} />
          </PressScale>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <GoldButton label={d.common.call} icon="call" height={50} style={{ flex: 1 }} onPress={() => Linking.openURL(site.phoneHref)} />
            <DarkButton label="Telegram" icon="send" height={50} style={{ flex: 1 }} onPress={() => Linking.openURL(telegramHref).catch(() => {})} />
          </View>
        </View>
      </ScrollView>
      <RangeSheet
        visible={sheet !== null}
        focus={sheet ?? "start"}
        start={when.start}
        end={when.end}
        onApply={(start, end) => setWhen({ start, end })}
        onClose={() => setSheet(null)}
        locale={locale}
        d={d}
      />
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  px: { paddingHorizontal: 16 },
  h1: { fontFamily: f.display, fontSize: 30, lineHeight: 36, letterSpacing: -0.9, color: c.onSurface, paddingHorizontal: 4 },
  hero: { height: 176, borderRadius: 26, overflow: "hidden", backgroundColor: c.ink },
  heroImg: { position: "absolute", top: 0, bottom: 0, right: -40, width: "78%" },
  heroTitle: { fontFamily: f.display, fontSize: 28, lineHeight: 32, letterSpacing: -0.8, color: "#fff" },
  heroText: { flex: 1, fontFamily: f.bodyMed, fontSize: 12, lineHeight: 16, color: "rgba(255,255,255,0.86)" },
  heroBtn: { width: 46, height: 46, borderRadius: 23, backgroundColor: c.lime, alignItems: "center", justifyContent: "center" },
  whenCard: { backgroundColor: c.low, borderRadius: 24, padding: 14, gap: 12, borderWidth: 1, borderColor: c.hairline, ...shadowSoft },
  cardTitle: { fontFamily: f.display, fontSize: 20, letterSpacing: -0.5, color: c.onSurface, paddingHorizontal: 2 },
  dateBox: { flex: 1, backgroundColor: c.container, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10, gap: 4 },
  dateLabel: { fontFamily: f.body, fontSize: 12, color: c.onVariant },
  dateValue: { fontFamily: f.display, fontSize: 14, color: c.onSurface },
  perk: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 40, borderRadius: 14, backgroundColor: c.container },
  perkText: { flexShrink: 1, fontFamily: f.bodySemi, fontSize: 12, color: c.onSurface },
  help: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 24, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.low },
  iconSqLg: { width: 44, height: 44, borderRadius: 14, backgroundColor: c.container, alignItems: "center", justifyContent: "center" },
}));

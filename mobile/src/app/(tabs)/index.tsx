import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { MONTH, WEEK } from "../../components/DatePick";
import { DateSheet } from "../../components/DateSheet";
import { CarouselCard } from "../../components/CarCards";
import { BrandHeader } from "../../components/Header";
import { OfflineBanner } from "../../components/OfflineBanner";
import { TAB_BAR_SPACE } from "../../components/TabBar";
import { DarkButton, Dot, FadeIn, GlassBadge, GoldButton, Icon, PressScale, type IconName } from "../../components/ui";
import { carImage } from "../../lib/images";
import { useProfile } from "../../lib/profile";
import { site, telegramHref } from "../../lib/site";
import { useStore } from "../../lib/store";
import { c, f, t } from "../../lib/theme";

export default function Home() {
  const { t: d, cars, loading, refresh, locale, range, setRange } = useStore();
  const [sheet, setSheet] = useState<"start" | "end" | null>(null);
  const [when, setWhen] = useState(() => {
    const n = new Date();
    const start = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 10, 0);
    return range ?? { start, end: new Date(start.getTime() + 2 * 86_400_000) };
  });
  const today = useMemo(() => new Date(), []);
  const days = Math.max(1, Math.ceil((+when.end - +when.start) / 86_400_000));
  const { profile } = useProfile();
  const hero = cars.find((x) => x.slug === "byd-han") ?? cars[0];
  const first = profile.name.trim().split(/\s+/)[0];

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <BrandHeader />
      <ScrollView
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={c.primary} />}
      >
        {/* Salomlashish */}
        <FadeIn style={[s.px, { paddingTop: 16, paddingBottom: 8, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 8 }]}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 }}>
              <Dot />
              <Text style={[t.labelSm, { fontFamily: f.display, color: c.primary, textTransform: "uppercase", letterSpacing: 1.6 }]}>{d.home.kicker}</Text>
            </View>
            <Text style={t.headlineLgMobile}>{first ? `${d.home.title},` : d.home.title}</Text>
            {first ? <Text style={[t.headlineLgMobile, { color: c.primary, marginTop: -4 }]} numberOfLines={1}>{first}</Text> : null}
            <Text style={[t.bodySm, { marginTop: 4 }]}>{d.home.sub}</Text>
          </View>
          <View style={s.glassPill}>
            <Icon name="verified" size={16} />
            <Text style={[t.labelSm, { fontFamily: f.bodySemi, color: c.onSurface }]}>{cars.length} {d.home.carsBadge}</Text>
          </View>
        </FadeIn>

        {/* Katta promo karta */}
        <FadeIn delay={90} style={[s.px, { paddingVertical: 8 }]}>
          <PressScale onPress={() => hero && router.push(`/car/${hero.slug}`)} style={s.promo} scaleTo={0.985}>
            <View style={{ height: 260 }}>
              {hero ? <Image source={carImage(hero.images[0])} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} /> : null}
              <LinearGradient colors={["transparent", "rgba(14,14,14,0.6)", c.lowest]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
              <View style={{ position: "absolute", top: 14, left: 14 }}>
                <GlassBadge label={d.home.promoBadge} icon="star" />
              </View>
              <View style={{ position: "absolute", left: 14, right: 14, bottom: 14 }}>
                <Text style={t.headlineMd}>{d.home.promoTitle}</Text>
                <Text style={[t.bodySm, { marginTop: 4, color: "rgba(229,226,225,0.85)" }]} numberOfLines={2}>{d.home.promoText}</Text>
              </View>
              {hero ? (
                <View style={s.heroCta}>
                  <Icon name="arrow-outward" size={20} color={c.onPrimary} />
                </View>
              ) : null}
            </View>
            <View style={s.promoFoot}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View style={s.circle32}><Icon name="bolt" size={18} /></View>
                <Text style={[t.labelSm, { fontSize: 11, letterSpacing: 0.4 }]}>{d.home.fast}</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text style={[t.labelSm, { fontSize: 11, letterSpacing: 0.4, color: c.primary }]}>{d.home.city}</Text>
                <Icon name="pin-drop" size={16} />
              </View>
            </View>
          </PressScale>
        </FadeIn>

        {/* Qachon kerak? */}
        <FadeIn delay={130} style={[s.px, { paddingVertical: 8 }]}>
          <View style={s.when}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={[t.headlineSm, { fontFamily: f.display, fontSize: 16 }]}>{d.when.title}</Text>
              <Text style={s.daysChip}>{days} {d.form.dayUnit}</Text>
            </View>
            <View style={{ flexDirection: "row", gap: 10 }}>
              {(["start", "end"] as const).map((k) => {
                const v = when[k];
                return (
                  <Pressable key={k} onPress={() => setSheet(k)} style={({ pressed }) => [s.whenBox, pressed && { backgroundColor: c.high }]}>
                    <Text style={[t.labelSm, { color: c.outline, textTransform: "uppercase" }]} numberOfLines={1}>{k === "start" ? d.when.pickup : d.when.ret}</Text>
                    <Text style={{ fontFamily: f.display, fontSize: 18, color: c.onSurface, marginTop: 4 }}>{v.getDate()} {MONTH[locale][v.getMonth()]}</Text>
                    <Text style={[t.labelMd, { color: c.primary }]}>{String(v.getHours()).padStart(2, "0")}:00 <Text style={{ color: c.outline }}>· {WEEK[locale][v.getDay()]}</Text></Text>
                  </Pressable>
                );
              })}
            </View>
            <GoldButton label={d.when.find} iconRight="arrow-forward" onPress={() => { setRange(when); router.navigate("/cars"); }} />
          </View>
        </FadeIn>

        {/* Tezkor tugmalar */}
        <FadeIn delay={170} style={[s.px, { paddingVertical: 8, flexDirection: "row", gap: 12 }]}>
          <GoldButton label={d.common.call} icon="call" style={{ flex: 1 }} onPress={() => Linking.openURL(site.phoneHref)} />
          <DarkButton label="Telegram" icon="send" style={{ flex: 1 }} onPress={() => Linking.openURL(telegramHref).catch(() => {})} />
        </FadeIn>

        {/* Afzalliklar */}
        <View style={[s.px, { paddingVertical: 8, flexDirection: "row", gap: 8 }]}>
          {d.home.stats.map((x) => (
            <View key={x.title} style={s.stat}>
              <Icon name={x.icon as IconName} size={20} style={{ marginBottom: 4 }} />
              <Text style={[t.labelSm, { fontFamily: f.display, fontSize: 11 }]} numberOfLines={1}>{x.title}</Text>
              <Text style={[t.labelSm, { fontSize: 9, color: c.onVariant, textTransform: "uppercase", marginTop: 2 }]} numberOfLines={1}>{x.sub}</Text>
            </View>
          ))}
        </View>

        <View style={[s.px, { marginTop: 8 }]}><OfflineBanner /></View>

        {/* Ommabop avtomobillar */}
        <View style={[s.px, { paddingTop: 16, paddingBottom: 4, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 }}>
            <Text style={[t.headlineSm, { flexShrink: 1 }]} numberOfLines={1}>{d.home.popular}</Text>
            <Text style={s.countChip}>{cars.length}</Text>
          </View>
          <Pressable onPress={() => router.push("/cars")} style={{ flexDirection: "row", alignItems: "center" }} hitSlop={8}>
            <Text style={[t.labelMd, { color: c.primary }]}>{d.home.all}</Text>
            <Icon name="chevron-right" size={16} />
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={294} decelerationRate="fast" contentContainerStyle={{ paddingLeft: 16, paddingRight: 16, paddingVertical: 8, gap: 14 }}>
          {cars.map((car) => <CarouselCard key={car.slug} car={car} d={d} />)}
        </ScrollView>

        {/* Maxsus talablar */}
        <View style={[s.px, { paddingTop: 12, paddingBottom: 24 }]}>
          <View style={s.help}>
            <View style={{ flexDirection: "row", gap: 14 }}>
              <View style={[s.circle32, { width: 44, height: 44, borderRadius: 22, backgroundColor: c.high }]}><Icon name="diversity-3" size={22} /></View>
              <View style={{ flex: 1 }}>
                <Text style={[t.headlineSm, { fontFamily: f.display, fontSize: 15, lineHeight: 20 }]}>{d.home.helpTitle}</Text>
                <Text style={[t.bodySm, { fontSize: 12, lineHeight: 17, marginTop: 2 }]}>{d.home.helpText}</Text>
                <Pressable onPress={() => Linking.openURL(site.phoneHref)} style={s.helpBtn}>
                  <Text style={[t.labelSm, { fontFamily: f.display, color: c.primary, textTransform: "uppercase" }]}>{d.home.helpBtn}</Text>
                  <Icon name="arrow-forward" size={14} />
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
      <DateSheet
        visible={sheet !== null}
        title={sheet === "end" ? d.when.ret : d.when.pickup}
        value={sheet === "end" ? when.end : when.start}
        onChange={(v) => setWhen((w) => (sheet === "end" ? { ...w, end: v } : { start: v, end: w.end <= v ? new Date(v.getTime() + 86_400_000) : w.end }))}
        onClose={() => setSheet(null)}
        minDay={sheet === "end" ? when.start : today}
        locale={locale}
        d={d}
      />
    </View>
  );
}

const s = StyleSheet.create({
  px: { paddingHorizontal: 16 },
  when: { backgroundColor: c.low, borderRadius: 20, padding: 14, gap: 12, borderWidth: 1, borderColor: c.goldHairline },
  whenBox: { flex: 1, backgroundColor: c.container, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: c.hairline },
  daysChip: { ...t.labelMd, color: c.primary, backgroundColor: c.goldTint, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: "hidden" },
  glassPill: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: "rgba(255,255,255,0.08)", borderWidth: 1, borderColor: "rgba(255,255,255,0.15)" },
  promo: { borderRadius: 20, overflow: "hidden", backgroundColor: c.low, borderWidth: 1, borderColor: c.goldHairline },
  heroCta: { position: "absolute", top: 14, right: 14, width: 40, height: 40, borderRadius: 20, backgroundColor: c.primary, alignItems: "center", justifyContent: "center" },
  promoFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, padding: 14, backgroundColor: c.low },
  circle32: { width: 32, height: 32, borderRadius: 16, backgroundColor: c.highest, alignItems: "center", justifyContent: "center" },
  stat: { flex: 1, backgroundColor: c.low, borderRadius: 14, padding: 10, borderWidth: 1, borderColor: c.hairline, alignItems: "center", justifyContent: "center" },
  countChip: { ...t.labelSm, fontFamily: f.display, color: c.primary, backgroundColor: c.high, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: "hidden" },
  help: { backgroundColor: c.low, borderRadius: 18, padding: 16, overflow: "hidden", borderWidth: 1, borderColor: c.goldHairline },
  glow: { position: "absolute", right: -24, bottom: -24, width: 112, height: 112, borderRadius: 56, backgroundColor: "rgba(232,193,118,0.08)" },
  helpBtn: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", marginTop: 12, backgroundColor: c.high, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
});

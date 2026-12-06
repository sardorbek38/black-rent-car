import { router } from "expo-router";
import { useState } from "react";
import { Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CarouselCard } from "../../components/CarCards";
import { MONTH } from "../../components/DatePick";
import { RangeSheet, sheetText } from "../../components/DateSheet";
import { BrandHeader } from "../../components/Header";
import { OfflineBanner } from "../../components/OfflineBanner";
import { TAB_BAR_SPACE } from "../../components/TabBar";
import { DarkButton, FadeIn, GoldButton, Icon, PressScale } from "../../components/ui";
import { site, telegramHref } from "../../lib/site";
import { useStore } from "../../lib/store";
import { c, f, shadowSoft, t } from "../../lib/theme";
import type { CarClass } from "../../lib/types";

const pad = (n: number) => String(n).padStart(2, "0");

export default function Home() {
  const { t: d, cars, loading, refresh, locale, range, setRange } = useStore();
  const insets = useSafeAreaInsets();
  const [sheet, setSheet] = useState<"start" | "end" | null>(null);
  const [query, setQuery] = useState("");
  const [when, setWhen] = useState(() => {
    const n = new Date();
    const start = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 10, 0);
    return range ?? { start, end: new Date(start.getTime() + 2 * 86_400_000) };
  });
  const st = sheetText(locale);
  const classes = (["ECONOM", "COMFORT", "BUSINESS", "PREMIUM"] as CarClass[]).filter((k) => cars.some((x) => x.carClass === k));
  const hasSuv = cars.some((x) => x.bodyType !== "SEDAN");
  const search = () => router.navigate({ pathname: "/cars", params: { q: query.trim(), at: String(Date.now()) } });

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: TAB_BAR_SPACE, gap: 28 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={c.primary} />}
        keyboardShouldPersistTaps="handled"
      >
        <BrandHeader inline />

        {/* Sarlavha */}
        <FadeIn style={[s.px, { gap: 8 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Icon name="location-on" size={14} />
            <Text style={{ fontFamily: f.body, fontSize: 12, color: c.onVariant }}>{d.home.location}</Text>
          </View>
          <Text style={s.h1}>{d.home.heroTitle}</Text>
        </FadeIn>

        {/* Qidiruv va sanalar */}
        <FadeIn delay={60} style={[s.px, { gap: 12 }]}>
          <View style={s.search}>
            <Icon name="search" size={20} color={c.onVariant} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={search}
              placeholder={d.home.searchPh}
              placeholderTextColor={c.onVariant}
              style={s.searchText}
              returnKeyType="search"
              autoCorrect={false}
            />
            {query ? <Pressable onPress={search} hitSlop={8}><Icon name="arrow-forward" size={18} /></Pressable> : null}
          </View>
          <View style={s.dates}>
            {(["start", "end"] as const).map((k) => {
              const v = when[k];
              return (
                <Pressable key={k} onPress={() => setSheet(k)} style={({ pressed }) => [s.dateHalf, k === "end" && s.dateRight, pressed && { backgroundColor: c.container }]}>
                  <View style={s.iconSq}><Icon name="calendar-month" size={16} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.dateLabel} numberOfLines={1}>{k === "start" ? st.pickup : st.ret}</Text>
                    <Text style={s.dateValue} numberOfLines={1}>{v.getDate()} {MONTH[locale][v.getMonth()]}, {pad(v.getHours())}:00</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <GoldButton label={d.when.find} iconRight="arrow-forward" onPress={() => { setRange(when); router.navigate("/cars"); }} />
        </FadeIn>

        <View style={s.px}><OfflineBanner /></View>

        {/* Toifalar */}
        <View style={{ gap: 12 }}>
          <Text style={[t.section, s.px]}>{d.home.categories}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
            {[...classes.map((k) => [k, d.carClass[k]] as const), ...(hasSuv ? [["SUV", "SUV"] as const] : [])].map(([k, label]) => (
              <Pressable key={k} onPress={() => router.navigate({ pathname: "/cars", params: { cls: k, at: String(Date.now()) } })} style={({ pressed }) => [s.chip, pressed && { borderColor: "rgba(212,175,55,0.4)" }]}>
                <Text style={{ fontFamily: f.bodyMed, fontSize: 14, color: c.onSurface }}>{label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Mashhur avtomobillar */}
        <View style={{ gap: 16 }}>
          <View style={[s.px, { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }]}>
            <Text style={s.h2}>{d.home.famous}</Text>
            <Pressable onPress={() => router.navigate("/cars")} hitSlop={8}>
              <Text style={{ fontFamily: f.bodyMed, fontSize: 14, color: c.primary }}>{d.home.all}</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={316} decelerationRate="fast" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 8, gap: 16 }}>
            {cars.map((car) => <CarouselCard key={car.slug} car={car} d={d} />)}
          </ScrollView>
        </View>

        {/* Aloqa */}
        <View style={[s.px, { gap: 12 }]}>
          <Text style={t.section}>{d.home.helpTitle}</Text>
          <PressScale onPress={() => Linking.openURL(site.phoneHref)} style={s.help} scaleTo={0.98}>
            <View style={s.iconSqLg}><Icon name="support-agent" size={22} /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: f.display, fontSize: 15, color: c.onSurface }}>{d.home.helpBtn}</Text>
              <Text style={{ fontFamily: f.body, fontSize: 12, lineHeight: 17, color: c.onVariant, marginTop: 2 }}>{d.home.helpText}</Text>
            </View>
            <Icon name="chevron-right" size={20} color={c.onVariant} />
          </PressScale>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <GoldButton label={d.common.call} icon="call" style={{ flex: 1 }} onPress={() => Linking.openURL(site.phoneHref)} />
            <DarkButton label="Telegram" icon="send" style={{ flex: 1 }} onPress={() => Linking.openURL(telegramHref).catch(() => {})} />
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

const s = StyleSheet.create({
  px: { paddingHorizontal: 20 },
  h1: { fontFamily: f.display, fontSize: 28, lineHeight: 34, letterSpacing: -0.6, color: c.onSurface },
  h2: { fontFamily: f.display, fontSize: 20, letterSpacing: -0.4, color: c.onSurface },
  search: { flexDirection: "row", alignItems: "center", gap: 12, height: 56, borderRadius: 16, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.low, paddingHorizontal: 16 },
  searchText: { flex: 1, height: "100%", fontFamily: f.body, fontSize: 14, color: c.onSurface, ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null) },
  dates: { flexDirection: "row", borderRadius: 16, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.low, overflow: "hidden", ...shadowSoft },
  dateHalf: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  dateRight: { borderLeftWidth: 1, borderLeftColor: c.hairline },
  iconSq: { width: 36, height: 36, borderRadius: 12, backgroundColor: c.goldTint, alignItems: "center", justifyContent: "center" },
  iconSqLg: { width: 44, height: 44, borderRadius: 14, backgroundColor: c.goldTint, alignItems: "center", justifyContent: "center" },
  dateLabel: { fontFamily: f.body, fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase", color: c.onVariant },
  dateValue: { fontFamily: f.display, fontSize: 14, color: c.onSurface },
  chip: { height: 40, paddingHorizontal: 20, borderRadius: 999, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.low, alignItems: "center", justifyContent: "center" },
  help: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 24, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.low },
});

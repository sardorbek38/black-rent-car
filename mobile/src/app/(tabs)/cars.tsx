import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { FlatList, Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { CatalogCard } from "../../components/CarCards";
import { MONTH } from "../../components/DatePick";
import { DateSheet } from "../../components/DateSheet";
import { BrandHeader } from "../../components/Header";
import { OfflineBanner } from "../../components/OfflineBanner";
import { TAB_BAR_SPACE } from "../../components/TabBar";
import { DarkButton, Dot, FadeIn, Icon, IconCircle } from "../../components/ui";
import { fetchBusyCars } from "../../lib/api";
import { site } from "../../lib/site";
import { useStore } from "../../lib/store";
import { c, f, t } from "../../lib/theme";
import type { Car } from "../../lib/types";

type Filter = "ALL" | "ECONOM" | "COMFORT" | "BUSINESS" | "PREMIUM" | "SUV";
type Sort = "default" | "cheap" | "expensive";
const match = (car: Car, fl: Filter) => fl === "ALL" || (fl === "SUV" ? car.bodyType !== "SEDAN" : car.carClass === fl);
const pad = (n: number) => String(n).padStart(2, "0");

function defaultRange() {
  const d = new Date();
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 10, 0);
  return { start, end: new Date(start.getTime() + 86_400_000) };
}

export default function Cars() {
  const { t: d, cars, loading, refresh, locale, range, setRange } = useStore();
  useLocalSearchParams(); // bosh sahifadan sana bilan kelganda qayta chiziladi
  const [filter, setFilter] = useState<Filter>("ALL");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("default");
  const [sheet, setSheet] = useState<"start" | "end" | null>(null);
  const [draft, setDraft] = useState(range ?? defaultRange());
  const [busySet, setBusySet] = useState<Set<string> | null>(null);
  const [checking, setChecking] = useState(false);
  const [onlyFree, setOnlyFree] = useState(true);
  const today = useMemo(() => new Date(), []);

  useEffect(() => { if (range) setDraft(range); }, [range]);
  // Sana tanlangan bo'lsa, shu oraliqda band mashinalarni serverdan olamiz
  useEffect(() => {
    if (!range) return setBusySet(null);
    let alive = true;
    setChecking(true);
    fetchBusyCars(range.start, range.end).then((list) => {
      if (!alive) return;
      setBusySet(list ? new Set(list) : null);
      setChecking(false);
    });
    return () => { alive = false; };
  }, [range]);

  const free = (car: Car) => (busySet ? !busySet.has(car.slug) && car.status !== "SERVICE" : null);
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out = cars.filter((x) => match(x, filter) && (!q || `${x.brand} ${x.model}`.toLowerCase().includes(q)));
    if (busySet && onlyFree) out = out.filter((x) => !busySet.has(x.slug) && x.status !== "SERVICE");
    if (sort !== "default") {
      const price = (x: Car) => x.pricePerDay ?? (sort === "cheap" ? Infinity : -Infinity);
      out = [...out].sort((a, b) => (sort === "cheap" ? price(a) - price(b) : price(b) - price(a)));
    }
    return out;
  }, [cars, filter, query, sort, busySet, onlyFree]);

  const filters = (["ALL", "ECONOM", "COMFORT", "BUSINESS", "PREMIUM", "SUV"] as Filter[]).filter((fl) => cars.some((x) => match(x, fl)));
  const label = (fl: Filter) => (fl === "ALL" ? d.common.all : fl === "SUV" ? d.cars.suv : d.carClass[fl]);
  const sortLabel: Record<Sort, string> = { default: d.search.sortDefault, cheap: d.search.sortCheap, expensive: d.search.sortExpensive };
  const nextSort: Record<Sort, Sort> = { default: "cheap", cheap: "expensive", expensive: "default" };
  const short = (v: Date) => `${v.getDate()} ${MONTH[locale][v.getMonth()]}, ${pad(v.getHours())}:00`;
  const resetAll = () => { setFilter("ALL"); setQuery(""); setRange(null); };

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <BrandHeader />
      <FlatList
        data={list}
        keyExtractor={(x) => x.slug}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={c.primary} />}
        ListHeaderComponent={
          <View>
            <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <View>
                <Text style={t.headlineLgMobile}>{d.cars.title}</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}>
                  <Dot />
                  <Text style={t.bodySm}>{cars.length} {d.cars.available}</Text>
                </View>
              </View>
              <Pressable onPress={() => setSort(nextSort[sort])} style={[s.sortBtn, sort !== "default" && s.chipActive]} accessibilityLabel={d.search.sort}>
                <Icon name={sort === "expensive" ? "arrow-downward" : sort === "cheap" ? "arrow-upward" : "swap-vert"} size={16} />
                <Text style={[t.labelMd, { color: c.primary }]}>{sortLabel[sort]}</Text>
              </Pressable>
            </View>

            {/* Qidiruv */}
            <View style={{ paddingHorizontal: 20, paddingTop: 4 }}>
              <View style={s.search}>
                <Icon name="search" size={20} color={c.outline} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder={d.search.placeholder}
                  placeholderTextColor={c.outline}
                  style={s.searchText}
                  returnKeyType="search"
                  autoCorrect={false}
                />
                {query ? <Pressable onPress={() => setQuery("")} hitSlop={8}><Icon name="close" size={18} color={c.outline} /></Pressable> : null}
              </View>
            </View>

            {/* Sana bo'yicha bo'shlar */}
            <View style={{ paddingHorizontal: 20, paddingTop: 10 }}>
              <View style={[s.dates, range && { borderColor: c.goldBorder }]}>
                <Pressable onPress={() => setSheet("start")} style={s.dateHalf}>
                  <Icon name="calendar-month" size={18} />
                  <View style={{ flex: 1 }}>
                    <Text style={[t.labelSm, { color: c.outline, textTransform: "uppercase" }]}>{d.when.pickup}</Text>
                    <Text style={[t.labelLg, { fontSize: 13 }]} numberOfLines={1}>{range ? short(range.start) : d.search.dates}</Text>
                  </View>
                </Pressable>
                <View style={{ width: 1, alignSelf: "stretch", backgroundColor: c.highest }} />
                <Pressable onPress={() => setSheet("end")} style={s.dateHalf}>
                  <Icon name="event-available" size={18} />
                  <View style={{ flex: 1 }}>
                    <Text style={[t.labelSm, { color: c.outline, textTransform: "uppercase" }]}>{d.when.ret}</Text>
                    <Text style={[t.labelLg, { fontSize: 13 }]} numberOfLines={1}>{range ? short(range.end) : "—"}</Text>
                  </View>
                </Pressable>
                {range ? (
                  <Pressable onPress={() => setRange(null)} hitSlop={8} style={{ paddingHorizontal: 10 }} accessibilityLabel={d.search.clear}>
                    <Icon name="close" size={18} color={c.outline} />
                  </Pressable>
                ) : null}
              </View>
              {range ? (
                <Pressable onPress={() => setOnlyFree((v) => !v)} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 8 }}>
                  <Icon name={onlyFree ? "check-box" : "check-box-outline-blank"} size={20} color={onlyFree ? c.primary : c.outline} />
                  <Text style={t.bodySm}>{checking ? d.search.checking : d.search.onlyFree}</Text>
                </Pressable>
              ) : null}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 10, gap: 8 }}>
              {filters.map((fl) => {
                const active = fl === filter;
                return (
                  <Pressable key={fl} onPress={() => setFilter(fl)} style={[s.chip, active && s.chipActive]}>
                    <Text style={[t.labelMd, { color: active ? c.primary : c.onVariant }]}>{label(fl)}</Text>
                    {fl === "ALL" ? <Text style={s.chipCount}>{cars.length}</Text> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
            <View style={{ paddingHorizontal: 20 }}><OfflineBanner /></View>
          </View>
        }
        renderItem={({ item, index }) => (
          <FadeIn delay={Math.min(index, 5) * 50} style={{ paddingHorizontal: 20, paddingTop: 16 }}>
            <CatalogCard car={item} d={d} free={free(item)} />
          </FadeIn>
        )}
        ListEmptyComponent={
          <View style={s.empty}>
            <IconCircle name="search-off" size={56} iconSize={28} bg={c.container} />
            <Text style={[t.bodySm, { textAlign: "center" }]}>{query || range ? d.search.noResults : d.cars.empty}</Text>
            <DarkButton label={d.search.clear} icon="filter-alt-off" onPress={resetAll} style={{ alignSelf: "stretch" }} />
          </View>
        }
        ListFooterComponent={
          <Pressable onPress={() => Linking.openURL(site.phoneHref)} style={s.help}>
            <View style={s.helpIcon}><Icon name="support-agent" size={24} /></View>
            <View style={{ flex: 1 }}>
              <Text style={[t.headlineSm, { fontSize: 15, lineHeight: 20 }]}>{d.cars.helpTitle}</Text>
              <Text style={t.bodySm}>{d.cars.helpText}</Text>
            </View>
          </Pressable>
        }
      />
      <DateSheet
        visible={sheet !== null}
        title={sheet === "end" ? d.when.ret : d.when.pickup}
        value={sheet === "end" ? draft.end : draft.start}
        onChange={(v) => {
          const next = sheet === "end" ? { ...draft, end: v } : { start: v, end: draft.end <= v ? new Date(v.getTime() + 86_400_000) : draft.end };
          setDraft(next);
        }}
        onClose={() => {
          setSheet(null);
          if (draft.end > draft.start) setRange(draft);
        }}
        minDay={sheet === "end" ? draft.start : today}
        locale={locale}
        d={d}
      />
    </View>
  );
}

const s = StyleSheet.create({
  sortBtn: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: c.low, borderWidth: 1, borderColor: c.hairline },
  search: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: c.low, borderRadius: 14, paddingHorizontal: 14, minHeight: 48, borderWidth: 1, borderColor: c.hairline },
  searchText: { flex: 1, fontFamily: f.body, fontSize: 15, color: c.onSurface, paddingVertical: 10, ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null) },
  dates: { flexDirection: "row", alignItems: "center", backgroundColor: c.low, borderRadius: 14, borderWidth: 1, borderColor: c.hairline },
  dateHalf: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: "rgba(255,255,255,0.06)", borderWidth: 1, borderColor: "rgba(255,255,255,0.12)" },
  chipActive: { backgroundColor: "rgba(201,164,92,0.22)", borderColor: "rgba(201,164,92,0.45)" },
  chipCount: { fontFamily: f.display, fontSize: 10, color: c.primary, backgroundColor: "rgba(0,0,0,0.2)", paddingHorizontal: 6, borderRadius: 999, overflow: "hidden" },
  empty: { alignItems: "center", gap: 12, margin: 20, marginTop: 24, padding: 24, borderRadius: 16, backgroundColor: c.low },
  help: { flexDirection: "row", alignItems: "center", gap: 14, margin: 20, marginTop: 24, padding: 16, borderRadius: 16, backgroundColor: c.high },
  helpIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(232,193,118,0.1)", alignItems: "center", justifyContent: "center" },
});

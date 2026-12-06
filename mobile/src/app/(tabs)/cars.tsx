import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { FlatList, Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { CatalogCard } from "../../components/CarCards";
import { MONTH } from "../../components/DatePick";
import { RangeSheet } from "../../components/DateSheet";
import { PageHeader } from "../../components/Header";
import { OfflineBanner } from "../../components/OfflineBanner";
import { TAB_BAR_SPACE } from "../../components/TabBar";
import { DarkButton, FadeIn, Icon, IconCircle } from "../../components/ui";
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
  // bosh sahifadan qidiruv so'zi yoki toifa bilan kelganda
  const params = useLocalSearchParams<{ q?: string; cls?: string; at?: string }>();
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
  useEffect(() => {
    if (params.q !== undefined) setQuery(params.q);
    if (params.cls) setFilter(params.cls as Filter);
  }, [params.at]); // eslint-disable-line react-hooks/exhaustive-deps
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
      <PageHeader title={d.cars.title} />
      <FlatList
        data={list}
        keyExtractor={(x) => x.slug}
        numColumns={2}
        columnWrapperStyle={{ gap: 12, paddingHorizontal: 20 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE, gap: 12 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={c.primary} />}
        ListHeaderComponent={
          <View style={{ paddingHorizontal: 20, gap: 16, paddingBottom: 4 }}>
            {/* Qidiruv + saralash */}
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={s.search}>
                <Icon name="search" size={16} color={c.onVariant} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder={d.home.searchPh}
                  placeholderTextColor={c.onVariant}
                  style={s.searchText}
                  returnKeyType="search"
                  autoCorrect={false}
                />
                {query ? <Pressable onPress={() => setQuery("")} hitSlop={8}><Icon name="close" size={16} color={c.onVariant} /></Pressable> : null}
              </View>
              <Pressable onPress={() => setSheet("start")} style={[s.dateBtn, range && { borderColor: c.goldBorder }]} accessibilityLabel={d.search.dates}>
                <Icon name="calendar-month" size={17} color={range ? c.primary : c.onSurface} />
              </Pressable>
            </View>

            {/* Tanlangan sanalar */}
            {range ? (
              <View style={s.rangeRow}>
                <Icon name="calendar-month" size={16} />
                <Text style={{ flex: 1, fontFamily: f.bodyMed, fontSize: 13, color: c.onSurface }} numberOfLines={1}>{short(range.start)} — {short(range.end)}</Text>
                <Pressable onPress={() => setOnlyFree((v) => !v)} style={[s.freeChip, onlyFree && s.freeChipOn]} hitSlop={4}>
                  <Text style={{ fontFamily: f.bodyMed, fontSize: 11, color: onlyFree ? c.primary : c.onVariant }}>{checking ? d.search.checking : d.search.onlyFree}</Text>
                </Pressable>
                <Pressable onPress={() => setRange(null)} hitSlop={8} accessibilityLabel={d.search.clear}>
                  <Icon name="close" size={16} color={c.onVariant} />
                </Pressable>
              </View>
            ) : null}

            {/* Toifalar */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
              {filters.map((fl) => {
                const active = fl === filter;
                return (
                  <Pressable key={fl} onPress={() => setFilter(fl)} style={[s.chip, active && s.chipActive]}>
                    <Text style={{ fontFamily: f.bodyMed, fontSize: 14, color: active ? c.onPrimary : c.onSurface }}>{label(fl)}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Soni + saralash */}
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={{ fontFamily: f.body, fontSize: 12, color: c.onVariant }}>
                <Text style={{ fontFamily: f.display, color: c.onSurface }}>{list.length}</Text> {d.cars.available}
              </Text>
              <View style={s.seg}>
                {(["default", "cheap", "expensive"] as Sort[]).map((k) => (
                  <Pressable key={k} onPress={() => setSort(k)} style={[s.segItem, sort === k && s.segOn]}>
                    <Text style={{ fontFamily: f.bodyMed, fontSize: 11, color: sort === k ? c.primary : c.onVariant }}>{sortLabel[k]}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <OfflineBanner />
          </View>
        }
        renderItem={({ item, index }) => (
          <FadeIn delay={Math.min(index, 5) * 50} style={{ flex: 1, maxWidth: "50%" }}>
            <CatalogCard car={item} d={d} free={free(item)} />
          </FadeIn>
        )}
        ListEmptyComponent={
          <View style={s.empty}>
            <IconCircle name="search-off" size={56} iconSize={26} />
            <Text style={[t.bodySm, { textAlign: "center" }]}>{query || range ? d.search.noResults : d.cars.empty}</Text>
            <DarkButton label={d.search.clear} icon="filter-alt-off" onPress={resetAll} style={{ alignSelf: "stretch" }} />
          </View>
        }
        ListFooterComponent={
          <Pressable onPress={() => Linking.openURL(site.phoneHref)} style={s.help}>
            <View style={s.helpIcon}><Icon name="support-agent" size={22} /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: f.display, fontSize: 15, color: c.onSurface }}>{d.cars.helpTitle}</Text>
              <Text style={[t.bodySm, { fontSize: 12 }]}>{d.cars.helpText}</Text>
            </View>
          </Pressable>
        }
      />
      <RangeSheet
        visible={sheet !== null}
        start={draft.start}
        end={draft.end}
        onApply={(start, end) => { setDraft({ start, end }); setRange({ start, end }); }}
        onClose={() => setSheet(null)}
        locale={locale}
        d={d}
      />
    </View>
  );
}

const s = StyleSheet.create({
  search: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: c.low, borderRadius: 16, paddingHorizontal: 16, height: 48, borderWidth: 1, borderColor: c.hairline },
  searchText: { flex: 1, height: "100%", fontFamily: f.body, fontSize: 14, color: c.onSurface, ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null) },
  dateBtn: { width: 48, height: 48, borderRadius: 16, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.low, alignItems: "center", justifyContent: "center" },
  rangeRow: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: c.low, borderRadius: 16, borderWidth: 1, borderColor: c.hairline, paddingHorizontal: 14, paddingVertical: 10 },
  freeChip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: c.container },
  freeChipOn: { backgroundColor: c.goldTint },
  chip: { height: 40, justifyContent: "center", borderRadius: 999, paddingHorizontal: 20, backgroundColor: c.low, borderWidth: 1, borderColor: c.hairline },
  chipActive: { backgroundColor: c.primary, borderColor: c.primary },
  seg: { flexDirection: "row", borderRadius: 999, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.low, padding: 4 },
  segItem: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  segOn: { backgroundColor: c.container },
  empty: { alignItems: "center", gap: 12, margin: 20, marginTop: 12, padding: 24, borderRadius: 24, borderWidth: 1, borderStyle: "dashed", borderColor: c.hairline },
  help: { flexDirection: "row", alignItems: "center", gap: 14, margin: 20, marginTop: 12, padding: 16, borderRadius: 24, backgroundColor: c.low, borderWidth: 1, borderColor: c.hairline },
  helpIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: c.goldTint, alignItems: "center", justifyContent: "center" },
});

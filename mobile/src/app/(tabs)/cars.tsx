import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { FlatList, Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { CatalogCard } from "../../components/CarCards";
import { MONTH } from "../../components/DatePick";
import { RangeSheet, sheetText } from "../../components/DateSheet";
import { PageHeader } from "../../components/Header";
import { OfflineBanner } from "../../components/OfflineBanner";
import { TAB_BAR_SPACE } from "../../components/TabBar";
import { DarkButton, FadeIn, Icon, IconCircle } from "../../components/ui";
import { fetchBusyCars } from "../../lib/api";
import { site } from "../../lib/site";
import { useStore } from "../../lib/store";
import { c, f, shadowSoft, t, themed } from "../../lib/theme";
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
  const st = sheetText(locale);
  const resetAll = () => { setFilter("ALL"); setQuery(""); setRange(null); };

  const modelChip = `${cars.length} ${locale === "ru" ? "моделей" : "model"}`;
  const shown = range ?? draft;

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <PageHeader title={d.tabs.cars} right={<Text style={s.countChip}>{modelChip}</Text>} />
      <FlatList
        data={list}
        keyExtractor={(x) => x.slug}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE, paddingHorizontal: 16, gap: 14 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={c.primary} />}
        ListHeaderComponent={
          <View style={{ gap: 12, paddingBottom: 2 }}>
            {/* Qidiruv */}
            <View style={s.search}>
              <Icon name="search" size={19} color={c.onSurface} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={d.search.placeholder}
                placeholderTextColor={c.onVariant}
                style={s.searchText}
                returnKeyType="search"
                autoCorrect={false}
              />
              {query ? <Pressable onPress={() => setQuery("")} hitSlop={8}><Icon name="close" size={16} color={c.onVariant} /></Pressable> : null}
            </View>

            {/* Sanalar + faqat bo'shlari + saralash */}
            <View style={s.whenCard}>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {(["start", "end"] as const).map((k) => (
                  <Pressable key={k} onPress={() => setSheet(k)} style={({ pressed }) => [s.dateBox, pressed && { backgroundColor: c.high }]} accessibilityLabel={d.search.dates}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Icon name="calendar-month" size={14} color={c.onVariant} />
                      <Text style={s.dateLabel} numberOfLines={1}>{k === "start" ? st.pickup : st.ret}</Text>
                    </View>
                    <Text style={s.dateValue} numberOfLines={1}>{short(shown[k])}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Pressable
                  onPress={() => { if (!range) setRange(draft); setOnlyFree((v) => (range ? !v : true)); }}
                  style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10 }}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: !!range && onlyFree }}
                >
                  <View style={[s.switch, range && onlyFree && s.switchOn]}><View style={[s.knob, range && onlyFree && s.knobOn]} /></View>
                  <Text style={{ flexShrink: 1, fontFamily: f.bodyMed, fontSize: 13, color: c.onSurface }} numberOfLines={1}>{checking ? d.search.checking : d.search.onlyFree}</Text>
                </Pressable>
                {range ? (
                  <Pressable onPress={() => setRange(null)} hitSlop={8} accessibilityLabel={d.search.clear} style={s.sortBtn}>
                    <Icon name="close" size={14} />
                  </Pressable>
                ) : null}
                <Pressable onPress={() => setSort(nextSort[sort])} style={s.sortBtn} accessibilityLabel={d.search.sort}>
                  <Icon name="swap-vert" size={15} />
                  <Text style={{ fontFamily: f.bodySemi, fontSize: 12, color: c.onSurface }}>{sortLabel[sort]}</Text>
                </Pressable>
              </View>
            </View>

            {/* Toifalar */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
              {filters.map((fl) => {
                const active = fl === filter;
                return (
                  <Pressable key={fl} onPress={() => setFilter(fl)} style={[s.chip, active && s.chipActive]}>
                    <Text style={{ fontFamily: active ? f.bodySemi : f.bodyMed, fontSize: 14, color: c.onSurface }}>{label(fl)}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <OfflineBanner />
          </View>
        }
        renderItem={({ item, index }) => (
          <FadeIn delay={Math.min(index, 5) * 50}>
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
            <Icon name="chevron-right" size={20} color={c.onVariant} />
          </Pressable>
        }
      />
      <RangeSheet
        visible={sheet !== null}
        focus={sheet ?? "start"}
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

const s = themed(() => StyleSheet.create({
  countChip: { fontFamily: f.bodySemi, fontSize: 12, color: c.onLime, backgroundColor: c.lime, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, overflow: "hidden" },
  search: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: c.low, borderRadius: 18, paddingHorizontal: 16, height: 54, borderWidth: 1, borderColor: c.hairline, ...shadowSoft },
  searchText: { flex: 1, height: "100%", fontFamily: f.body, fontSize: 15, color: c.onSurface, ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null) },
  whenCard: { backgroundColor: c.low, borderRadius: 22, padding: 8, gap: 10, borderWidth: 1, borderColor: c.hairline, ...shadowSoft },
  dateBox: { flex: 1, backgroundColor: c.container, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10, gap: 4 },
  dateLabel: { fontFamily: f.body, fontSize: 12, color: c.onVariant },
  dateValue: { fontFamily: f.display, fontSize: 14, color: c.onSurface },
  switch: { width: 40, height: 24, borderRadius: 12, backgroundColor: c.high, padding: 3, justifyContent: "center" },
  switchOn: { backgroundColor: c.switchOn },
  knob: { width: 18, height: 18, borderRadius: 9, backgroundColor: c.knob },
  knobOn: { alignSelf: "flex-end", backgroundColor: c.knobOn },
  sortBtn: { flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: c.container },
  chip: { height: 40, justifyContent: "center", borderRadius: 999, paddingHorizontal: 18, backgroundColor: c.low, borderWidth: 1, borderColor: c.hairline },
  chipActive: { backgroundColor: c.lime, borderColor: c.lime },
  empty: { alignItems: "center", gap: 12, marginTop: 12, padding: 24, borderRadius: 24, borderWidth: 1, borderStyle: "dashed", borderColor: c.outlineVariant },
  help: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 4, padding: 16, borderRadius: 24, backgroundColor: c.low, borderWidth: 1, borderColor: c.hairline },
  helpIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: c.container, alignItems: "center", justifyContent: "center" },
}));

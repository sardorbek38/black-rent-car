import { Image } from "expo-image";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { busyUntilText, formatSum } from "../lib/format";
import { useStore } from "../lib/store";
import { useProfile } from "../lib/profile";
import type { Dict } from "../lib/i18n";
import { carImage } from "../lib/images";
import { c, f, shadowSoft } from "../lib/theme";
import type { Car, CarClass } from "../lib/types";
import { GlassBadge, Icon, PressScale, tap, type IconName } from "./ui";

export const classIcon: Record<CarClass, IconName> = { PREMIUM: "star", BUSINESS: "work", COMFORT: "event-seat", ECONOM: "eco" };

export const gearbox = (car: Car, d: Dict) => (car.automatic == null ? d.common.tbd : car.automatic ? d.common.automatic : d.common.manual);

export function priceText(v: number | null, d: Dict) {
  return v ? `${formatSum(v)} ${d.common.perDay}` : d.common.priceOnRequest;
}

const openCar = (slug: string) => router.push(`/car/${slug}`);

/** Sevimlilarga qo'shish (yurakcha). Telefonda saqlanadi. */
export function Heart({ slug, size = 20, style }: { slug: string; size?: number; style?: object }) {
  const { favorites, toggleFavorite } = useProfile();
  const on = favorites.includes(slug);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      hitSlop={8}
      onPress={() => { tap(on ? "light" : "medium"); toggleFavorite(slug); }}
      style={({ pressed }) => [s.heart, on && s.heartOn, pressed && { transform: [{ scale: 0.88 }] }, style]}
    >
      <Icon name={on ? "favorite" : "favorite-border"} size={size} color={on ? c.primary : c.onSurface} />
    </Pressable>
  );
}

/** Bo'sh / Band belgisi. free: tanlangan sanalar bo'yicha (null = sanasiz, mashina holatiga qaraladi) */
export function AvailBadge({ car, d, free }: { car: Car; d: Dict; free?: boolean | null }) {
  const { busyUntil, locale } = useStore();
  const until = free == null ? busyUntil[car.slug] : undefined;
  const ok = free ?? (!until && car.status === "AVAILABLE");
  const label = ok ? d.common.available : until ? busyUntilText(until, locale, d.common.busyUntil) : d.common.busy;
  return (
    <View style={s.avail}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: ok ? c.green : c.error }} />
      <Text style={{ fontFamily: f.bodyMed, fontSize: 11, color: ok ? c.onSurface : c.error }} numberOfLines={1}>{label}</Text>
    </View>
  );
}
const bookCar = (slug: string) => router.push(`/book/${slug}`);

/** v0: kichik ikonka + matn (o'rin, uzatma, yoqilg'i) */
export function Specs({ car, d, short }: { car: Car; d: Dict; short?: boolean }) {
  const items: [IconName, string][] = [
    ["airline-seat-recline-extra", short ? String(car.seats) : `${car.seats} ${d.common.seats}`],
    ["tune", gearbox(car, d)],
  ];
  if (car.fuel) items.push(["local-gas-station", d.fuel[car.fuel]]);
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: short ? 10 : 16, rowGap: 4 }}>
      {items.map(([icon, label]) => (
        <View key={icon} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Icon name={icon} size={14} color="rgba(212,175,55,0.8)" />
          <Text style={s.spec} numberOfLines={1}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

/** Bosh sahifadagi "Mashhur avtomobillar" kartasi (v0: 300px, rounded-[28px]) */
export function CarouselCard({ car, d, free }: { car: Car; d: Dict; free?: boolean | null }) {
  return (
    <PressScale onPress={() => openCar(car.slug)} style={s.carousel}>
      <View style={{ aspectRatio: 16 / 10, backgroundColor: c.surface }}>
        <Image source={carImage(car.images[0])} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} />
        <View style={{ position: "absolute", top: 12, left: 12 }}><GlassBadge label={d.carClass[car.carClass]} /></View>
        <View style={{ position: "absolute", top: 12, right: 12 }}><AvailBadge car={car} d={d} free={free} /></View>
      </View>
      <View style={{ padding: 16, gap: 12 }}>
        <View>
          <Text style={s.name} numberOfLines={1}>{car.brand} {car.model}</Text>
          <Text style={s.sub}>{car.year ? `${car.year} · ` : ""}{d.bodyType[car.bodyType]}</Text>
        </View>
        <Specs car={car} d={d} />
        <View style={s.footer}>
          <PriceLine value={car.pricePerDay} d={d} size={16} />
          <Pressable onPress={() => bookCar(car.slug)} hitSlop={6} style={s.goRound} accessibilityLabel={d.common.book}>
            <Icon name="arrow-outward" size={17} color={c.onPrimary} />
          </Pressable>
        </View>
      </View>
    </PressScale>
  );
}

/** Katalogdagi karta (v0: 2 ustunli setka, rounded-3xl) */
export function CatalogCard({ car, d, free }: { car: Car; d: Dict; free?: boolean | null }) {
  return (
    <PressScale onPress={() => openCar(car.slug)} style={s.catalog} scaleTo={0.98}>
      <View style={{ aspectRatio: 4 / 3, backgroundColor: c.surface }}>
        <Image source={carImage(car.images[0])} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} />
        <View style={{ position: "absolute", top: 8, left: 8, right: 8, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 4 }}>
          <View style={{ flexShrink: 1 }}><AvailBadge car={car} d={d} free={free} /></View>
          <Heart slug={car.slug} size={16} style={{ width: 30, height: 30, borderRadius: 15 }} />
        </View>
      </View>
      <View style={{ flex: 1, padding: 12, gap: 8 }}>
        <View>
          <Text style={[s.name, { fontSize: 14 }]} numberOfLines={1}>{car.brand} {car.model}</Text>
          <Text style={[s.sub, { fontSize: 11 }]} numberOfLines={1}>{car.year ? `${car.year} · ` : ""}{d.carClass[car.carClass]}</Text>
        </View>
        <Specs car={car} d={d} short />
        <View style={{ marginTop: "auto", paddingTop: 4 }}><PriceLine value={car.pricePerDay} d={d} size={14} /></View>
      </View>
      <View style={{ paddingHorizontal: 12, paddingBottom: 12 }}>
        <Pressable onPress={() => { tap("medium"); bookCar(car.slug); }} style={({ pressed }) => [s.smallBtn, pressed && { opacity: 0.85 }]}>
          <Text style={{ fontFamily: f.display, fontSize: 12, color: c.onPrimary }}>{d.common.book}</Text>
        </Pressable>
      </View>
    </PressScale>
  );
}

/** Narx: oq qalin raqam + kulrang "so'm / kun" */
export function PriceLine({ value, d, size = 17, color = c.onSurface }: { value: number | null; d: Dict; size?: number; color?: string }) {
  if (!value) return <Text style={{ fontFamily: f.bodyMed, fontSize: Math.min(size, 14), color: c.primary }} numberOfLines={1}>{d.common.priceOnRequest}</Text>;
  return (
    <Text numberOfLines={1}>
      <Text style={{ fontFamily: f.display, fontSize: size, color, fontVariant: ["tabular-nums"] }}>{formatSum(value)}</Text>
      <Text style={{ fontFamily: f.body, fontSize: size >= 16 ? 11 : 10, color: c.onVariant }}> {d.common.perDay}</Text>
    </Text>
  );
}

/** Bron bo'limidagi ixcham qator */
export function PickRow({ car, d }: { car: Car; d: Dict }) {
  return (
    <PressScale onPress={() => bookCar(car.slug)} style={s.pick} scaleTo={0.98}>
      <Image source={carImage(car.images[0])} style={{ width: 96, height: 64, borderRadius: 16, backgroundColor: c.surface }} contentFit="cover" transition={250} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[s.name, { fontSize: 14 }]} numberOfLines={1}>{car.brand} {car.model}</Text>
        <Text style={[s.sub, { marginTop: 2 }]}>{d.carClass[car.carClass]} · {d.bodyType[car.bodyType]}</Text>
        <View style={{ marginTop: 4 }}><PriceLine value={car.pricePerDay} d={d} size={14} /></View>
      </View>
      <View style={s.chev}><Icon name="chevron-right" size={18} color={c.onVariant} /></View>
    </PressScale>
  );
}

const s = StyleSheet.create({
  carousel: { width: 300, backgroundColor: c.low, borderRadius: 28, overflow: "hidden", borderWidth: 1, borderColor: c.hairline, ...shadowSoft },
  name: { fontFamily: f.display, fontSize: 16, color: c.onSurface, letterSpacing: -0.2 },
  sub: { fontFamily: f.body, fontSize: 12, color: c.onVariant },
  spec: { fontFamily: f.body, fontSize: 11, color: c.onVariant },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: c.hairline, paddingTop: 12 },
  goRound: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.primary, alignItems: "center", justifyContent: "center" },
  catalog: { flex: 1, backgroundColor: c.low, borderRadius: 24, overflow: "hidden", borderWidth: 1, borderColor: c.hairline, ...shadowSoft },
  heart: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(10,10,10,0.6)", alignItems: "center", justifyContent: "center" },
  heartOn: { backgroundColor: "rgba(10,10,10,0.75)" },
  avail: { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4, backgroundColor: "rgba(10,10,10,0.7)" },
  smallBtn: { height: 40, borderRadius: 12, backgroundColor: c.primary, alignItems: "center", justifyContent: "center" },
  pick: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: c.low, borderRadius: 24, padding: 12, borderWidth: 1, borderColor: c.hairline },
  chev: { width: 34, height: 34, borderRadius: 17, backgroundColor: c.container, alignItems: "center", justifyContent: "center" },
});

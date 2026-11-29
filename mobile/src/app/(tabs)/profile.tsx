import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { BrandHeader } from "../../components/Header";
import { TAB_BAR_SPACE } from "../../components/TabBar";
import { DarkButton, FadeIn, GoldButton, Icon, IconCircle, type IconName } from "../../components/ui";
import type { BookingStatus } from "../../lib/api";
import { formatDateTime, formatPhoneLocal, formatSum } from "../../lib/format";
import { carImage } from "../../lib/images";
import { useProfile, type SavedBooking } from "../../lib/profile";
import { site, telegramHref, whatsappHref } from "../../lib/site";
import { useStore } from "../../lib/store";
import { c, f, t } from "../../lib/theme";
import type { Dict } from "../../lib/i18n";

const STATUS_STYLE: Record<BookingStatus, { color: string; bg: string; icon: IconName }> = {
  NEW: { color: c.secondary, bg: "rgba(91,67,5,0.6)", icon: "hourglass-top" },
  CONFIRMED: { color: c.green, bg: "rgba(52,211,153,0.14)", icon: "check-circle" },
  ACTIVE: { color: c.primary, bg: c.goldTint, icon: "directions-car" },
  DONE: { color: c.outline, bg: c.high, icon: "flag" },
  CANCELLED: { color: c.error, bg: "rgba(255,180,171,0.1)", icon: "cancel" },
};

function StatusPill({ status, d }: { status: BookingStatus; d: Dict }) {
  const st = STATUS_STYLE[status] ?? STATUS_STYLE.NEW;
  return (
    <View style={[s.pill, { backgroundColor: st.bg }]}>
      <Icon name={st.icon} size={13} color={st.color} />
      <Text style={[t.labelSm, { color: st.color, letterSpacing: 0.3 }]} numberOfLines={1}>{d.profile.status[status] ?? status}</Text>
    </View>
  );
}

function BookingCard({ b, d }: { b: SavedBooking; d: Dict }) {
  const past = b.status === "DONE" || b.status === "CANCELLED";
  return (
    <Pressable onPress={() => router.push(`/car/${b.slug}`)} style={({ pressed }) => [s.booking, past && { opacity: 0.75 }, pressed && { opacity: 0.85 }]}>
      <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
        <Image source={carImage(b.image ?? undefined)} style={s.thumb} contentFit="cover" />
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Text style={[t.labelLg, { fontFamily: f.displaySemi }]} numberOfLines={1}>{b.carName}</Text>
          <Text style={[t.labelSm, { color: c.outline, letterSpacing: 1 }]}>#{b.code}</Text>
          <StatusPill status={b.status} d={d} />
        </View>
      </View>
      <View style={s.metaRow}>
        <Icon name="calendar-month" size={15} color={c.outline} />
        <Text style={[t.bodySm, { flex: 1 }]} numberOfLines={1}>
          {formatDateTime(new Date(b.start))} — {formatDateTime(new Date(b.end))}
        </Text>
      </View>
      <View style={s.metaRow}>
        <Icon name={b.pickup === "DELIVERY" ? "local-shipping" : "storefront"} size={15} color={c.outline} />
        <Text style={[t.bodySm, { flex: 1 }]} numberOfLines={1}>{b.pickup === "DELIVERY" ? b.address : d.form.office}</Text>
        <Text style={[t.labelMd, { color: c.primary, fontFamily: f.display }]}>
          {b.total ? `${formatSum(b.total)} ${d.common.sum}` : d.form.managerSays}
        </Text>
      </View>
      <Text style={[t.bodySm, { fontSize: 12, color: c.onVariant }]}>{d.profile.statusHint[b.status]}</Text>
    </Pressable>
  );
}

export default function ProfileScreen() {
  const { t: d } = useStore();
  const { ready, profile, saveProfile, bookings, refreshBookings, refreshing, clearAll } = useProfile();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [err, setErr] = useState<"name" | "phone" | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    setName(profile.name);
    setPhone(profile.phone);
  }, [profile]);

  const reload = useCallback(async () => setLoadFailed(!(await refreshBookings())), [refreshBookings]);
  // Har safar bo'limga kirilganda holatni yangilaymiz (admin tasdiqlagan bo'lishi mumkin)
  useFocusEffect(useCallback(() => { if (ready) reload(); }, [ready, reload]));

  const hasProfile = profile.name.length > 0 && profile.phone.length === 9;
  const showForm = editing || (ready && !hasProfile);

  const save = () => {
    if (name.trim().length < 2) return setErr("name");
    if (phone.length !== 9) return setErr("phone");
    setErr(null);
    saveProfile({ name, phone });
    setEditing(false);
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 2000);
  };

  const confirmClear = () => {
    if (Platform.OS === "web") return void clearAll();
    Alert.alert(d.profile.clearTitle, d.profile.clearText, [
      { text: d.profile.cancel, style: "cancel" },
      { text: d.profile.confirmClear, style: "destructive", onPress: () => void clearAll() },
    ]);
  };

  const initials = profile.name.trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const active = bookings.filter((b) => b.status !== "DONE" && b.status !== "CANCELLED");
  const past = bookings.filter((b) => b.status === "DONE" || b.status === "CANCELLED");

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <BrandHeader />
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: TAB_BAR_SPACE }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={c.primary} colors={[c.primary]} progressBackgroundColor={c.low} />}
      >
        <View>
          <Text style={t.headlineLgMobile}>{d.profile.title}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}>
            <Icon name="lock-outline" size={14} color={c.onVariant} />
            <Text style={[t.bodySm, { flexShrink: 1 }]}>{d.profile.sub}</Text>
          </View>
        </View>

        {/* Profil kartasi */}
        <View style={s.card}>
          {showForm ? (
            <View style={{ gap: 12 }}>
              <Text style={[t.bodySm, { color: c.onVariant }]}>{d.profile.hint}</Text>
              <View style={[s.input, err === "name" && s.inputErr]}>
                <Icon name="person" size={20} color={c.outline} />
                <TextInput value={name} onChangeText={(v) => { setName(v); if (err === "name") setErr(null); }} placeholder={d.form.namePh} placeholderTextColor={c.outline} style={s.text} autoComplete="name" textContentType="name" maxLength={80} />
              </View>
              {err === "name" ? <Text style={s.err}>{d.profile.errName}</Text> : null}
              <View style={[s.input, err === "phone" && s.inputErr]}>
                <Text style={[t.labelMd, { fontFamily: f.display, color: c.primary }]}>+998</Text>
                <TextInput
                  value={formatPhoneLocal(phone)}
                  onChangeText={(v) => { setPhone(v.replace(/\D/g, "").replace(/^998(?=\d{9})/, "").slice(0, 9)); if (err === "phone") setErr(null); }}
                  placeholder="90 123 45 67" placeholderTextColor={c.outline} keyboardType="phone-pad" style={s.text} autoComplete="tel" textContentType="telephoneNumber"
                />
              </View>
              {err === "phone" ? <Text style={s.err}>{d.profile.errPhone}</Text> : null}
              <View style={{ flexDirection: "row", gap: 10 }}>
                {editing && hasProfile ? <DarkButton label={d.profile.cancel} onPress={() => { setEditing(false); setErr(null); setName(profile.name); setPhone(profile.phone); }} style={{ flex: 1 }} /> : null}
                <GoldButton label={d.profile.save} icon="check" onPress={save} style={{ flex: 1 }} />
              </View>
            </View>
          ) : (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              <View style={s.avatar}><Text style={s.avatarText}>{initials || "BR"}</Text></View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[t.headlineSm, { fontFamily: f.display }]} numberOfLines={1}>{profile.name || d.profile.guest}</Text>
                <Text style={[t.bodySm]}>+998 {formatPhoneLocal(profile.phone)}</Text>
                {savedFlash ? <Text style={[t.labelSm, { color: c.green, marginTop: 2 }]}>{d.profile.saved}</Text> : null}
              </View>
              <Pressable accessibilityLabel={d.profile.edit} onPress={() => setEditing(true)} style={s.iconBtn} hitSlop={6}>
                <Icon name="edit" size={18} />
              </Pressable>
            </View>
          )}
        </View>

        {/* Mening bronlarim */}
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={t.headlineSm}>{d.profile.myBookings}</Text>
          {bookings.length ? (
            <Pressable onPress={reload} disabled={refreshing} style={s.refresh} hitSlop={6}>
              <Icon name="refresh" size={16} />
              <Text style={[t.labelMd, { color: c.primary }]}>{d.profile.refresh}</Text>
            </Pressable>
          ) : null}
        </View>

        {loadFailed && bookings.length ? (
          <Pressable onPress={reload} style={s.warn}>
            <Icon name="wifi-off" size={16} color={c.secondary} />
            <Text style={[t.bodySm, { flex: 1, color: c.secondary, fontSize: 12 }]}>{d.profile.loadError}</Text>
            <Text style={[t.labelMd, { color: c.primary, textDecorationLine: "underline" }]}>{d.common.retry}</Text>
          </Pressable>
        ) : null}

        {ready && !bookings.length ? (
          <View style={[s.card, { alignItems: "center", paddingVertical: 28, gap: 10 }]}>
            <IconCircle name="event-note" size={56} iconSize={28} bg={c.container} />
            <Text style={[t.headlineSm, { textAlign: "center" }]}>{d.profile.noBookings}</Text>
            <Text style={[t.bodySm, { textAlign: "center", maxWidth: 280 }]}>{d.profile.noBookingsText}</Text>
            <GoldButton label={d.profile.pickCar} iconRight="arrow-forward" onPress={() => router.navigate("/cars")} style={{ alignSelf: "stretch", marginTop: 6 }} />
          </View>
        ) : null}

        {[...active, ...past].map((b, i) => <FadeIn key={b.code} delay={i * 60}><BookingCard b={b} d={d} /></FadeIn>)}

        {/* Yordam */}
        <View style={s.card}>
          <Text style={[t.labelMd, { color: c.primary, textTransform: "uppercase" }]}>{d.profile.help}</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {([
              ["call", d.common.call, site.phoneHref],
              ["send", "Telegram", telegramHref],
              ["chat", "WhatsApp", whatsappHref],
            ] as [IconName, string, string][]).map(([icon, label, href]) => (
              <Pressable key={label} onPress={() => Linking.openURL(href).catch(() => {})} style={({ pressed }) => [s.helpBtn, pressed && { backgroundColor: c.highest }]}>
                <Icon name={icon} size={20} />
                <Text style={[t.labelMd, { fontSize: 11 }]} numberOfLines={1}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {hasProfile || bookings.length ? (
          <Pressable onPress={confirmClear} style={{ alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 6, padding: 8 }}>
            <Icon name="delete-outline" size={16} color={c.outline} />
            <Text style={[t.bodySm, { color: c.outline, textDecorationLine: "underline" }]}>{d.profile.clear}</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: c.low, borderRadius: 18, padding: 16, gap: 12, borderWidth: 1, borderColor: c.hairline },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: c.goldTint, borderWidth: 1, borderColor: c.goldBorder, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: f.display, fontSize: 20, color: c.primary },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.high, alignItems: "center", justifyContent: "center" },
  input: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: c.container, borderRadius: 12, paddingHorizontal: 14, minHeight: 52, borderWidth: 1, borderColor: "transparent" },
  inputErr: { borderColor: c.error },
  text: { flex: 1, fontFamily: f.body, fontSize: 15, color: c.onSurface, paddingVertical: 12, ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null) },
  err: { fontFamily: f.body, fontSize: 12.5, color: c.error, marginTop: -6 },
  refresh: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999, backgroundColor: c.low },
  warn: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, backgroundColor: c.low, borderWidth: 1, borderColor: c.goldBorder, padding: 12 },
  booking: { backgroundColor: c.low, borderRadius: 18, padding: 14, gap: 10, borderWidth: 1, borderColor: c.hairline },
  thumb: { width: 84, height: 64, borderRadius: 10, backgroundColor: c.lowest },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  helpBtn: { flex: 1, alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 12, borderRadius: 12, backgroundColor: c.container },
});

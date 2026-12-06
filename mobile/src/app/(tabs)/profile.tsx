import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { ActiveBookingCard, BookingRow, BookingTabs, isActive } from "../../components/BookingCards";
import { PriceLine } from "../../components/CarCards";
import { askSource, pickPhoto } from "../../components/DocsPicker";
import { PageHeader } from "../../components/Header";
import { TAB_BAR_SPACE } from "../../components/TabBar";
import { DarkButton, FadeIn, GoldButton, Icon, PressScale, type IconName } from "../../components/ui";
import type { CustomerStatus } from "../../lib/api";
import { authText } from "../../lib/authText";
import { formatPhoneLocal } from "../../lib/format";
import { apiLocale, type Locale } from "../../lib/i18n";
import { carImage } from "../../lib/images";
import { useProfile } from "../../lib/profile";
import { site, telegramHref, whatsappHref } from "../../lib/site";
import { useStore } from "../../lib/store";
import { c, f, shadowSoft, t } from "../../lib/theme";

const DOC_STATUS_STYLE: Record<CustomerStatus, { color: string; bg: string; icon: IconName }> = {
  NONE: { color: c.onVariant, bg: c.container, icon: "upload-file" },
  PENDING: { color: c.primary, bg: c.goldTint, icon: "hourglass-top" },
  VERIFIED: { color: c.green, bg: "rgba(61,214,140,0.12)", icon: "verified" },
  REJECTED: { color: c.error, bg: "rgba(229,72,77,0.12)", icon: "error-outline" },
};

/** v0: sozlamalar ro'yxatidagi qator (ikonka kvadratda, o'ngda strelka) */
function Row({ icon, title, sub, right, onPress, danger, first }: { icon: IconName; title: string; sub?: string; right?: ReactNode; onPress?: () => void; danger?: boolean; first?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [s.row, !first && s.rowLine, pressed && { backgroundColor: c.container }]}>
      <View style={s.rowIcon}><Icon name={icon} size={17} color={danger ? c.error : c.primary} /></View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontFamily: f.body, fontSize: 14, color: danger ? c.error : c.onSurface }} numberOfLines={1}>{title}</Text>
        {sub ? <Text style={{ fontFamily: f.body, fontSize: 11, color: c.onVariant }} numberOfLines={1}>{sub}</Text> : null}
      </View>
      {right ?? (onPress ? <Icon name="chevron-right" size={18} color={c.onVariant} /> : null)}
    </Pressable>
  );
}

export default function ProfileScreen() {
  const { t: d, locale, setLocale, cars } = useStore();
  const p = useProfile();
  const { ready, profile, saveProfile, bookings, avatar, setAvatar, favorites, info, uploadProfileDoc, refreshInfo, pushEnabled, setPushEnabled, clearAll, account, signOut } = p;
  const a = authText(locale);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [err, setErr] = useState<"name" | "phone" | null>(null);
  const [uploading, setUploading] = useState<"LICENSE" | "PASSPORT" | null>(null);
  const [docError, setDocError] = useState<string | null>(null);
  const [tab, setTab] = useState<"active" | "history">("active");

  useEffect(() => { setName(profile.name); setPhone(profile.phone); }, [profile]);
  useFocusEffect(useCallback(() => { if (ready) refreshInfo(); }, [ready, refreshInfo]));

  const hasProfile = profile.name.length > 0 && profile.phone.length === 9;
  // Akkauntsiz va profilsiz: avval akkauntga kirish taklif qilinadi (bron uchun shart emas)
  const showForm = editing;
  const showLogin = ready && !account;
  const activeCount = bookings.filter(isActive).length;
  const favCars = favorites.map((slug) => cars.find((x) => x.slug === slug)).filter((x): x is NonNullable<typeof x> => !!x);
  const docStatus: CustomerStatus = info?.status ?? "NONE";
  const hasDoc = (k: "LICENSE" | "PASSPORT") => !!info?.documents.some((x) => x.kind === k);

  const save = () => {
    if (name.trim().length < 2) return setErr("name");
    if (phone.length !== 9) return setErr("phone");
    setErr(null);
    saveProfile({ name, phone });
    setEditing(false);
  };

  const changeAvatar = () =>
    askSource(d.account.changePhoto, d, async (from) => {
      const uri = await pickPhoto(from, d, "avatar").catch(() => null);
      if (uri) setAvatar(uri);
    });

  const uploadDoc = (kind: "LICENSE" | "PASSPORT") => {
    if (!hasProfile) return setDocError(d.account.docsNeedProfile);
    askSource(kind === "LICENSE" ? d.form.docLicense : d.form.docPassport, d, async (from) => {
      const uri = await pickPhoto(from, d, "doc");
      if (!uri) return;
      setDocError(null);
      setUploading(kind);
      const err = await uploadProfileDoc(kind, uri);
      setUploading(null);
      if (err) setDocError(`${d.account.docUploadFailed} (${err})`);
    });
  };

  const ask = (title: string, text: string, ok: string, run: () => void) => {
    if (Platform.OS === "web") return run();
    Alert.alert(title, text, [{ text: d.profile.cancel, style: "cancel" }, { text: ok, style: "destructive", onPress: run }]);
  };
  // Akkauntda: faqat shu telefondan chiqadi. Mehmon: telefondagi va serverdagi profil o'chadi (avvalgidek).
  const logout = () =>
    account
      ? ask(a.signedOutTitle, a.signedOutText, d.account.logout, () => void signOut())
      : ask(d.account.logoutTitle, d.account.logoutText, d.account.logout, () => void clearAll());
  const deleteAccount = () => ask(a.deleteTitle, a.deleteText, a.delete, () => void clearAll());

  const soon = <Text style={s.soon}>{d.account.soon}</Text>;
  const initials = profile.name.trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const st = DOC_STATUS_STYLE[docStatus];

  const active = bookings.filter(isActive).sort((x, y) => +new Date(x.start) - +new Date(y.start));
  const history = bookings.filter((x) => !isActive(x));
  const shown = (tab === "active" ? active : history).slice(0, 3);
  const langs: [Locale, string][] = [["uz", "O'zbekcha"], ["ru", "Русский"], ["en", "English"]];
  const web = (path: string) => Linking.openURL(`${site.website}/${apiLocale(locale)}/${path}`).catch(() => {});

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <PageHeader title={d.profile.title} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, gap: 32, paddingBottom: TAB_BAR_SPACE }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 16 }}>
          {/* Akkauntga kirish taklifi */}
          {showLogin ? (
            <FadeIn style={s.headCard}>
              <View style={{ flexDirection: "row", gap: 16, alignItems: "center" }}>
                <View style={s.avatar}><Icon name="person" size={26} /></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.name}>{a.cardTitle}</Text>
                  <Text style={{ fontFamily: f.body, fontSize: 12, color: c.onVariant }}>{a.cardText}</Text>
                </View>
              </View>
              <GoldButton label={a.cardBtn} icon="login" height={48} onPress={() => router.push("/login")} />
            </FadeIn>
          ) : null}

          {/* Profil kartasi / tahrirlash */}
          {hasProfile || showForm ? <FadeIn style={s.headCard}>
            {showForm ? (
              <View style={{ gap: 12 }}>
                <Text style={s.name}>{d.profile.title}</Text>
                <Text style={{ fontFamily: f.body, fontSize: 12, color: c.onVariant }}>{d.profile.hint}</Text>
                <TextInput value={name} onChangeText={(v) => { setName(v); if (err === "name") setErr(null); }} placeholder={d.form.namePh} placeholderTextColor={c.onVariant} style={[s.input, s.text, err === "name" && s.inputErr]} autoComplete="name" textContentType="name" maxLength={80} />
                {err === "name" ? <Text style={s.err}>{d.profile.errName}</Text> : null}
                <View style={[s.input, { flexDirection: "row", alignItems: "center", gap: 10 }, err === "phone" && s.inputErr, !!account && { opacity: 0.6 }]}>
                  <Text style={{ fontFamily: f.bodyMed, fontSize: 14, color: c.onSurface }}>+998</Text>
                  <TextInput
                    editable={!account}
                    value={formatPhoneLocal(phone)}
                    onChangeText={(v) => { setPhone(v.replace(/\D/g, "").replace(/^998(?=\d{9})/, "").slice(0, 9)); if (err === "phone") setErr(null); }}
                    placeholder="90 123 45 67" placeholderTextColor={c.onVariant} keyboardType="phone-pad" style={[s.text, { flex: 1, height: "100%" }]} autoComplete="tel" textContentType="telephoneNumber"
                  />
                </View>
                {err === "phone" ? <Text style={s.err}>{d.profile.errPhone}</Text> : null}
                {account ? <Text style={{ fontFamily: f.body, fontSize: 11, color: c.onVariant }}>{a.phoneLocked}</Text> : null}
                <View style={{ flexDirection: "row", gap: 10 }}>
                  {editing && hasProfile ? <DarkButton label={d.profile.cancel} height={48} onPress={() => { setEditing(false); setErr(null); setName(profile.name); setPhone(profile.phone); }} style={{ flex: 1 }} /> : null}
                  <GoldButton label={d.profile.save} icon="check" height={48} onPress={save} style={{ flex: 1 }} />
                </View>
              </View>
            ) : (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
                <Pressable onPress={changeAvatar} accessibilityLabel={d.account.changePhoto} style={s.avatar}>
                  {avatar ? <Image source={{ uri: avatar }} style={[StyleSheet.absoluteFill, { borderRadius: 32 }]} contentFit="cover" /> : <Text style={s.avatarText}>{initials || "BR"}</Text>}
                </Pressable>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Pressable onPress={() => setEditing(true)} style={{ flexDirection: "row", alignItems: "center", gap: 6 }} hitSlop={6}>
                    <Text style={s.name} numberOfLines={1}>{profile.name || d.profile.guest}</Text>
                    <Icon name="edit" size={13} color={c.onVariant} />
                  </Pressable>
                  <Text style={{ fontFamily: f.body, fontSize: 12, color: c.onVariant, fontVariant: ["tabular-nums"] }}>+998 {formatPhoneLocal(profile.phone)}</Text>
                  {account || docStatus === "VERIFIED" ? (
                    <Text style={s.badge}>{docStatus === "VERIFIED" ? d.form.docsVerified : a.verified}</Text>
                  ) : null}
                </View>
                <Pressable onPress={() => router.navigate("/bookings")} style={{ alignItems: "flex-end" }}>
                  <Text style={{ fontFamily: f.display, fontSize: 20, color: c.onSurface, fontVariant: ["tabular-nums"] }}>{bookings.length}</Text>
                  <Text style={{ fontFamily: f.body, fontSize: 11, color: c.onVariant }}>{d.tabs.bookings}</Text>
                </Pressable>
              </View>
            )}
          </FadeIn> : null}
        </View>

        {/* Mening bronlarim */}
        <View style={{ gap: 12 }}>
          <Text style={t.section}>{d.profile.myBookings}</Text>
          <BookingTabs tab={tab} setTab={setTab} active={active.length} history={history.length} d={d} />
          {shown.length ? (
            shown.map((b) => (tab === "active" ? <ActiveBookingCard key={b.code} b={b} d={d} /> : <BookingRow key={b.code} b={b} d={d} />))
          ) : (
            <View style={s.empty}>
              <Text style={{ fontFamily: f.body, fontSize: 14, color: c.onVariant, textAlign: "center" }}>{tab === "active" ? d.bookingsTab.noActive : d.bookingsTab.noHistory}</Text>
              <Pressable onPress={() => router.navigate("/cars")} style={s.smallGold}>
                <Text style={{ fontFamily: f.display, fontSize: 14, color: c.onPrimary }}>{d.profile.pickCar}</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Mening hujjatlarim */}
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={t.section}>{d.account.docsTitle}</Text>
            <Text style={[s.badge, { marginTop: 0, color: st.color, backgroundColor: st.bg }]}>{d.account.docStatus[docStatus]}</Text>
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {(["LICENSE", "PASSPORT"] as const).map((k) => {
              const done = hasDoc(k);
              return (
                <Pressable key={k} onPress={() => uploading === null && uploadDoc(k)} style={({ pressed }) => [s.docBox, done && { borderStyle: "solid", borderColor: c.goldBorder }, pressed && { backgroundColor: c.container }]}>
                  <View style={s.rowIcon}>{uploading === k ? <ActivityIndicator color={c.primary} /> : <Icon name={done ? "check-circle" : "upload-file"} size={18} color={done ? c.green : c.primary} />}</View>
                  <Text style={{ fontFamily: f.bodyMed, fontSize: 14, color: c.onSurface }}>{k === "LICENSE" ? d.form.docLicense : d.form.docPassport}</Text>
                  <Text style={{ fontFamily: f.body, fontSize: 11, color: c.onVariant }}>{uploading === k ? d.form.docUploading : done ? d.form.docChange : d.account.docAdd}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={{ fontFamily: f.body, fontSize: 12, color: c.onVariant }}>{docStatus === "REJECTED" && info?.adminNote ? info.adminNote : d.account.docsHint}</Text>
          {docError ? <Text style={s.err}>{docError}</Text> : null}
        </View>

        {/* Sevimli mashinalar */}
        <View style={{ gap: 12 }}>
          <Text style={t.section}>{d.account.favorites}</Text>
          {favCars.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 20 }}>
              {favCars.map((car) => (
                <PressScale key={car.slug} onPress={() => router.push(`/car/${car.slug}`)} style={s.fav}>
                  <Image source={carImage(car.images[0])} style={{ width: "100%", aspectRatio: 4 / 3 }} contentFit="cover" transition={200} />
                  <View style={{ padding: 12, gap: 4 }}>
                    <Text style={{ fontFamily: f.display, fontSize: 14, color: c.onSurface }} numberOfLines={1}>{car.brand} {car.model}</Text>
                    <PriceLine value={car.pricePerDay} d={d} size={13} />
                  </View>
                </PressScale>
              ))}
            </ScrollView>
          ) : (
            <View style={[s.empty, { paddingVertical: 24 }]}>
              <Icon name="favorite-border" size={20} color={c.onVariant} />
              <Text style={{ fontFamily: f.body, fontSize: 13, color: c.onVariant, textAlign: "center" }}>{d.account.noFavorites}</Text>
            </View>
          )}
        </View>

        {/* Til */}
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Icon name="language" size={15} color={c.onVariant} />
            <Text style={t.section}>{d.account.language}</Text>
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {langs.map(([l, label]) => {
              const on = locale === l;
              return (
                <Pressable key={l} onPress={() => setLocale(l)} style={[s.lang, on && s.langOn]}>
                  <Text style={{ fontFamily: f.bodyMed, fontSize: 12, color: on ? c.onSurface : c.onVariant, flexShrink: 1 }} numberOfLines={1}>{label}</Text>
                  <Text style={[s.langCode, on ? { backgroundColor: c.primary, color: c.onPrimary } : { backgroundColor: c.container, color: c.onVariant }]}>{l.toUpperCase()}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Sozlamalar */}
        <View style={{ gap: 12 }}>
          <Text style={t.section}>{d.account.settings}</Text>
          <View style={s.menu}>
            <Row first icon="notifications-active" title={d.account.push} sub={d.account.pushSub} right={<Switch value={pushEnabled} onValueChange={setPushEnabled} trackColor={{ false: c.highest, true: c.primary }} thumbColor="#FFFFFF" />} />
            <Row icon="credit-card" title={d.account.cards} sub={d.account.cardsSub} right={soon} />
            <Row icon="redeem" title={d.account.bonus} right={soon} />
            <Row icon="description" title={d.account.terms} onPress={() => web("terms")} />
            <Row icon="support-agent" title={d.account.support} sub={d.account.supportSub} onPress={() => router.push("/support")} />
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {([
              ["call", d.common.call, site.phoneHref],
              ["send", "Telegram", telegramHref],
              ["chat", "WhatsApp", whatsappHref],
            ] as [IconName, string, string][]).map(([icon, label, href]) => (
              <PressScale key={label} onPress={() => Linking.openURL(href).catch(() => {})} style={s.helpBtn} flex>
                <Icon name={icon} size={18} />
                <Text style={{ fontFamily: f.bodyMed, fontSize: 12, color: c.onSurface }} numberOfLines={1}>{label}</Text>
              </PressScale>
            ))}
          </View>
          {hasProfile || bookings.length || favorites.length || account ? (
            <Pressable onPress={logout} style={({ pressed }) => [s.logout, pressed && { backgroundColor: c.low }]}>
              <Icon name="logout" size={17} color={c.error} />
              <Text style={{ fontFamily: f.bodyMed, fontSize: 14, color: c.error }}>{d.account.logout}</Text>
            </Pressable>
          ) : null}
          {account ? (
            <Pressable onPress={deleteAccount} style={{ alignSelf: "center", padding: 8 }}>
              <Text style={{ fontFamily: f.body, fontSize: 12, color: c.onVariant, textDecorationLine: "underline" }}>{a.deleteAccount}</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  headCard: { backgroundColor: c.low, borderRadius: 24, padding: 16, gap: 16, borderWidth: 1, borderColor: c.hairline, ...shadowSoft },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: c.container, borderWidth: 2, borderColor: c.primary, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: f.display, fontSize: 20, color: c.primary },
  name: { fontFamily: f.display, fontSize: 16, color: c.onSurface, flexShrink: 1 },
  badge: { alignSelf: "flex-start", marginTop: 8, fontFamily: f.bodyMed, fontSize: 11, color: c.primary, backgroundColor: "rgba(212,175,55,0.15)", paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999, overflow: "hidden" },
  input: { height: 52, backgroundColor: c.surface, borderRadius: 16, paddingHorizontal: 16, borderWidth: 1, borderColor: c.hairline },
  inputErr: { borderColor: c.error },
  text: { fontFamily: f.body, fontSize: 14, color: c.onSurface, ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null) },
  err: { fontFamily: f.body, fontSize: 12, color: c.error },
  empty: { alignItems: "center", gap: 16, borderRadius: 24, borderWidth: 1, borderStyle: "dashed", borderColor: "rgba(255,255,255,0.14)", paddingVertical: 40, paddingHorizontal: 24 },
  smallGold: { height: 44, paddingHorizontal: 20, borderRadius: 12, backgroundColor: c.primary, alignItems: "center", justifyContent: "center" },
  docBox: { flex: 1, borderRadius: 16, backgroundColor: c.low, borderWidth: 1, borderStyle: "dashed", borderColor: "rgba(255,255,255,0.14)", padding: 16, gap: 6 },
  fav: { width: 168, backgroundColor: c.low, borderRadius: 20, overflow: "hidden", borderWidth: 1, borderColor: c.hairline },
  lang: { flex: 1, height: 56, borderRadius: 16, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.low, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 10, gap: 4 },
  langOn: { borderColor: c.primary, backgroundColor: "rgba(212,175,55,0.10)" },
  langCode: { flexShrink: 0, fontFamily: f.display, fontSize: 10, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: "hidden" },
  menu: { backgroundColor: c.low, borderRadius: 24, overflow: "hidden", borderWidth: 1, borderColor: c.hairline },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  rowLine: { borderTopWidth: 1, borderTopColor: c.hairline },
  rowIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: c.container, alignItems: "center", justifyContent: "center" },
  soon: { fontFamily: f.bodyMed, fontSize: 10, color: c.primary, backgroundColor: c.goldTint, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: "hidden" },
  helpBtn: { flex: 1, height: 56, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 16, backgroundColor: c.low, borderWidth: 1, borderColor: c.hairline },
  logout: { height: 56, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 16, borderWidth: 1, borderColor: c.hairline },
});

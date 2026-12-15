import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { isActive } from "../../components/BookingCards";
import { PriceLine } from "../../components/CarCards";
import { askSource, pickPhoto } from "../../components/DocsPicker";
import { PageHeader } from "../../components/Header";
import { TAB_BAR_SPACE } from "../../components/TabBar";
import { DarkButton, FadeIn, GoldButton, Icon, PressScale, tap, type IconName } from "../../components/ui";
import type { CustomerStatus } from "../../lib/api";
import { authText } from "../../lib/authText";
import { formatPhoneLocal } from "../../lib/format";
import { apiLocale, type Locale } from "../../lib/i18n";
import { carImage } from "../../lib/images";
import { useProfile } from "../../lib/profile";
import { site, telegramHref, whatsappHref } from "../../lib/site";
import { useStore } from "../../lib/store";
import { c, currentScheme, f, shadowSoft, t, themed, type ThemeMode } from "../../lib/theme";
import { useThemeMode } from "../../lib/themeMode";

const DOC_STATUS_STYLE: Record<CustomerStatus, { color: string; bg: string; icon: IconName }> = themed(() => ({
  NONE: { color: c.onVariant, bg: c.container, icon: "upload-file" },
  PENDING: { color: c.amberText, bg: c.amberSoft, icon: "hourglass-top" },
  VERIFIED: { color: c.greenText, bg: c.greenSoft, icon: "verified" },
  REJECTED: { color: c.error, bg: c.errorSoft, icon: "error-outline" },
}));

/** Figma: sozlamalar ro'yxatidagi qator (ikonka kvadratda, o'ngda strelka) */
function Row({ icon, title, sub, right, onPress, danger, first }: { icon: IconName; title: string; sub?: string; right?: ReactNode; onPress?: () => void; danger?: boolean; first?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [s.row, !first && s.rowLine, pressed && { backgroundColor: c.container }]}>
      <View style={s.rowIcon}><Icon name={icon} size={17} color={danger ? c.error : c.onSurface} /></View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontFamily: f.bodySemi, fontSize: 14, color: danger ? c.error : c.onSurface }} numberOfLines={1}>{title}</Text>
        {sub ? <Text style={{ fontFamily: f.body, fontSize: 11, color: c.onVariant }} numberOfLines={1}>{sub}</Text> : null}
      </View>
      {right ?? (onPress ? <Icon name="chevron-right" size={18} color={c.onVariant} /> : null)}
    </Pressable>
  );
}

export default function ProfileScreen() {
  const { t: d, locale, setLocale, cars } = useStore();
  const { mode, scheme, setMode } = useThemeMode();
  const p = useProfile();
  const { ready, profile, saveProfile, bookings, avatar, setAvatar, favorites, info, uploadProfileDoc, refreshInfo, pushEnabled, setPushEnabled, clearAll, account, signOut } = p;
  const a = authText(locale);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [err, setErr] = useState<"name" | "phone" | null>(null);
  const [uploading, setUploading] = useState<"LICENSE" | "PASSPORT" | null>(null);
  const [docError, setDocError] = useState<string | null>(null);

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

  const langs: [Locale, string][] = [["uz", "O'zbekcha"], ["ru", "Русский"], ["en", "English"]];
  const web = (path: string) => Linking.openURL(`${site.website}/${apiLocale(locale)}/${path}`).catch(() => {});

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <PageHeader title={d.profile.title} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, gap: 24, paddingBottom: TAB_BAR_SPACE }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 16 }}>
          {/* Akkauntga kirish taklifi */}
          {showLogin ? (
            <FadeIn style={s.headCard}>
              <View style={{ flexDirection: "row", gap: 16, alignItems: "center" }}>
                <View style={[s.avatar, { backgroundColor: c.container }]}><Icon name="person" size={26} /></View>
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
                  <Text style={[s.name, { fontSize: 19 }]} numberOfLines={1}>{profile.name || d.profile.guest}</Text>
                  <Text style={{ fontFamily: f.body, fontSize: 12, color: c.onVariant, fontVariant: ["tabular-nums"] }}>+998 {formatPhoneLocal(profile.phone)}</Text>
                  {account || docStatus === "VERIFIED" ? (
                    <Text style={s.badge}>{docStatus === "VERIFIED" ? d.form.docsVerified : a.verified}</Text>
                  ) : null}
                </View>
                <Pressable onPress={() => setEditing(true)} style={s.editBtn} hitSlop={6} accessibilityLabel={d.profile.title}>
                  <Icon name="edit" size={17} />
                </Pressable>
              </View>
            )}
          </FadeIn> : null}
        </View>

        {/* Bronlar va sevimlilar soni */}
        {hasProfile || account ? (
          <View style={{ flexDirection: "row", gap: 10, marginTop: -8 }}>
            {([[bookings.length, d.tabs.bookings, () => router.navigate("/bookings")], [favorites.length, d.account.favorites.split(" ")[0], undefined]] as const).map(([n, label, go]) => (
              <Pressable key={label} onPress={go} disabled={!go} style={s.stat}>
                <Text style={{ fontFamily: f.display, fontSize: 28, letterSpacing: -0.6, color: c.onSurface, fontVariant: ["tabular-nums"] }}>{n}</Text>
                <Text style={{ fontFamily: f.body, fontSize: 13, color: c.onVariant }} numberOfLines={1}>{label}{activeCount && go ? ` · ${activeCount} ${d.account.activeCount}` : ""}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {/* Mening hujjatlarim */}
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={t.section}>{d.account.docsTitle}</Text>
            <Text style={[s.badge, { marginTop: 0, color: st.color, backgroundColor: st.bg }]}>{d.account.docStatus[docStatus]}</Text>
          </View>
          <View style={s.menu}>
            {(["LICENSE", "PASSPORT"] as const).map((k, i) => {
              const done = hasDoc(k);
              return (
                <Pressable key={k} onPress={() => uploading === null && uploadDoc(k)} style={({ pressed }) => [s.docRow, pressed && { backgroundColor: c.high }, i > 0 && { marginTop: 8 }]}>
                  <View style={s.docIcon}>{uploading === k ? <ActivityIndicator color={c.primary} /> : <Icon name={done ? "check-circle" : "description"} size={18} color={done ? c.greenText : c.onSurface} />}</View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ fontFamily: f.bodySemi, fontSize: 14, color: c.onSurface }} numberOfLines={1}>{k === "LICENSE" ? d.form.docLicense : d.form.docPassport}</Text>
                    <Text style={{ fontFamily: f.bodyMed, fontSize: 12, color: done ? c.greenText : c.onVariant }}>{uploading === k ? d.form.docUploading : done ? d.account.docUploaded : d.account.docStatus.NONE}</Text>
                  </View>
                  <Icon name="chevron-right" size={18} color={c.onVariant} />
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
                  <Text style={[s.langCode, on ? { backgroundColor: c.lime, color: c.onLime } : { backgroundColor: c.container, color: c.onVariant }]}>{l.toUpperCase()}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Ko'rinish: kunduzgi / tungi */}
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Icon name={scheme === "dark" ? "dark-mode" : "light-mode"} size={15} color={c.onVariant} />
            <Text style={t.section}>{d.account.theme}</Text>
          </View>
          <View style={s.segment}>
            {([
              ["system", "brightness-auto", d.account.themeAuto],
              ["light", "light-mode", d.account.themeLight],
              ["dark", "dark-mode", d.account.themeDark],
            ] as [ThemeMode, IconName, string][]).map(([m, icon, label]) => {
              const on = mode === m;
              return (
                <Pressable key={m} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { if (!on) { tap(); setMode(m); } }} style={[s.segItem, on && s.segOn]}>
                  <Icon name={icon} size={16} color={on ? c.onLime : c.onVariant} />
                  <Text style={{ fontFamily: on ? f.display : f.bodyMed, fontSize: 13, color: on ? c.onLime : c.onVariant }} numberOfLines={1}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Sozlamalar */}
        <View style={{ gap: 12 }}>
          <Text style={t.section}>{d.account.settings}</Text>
          <View style={s.menu}>
            <Row first icon="notifications-active" title={d.account.push} sub={d.account.pushSub} right={<Switch value={pushEnabled} onValueChange={setPushEnabled} trackColor={{ false: c.highest, true: c.switchOn }} thumbColor={currentScheme() === "dark" ? c.onPrimary : "#FFFFFF"} {...({ activeThumbColor: currentScheme() === "dark" ? c.onPrimary : "#FFFFFF", activeTrackColor: c.switchOn } as object)} />} />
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

const s = themed(() => StyleSheet.create({
  segment: { flexDirection: "row", gap: 4, padding: 4, borderRadius: 999, backgroundColor: c.low, borderWidth: 1, borderColor: c.hairline, ...shadowSoft },
  segItem: { flex: 1, height: 42, borderRadius: 999, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  segOn: { backgroundColor: c.lime },
  headCard: { backgroundColor: c.low, borderRadius: 24, padding: 16, gap: 16, borderWidth: 1, borderColor: c.hairline, ...shadowSoft },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: c.lime, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: f.display, fontSize: 24, color: c.onLime },
  editBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.container, alignItems: "center", justifyContent: "center", alignSelf: "flex-start" },
  name: { fontFamily: f.display, fontSize: 16, color: c.onSurface, flexShrink: 1 },
  badge: { alignSelf: "flex-start", marginTop: 8, fontFamily: f.bodySemi, fontSize: 11, color: c.greenText, backgroundColor: c.greenSoft, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, overflow: "hidden" },
  stat: { flex: 1, backgroundColor: c.low, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 14, borderWidth: 1, borderColor: c.hairline, ...shadowSoft },
  input: { height: 52, backgroundColor: c.container, borderRadius: 16, paddingHorizontal: 16, borderWidth: 1, borderColor: "transparent" },
  inputErr: { borderColor: c.error },
  text: { fontFamily: f.body, fontSize: 14, color: c.onSurface, ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null) },
  err: { fontFamily: f.body, fontSize: 12, color: c.error },
  empty: { alignItems: "center", gap: 12, borderRadius: 24, backgroundColor: c.low, borderWidth: 1, borderColor: c.hairline, paddingVertical: 28, paddingHorizontal: 24 },
  docRow: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, backgroundColor: c.container, padding: 12 },
  docIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: c.low, alignItems: "center", justifyContent: "center" },
  fav: { width: 160, backgroundColor: c.low, borderRadius: 20, overflow: "hidden", borderWidth: 1, borderColor: c.hairline },
  lang: { flex: 1, height: 56, borderRadius: 16, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.low, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 10, gap: 4 },
  langOn: { borderColor: c.ink, borderWidth: 1.5 },
  langCode: { flexShrink: 0, fontFamily: f.display, fontSize: 10, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: "hidden" },
  menu: { backgroundColor: c.low, borderRadius: 24, overflow: "hidden", padding: 8, borderWidth: 1, borderColor: c.hairline, ...shadowSoft },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 8, paddingVertical: 12 },
  rowLine: { borderTopWidth: 1, borderTopColor: c.hairline },
  rowIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: c.container, alignItems: "center", justifyContent: "center" },
  soon: { fontFamily: f.bodySemi, fontSize: 10, color: c.onSurface, backgroundColor: c.container, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: "hidden" },
  helpBtn: { flex: 1, height: 52, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 999, backgroundColor: c.low, borderWidth: 1, borderColor: c.hairline },
  logout: { height: 52, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 999, backgroundColor: c.errorSoft },
}));

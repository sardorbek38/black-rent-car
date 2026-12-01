import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { isActive } from "../../components/BookingCards";
import { PriceLine } from "../../components/CarCards";
import { askSource, pickPhoto } from "../../components/DocsPicker";
import { BrandHeader } from "../../components/Header";
import { TAB_BAR_SPACE } from "../../components/TabBar";
import { DarkButton, FadeIn, GoldButton, Icon, PressScale, SectionTitle, type IconName } from "../../components/ui";
import type { CustomerStatus } from "../../lib/api";
import { authText } from "../../lib/authText";
import { formatPhoneLocal } from "../../lib/format";
import type { Locale } from "../../lib/i18n";
import { carImage } from "../../lib/images";
import { useProfile } from "../../lib/profile";
import { site, telegramHref, whatsappHref } from "../../lib/site";
import { useStore } from "../../lib/store";
import { c, f, t } from "../../lib/theme";

const DOC_STATUS_STYLE: Record<CustomerStatus, { color: string; bg: string; icon: IconName }> = {
  NONE: { color: c.outline, bg: c.high, icon: "upload-file" },
  PENDING: { color: c.secondary, bg: "rgba(91,67,5,0.6)", icon: "hourglass-top" },
  VERIFIED: { color: c.green, bg: "rgba(52,211,153,0.14)", icon: "verified" },
  REJECTED: { color: c.error, bg: "rgba(255,180,171,0.1)", icon: "error-outline" },
};

/** Profil ichidagi bosiladigan qator (menyu elementi) */
function Row({ icon, title, sub, right, onPress, danger }: { icon: IconName; title: string; sub?: string; right?: ReactNode; onPress?: () => void; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [s.row, pressed && { backgroundColor: c.high }]}>
      <View style={[s.rowIcon, danger && { backgroundColor: "rgba(255,180,171,0.1)" }]}><Icon name={icon} size={20} color={danger ? c.error : c.primary} /></View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[t.labelLg, danger && { color: c.error }]} numberOfLines={1}>{title}</Text>
        {sub ? <Text style={[t.bodySm, { fontSize: 12 }]} numberOfLines={1}>{sub}</Text> : null}
      </View>
      {right ?? (onPress ? <Icon name="chevron-right" size={22} color={c.outline} /> : null)}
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
      const uri = await pickPhoto(from, d, "doc").catch(() => null);
      if (!uri) return;
      setDocError(null);
      setUploading(kind);
      const ok = await uploadProfileDoc(kind, uri);
      setUploading(null);
      if (!ok) setDocError(d.account.docUploadFailed);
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

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <BrandHeader />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: TAB_BAR_SPACE }} keyboardShouldPersistTaps="handled">
        {/* Akkauntga kirish taklifi */}
        {showLogin ? (
          <FadeIn style={s.loginCard}>
            <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
              <View style={s.loginIcon}><Icon name="account-circle" size={28} /></View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[t.headlineSm, { fontFamily: f.display }]}>{a.cardTitle}</Text>
                <Text style={[t.bodySm, { fontSize: 12 }]}>{a.cardText}</Text>
              </View>
            </View>
            <GoldButton label={a.cardBtn} icon="login" onPress={() => router.push("/login")} />
          </FadeIn>
        ) : null}

        {/* Shaxsiy ma'lumotlar */}
        {hasProfile || showForm ? <FadeIn style={s.headCard}>
          {showForm ? (
            <View style={{ gap: 12 }}>
              <Text style={[t.headlineSm, { fontFamily: f.display }]}>{d.profile.title}</Text>
              <Text style={t.bodySm}>{d.profile.hint}</Text>
              <View style={[s.input, err === "name" && s.inputErr]}>
                <Icon name="person" size={20} color={c.outline} />
                <TextInput value={name} onChangeText={(v) => { setName(v); if (err === "name") setErr(null); }} placeholder={d.form.namePh} placeholderTextColor={c.outline} style={s.text} autoComplete="name" textContentType="name" maxLength={80} />
              </View>
              {err === "name" ? <Text style={s.err}>{d.profile.errName}</Text> : null}
              <View style={[s.input, err === "phone" && s.inputErr, !!account && { opacity: 0.6 }]}>
                <Text style={[t.labelMd, { fontFamily: f.display, color: c.primary }]}>+998</Text>
                <TextInput
                  editable={!account}
                  value={formatPhoneLocal(phone)}
                  onChangeText={(v) => { setPhone(v.replace(/\D/g, "").replace(/^998(?=\d{9})/, "").slice(0, 9)); if (err === "phone") setErr(null); }}
                  placeholder="90 123 45 67" placeholderTextColor={c.outline} keyboardType="phone-pad" style={s.text} autoComplete="tel" textContentType="telephoneNumber"
                />
              </View>
              {err === "phone" ? <Text style={s.err}>{d.profile.errPhone}</Text> : null}
              {account ? <Text style={[t.labelSm, { color: c.outline, letterSpacing: 0.2 }]}>{a.phoneLocked}</Text> : null}
              <View style={{ flexDirection: "row", gap: 10 }}>
                {editing && hasProfile ? <DarkButton label={d.profile.cancel} onPress={() => { setEditing(false); setErr(null); setName(profile.name); setPhone(profile.phone); }} style={{ flex: 1 }} /> : null}
                <GoldButton label={d.profile.save} icon="check" onPress={save} style={{ flex: 1 }} />
              </View>
            </View>
          ) : (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              <Pressable onPress={changeAvatar} accessibilityLabel={d.account.changePhoto} style={s.avatar}>
                {avatar ? <Image source={{ uri: avatar }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Text style={s.avatarText}>{initials || "BR"}</Text>}
                <View style={s.camBadge}><Icon name="photo-camera" size={12} color={c.onPrimary} /></View>
              </Pressable>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[t.headlineSm, { fontFamily: f.display }]} numberOfLines={1}>{profile.name || d.profile.guest}</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <Text style={t.bodySm}>+998 {formatPhoneLocal(profile.phone)}</Text>
                  {account ? <Icon name="verified-user" size={14} color={c.green} /> : null}
                </View>
                {docStatus === "VERIFIED" ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 }}>
                    <Icon name="verified" size={14} color={c.green} />
                    <Text style={[t.labelSm, { color: c.green }]}>{d.form.docsVerified}</Text>
                  </View>
                ) : null}
              </View>
              <Pressable accessibilityLabel={d.profile.edit} onPress={() => setEditing(true)} style={s.iconBtn} hitSlop={6}>
                <Icon name="edit" size={18} />
              </Pressable>
            </View>
          )}
        </FadeIn> : null}

        {/* Tezkor ko'rsatkichlar */}
        <FadeIn delay={60} style={{ flexDirection: "row", gap: 10 }}>
          <PressScale onPress={() => router.navigate("/bookings")} style={s.stat} flex>
            <Icon name="event-note" size={22} />
            <Text style={s.statNum}>{bookings.length}</Text>
            <Text style={[t.labelSm, { color: c.onVariant }]} numberOfLines={1}>{d.tabs.bookings}{activeCount ? ` · ${activeCount} ${d.account.activeCount}` : ""}</Text>
          </PressScale>
          <PressScale onPress={() => router.navigate("/cars")} style={s.stat} flex>
            <Icon name="favorite" size={22} color="#FF6B6B" />
            <Text style={s.statNum}>{favCars.length}</Text>
            <Text style={[t.labelSm, { color: c.onVariant }]} numberOfLines={1}>{d.account.favorites}</Text>
          </PressScale>
        </FadeIn>

        {/* Mening hujjatlarim */}
        <FadeIn delay={120} style={s.card}>
          <SectionTitle
            title={d.account.docsTitle}
            right={
              <View style={[s.pill, { backgroundColor: st.bg }]}>
                <Icon name={st.icon} size={13} color={st.color} />
                <Text style={[t.labelSm, { color: st.color }]}>{d.account.docStatus[docStatus]}</Text>
              </View>
            }
          />
          <Text style={[t.bodySm, { fontSize: 12 }]}>{docStatus === "REJECTED" && info?.adminNote ? info.adminNote : d.account.docsHint}</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {(["LICENSE", "PASSPORT"] as const).map((k) => {
              const done = hasDoc(k);
              return (
                <Pressable key={k} onPress={() => uploading === null && uploadDoc(k)} style={({ pressed }) => [s.docBox, done && { borderColor: c.goldBorder, borderStyle: "solid" }, pressed && { backgroundColor: c.high }]}>
                  {uploading === k ? <ActivityIndicator color={c.primary} /> : <Icon name={done ? "check-circle" : "badge"} size={24} color={done ? c.green : c.primary} />}
                  <Text style={[t.labelLg, { fontFamily: f.displaySemi }]}>{k === "LICENSE" ? d.form.docLicense : d.form.docPassport}</Text>
                  <Text style={[t.labelSm, { color: c.onVariant }]}>{uploading === k ? d.form.docUploading : done ? d.form.docChange : d.account.docAdd}</Text>
                </Pressable>
              );
            })}
          </View>
          {docError ? <Text style={s.err}>{docError}</Text> : null}
          <View style={{ flexDirection: "row", gap: 6, alignItems: "flex-start" }}>
            <Icon name="lock-outline" size={14} color={c.outline} />
            <Text style={[t.labelSm, { color: c.outline, flex: 1 }]}>{d.form.docPrivacy}</Text>
          </View>
        </FadeIn>

        {/* Sevimli mashinalar */}
        <FadeIn delay={170} style={s.card}>
          <SectionTitle title={d.account.favorites} />
          {favCars.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {favCars.map((car) => (
                <PressScale key={car.slug} onPress={() => router.push(`/car/${car.slug}`)} style={s.fav}>
                  <Image source={carImage(car.images[0])} style={{ width: "100%", height: 84, borderRadius: 10 }} contentFit="cover" transition={200} />
                  <Text style={[t.labelLg, { marginTop: 8 }]} numberOfLines={1}>{car.brand} {car.model}</Text>
                  <PriceLine value={car.pricePerDay} d={d} size={13} />
                </PressScale>
              ))}
            </ScrollView>
          ) : (
            <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
              <Icon name="favorite-border" size={22} color={c.outline} />
              <Text style={[t.bodySm, { flex: 1, fontSize: 12 }]}>{d.account.noFavorites}</Text>
            </View>
          )}
        </FadeIn>

        {/* Menyu */}
        <FadeIn delay={220} style={s.menu}>
          <Row icon="redeem" title={d.account.bonus} right={soon} />
          <Row icon="credit-card" title={d.account.cards} sub={d.account.cardsSub} right={soon} />
          <Row icon="support-agent" title={d.account.support} sub={d.account.supportSub} onPress={() => router.push("/support")} />
        </FadeIn>

        {/* Tezkor aloqa */}
        <FadeIn delay={260} style={{ flexDirection: "row", gap: 8 }}>
          {([
            ["call", d.common.call, site.phoneHref],
            ["send", "Telegram", telegramHref],
            ["chat", "WhatsApp", whatsappHref],
          ] as [IconName, string, string][]).map(([icon, label, href]) => (
            <PressScale key={label} onPress={() => Linking.openURL(href).catch(() => {})} style={s.helpBtn} flex>
              <Icon name={icon} size={20} />
              <Text style={[t.labelMd, { fontSize: 11 }]} numberOfLines={1}>{label}</Text>
            </PressScale>
          ))}
        </FadeIn>

        {/* Sozlamalar */}
        <FadeIn delay={300} style={s.card}>
          <SectionTitle title={d.account.settings} />
          <View style={{ gap: 8 }}>
            <Text style={[t.labelMd, { color: c.onVariant, textTransform: "uppercase" }]}>{d.account.language}</Text>
            <View style={s.segment}>
              {(["uz", "ru", "en"] as Locale[]).map((l) => (
                <Pressable key={l} onPress={() => setLocale(l)} style={[s.segItem, locale === l && s.segOn]}>
                  <Text style={[t.labelLg, { fontFamily: f.display, color: locale === l ? c.onPrimary : c.onVariant }]}>{l.toUpperCase()}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          <View style={[s.row, { paddingHorizontal: 0, backgroundColor: "transparent" }]}>
            <View style={s.rowIcon}><Icon name="notifications-active" size={20} /></View>
            <View style={{ flex: 1 }}>
              <Text style={t.labelLg}>{d.account.push}</Text>
              <Text style={[t.bodySm, { fontSize: 12 }]}>{d.account.pushSub}</Text>
            </View>
            <Switch value={pushEnabled} onValueChange={setPushEnabled} trackColor={{ false: c.highest, true: c.primaryContainer }} thumbColor={pushEnabled ? c.primaryFixed : c.outline} />
          </View>
        </FadeIn>

        {hasProfile || bookings.length || favorites.length ? (
          <FadeIn delay={340} style={s.menu}>
            <Row icon="logout" title={d.account.logout} onPress={logout} danger />
            {account ? <Row icon="delete-outline" title={a.deleteAccount} onPress={deleteAccount} danger /> : null}
          </FadeIn>
        ) : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  loginCard: { backgroundColor: c.low, borderRadius: 22, padding: 16, gap: 14, borderWidth: 1, borderColor: c.goldBorder },
  loginIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: c.goldTint, alignItems: "center", justifyContent: "center" },
  headCard: { backgroundColor: c.low, borderRadius: 22, padding: 16, borderWidth: 1, borderColor: c.goldHairline },
  card: { backgroundColor: c.low, borderRadius: 20, padding: 16, gap: 12, borderWidth: 1, borderColor: c.hairline },
  menu: { backgroundColor: c.low, borderRadius: 20, padding: 6, gap: 2, borderWidth: 1, borderColor: c.hairline },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: c.goldTint, borderWidth: 2, borderColor: c.goldBorder, alignItems: "center", justifyContent: "center", overflow: "visible" },
  avatarText: { fontFamily: f.display, fontSize: 22, color: c.primary },
  camBadge: { position: "absolute", right: -2, bottom: -2, width: 22, height: 22, borderRadius: 11, backgroundColor: c.primary, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: c.low },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.high, alignItems: "center", justifyContent: "center" },
  input: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: c.container, borderRadius: 12, paddingHorizontal: 14, minHeight: 52, borderWidth: 1, borderColor: "transparent" },
  inputErr: { borderColor: c.error },
  text: { flex: 1, fontFamily: f.body, fontSize: 15, color: c.onSurface, paddingVertical: 12, ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null) },
  err: { fontFamily: f.body, fontSize: 12.5, color: c.error },
  stat: { flex: 1, backgroundColor: c.low, borderRadius: 18, padding: 14, gap: 2, borderWidth: 1, borderColor: c.hairline },
  statNum: { fontFamily: f.extra, fontSize: 24, color: c.onSurface, marginTop: 4 },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  docBox: { flex: 1, height: 108, borderRadius: 14, backgroundColor: c.container, borderWidth: 1, borderStyle: "dashed", borderColor: c.highest, alignItems: "center", justifyContent: "center", gap: 4 },
  fav: { width: 150, backgroundColor: c.container, borderRadius: 14, padding: 8, paddingBottom: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: 14 },
  rowIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: c.goldTint, alignItems: "center", justifyContent: "center" },
  soon: { ...t.labelSm, color: c.primary, backgroundColor: c.goldTint, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: "hidden", textTransform: "uppercase" },
  helpBtn: { flex: 1, alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 12, borderRadius: 14, backgroundColor: c.low, borderWidth: 1, borderColor: c.hairline },
  segment: { flexDirection: "row", backgroundColor: c.container, borderRadius: 999, padding: 4 },
  segItem: { flex: 1, alignItems: "center", paddingVertical: 9, borderRadius: 999 },
  segOn: { backgroundColor: c.primary },
});

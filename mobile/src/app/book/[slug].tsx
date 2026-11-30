import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { priceText } from "../../components/CarCards";
import { DateSheet } from "../../components/DateSheet";
import { DocsPicker, emptyDocs } from "../../components/DocsPicker";
import { BackHeader } from "../../components/Header";
import { MapSheet, type Point } from "../../components/MapSheet";
import { FadeIn, GoldButton, Icon, SectionTitle, tap, type IconName } from "../../components/ui";
import { MONTH, WEEK } from "../../components/DatePick";
import { createBooking, fetchBusy, fetchCar, type BookingError } from "../../lib/api";
import { getPushToken } from "../../lib/push";
import { rangeBlocked, startBlocked, type BusyRange } from "../../lib/busy";
import { formatPhoneLocal, formatSum, rentalDays, totalPrice } from "../../lib/format";
import { carImage } from "../../lib/images";
import { useProfile } from "../../lib/profile";
import { apiLocale } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { c, f, t } from "../../lib/theme";

const pad = (n: number) => String(n).padStart(2, "0");

function defaultStart() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 10, 0);
}

/** Bron formasining raqamlangan bo'limi */
function Section({ step, title, right, children, delay = 0 }: { step: number; title: string; right?: ReactNode; children: ReactNode; delay?: number }) {
  return (
    <FadeIn delay={delay} style={s.section}>
      <SectionTitle step={step} title={title} right={right} />
      {children}
    </FadeIn>
  );
}

function Field({ label, extra, children, error }: { label: string; extra?: string; children: ReactNode; error?: string | null }) {
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={s.label} numberOfLines={1}>{label}</Text>
        {extra ? <Text style={[t.labelSm, { color: c.outline }]}>{extra}</Text> : null}
      </View>
      {children}
      {error ? <Text style={s.err}>{error}</Text> : null}
    </View>
  );
}

export default function Book() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { t: d, locale, cars, range } = useStore();
  const insets = useSafeAreaInsets();
  const car = cars.find((x) => x.slug === slug);
  const { profile, saveProfile, addBooking, creds, info, pushEnabled } = useProfile();
  // Profilda ikkala hujjat bor bo'lsa, bronda qayta so'ralmaydi
  const profileDocs = !!creds && !!info && info.status !== "NONE" && info.status !== "REJECTED";

  // Profil to'ldirilgan bo'lsa ism va raqam o'zi yoziladi
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  // Bosh sahifada sana tanlangan bo'lsa, forma shu sanalar bilan ochiladi
  const [start, setStart] = useState(() => (range && range.start.getTime() > Date.now() ? range.start : defaultStart()));
  const [end, setEnd] = useState(() => (range && range.start.getTime() > Date.now() ? range.end : new Date(defaultStart().getTime() + 86_400_000)));
  const [sheet, setSheet] = useState<"start" | "end" | null>(null);
  const [pickup, setPickup] = useState<"OFFICE" | "DELIVERY">("DELIVERY");
  const [address, setAddress] = useState("");
  const [point, setPoint] = useState<Point | null>(null);
  const [ret, setRet] = useState<"OFFICE" | "DELIVERY">("OFFICE");
  const [retSame, setRetSame] = useState(true);
  const [retAddress, setRetAddress] = useState("");
  const [retPoint, setRetPoint] = useState<Point | null>(null);
  const [mapFor, setMapFor] = useState<"pickup" | "return" | null>(null);
  const [comment, setComment] = useState("");
  const [docs, setDocs] = useState(emptyDocs);
  const [error, setError] = useState<BookingError | null>(null);
  const [sending, setSending] = useState(false);
  const today = useMemo(() => new Date(), []);
  const [busy, setBusy] = useState<BusyRange[]>([]);
  const loadBusy = useCallback(() => { if (slug) fetchBusy(slug).then(setBusy); }, [slug]);
  useEffect(loadBusy, [loadBusy]);

  if (!car) return <View style={{ flex: 1, backgroundColor: c.surface }}><BackHeader title={d.form.title} /></View>;

  const days = rentalDays(start, end);
  const total = totalPrice(car, days);
  const tbd = d.common.tbd;
  const errText = (k: BookingError) => (error === k ? d.form.errors[k] : null);

  const conflict = end > start && rangeBlocked(busy, start, end);
  const changeStart = (v: Date) => {
    setStart(v);
    if (end <= v) setEnd(new Date(v.getTime() + 86_400_000));
    if (error === "busy") setError(null);
  };
  const changeEnd = (v: Date) => {
    setEnd(v);
    if (error === "busy") setError(null);
  };

  const sameReturn = pickup === "DELIVERY" && retSame;
  const submit = async () => {
    // Tekshiruvlar saytdagi API bilan bir xil
    if (name.trim().length < 2) return setError("name");
    const digits = phone.replace(/\D/g, "");
    if (digits.length !== 9) return setError("phone");
    if (end <= start) return setError("dates");
    if (start.getTime() < Date.now() - 3_600_000) return setError("past");
    if (conflict) return setError("busy");
    if (pickup === "DELIVERY" && !address.trim()) return setError("address");
    if (ret === "DELIVERY" && !sameReturn && !retAddress.trim()) return setError("returnAddress");
    if (Object.values(docs).some((x) => x.state === "uploading")) return Alert.alert(d.form.docWait);
    setError(null);
    setSending(true);
    try {
      const carId = car.id ?? (await fetchCar(car.slug).catch(() => null))?.id;
      if (!carId) return setError("network");
      const pushToken = pushEnabled ? (await getPushToken()) ?? undefined : undefined;
      const res = await createBooking({
        carId, name: name.trim(), phone: `+998${digits}`, startAt: start.toISOString(), endAt: end.toISOString(),
        pickupType: pickup, address: pickup === "DELIVERY" ? address.trim() : undefined, comment: comment.trim() || undefined, locale: apiLocale(locale), pushToken,
        ...(pickup === "DELIVERY" && point ? { lat: point.lat, lng: point.lng } : {}),
        returnType: ret,
        ...(ret === "DELIVERY"
          ? sameReturn
            ? { returnAddress: address.trim(), returnLat: point?.lat, returnLng: point?.lng }
            : { returnAddress: retAddress.trim(), returnLat: retPoint?.lat, returnLng: retPoint?.lng }
          : {}),
        documents: Object.values(docs).map((x) => x.id).filter((x): x is string => !!x),
        ...(creds ? { customerId: creds.id, customerKey: creds.key } : {}),
      });
      if (!res.ok) {
        if (res.error === "busy") loadBusy();
        return setError(res.error);
      }
      tap("success");
      // Profil va "Mening bronlarim" faqat shu telefonda saqlanadi
      saveProfile({ name, phone: digits });
      if (res.key)
        addBooking({
          code: res.code, key: res.key, slug: car.slug, carName: `${car.brand} ${car.model}`, image: car.images[0] ?? null,
          start: start.toISOString(), end: end.toISOString(), days, total: total ?? null, pickup,
          address: pickup === "DELIVERY" ? address.trim() : "", createdAt: new Date().toISOString(), status: "NEW",
        });
      router.replace({
        pathname: "/done",
        params: {
          code: res.code, slug: car.slug, start: start.toISOString(), end: end.toISOString(), days: String(days), pickup,
          address: address.trim(), name: name.trim(), phone: `+998 ${formatPhoneLocal(digits)}`, total: total ? String(total) : "",
        },
      });
    } finally {
      setSending(false);
    }
  };

  // Xarita WebView'da ishlaydi: telefon ilovasida bor, brauzer versiyasida yo'q
  const mapButton = (p: Point | null, onPress: () => void) =>
    Platform.OS === "web" ? null : (
      <Pressable onPress={onPress} style={s.mapBtn}>
        <Icon name={p ? "where-to-vote" : "map"} size={18} />
        <Text style={[t.labelLg, { color: c.primary }]}>{p ? d.form.mapPicked : d.form.mapPick}</Text>
      </Pressable>
    );

  const choices: ["OFFICE" | "DELIVERY", IconName, string][] = [
    ["DELIVERY", "local-shipping", d.form.delivery],
    ["OFFICE", "storefront", d.form.office],
  ];

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <BackHeader title={d.form.title} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 32 }} keyboardShouldPersistTaps="handled">
          {/* Tanlangan mashina */}
          <View style={s.carCard}>
            <Image source={carImage(car.images[0])} style={s.thumb} contentFit="cover" />
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <Text style={[t.headlineSm, { fontFamily: f.display, fontSize: 17, lineHeight: 21 }]} numberOfLines={2}>{car.brand} {car.model}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text style={s.classTag}>{d.carClass[car.carClass]}</Text>
                <Icon name="verified" size={13} />
                <Text style={[t.labelSm, { color: c.onVariant }]}>{d.bodyType[car.bodyType]}</Text>
              </View>
              <Text style={[t.labelLg, { fontFamily: f.displaySemi, color: c.primary }]} numberOfLines={1}>{priceText(car.pricePerDay, d)}</Text>
            </View>
          </View>

          <Section step={1} title={d.form.stepYou} right={profile.name && name === profile.name ? <Text style={s.fromProfile}>{d.form.fromProfile}</Text> : undefined}>
          <Field label={d.form.name} error={errText("name")}>
            <View style={[s.input, error === "name" && s.inputErr]}>
              <Icon name="person" size={20} color={c.outline} />
              <TextInput value={name} onChangeText={setName} placeholder={d.form.namePh} placeholderTextColor={c.outline} style={s.text} autoComplete="name" textContentType="name" maxLength={80} />
            </View>
          </Field>

          <Field label={d.form.phone} error={errText("phone")}>
            <View style={[s.input, error === "phone" && s.inputErr]}>
              <Text style={{ fontSize: 18 }}>🇺🇿</Text>
              <Text style={[t.labelMd, { fontFamily: f.display, color: c.primary }]}>+998</Text>
              <TextInput
                value={formatPhoneLocal(phone)}
                onChangeText={(v) => setPhone(v.replace(/\D/g, "").replace(/^998(?=\d{9})/, "").slice(0, 9))}
                placeholder="90 123 45 67"
                placeholderTextColor={c.outline}
                keyboardType="phone-pad"
                style={[s.text, { marginLeft: 6 }]}
                autoComplete="tel"
                textContentType="telephoneNumber"
              />
            </View>
          </Field>
          </Section>

          <Section step={2} title={d.form.stepWhen} delay={60}>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {([["start", d.form.start, "calendar-month", start], ["end", d.form.end, "event-available", end]] as const).map(([k, label, icon, v]) => (
              <View key={k} style={{ flex: 1 }}>
                <Field label={label}>
                  <Pressable onPress={() => setSheet(k)} style={({ pressed }) => [s.input, s.dateInput, pressed && { backgroundColor: c.high }, ((k === "end" && (error === "dates" || conflict)) || (k === "start" && error === "past")) && s.inputErr]}>
                    <Icon name={icon} size={20} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: f.display, fontSize: 16, color: c.onSurface }} numberOfLines={1}>{v.getDate()} {MONTH[locale][v.getMonth()]}</Text>
                      <Text style={[t.labelMd, { color: c.primary }]} numberOfLines={1}>{pad(v.getHours())}:00 <Text style={{ color: c.outline }}>· {WEEK[locale][v.getDay()]}</Text></Text>
                    </View>
                  </Pressable>
                </Field>
              </View>
            ))}
          </View>
          <View style={s.daysPill}>
            <Icon name="schedule" size={15} />
            <Text style={[t.labelMd, { color: c.primary }]}>{days} {d.form.dayUnit}</Text>
          </View>
          {errText("dates") || errText("past") || conflict || error === "busy" ? (
            <Text style={[s.err, { marginTop: -4 }]}>{errText("dates") ?? errText("past") ?? d.form.errors.busy}</Text>
          ) : null}
          </Section>

          <Section step={3} title={d.form.stepWhere} delay={120}>

          <Field label={d.form.pickup}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {choices.map(([k, icon, label]) => {
                const active = pickup === k;
                return (
                  <Pressable key={k} onPress={() => setPickup(k)} style={[s.choice, active && s.choiceActive]}>
                    <Icon name={icon} size={19} color={active ? c.primary : c.onVariant} />
                    <Text style={[t.labelLg, { color: active ? c.primary : c.onVariant, flexShrink: 1 }]} numberOfLines={2}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Field>

          {pickup === "DELIVERY" && (
            <Field label={d.form.address} error={errText("address")}>
              <View style={[s.input, error === "address" && s.inputErr]}>
                <Icon name="location-on" size={20} color={c.outline} />
                <TextInput value={address} onChangeText={setAddress} placeholder={d.form.addressPh} placeholderTextColor={c.outline} style={s.text} maxLength={200} />
              </View>
              {mapButton(point, () => setMapFor("pickup"))}
            </Field>
          )}

          <Field label={d.form.returnPlace}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {([["OFFICE", "storefront", d.form.returnOffice], ["DELIVERY", "home", d.form.returnPickup]] as const).map(([k, icon, label]) => {
                const active = ret === k;
                return (
                  <Pressable key={k} onPress={() => setRet(k)} style={[s.choice, active && s.choiceActive]}>
                    <Icon name={icon} size={19} color={active ? c.primary : c.onVariant} />
                    <Text style={[t.labelLg, { color: active ? c.primary : c.onVariant, flexShrink: 1 }]} numberOfLines={2}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
            {ret === "DELIVERY" && pickup === "DELIVERY" ? (
              <Pressable onPress={() => setRetSame((v) => !v)} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 }}>
                <Icon name={retSame ? "check-box" : "check-box-outline-blank"} size={20} color={retSame ? c.primary : c.outline} />
                <Text style={t.bodySm}>{d.form.sameAddress}</Text>
              </Pressable>
            ) : null}
          </Field>

          {ret === "DELIVERY" && !sameReturn && (
            <Field label={d.form.returnAddress} error={errText("returnAddress")}>
              <View style={[s.input, error === "returnAddress" && s.inputErr]}>
                <Icon name="location-on" size={20} color={c.outline} />
                <TextInput value={retAddress} onChangeText={setRetAddress} placeholder={d.form.returnAddressPh} placeholderTextColor={c.outline} style={s.text} maxLength={200} />
              </View>
              {mapButton(retPoint, () => setMapFor("return"))}
            </Field>
          )}

          </Section>

          <Section step={4} title={d.form.docsTitle} right={<Text style={[t.labelSm, { color: c.outline }]}>{d.form.optional}</Text>} delay={180}>
            {profileDocs ? (
              <View style={s.docsOk}>
                <Icon name={info?.status === "VERIFIED" ? "verified" : "hourglass-top"} size={22} color={info?.status === "VERIFIED" ? c.green : c.secondary} />
                <View style={{ flex: 1 }}>
                  <Text style={t.labelLg}>{info?.status === "VERIFIED" ? d.form.docsVerified : d.account.docStatus.PENDING}</Text>
                  <Text style={[t.bodySm, { fontSize: 12 }]}>{d.form.docsFromProfile}</Text>
                </View>
              </View>
            ) : (
              <DocsPicker value={docs} onChange={setDocs} d={d} bare />
            )}
          </Section>

          <Section step={5} title={d.form.stepExtra} delay={240}>
          <Field label={d.form.comment} extra={d.form.optional}>
            <TextInput
              value={comment}
              onChangeText={setComment}
              placeholder={d.form.commentPh}
              placeholderTextColor={c.outline}
              multiline
              maxLength={500}
              style={[s.input, s.text, { minHeight: 76, textAlignVertical: "top", paddingTop: 12, paddingHorizontal: 16 }]}
            />
          </Field>
          </Section>

          {/* Hisob-kitob */}
          <View style={s.summary}>
            <View style={s.sumRow}>
              <Text style={t.bodySm}>{days} {d.form.rent}</Text>
              <Text style={[t.labelMd, { letterSpacing: 0.2 }]}>{total ? `${formatSum(total)} ${d.common.sum}` : d.form.managerSays}</Text>
            </View>
            {pickup === "DELIVERY" && (
              <View style={s.sumRow}>
                <Text style={t.bodySm}>{d.form.deliveryFee}</Text>
                <Text style={[t.labelMd, { color: c.secondary, letterSpacing: 0.2 }]}>{tbd}</Text>
              </View>
            )}
            <View style={s.sumRow}>
              <Text style={t.bodySm}>{d.form.deposit}</Text>
              <Text style={[t.labelMd, { letterSpacing: 0.2 }]}>{car.deposit ? `${formatSum(car.deposit)} ${d.common.sum}` : tbd}</Text>
            </View>
            <View style={{ height: 1, backgroundColor: c.high, marginVertical: 2 }} />
            <View style={s.sumRow}>
              <Text style={[t.labelLg, { fontFamily: f.displaySemi, textTransform: "uppercase" }]}>{d.form.total}</Text>
              <Text style={[t.headlineSm, { fontFamily: f.display, color: c.primary, letterSpacing: -0.2 }]}>{total ? `${formatSum(total)} ${d.common.sum}` : d.form.managerSays}</Text>
            </View>
          </View>

          {error && ["rate", "server", "network"].includes(error) ? (
            <View style={s.alert}>
              <Icon name="error-outline" color={c.error} />
              <Text style={[s.err, { marginTop: 0, flex: 1 }]}>{d.form.errors[error]}</Text>
            </View>
          ) : null}

          <GoldButton
            label={(sending ? d.form.sending : d.form.submit).toUpperCase()}
            iconRight={sending ? undefined : "arrow-forward"}
            loading={sending}
            onPress={submit}
            height={54}
            textStyle={{ letterSpacing: 1.2 }}
            style={{ marginTop: 4 }}
          />
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 16 }}>
            <Icon name="verified-user" size={17} />
            <Text style={[t.bodySm, { textAlign: "center", flexShrink: 1 }]}>{d.form.note}</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {mapFor ? (
        <MapSheet
          visible
          value={mapFor === "pickup" ? point : retPoint}
          onClose={() => setMapFor(null)}
          onDone={(p, a) => {
            if (mapFor === "pickup") { setPoint(p); if (a) setAddress(a); }
            else { setRetPoint(p); if (a) setRetAddress(a); }
            if (error === "address" || error === "returnAddress") setError(null);
            setMapFor(null);
          }}
          locale={locale}
          d={d}
        />
      ) : null}

      <DateSheet
        visible={sheet !== null}
        title={sheet === "end" ? d.form.end : d.form.start}
        value={sheet === "end" ? end : start}
        onChange={sheet === "end" ? changeEnd : changeStart}
        blocked={sheet === "end" ? (v) => v > start && rangeBlocked(busy, start, v) : (v) => startBlocked(busy, v)}
        hasBusy={busy.length > 0}
        onClose={() => setSheet(null)}
        minDay={sheet === "end" ? start : today}
        locale={locale}
        d={d}
      />
    </View>
  );
}

const s = StyleSheet.create({
  carCard: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: c.low, borderRadius: 18, padding: 12, borderWidth: 1, borderColor: c.goldHairline },
  docsOk: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: c.container, borderRadius: 12, padding: 14 },
  section: { backgroundColor: c.low, borderRadius: 18, padding: 14, gap: 14, borderWidth: 1, borderColor: c.hairline },
  daysPill: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", backgroundColor: c.goldTint, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  fromProfile: { ...t.labelSm, color: c.green, backgroundColor: "rgba(52,211,153,0.12)", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: "hidden" },
  thumb: { width: 96, height: 80, borderRadius: 8, backgroundColor: c.lowest },
  classTag: { ...t.labelSm, color: c.secondary, textTransform: "uppercase", backgroundColor: c.highest, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: "hidden" },
  label: { ...t.labelMd, color: c.onVariant, textTransform: "uppercase", letterSpacing: 0.9 },
  input: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: c.container, borderRadius: 12, paddingHorizontal: 14, minHeight: 52, borderWidth: 1, borderColor: "transparent" },
  dateInput: { paddingHorizontal: 12, minHeight: 58, gap: 10 },
  inputErr: { borderColor: c.error },
  text: { flex: 1, fontFamily: f.body, fontSize: 15, color: c.onSurface, paddingVertical: 12, ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null) },
  err: { fontFamily: f.body, fontSize: 12.5, color: c.error },
  choice: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12, paddingHorizontal: 12, borderRadius: 12, backgroundColor: c.container, borderWidth: 1, borderColor: "transparent" },
  choiceActive: { backgroundColor: c.goldTint, borderColor: c.goldBorder },
  summary: { backgroundColor: c.lowest, borderRadius: 18, padding: 16, gap: 10, borderWidth: 1, borderColor: c.goldHairline },
  sumRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  mapBtn: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, backgroundColor: c.container, borderWidth: 1, borderColor: c.goldHairline },
  alert: { flexDirection: "row", gap: 8, alignItems: "center", borderRadius: 12, backgroundColor: "rgba(255,180,171,0.08)", padding: 12 },
});

import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { priceText } from "../../components/CarCards";
import { RangeSheet } from "../../components/DateSheet";
import { DocsPicker, emptyDocs } from "../../components/DocsPicker";
import { BackHeader } from "../../components/Header";
import { MapSheet, type Point } from "../../components/MapSheet";
import { FadeIn, GoldButton, Icon, SectionTitle, tap, type IconName } from "../../components/ui";
import { MONTH } from "../../components/DatePick";
import { checkPromo, createBooking, fetchBusy, fetchCar, type BookingError, type PromoError } from "../../lib/api";
import { getPushToken } from "../../lib/push";
import { rangeBlocked, type BusyRange } from "../../lib/busy";
import { discountOf, formatPhoneLocal, formatSum, rentalDays, totalPrice } from "../../lib/format";
import { carImage } from "../../lib/images";
import { useProfile } from "../../lib/profile";
import { apiLocale } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { c, f, shadowSoft, t, themed } from "../../lib/theme";

const pad = (n: number) => String(n).padStart(2, "0");

function defaultStart() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 10, 0);
}

/** Bron formasining bo'limi (v0: sarlavhasiz, faqat oraliq) */
/** Figma "04 · Bron qilish": raqamli oq karta (laym doirada qadam raqami + sarlavha) */
function Section({ children, delay = 0, step, title }: { step?: number; title?: string; right?: ReactNode; children: ReactNode; delay?: number }) {
  return (
    <FadeIn delay={delay} style={s.section}>
      {title ? <SectionTitle step={step} title={title} /> : null}
      {children}
    </FadeIn>
  );
}

function Field({ label, extra, children, error }: { label: string; extra?: ReactNode; children: ReactNode; error?: string | null }) {
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={s.label} numberOfLines={1}>{label}</Text>
        {typeof extra === "string" ? <Text style={s.label}>{extra}</Text> : extra}
      </View>
      {children}
      {error ? <Text style={s.err}>{error}</Text> : null}
    </View>
  );
}

/** v0: radio qatori (ikonka + matn + o'ngda doiracha) */
function Option({ icon, label, active, onPress }: { icon: IconName; label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={() => { tap(); onPress(); }} style={[s.option, active && s.optionOn]}>
      <Icon name={icon} size={17} color={active ? c.primary : c.onVariant} />
      <Text style={{ flex: 1, fontFamily: f.body, fontSize: 14, color: c.onSurface }} numberOfLines={2}>{label}</Text>
      <View style={[s.radio, active && s.radioOn]}>{active ? <Icon name="check" size={12} color={c.onPrimary} /> : null}</View>
    </Pressable>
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
  // Promo-kod: "Qo'llash" bosilganda server tekshiradi
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState<{ code: string; percent: number } | null>(null);
  const [promoErr, setPromoErr] = useState<PromoError | null>(null);
  const [promoBusy, setPromoBusy] = useState(false);
  const applyPromo = async () => {
    const code = promoInput.trim();
    if (!code || promoBusy) return;
    setPromoBusy(true);
    setPromoErr(null);
    const r = await checkPromo(code);
    setPromoBusy(false);
    if (r.ok) { tap("success"); setPromo({ code: r.code, percent: r.percent }); if (error === "promo") setError(null); }
    else setPromoErr(r.error);
  };
  const today = useMemo(() => new Date(), []);
  const [busy, setBusy] = useState<BusyRange[]>([]);
  const loadBusy = useCallback(() => { if (slug) fetchBusy(slug).then(setBusy); }, [slug]);
  useEffect(loadBusy, [loadBusy]);

  if (!car) return <View style={{ flex: 1, backgroundColor: c.surface }}><BackHeader title={d.form.title} /></View>;

  const days = rentalDays(start, end);
  const fullTotal = totalPrice(car, days);
  const discount = promo ? discountOf(fullTotal, promo.percent) : null;
  const total = fullTotal != null && discount ? fullTotal - discount : fullTotal;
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
        ...(promo ? { promoCode: promo.code } : {}),
      });
      if (!res.ok) {
        if (res.error === "busy") loadBusy();
        if (res.error === "promo") { setPromo(null); setPromoErr("invalid"); }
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
        <Icon name={p ? "where-to-vote" : "map"} size={16} />
        <Text style={{ fontFamily: f.bodyMed, fontSize: 13, color: c.primary }}>{p ? d.form.mapPicked : d.form.mapPick}</Text>
      </Pressable>
    );

  const dateErr = errText("dates") || errText("past") || conflict || error === "busy";
  const fmt = (v: Date) => `${v.getDate()} ${MONTH[locale][v.getMonth()]}, ${pad(v.getHours())}:00`;

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <BackHeader title={d.form.title} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, gap: 14, paddingBottom: insets.bottom + 140 }} keyboardShouldPersistTaps="handled">
          {/* Tanlangan mashina */}
          <View style={s.carCard}>
            <Image source={carImage(car.images[0])} style={s.thumb} contentFit="cover" />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontFamily: f.display, fontSize: 14, color: c.onSurface }} numberOfLines={1}>{car.brand} {car.model}</Text>
              <Text style={{ fontFamily: f.body, fontSize: 12, color: c.onVariant, marginTop: 2 }} numberOfLines={1}>{priceText(car.pricePerDay, d)}</Text>
            </View>
          </View>

          <Section step={1} title={d.form.stepYou}>
            <Field label={d.form.name} error={errText("name")} extra={profile.name && name === profile.name ? <Text style={s.fromProfile}>{d.form.fromProfile}</Text> : undefined}>
              <TextInput value={name} onChangeText={setName} placeholder={d.form.namePh} placeholderTextColor={c.onVariant} style={[s.input, s.text, error === "name" && s.inputErr]} autoComplete="name" textContentType="name" maxLength={80} />
            </Field>

            <Field label={d.form.phone} error={errText("phone")}>
              <View style={[s.input, { flexDirection: "row", alignItems: "center", gap: 12 }, error === "phone" && s.inputErr]}>
                <View style={s.prefix}>
                  <View style={s.flag}>
                    <View style={{ flex: 1, backgroundColor: "#0099B5" }} />
                    <View style={{ flex: 1, backgroundColor: "#FFFFFF" }} />
                    <View style={{ flex: 1, backgroundColor: "#1EB53A" }} />
                  </View>
                  <Text style={{ fontFamily: f.bodyMed, fontSize: 14, color: c.onSurface }}>+998</Text>
                </View>
                <TextInput
                  value={formatPhoneLocal(phone)}
                  onChangeText={(v) => setPhone(v.replace(/\D/g, "").replace(/^998(?=\d{9})/, "").slice(0, 9))}
                  placeholder="90 123 45 67"
                  placeholderTextColor={c.onVariant}
                  keyboardType="phone-pad"
                  style={[s.text, { flex: 1, height: "100%" }]}
                  autoComplete="tel"
                  textContentType="telephoneNumber"
                />
              </View>
            </Field>
          </Section>

          <Section delay={60} step={2} title={d.form.stepWhen}>
            <View style={{ gap: 8 }}>
              <Pressable onPress={() => setSheet("start")} style={({ pressed }) => [s.input, s.dateBtn, pressed && { backgroundColor: c.container }, dateErr && s.inputErr]}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1, minWidth: 0 }}>
                  <Icon name="calendar-month" size={18} />
                  <Text style={{ fontFamily: f.body, fontSize: 14, color: c.onSurface, flexShrink: 1 }} numberOfLines={1}>{fmt(start)} — {fmt(end)}</Text>
                </View>
                <Text style={s.daysChip}>{days} {d.form.dayUnit}</Text>
              </Pressable>
              {dateErr ? <Text style={s.err}>{errText("dates") ?? errText("past") ?? d.form.errors.busy}</Text> : null}
            </View>
          </Section>

          <Section delay={120} step={3} title={d.form.stepWhere}>
            <Field label={d.form.pickup}>
              <View style={{ gap: 8 }}>
                <Option icon="local-shipping" label={d.form.delivery} active={pickup === "DELIVERY"} onPress={() => setPickup("DELIVERY")} />
                <Option icon="location-on" label={d.form.office} active={pickup === "OFFICE"} onPress={() => setPickup("OFFICE")} />
              </View>
            </Field>

            {pickup === "DELIVERY" && (
              <Field label={d.form.address} error={errText("address")}>
                <TextInput value={address} onChangeText={setAddress} placeholder={d.form.addressPh} placeholderTextColor={c.onVariant} style={[s.input, s.text, error === "address" && s.inputErr]} maxLength={200} />
                {mapButton(point, () => setMapFor("pickup"))}
              </Field>
            )}

            <Field label={d.form.returnPlace}>
              <View style={{ gap: 8 }}>
                <Option icon="location-on" label={d.form.returnOffice} active={ret === "OFFICE"} onPress={() => setRet("OFFICE")} />
                <Option icon="home" label={d.form.returnPickup} active={ret === "DELIVERY"} onPress={() => setRet("DELIVERY")} />
              </View>
              {ret === "DELIVERY" && pickup === "DELIVERY" ? (
                <Pressable onPress={() => setRetSame((v) => !v)} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 }}>
                  <View style={[s.radio, { borderRadius: 6 }, retSame && s.radioOn]}>{retSame ? <Icon name="check" size={12} color={c.onPrimary} /> : null}</View>
                  <Text style={{ fontFamily: f.body, fontSize: 13, color: c.onVariant }}>{d.form.sameAddress}</Text>
                </Pressable>
              ) : null}
            </Field>

            {ret === "DELIVERY" && !sameReturn && (
              <Field label={d.form.returnAddress} error={errText("returnAddress")}>
                <TextInput value={retAddress} onChangeText={setRetAddress} placeholder={d.form.returnAddressPh} placeholderTextColor={c.onVariant} style={[s.input, s.text, error === "returnAddress" && s.inputErr]} maxLength={200} />
                {mapButton(retPoint, () => setMapFor("return"))}
              </Field>
            )}
          </Section>

          <Section delay={180} step={4} title={d.form.stepExtra}>
            <Field label={d.form.docsTitle} extra={d.form.optional}>
              {profileDocs ? (
                <View style={s.docsOk}>
                  <View style={s.iconSq}><Icon name={info?.status === "VERIFIED" ? "verified" : "hourglass-top"} size={22} color={info?.status === "VERIFIED" ? c.green : c.primary} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: f.bodyMed, fontSize: 14, color: c.onSurface }}>{info?.status === "VERIFIED" ? d.form.docsVerified : d.account.docStatus.PENDING}</Text>
                    <Text style={{ fontFamily: f.body, fontSize: 11, color: c.onVariant }}>{d.form.docsFromProfile}</Text>
                  </View>
                </View>
              ) : (
                <DocsPicker value={docs} onChange={setDocs} d={d} bare />
              )}
            </Field>

            <Field label={d.form.promo} extra={d.form.optional} error={promoErr ? d.form.promoErrors[promoErr] : errText("promo")}>
              {promo ? (
                <View style={[s.input, { flexDirection: "row", alignItems: "center", gap: 10, borderColor: c.primary }]}>
                  <Icon name="local-offer" size={16} />
                  <Text style={[s.text, { flex: 1 }]} numberOfLines={1}>{promo.code} (−{promo.percent}%) {d.form.promoApplied}</Text>
                  <Pressable onPress={() => { setPromo(null); setPromoInput(""); }} hitSlop={10}>
                    <Text style={{ fontFamily: f.bodyMed, fontSize: 13, color: c.onVariant }}>{d.form.promoRemove}</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <TextInput
                    value={promoInput}
                    onChangeText={(v) => { setPromoInput(v.toUpperCase()); setPromoErr(null); }}
                    onSubmitEditing={applyPromo}
                    placeholder={d.form.promoPh}
                    placeholderTextColor={c.onVariant}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    maxLength={20}
                    style={[s.input, s.text, { flex: 1 }, promoErr && s.inputErr]}
                  />
                  <Pressable onPress={applyPromo} disabled={!promoInput.trim() || promoBusy}
                    style={({ pressed }) => [s.input, { justifyContent: "center", paddingHorizontal: 18, opacity: !promoInput.trim() || promoBusy ? 0.5 : 1 }, pressed && { backgroundColor: c.container }]}>
                    <Text style={{ fontFamily: f.bodyMed, fontSize: 14, color: c.primary }}>{promoBusy ? "…" : d.form.promoApply}</Text>
                  </Pressable>
                </View>
              )}
            </Field>

            <Field label={d.form.comment} extra={d.form.optional}>
              <TextInput
                value={comment}
                onChangeText={setComment}
                placeholder={d.form.commentPh}
                placeholderTextColor={c.onVariant}
                multiline
                maxLength={500}
                style={[s.input, s.text, { height: undefined, minHeight: 96, textAlignVertical: "top", paddingTop: 16 }]}
              />
            </Field>
          </Section>

          {/* To'lov xulosasi */}
          <View style={s.summary}>
            <Text style={[t.section, { marginBottom: 4 }]}>{d.done.total}</Text>
            <View style={s.sumRow}>
              <Text style={s.sumKey}>{days} {d.form.rent.replace(":", "")}</Text>
              <Text style={s.sumVal}>{fullTotal ? `${formatSum(fullTotal)} ${d.common.sum}` : d.form.managerSays}</Text>
            </View>
            {discount ? (
              <View style={s.sumRow}>
                <Text style={s.sumKey}>{d.form.promoDiscount} ({promo!.percent}%)</Text>
                <Text style={[s.sumVal, { color: c.primary }]}>−{formatSum(discount)} {d.common.sum}</Text>
              </View>
            ) : null}
            {pickup === "DELIVERY" && (
              <View style={s.sumRow}>
                <Text style={s.sumKey}>{d.form.deliveryFee.replace(":", "")}</Text>
                <Text style={[s.sumVal, { color: c.primary }]}>{d.form.managerSays}</Text>
              </View>
            )}
            <View style={s.sumRow}>
              <Text style={s.sumKey}>{d.form.deposit.replace(":", "")}</Text>
              <Text style={s.sumVal}>{car.deposit ? `${formatSum(car.deposit)} ${d.common.sum}` : tbd}</Text>
            </View>
            <View style={[s.sumRow, { borderTopWidth: 1, borderTopColor: c.hairline, paddingTop: 16, marginTop: 4, alignItems: "baseline" }]}>
              <Text style={{ fontFamily: f.bodyMed, fontSize: 14, color: c.onSurface }}>{d.form.total.replace(":", "")}</Text>
              <Text style={{ fontFamily: f.display, fontSize: 20, color: c.onSurface }}>
                {total ? formatSum(total) : d.form.managerSays}
                {total ? <Text style={{ fontFamily: f.body, fontSize: 12, color: c.onVariant }}> {d.common.sum}</Text> : null}
              </Text>
            </View>
          </View>

          {error && ["rate", "server", "network", "promo"].includes(error) ? (
            <View style={s.alert}>
              <Icon name="error-outline" color={c.error} />
              <Text style={[s.err, { marginTop: 0, flex: 1 }]}>{d.form.errors[error]}</Text>
            </View>
          ) : null}

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}>
            <Icon name="verified-user" size={15} />
            <Text style={{ fontFamily: f.body, fontSize: 12, color: c.onVariant, textAlign: "center", flexShrink: 1 }}>{d.form.note}</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Pastki tugma */}
      <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}>
        <GoldButton
          label={sending ? d.form.sending : total ? `${d.form.submit} · ${formatSum(total)} ${d.common.sum}` : d.form.submit}
          loading={sending}
          onPress={submit}
        />
      </View>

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

      <RangeSheet
        visible={sheet !== null}
        start={start}
        end={end}
        busy={busy}
        onApply={(a, b) => { changeStart(a); changeEnd(b); }}
        onClose={() => setSheet(null)}
        locale={locale}
        d={d}
      />
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  section: { backgroundColor: c.low, borderRadius: 24, padding: 16, gap: 18, borderWidth: 1, borderColor: c.hairline, ...shadowSoft },
  carCard: { flexDirection: "row", alignItems: "center", gap: 16, backgroundColor: c.low, borderRadius: 24, padding: 8, borderWidth: 1, borderColor: c.hairline, ...shadowSoft },
  thumb: { width: 96, height: 64, borderRadius: 16, backgroundColor: c.surface },
  docsOk: { flexDirection: "row", alignItems: "center", gap: 16, backgroundColor: c.low, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: c.hairline },
  iconSq: { width: 48, height: 48, borderRadius: 14, backgroundColor: c.container, alignItems: "center", justifyContent: "center" },
  fromProfile: { fontFamily: f.bodySemi, fontSize: 11, color: c.greenText, backgroundColor: c.greenSoft, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: "hidden" },
  label: { fontFamily: f.bodyMed, fontSize: 12, color: c.onVariant },
  input: { height: 54, backgroundColor: c.low, borderRadius: 16, paddingHorizontal: 16, borderWidth: 1, borderColor: c.outlineVariant },
  inputErr: { borderColor: c.error },
  text: { fontFamily: f.body, fontSize: 14, color: c.onSurface, ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null) },
  prefix: { flexDirection: "row", alignItems: "center", gap: 8, borderRightWidth: 1, borderRightColor: c.hairline, paddingRight: 12, height: 24 },
  flag: { width: 20, height: 14, borderRadius: 2, overflow: "hidden" },
  dateBtn: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  daysChip: { fontFamily: f.bodySemi, fontSize: 11, color: c.onLime, backgroundColor: c.lime, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: "hidden" },
  err: { fontFamily: f.body, fontSize: 12, color: c.error },
  option: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, borderWidth: 1, borderColor: "transparent", backgroundColor: c.container, paddingHorizontal: 16, paddingVertical: 14 },
  optionOn: { borderColor: c.ink, backgroundColor: c.low },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: c.outline, alignItems: "center", justifyContent: "center" },
  radioOn: { backgroundColor: c.primary, borderColor: c.primary },
  summary: { backgroundColor: c.low, borderRadius: 24, padding: 18, gap: 12, borderWidth: 1, borderColor: c.hairline, ...shadowSoft },
  sumRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16 },
  sumKey: { fontFamily: f.body, fontSize: 14, color: c.onVariant, flexShrink: 1 },
  sumVal: { fontFamily: f.bodyMed, fontSize: 14, color: c.onSurface },
  mapBtn: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, backgroundColor: c.lime },
  alert: { flexDirection: "row", gap: 8, alignItems: "center", borderRadius: 16, backgroundColor: c.errorSoft, padding: 12 },
  bar: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 16, borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: c.sheet, ...shadowSoft, shadowOffset: { width: 0, height: -4 } },
}));

import { router } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, AppState, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BackHeader } from "../components/Header";
import { DarkButton, FadeIn, GoldButton, Icon, IconCircle, tap, type IconName } from "../components/ui";
import { loginEnabled, sendOtp, verifyOtp, type Channel, type SendOk } from "../lib/authApi";
import { authText } from "../lib/authText";
import { formatPhoneLocal } from "../lib/format";
import { apiLocale } from "../lib/i18n";
import { useProfile } from "../lib/profile";
import { useStore } from "../lib/store";
import { c, f, t } from "../lib/theme";

// Akkauntga kirish: 1) ism + telefon raqam, 2) Telegram botdan (yoki SMS'dan) kelgan 6 xonali kod.
// Telegram: raqam botda birinchi marta bo'lsa bot ochiladi, mijoz kontaktini ulashadi va bot kodni yuboradi;
// keyingi safar kod darhol botga keladi.
export default function Login() {
  const { locale } = useStore();
  const a = authText(locale);
  const insets = useSafeAreaInsets();
  const { profile, creds, loginWith } = useProfile();
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [left, setLeft] = useState(0);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [enabled, setEnabled] = useState<boolean | null>(true);
  const [channel, setChannel] = useState<Channel>("telegram");
  // "bot": raqamni botda tasdiqlash kerak; "telegram": kod botga yuborildi
  const [via, setVia] = useState<SendOk["via"]>();
  const [botUrl, setBotUrl] = useState<string | null>(null);
  const codeRef = useRef<ComponentRef<typeof TextInput>>(null);
  const tg = via === "bot" || via === "telegram";

  useEffect(() => {
    loginEnabled().then((v) => {
      setEnabled(v ? v.enabled : true);
      if (v) setChannel(v.via);
    });
  }, []);
  // Telegram'dan ilovaga qaytganda kod maydoniga fokus
  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "active" && step === "code") setTimeout(() => codeRef.current?.focus(), 300);
    });
    return () => sub.remove();
  }, [step]);

  const openBot = async (url = botUrl) => {
    if (!url) return;
    try {
      await Linking.openURL(url);
    } catch {
      setError(a.noTelegram);
    }
  };
  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => setLeft((x) => x - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);

  const request = async () => {
    if (name.trim().length < 2) return setError(a.errName);
    if (phone.length !== 9) return setError(a.errPhone);
    setError(null);
    setBusy(true);
    const r = await sendOtp(`+998${phone}`, apiLocale(locale));
    setBusy(false);
    if (!r.ok) {
      if (r.error === "wait" && r.retryIn) {
        // Kod yaqinda yuborilgan: kod kiritish bosqichiga o'tamiz
        setLeft(r.retryIn);
        if (channel === "telegram") setVia((v) => (v === "bot" ? v : "telegram"));
        setStep("code");
        return;
      }
      return setError(r.error === "phone" ? a.errPhone : r.error === "rate" ? a.errRate : r.error === "network" ? a.errNetwork : a.errSms);
    }
    setDevCode(r.devCode ?? null);
    setVia(r.via);
    setBotUrl(r.botUrl ?? null);
    setLeft(r.retryIn);
    setCode("");
    setStep("code");
    // Birinchi marta: botni darhol ochamiz (kontakt ulashish uchun)
    if (r.via === "bot" && r.botUrl) openBot(r.botUrl);
    else setTimeout(() => codeRef.current?.focus(), 350);
  };

  const confirm = async (value = code) => {
    if (value.length !== 6 || busy) return;
    setError(null);
    setBusy(true);
    const r = await verifyOtp(`+998${phone}`, value, name.trim(), creds);
    if (!r.ok) {
      setBusy(false);
      setCode("");
      return setError(r.error === "expired" ? a.errExpired : r.error === "too_many" ? a.errTooMany : r.error === "network" ? a.errNetwork : a.errWrong);
    }
    await loginWith(r.res);
    setBusy(false);
    tap("success");
    if (router.canGoBack()) router.back();
    else router.replace("/profile");
  };

  const onCode = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 6);
    setCode(d);
    if (error) setError(null);
    if (d.length === 6) confirm(d);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <BackHeader title={a.title} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: insets.bottom + 32 }} keyboardShouldPersistTaps="handled">
          <FadeIn style={{ alignItems: "center", gap: 10, paddingTop: 8 }}>
            <View style={s.badge}><Icon name={step === "phone" ? "smartphone" : tg ? "send" : "sms"} size={30} /></View>
            <Text style={[t.headlineMd, { textAlign: "center", fontSize: 22 }]}>{step === "phone" ? a.heroTitle : via === "bot" ? a.botTitle : tg ? a.codeTitleTg : a.codeTitle}</Text>
            <Text style={[t.bodySm, { textAlign: "center", maxWidth: 320 }]}>
              {step === "phone" ? a.heroSub : via === "bot" ? null : tg ? a.codeSentTg : a.codeSent(`+998 ${formatPhoneLocal(phone)}`)}
            </Text>
          </FadeIn>

          {enabled === false ? (
            <FadeIn delay={60} style={s.soon}>
              <Icon name="schedule" size={20} />
              <View style={{ flex: 1 }}>
                <Text style={t.labelLg}>{a.soonTitle}</Text>
                <Text style={[t.bodySm, { fontSize: 12 }]}>{a.soonText}</Text>
              </View>
            </FadeIn>
          ) : step === "phone" ? (
            <FadeIn delay={60} style={{ gap: 12 }}>
              <Text style={s.label}>{a.name}</Text>
              <View style={s.input}>
                <Icon name="person" size={20} color={c.outline} />
                <TextInput value={name} onChangeText={(v) => { setName(v); setError(null); }} placeholder={a.namePh} placeholderTextColor={c.outline} style={s.text} autoComplete="name" textContentType="name" maxLength={80} />
              </View>
              <Text style={s.label}>{a.phone}</Text>
              <View style={s.input}>
                <Text style={[t.labelLg, { fontFamily: f.display, color: c.primary }]}>+998</Text>
                <TextInput
                  value={formatPhoneLocal(phone)}
                  onChangeText={(v) => { setPhone(v.replace(/\D/g, "").replace(/^998(?=\d{9})/, "").slice(0, 9)); setError(null); }}
                  placeholder="90 123 45 67" placeholderTextColor={c.outline} keyboardType="phone-pad" style={[s.text, { fontSize: 17, letterSpacing: 0.5 }]}
                  autoComplete="tel" textContentType="telephoneNumber" returnKeyType="done" onSubmitEditing={request}
                />
              </View>
              {channel === "telegram" ? (
                <View style={s.note}>
                  <Icon name="send" size={16} />
                  <Text style={[t.bodySm, { fontSize: 12, flex: 1 }]}>{a.tgNote}</Text>
                </View>
              ) : null}
              {error ? <Text style={s.err}>{error}</Text> : null}
              <GoldButton label={channel === "telegram" ? a.getCodeTg : a.getCode} iconRight="arrow-forward" onPress={request} loading={busy} height={54} style={{ marginTop: 4 }} />
            </FadeIn>
          ) : (
            <FadeIn delay={60} style={{ gap: 14 }}>
              {via === "bot" ? (
                <View style={s.perks}>
                  {a.botSteps.map((line, i) => (
                    <View key={line} style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
                      <View style={s.num}><Text style={[t.labelLg, { color: c.primary }]}>{i + 1}</Text></View>
                      <Text style={[t.bodySm, { flex: 1 }]}>{line}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
              <Pressable onPress={() => codeRef.current?.focus()} style={s.boxes}>
                {Array.from({ length: 6 }).map((_, i) => {
                  const ch = code[i];
                  const on = i === code.length;
                  return (
                    <View key={i} style={[s.box, on && s.boxOn, !!error && s.boxErr, !!ch && { borderColor: c.goldBorder }]}>
                      <Text style={s.digit}>{ch ?? ""}</Text>
                    </View>
                  );
                })}
                <TextInput
                  ref={codeRef} value={code} onChangeText={onCode} keyboardType="number-pad" maxLength={6} autoFocus
                  autoComplete={Platform.OS === "android" ? "sms-otp" : "one-time-code"} textContentType="oneTimeCode"
                  style={s.hidden} caretHidden
                />
              </Pressable>
              {devCode ? <Text style={[t.labelMd, { color: c.secondary, textAlign: "center" }]}>{a.devCode(devCode)}</Text> : null}
              {error ? <Text style={[s.err, { textAlign: "center" }]}>{error}</Text> : null}
              {busy ? <ActivityIndicator color={c.primary} /> : <GoldButton label={a.confirm} icon="login" onPress={() => confirm()} height={54} />}
              {botUrl ? <DarkButton label={via === "bot" ? a.openBot : a.openTelegram} icon="send" onPress={() => openBot()} height={50} /> : null}
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Pressable onPress={() => { setStep("phone"); setError(null); setCode(""); }} hitSlop={8}>
                  <Text style={s.link}>{a.changePhone}</Text>
                </Pressable>
                {left > 0 ? (
                  <Text style={[t.labelMd, { color: c.outline }]}>{a.resendIn(left)}</Text>
                ) : (
                  <Pressable onPress={request} hitSlop={8}><Text style={s.link}>{a.resend}</Text></Pressable>
                )}
              </View>
            </FadeIn>
          )}

          {step === "phone" ? (
            <FadeIn delay={140} style={s.perks}>
              {a.perks.map(([icon, title, sub]) => (
                <View key={title} style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
                  <IconCircle name={icon as IconName} size={38} iconSize={19} bg={c.goldTint} />
                  <View style={{ flex: 1 }}>
                    <Text style={t.labelLg}>{title}</Text>
                    <Text style={[t.bodySm, { fontSize: 12 }]}>{sub}</Text>
                  </View>
                </View>
              ))}
            </FadeIn>
          ) : null}

          <View style={{ flexDirection: "row", gap: 6, alignItems: "flex-start" }}>
            <Icon name="lock-outline" size={14} color={c.outline} />
            <Text style={[t.labelSm, { color: c.outline, flex: 1, letterSpacing: 0.2 }]}>{a.privacy}</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  badge: { width: 72, height: 72, borderRadius: 36, backgroundColor: c.goldTint, borderWidth: 1, borderColor: c.goldBorder, alignItems: "center", justifyContent: "center" },
  label: { ...t.labelMd, color: c.onVariant, textTransform: "uppercase", marginBottom: -4 },
  input: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: c.container, borderRadius: 14, paddingHorizontal: 14, minHeight: 56, borderWidth: 1, borderColor: c.hairline },
  text: { flex: 1, fontFamily: f.body, fontSize: 15, color: c.onSurface, paddingVertical: 12, ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null) },
  err: { fontFamily: f.body, fontSize: 12.5, color: c.error },
  boxes: { flexDirection: "row", justifyContent: "center", gap: 8 },
  box: { width: 48, height: 58, borderRadius: 14, backgroundColor: c.container, borderWidth: 1, borderColor: c.hairline, alignItems: "center", justifyContent: "center" },
  boxOn: { borderColor: c.primary, borderWidth: 1.5 },
  boxErr: { borderColor: c.error },
  digit: { fontFamily: f.display, fontSize: 24, color: c.onSurface },
  hidden: { position: "absolute", width: "100%", height: "100%", opacity: 0.011, color: "transparent" },
  link: { ...t.labelLg, color: c.primary },
  perks: { backgroundColor: c.low, borderRadius: 20, padding: 16, gap: 14, borderWidth: 1, borderColor: c.hairline },
  note: { flexDirection: "row", gap: 8, alignItems: "flex-start", backgroundColor: c.goldTint, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: c.goldBorder },
  num: { width: 30, height: 30, borderRadius: 15, backgroundColor: c.goldTint, borderWidth: 1, borderColor: c.goldBorder, alignItems: "center", justifyContent: "center" },
  soon: { flexDirection: "row", gap: 12, alignItems: "flex-start", backgroundColor: c.low, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: c.goldBorder },
});

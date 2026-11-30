import { LinearGradient } from "expo-linear-gradient";
import { useState, type ReactNode } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { BackHeader } from "../components/Header";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Dot, Icon, IconCircle, type IconName } from "../components/ui";
import { site, telegramHref, whatsappHref } from "../lib/site";
import { apiLocale } from "../lib/i18n";
import { useStore } from "../lib/store";
import { c, f, t } from "../lib/theme";

function Item({ icon, label, value, sub, action }: { icon: IconName; label: string; value: string; sub?: string; action?: ReactNode }) {
  return (
    <View style={s.item}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1, minWidth: 0 }}>
        <IconCircle name={icon} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[t.labelSm, { color: c.onVariant, textTransform: "uppercase" }]}>{label}</Text>
          <Text style={[t.labelLg, { fontSize: 15 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{value}</Text>
          {sub ? <Text style={[t.bodySm, { color: "rgba(209,197,180,0.8)" }]} numberOfLines={1}>{sub}</Text> : null}
        </View>
      </View>
      {action}
    </View>
  );
}

function SmallBtn({ label, icon, onPress, gold }: { label?: string; icon: IconName; onPress: () => void; gold?: boolean }) {
  const inner = (
    <>
      <Icon name={icon} size={15} color={gold ? c.onPrimary : c.primary} />
      {label ? <Text style={[t.labelMd, { fontFamily: f.display, fontSize: 11, color: gold ? c.onPrimary : c.primary }]}>{label}</Text> : null}
    </>
  );
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.95 : 1 }] })}>
      {gold ? (
        <LinearGradient colors={[c.primaryFixed, c.primary]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={s.smallBtn}>{inner}</LinearGradient>
      ) : (
        <View style={[s.smallBtn, { backgroundColor: c.highest }]}>{inner}</View>
      )}
    </Pressable>
  );
}

function Faq({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Pressable onPress={() => setOpen((v) => !v)} style={s.faq}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Text style={[t.labelLg, { flex: 1 }]}>{q}</Text>
        <Icon name={open ? "expand-less" : "expand-more"} size={22} />
      </View>
      {open ? <Text style={[t.bodySm, { lineHeight: 20 }]}>{a}</Text> : null}
    </Pressable>
  );
}

// Yordam va qo'llab-quvvatlash: aloqa, ko'p beriladigan savollar, ijara shartlari
export default function Support() {
  const { t: d, locale } = useStore();
  const insets = useSafeAreaInsets();
  const call = () => Linking.openURL(site.phoneHref);
  const web = (path: string) => Linking.openURL(`${site.website}/${apiLocale(locale)}/${path}`).catch(() => {});
  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <BackHeader title={d.account.support} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 32 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flex: 1 }}>
            <Text style={t.headlineLgMobile}>{d.contacts.title}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}>
              <Dot size={8} />
              <Text style={t.bodySm}>{d.contacts.lead}</Text>
            </View>
          </View>
          <IconCircle name="headset-mic" bg={c.container} />
        </View>

        {/* To'g'ridan-to'g'ri aloqa */}
        <View style={s.card}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingBottom: 4 }}>
            <Text style={[t.labelMd, { color: c.primary, textTransform: "uppercase" }]}>{d.contacts.direct}</Text>
            <Text style={s.mini}>{d.contacts.fast}</Text>
          </View>
          <Item icon="call" label={d.contacts.phone} value={site.phone} action={<SmallBtn gold icon="phone-forwarded" onPress={call} />} />
          <Item icon="send" label={d.contacts.telegram} value={site.telegram ? `@${site.telegram}` : site.phone} sub={d.contacts.telegramSub}
            action={<SmallBtn icon="arrow-outward" onPress={() => Linking.openURL(telegramHref).catch(() => {})} />} />
          <Item icon="chat" label={d.contacts.whatsapp} value={site.phone} sub={d.contacts.whatsappSub}
            action={<SmallBtn icon="arrow-outward" onPress={() => Linking.openURL(whatsappHref).catch(() => {})} />} />
          <Item icon="photo-camera" label={d.contacts.instagram} value={`@${site.instagram}`}
            action={<SmallBtn icon="arrow-outward" onPress={() => Linking.openURL(site.instagramHref)} />} />
          <Item icon="language" label={d.contacts.website} value={site.website.replace("https://", "")}
            action={<SmallBtn icon="arrow-outward" onPress={() => Linking.openURL(site.website)} />} />
        </View>

        {/* Ko'p beriladigan savollar */}
        <View style={s.card}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingBottom: 4 }}>
            <Icon name="help-outline" size={20} />
            <Text style={t.headlineSm}>{d.account.faq}</Text>
          </View>
          {d.faq.map((x) => <Faq key={x.q} q={x.q} a={x.a} />)}
          <Pressable onPress={() => web("terms")} style={s.faq}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Icon name="description" size={20} />
              <Text style={[t.labelLg, { flex: 1 }]}>{d.account.terms}</Text>
              <Icon name="arrow-outward" size={18} />
            </View>
          </Pressable>
        </View>

        {/* Ish tartibi */}
        <View style={s.card}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingBottom: 4 }}>
            <Icon name="schedule" size={20} />
            <Text style={t.headlineSm}>{d.contacts.hoursTitle}</Text>
          </View>
          {d.contacts.hours.map((h) => (
            <View key={h.title} style={s.row}>
              <View style={s.square}><Icon name={h.icon as IconName} size={18} /></View>
              <View style={{ flex: 1 }}>
                <Text style={t.labelMd}>{h.title}</Text>
                <Text style={t.bodySm}>{h.text}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Ofis manzili (mijozdan kelguncha) */}
        <View style={s.card}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Icon name="pin-drop" size={20} />
            <Text style={t.headlineSm}>{d.contacts.officeTitle}</Text>
          </View>
          <Text style={t.bodySm}>{d.contacts.officeSoon}</Text>
        </View>

        {/* Yordam */}
        <LinearGradient colors={[c.low, c.container, c.low]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.card, { flexDirection: "row", gap: 12 }]}>
          <View style={[s.square, { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(232,193,118,0.15)" }]}><Icon name="support-agent" size={24} /></View>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={[t.headlineSm, { color: c.primary, flexShrink: 1 }]}>{d.contacts.supportTitle}</Text>
              <Text style={s.badge247} numberOfLines={1}>24/7</Text>
            </View>
            <Text style={[t.bodySm, { lineHeight: 21 }]}>{d.contacts.supportText}</Text>
            <Pressable onPress={call} style={s.supportBtn}>
              <Icon name="call" size={16} color={c.onPrimary} />
              <Text style={[t.labelMd, { fontFamily: f.display, color: c.onPrimary }]}>{d.contacts.supportBtn}</Text>
            </Pressable>
          </View>
        </LinearGradient>

        <Pressable accessibilityRole="link" onPress={() => web("privacy")} style={{ alignSelf: "center", padding: 8 }}>
          <Text style={[t.bodySm, { textDecorationLine: "underline" }]}>{d.contacts.privacy}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: c.low, borderRadius: 18, padding: 16, gap: 12, borderWidth: 1, borderColor: c.hairline },
  faq: { backgroundColor: c.container, borderRadius: 12, padding: 14, gap: 8 },
  mini: { ...t.labelSm, color: c.onVariant, backgroundColor: c.container, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: "hidden" },
  item: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, backgroundColor: c.container, borderRadius: 12, padding: 14 },
  smallBtn: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 8, minWidth: 36, justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12, backgroundColor: "rgba(32,31,31,0.7)", borderRadius: 12, padding: 12 },
  square: { width: 32, height: 32, borderRadius: 8, backgroundColor: c.highest, alignItems: "center", justifyContent: "center", marginTop: 2 },
  badge247: { flexShrink: 0, fontFamily: f.extra, fontSize: 10, color: c.onPrimary, backgroundColor: c.primary, paddingHorizontal: 6, borderRadius: 4, overflow: "hidden" },
  supportBtn: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", marginTop: 8, backgroundColor: c.primary, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 },
});

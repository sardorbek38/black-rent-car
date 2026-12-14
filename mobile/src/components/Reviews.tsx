import { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { fetchReviews, sendReview, type ReviewError, type Reviews as Data } from "../lib/api";
import { apiLocale, type Dict, type Locale } from "../lib/i18n";
import { c, f, t, themed } from "../lib/theme";
import { GoldButton, Icon, SectionTitle, Skeleton } from "./ui";

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <View style={{ flexDirection: "row" }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name={value >= i - 0.25 ? "star" : value >= i - 0.75 ? "star-half" : "star-border"} size={size} />
      ))}
    </View>
  );
}

/** Mashina sahifasidagi sharhlar: tasdiqlanganlari va yangi sharh yozish */
export function Reviews({ slug, locale, d }: { slug: string; locale: Locale; d: Dict }) {
  const r = d.reviews;
  const [data, setData] = useState<Data | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [error, setError] = useState<ReviewError | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");

  useEffect(() => { fetchReviews(slug).then((x) => { setData(x); setLoaded(true); }); }, [slug]);

  const submit = async () => {
    if (name.trim().length < 2) return setError("name");
    if (!rating) return setError("rating");
    if (text.trim().length < 5) return setError("text");
    setError(null);
    setState("sending");
    const res = await sendReview({ slug, name: name.trim(), rating, text: text.trim(), locale: apiLocale(locale) });
    if (res.ok) return setState("done");
    setError(res.error);
    setState("idle");
  };

  const dateFmt = new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : locale === "en" ? "en-GB" : "uz-UZ", { day: "numeric", month: "long", year: "numeric" });

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <View style={{ flexShrink: 1 }}><SectionTitle title={r.title} /></View>
        {data?.average ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text style={[t.headlineSm, { fontFamily: f.display }]}>{data.average.toFixed(1)}</Text>
            <Stars value={data.average} size={15} />
            <Text style={[t.labelSm, { color: c.outline }]}>({data.count})</Text>
          </View>
        ) : null}
      </View>

      {!loaded ? (
        <View style={[s.card, { gap: 10 }]}>
          <Skeleton width="45%" height={14} />
          <Skeleton height={12} />
          <Skeleton width="70%" height={12} />
        </View>
      ) : null}
      {data && data.reviews.length === 0 ? <Text style={t.bodySm}>{r.empty}</Text> : null}
      {data?.reviews.slice(0, 10).map((x) => (
        <View key={x.id} style={s.card}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <Text style={[t.labelLg, { flexShrink: 1 }]} numberOfLines={1}>{x.name}</Text>
            <Stars value={x.rating} size={14} />
          </View>
          <Text style={[t.bodySm, { color: c.onSurface }]}>{x.text}</Text>
          <Text style={[t.labelSm, { color: c.outline }]}>{dateFmt.format(new Date(x.createdAt))}</Text>
        </View>
      ))}

      {state === "done" ? (
        <View style={[s.card, { flexDirection: "row", alignItems: "center", gap: 8 }]}>
          <Icon name="check-circle" size={20} />
          <Text style={[t.bodySm, { flex: 1, color: c.primary }]}>{r.thanks}</Text>
        </View>
      ) : !open ? (
        <Pressable onPress={() => setOpen(true)} style={s.writeBtn}>
          <Icon name="rate-review" size={18} />
          <Text style={[t.labelLg, { color: c.primary }]}>{r.write}</Text>
        </Pressable>
      ) : (
        <View style={[s.card, { gap: 12 }]}>
          <Text style={s.label}>{r.rating}</Text>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {[1, 2, 3, 4, 5].map((i) => (
              <Pressable key={i} onPress={() => { setRating(i); setError(null); }} hitSlop={4} accessibilityLabel={`${i}`}>
                <Icon name={rating >= i ? "star" : "star-border"} size={34} />
              </Pressable>
            ))}
          </View>
          <Text style={s.label}>{r.name}</Text>
          <TextInput value={name} onChangeText={setName} maxLength={60} style={s.input} placeholderTextColor={c.outline} />
          <Text style={s.label}>{r.text}</Text>
          <TextInput value={text} onChangeText={setText} maxLength={1000} multiline placeholder={r.textPh} placeholderTextColor={c.outline}
            style={[s.input, { minHeight: 90, textAlignVertical: "top", paddingTop: 12 }]} />
          {error ? <Text style={s.err}>{r.errors[error]}</Text> : null}
          <GoldButton label={state === "sending" ? r.sending : r.submit} loading={state === "sending"} onPress={submit} />
        </View>
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  card: { backgroundColor: c.low, borderRadius: 12, padding: 14, gap: 6 },
  writeBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 999, borderWidth: 1.5, borderColor: c.primary, paddingVertical: 12 },
  label: { ...t.labelMd, color: c.onVariant, textTransform: "uppercase", letterSpacing: 0.9 },
  input: { backgroundColor: c.lowest, borderRadius: 12, paddingHorizontal: 14, minHeight: 48, fontFamily: f.body, fontSize: 15, color: c.onSurface, ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null) },
  err: { fontFamily: f.body, fontSize: 12.5, color: c.error },
}));

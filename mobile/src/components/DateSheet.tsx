import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { rangeBlocked, startBlocked, type BusyRange } from "../lib/busy";
import type { Dict, Locale } from "../lib/i18n";
import { c, f, t, themed } from "../lib/theme";
import { MONTH } from "./DatePick";
import { GoldButton, Icon } from "./ui";

// v0 dizayni: pastdan chiqadigan "Sanalar" oynasi — oylik kalendar, band kunlar qizil chiziqli,
// olish va qaytarish oralig'i oltin bilan belgilanadi. Soat tanlash ham shu yerda.

export const MONTH_FULL = {
  uz: ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"],
  ru: ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};
const WEEK_HEAD = {
  uz: ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"],
  ru: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
  en: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
};
const LEGEND = {
  uz: ["Bo'sh", "Band", "Tanlangan"],
  ru: ["Свободно", "Занято", "Выбрано"],
  en: ["Free", "Busy", "Selected"],
};
const SHEET = {
  uz: { title: "Sanalar", clear: "Tozalash", pickup: "Olish", ret: "Qaytarish", time: "vaqti", pick: "Sanani tanlang" },
  ru: { title: "Даты", clear: "Сбросить", pickup: "Получение", ret: "Возврат", time: "время", pick: "Выберите дату" },
  en: { title: "Dates", clear: "Clear", pickup: "Pickup", ret: "Return", time: "time", pick: "Pick a date" },
};
export const sheetText = (l: Locale) => SHEET[l];

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const pad = (n: number) => String(n).padStart(2, "0");
const sod = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const sameDay = (a: Date, b: Date) => sod(a).getTime() === sod(b).getTime();
const at = (day: Date, h: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, 0);

/** Kun holati: band ranglar bo'yicha. "busy" — butun kun band, "partial" — bir qismi. */
export function dayState(busy: BusyRange[] | undefined, day: Date): "free" | "busy" | "partial" {
  if (!busy?.length) return "free";
  const now = Date.now();
  const from = new Date(Math.max(+sod(day), now));
  const to = new Date(+sod(day) + 86_400_000);
  if (from >= to) return "free";
  if (!rangeBlocked(busy, from, to)) return "free";
  // har soat bo'yicha: bitta soat ham bo'sh bo'lmasa — to'liq band
  for (let h = 0; h < 24; h++) {
    const x = at(day, h);
    if (+x < now) continue;
    if (!startBlocked(busy, x)) return "partial";
  }
  return "busy";
}

/** Oylik kalendar (v0: rounded-3xl karta, 7 ustun, 40px doiralar). Faqat ko'rish yoki tanlash uchun. */
export function MonthCalendar({ locale, busy, start, end, onPick, minDay, disabled }: {
  locale: Locale; busy?: BusyRange[]; start?: Date | null; end?: Date | null; onPick?: (d: Date) => void; minDay?: Date; disabled?: (d: Date) => boolean;
}) {
  const today = sod(new Date());
  const [month, setMonth] = useState(() => { const b = start ?? today; return new Date(b.getFullYear(), b.getMonth(), 1); });
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const lead = (first.getDay() + 6) % 7;
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))];
  while (cells.length % 7) cells.push(null);
  const canPrev = month > new Date(today.getFullYear(), today.getMonth(), 1);
  const min = sod(minDay ?? today);
  const leg = LEGEND[locale];

  return (
    <View style={s.cal}>
      <View style={s.calHead}>
        <Pressable disabled={!canPrev} onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} style={[s.nav, !canPrev && { opacity: 0.3 }]} hitSlop={6}>
          <Icon name="arrow-back" size={18} color={c.onSurface} />
        </Pressable>
        <Text style={{ fontFamily: f.display, fontSize: 14, color: c.onSurface }}>{MONTH_FULL[locale][month.getMonth()]} {month.getFullYear()}</Text>
        <Pressable onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} style={s.nav} hitSlop={6}>
          <Icon name="chevron-right" size={18} color={c.onSurface} />
        </Pressable>
      </View>
      <View style={s.row}>
        {WEEK_HEAD[locale].map((w) => <Text key={w} style={s.wd}>{w}</Text>)}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={s.row}>
          {cells.slice(r * 7, r * 7 + 7).map((day, i) => {
            if (!day) return <View key={i} style={s.cell} />;
            const past = day < min;
            const state = past ? "free" : dayState(busy, day);
            const isStart = !!start && sameDay(day, start);
            const isEnd = !!end && sameDay(day, end);
            const inside = !!start && !!end && day > sod(start) && day < sod(end);
            const off = past || state === "busy" || !!disabled?.(day);
            return (
              <View key={i} style={[s.cell, inside && s.inside, isStart && end && !sameDay(start!, end) && s.insideL, isEnd && start && !sameDay(start, end!) && s.insideR]}>
                <Pressable disabled={!onPick || off} onPress={() => onPick?.(day)} style={[s.day, (isStart || isEnd) && s.daySel]}>
                  <Text
                    style={[
                      s.dayText,
                      past && { color: c.muted40 },
                      state !== "free" && !past && { color: c.onVariant, textDecorationLine: state === "busy" ? "line-through" : "none", textDecorationColor: c.error },
                      inside && { color: c.primary },
                      (isStart || isEnd) && { color: c.onPrimary, fontFamily: f.display, textDecorationLine: "none" },
                    ]}
                  >
                    {day.getDate()}
                  </Text>
                  {state !== "free" && !past && !(isStart || isEnd) ? <View style={s.busyDot} /> : null}
                </Pressable>
              </View>
            );
          })}
        </View>
      ))}
      <View style={s.legend}>
        {[c.onSurface, c.error, c.primary].map((col, i) => (
          <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: col, opacity: i === 0 ? 0.8 : 1 }} />
            <Text style={{ fontFamily: f.body, fontSize: 11, color: c.onVariant }}>{leg[i]}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Pastdan chiqadigan sana oralig'i oynasi. focus: qaysi qutidan ochildi (olish yoki qaytarish). */
export function RangeSheet({ visible, start, end, focus = "start", onApply, onClose, locale, d, busy }: {
  visible: boolean; start: Date; end: Date; focus?: "start" | "end"; onApply: (start: Date, end: Date) => void; onClose: () => void; locale: Locale; d: Dict; busy?: BusyRange[];
}) {
  const insets = useSafeAreaInsets();
  const st = SHEET[locale];
  const [a, setA] = useState<Date | null>(start);
  const [b, setB] = useState<Date | null>(end);
  const [edit, setEdit] = useState<"start" | "end">(focus);
  useEffect(() => { if (visible) { setA(start); setB(end); setEdit(focus); } }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const now = new Date();
  const pick = (day: Date) => {
    if (edit === "start" || !a || (b && day < sod(a))) {
      const h = a?.getHours() ?? 10;
      const nextA = at(day, h);
      setA(nextA);
      if (!b || b <= nextA) setB(null);
      setEdit("end");
    } else {
      const h = b?.getHours() ?? a.getHours();
      let nextB = at(day, h);
      if (nextB <= a) nextB = new Date(+a + 86_400_000);
      setB(nextB);
    }
  };
  const hourOff = (h: number) => {
    if (edit === "start") {
      if (!a) return true;
      const x = at(a, h);
      return x < now || (!!busy && startBlocked(busy, x));
    }
    if (!b || !a) return true;
    const x = at(b, h);
    return x <= a || (!!busy && rangeBlocked(busy, a, x));
  };
  const setHour = (h: number) => {
    if (edit === "start" && a) { const x = at(a, h); setA(x); if (b && b <= x) setB(new Date(+x + 86_400_000)); }
    if (edit === "end" && b) setB(at(b, h));
  };
  const hourRef = useRef<ScrollViewInstance>(null);
  const curHour = (edit === "start" ? a : b)?.getHours() ?? 10;
  useEffect(() => {
    if (!visible) return;
    const id = setTimeout(() => hourRef.current?.scrollTo({ x: Math.max(0, (curHour - 2) * 72), animated: true }), 80);
    return () => clearTimeout(id);
  }, [visible, edit, curHour]);
  const conflict = !!a && !!b && !!busy && rangeBlocked(busy, a, b);
  const ready = !!a && !!b && b > a && !conflict;
  const cur = edit === "start" ? a : b;
  const box = (k: "start" | "end", v: Date | null) => (
    <Pressable onPress={() => setEdit(k)} style={[s.box, edit === k && s.boxOn]}>
      <Text style={s.boxLabel}>{k === "start" ? st.pickup : st.ret}</Text>
      <Text style={s.boxValue} numberOfLines={1}>{v ? `${v.getDate()} ${MONTH[locale][v.getMonth()]}, ${pad(v.getHours())}:00` : st.pick}</Text>
    </Pressable>
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} />
      <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
        <View style={s.handle} />
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={{ fontFamily: f.display, fontSize: 18, color: c.onSurface }}>{st.title}</Text>
          <Pressable onPress={onClose} style={s.close} hitSlop={6} accessibilityLabel="Close"><Icon name="close" size={18} color={c.onSurface} /></Pressable>
        </View>
        <View style={{ flexDirection: "row", gap: 12 }}>
          {box("start", a)}
          {box("end", b)}
        </View>
        <MonthCalendar locale={locale} busy={busy} start={a} end={b} onPick={pick} />
        {cur ? (
          <View style={{ gap: 8 }}>
            <Text style={s.boxLabel}>{edit === "start" ? st.pickup : st.ret} {st.time}</Text>
            <ScrollView ref={hourRef} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {HOURS.map((h) => {
                const on = cur.getHours() === h;
                const off = hourOff(h);
                return (
                  <Pressable key={h} disabled={off && !on} onPress={() => setHour(h)} style={[s.hour, on && s.hourOn, off && !on && { opacity: 0.3 }]}>
                    <Text style={[s.hourText, on && { color: c.onPrimary, fontFamily: f.display }]}>{pad(h)}:00</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}
        {conflict ? <Text style={[t.bodySm, { color: c.error }]}>{d.form.errors.busy}</Text> : null}
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Pressable onPress={() => { setA(null); setB(null); setEdit("start"); }} style={s.clear}>
            <Text style={{ fontFamily: f.bodyMed, fontSize: 14, color: c.onSurface }}>{st.clear}</Text>
          </Pressable>
          <GoldButton label={d.form.done} disabled={!ready} onPress={() => { if (a && b) onApply(a, b); onClose(); }} style={{ flex: 2 }} />
        </View>
      </View>
    </Modal>
  );
}

const s = themed(() => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(24,26,23,0.45)" },
  sheet: { backgroundColor: c.surface, borderTopLeftRadius: 32, borderTopRightRadius: 32, borderTopWidth: 1, borderColor: c.hairline, paddingHorizontal: 20, paddingTop: 12, gap: 16 },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: c.container },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.low, alignItems: "center", justifyContent: "center" },
  box: { flex: 1, backgroundColor: c.low, borderRadius: 16, borderWidth: 1, borderColor: c.hairline, paddingHorizontal: 16, paddingVertical: 12 },
  boxOn: { borderColor: c.goldBorder },
  boxLabel: { fontFamily: f.body, fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase", color: c.onVariant },
  boxValue: { fontFamily: f.display, fontSize: 14, color: c.onSurface, marginTop: 4 },
  cal: { backgroundColor: c.low, borderRadius: 24, borderWidth: 1, borderColor: c.hairline, padding: 16 },
  calHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  nav: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.container, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row" },
  wd: { flex: 1, textAlign: "center", fontFamily: f.bodyMed, fontSize: 11, color: c.onVariant, paddingBottom: 8 },
  cell: { flex: 1, alignItems: "center", marginVertical: 2 },
  inside: { backgroundColor: c.goldTint },
  insideL: { backgroundColor: c.goldTint, borderTopLeftRadius: 999, borderBottomLeftRadius: 999 },
  insideR: { backgroundColor: c.goldTint, borderTopRightRadius: 999, borderBottomRightRadius: 999 },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  daySel: { backgroundColor: c.primary },
  dayText: { fontFamily: f.body, fontSize: 14, color: c.onSurface, fontVariant: ["tabular-nums"] },
  busyDot: { position: "absolute", bottom: 4, width: 4, height: 4, borderRadius: 2, backgroundColor: c.error },
  legend: { flexDirection: "row", alignItems: "center", gap: 16, borderTopWidth: 1, borderTopColor: c.hairline, paddingTop: 12, marginTop: 12 },
  hour: { width: 66, height: 36, borderRadius: 999, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.low, alignItems: "center", justifyContent: "center" },
  hourOn: { backgroundColor: c.primary, borderColor: c.primary },
  hourText: { fontFamily: f.bodyMed, fontSize: 13, color: c.onSurface },
  clear: { flex: 1, height: 56, borderRadius: 16, borderWidth: 1, borderColor: c.hairline, backgroundColor: c.low, alignItems: "center", justifyContent: "center" },
}));

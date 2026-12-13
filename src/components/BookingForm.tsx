"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import type { Dict, Locale } from "@/lib/i18n";
import { dailyRate, discountOf, formatSum, rentalDays } from "@/lib/format";
import { parseBusy, rangeBlocked, type BusyJson, type BusyRange } from "@/lib/busy";
import { AvailabilityCalendar } from "./AvailabilityCalendar";
import { Icon } from "./Icon";
import { DocumentUpload, emptyDocs } from "./DocumentUpload";
import type { Point } from "./MapPicker";

// Xarita faqat brauzerda va kerak bo'lganda yuklanadi
const MapPicker = dynamic(() => import("./MapPicker").then((m) => m.MapPicker), {
  ssr: false,
  loading: () => <div className="h-56 animate-pulse rounded-xl border border-line bg-raised/50 sm:h-64" />,
});

type CarPrices = { id: string; slug: string; pricePerDay: number | null; price3Days: number | null; price7Days: number | null };

function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function initial(dateStr: string | undefined, fallbackDays: number) {
  const d = dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? new Date(`${dateStr}T10:00`) : new Date(Date.now() + fallbackDays * 86_400_000);
  if (!dateStr) d.setHours(10, 0, 0, 0);
  return toLocalInput(d);
}

function withDate(value: string, day: Date) {
  const t = new Date(value);
  const h = isNaN(+t) ? 10 : t.getHours(), m = isNaN(+t) ? 0 : t.getMinutes();
  return toLocalInput(new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m));
}

const shortFmt = (d: Date) =>
  new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(d);

function formatPhoneInput(v: string) {
  const d = v.replace(/\D/g, "").replace(/^998/, "").slice(0, 9);
  const parts = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean);
  return parts.join(" ");
}

export function BookingForm({ car, locale, t }: { car: CarPrices; locale: Locale; t: Dict }) {
  const router = useRouter();
  const sp = useSearchParams();
  const start = sp.get("start") ?? undefined;
  const end = sp.get("end") ?? undefined;
  const f = t.form;
  const [form, setForm] = useState({
    // Sanalar faqat brauzerda qo'yiladi: sahifa oldindan (eski sanada) tayyorlanadi
    name: "", phone: "", startAt: "", endAt: "",
    pickupType: "OFFICE" as "OFFICE" | "DELIVERY", address: "", comment: "", website: "",
    returnType: "OFFICE" as "OFFICE" | "DELIVERY", retAddress: "",
  });
  const [point, setPoint] = useState<Point | null>(null);
  const [retPoint, setRetPoint] = useState<Point | null>(null);
  const [retSame, setRetSame] = useState(true);
  const [docs, setDocs] = useState(emptyDocs);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState<BusyRange[] | null>(null);
  const [pickNext, setPickNext] = useState<"start" | "end">("start");
  const [datesTouched, setDatesTouched] = useState(false);
  const alertRef = useRef<HTMLParagraphElement>(null);
  // Promo-kod: "Qo'llash" bosilganda server tekshiradi, chegirma narxda darhol ko'rinadi
  const [promoOpen, setPromoOpen] = useState(false);
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState<{ code: string; percent: number } | null>(null);
  const [promoErr, setPromoErr] = useState("");
  const [promoBusy, setPromoBusy] = useState(false);
  async function applyPromo() {
    const code = promoInput.trim();
    if (!code) return;
    setPromoBusy(true);
    setPromoErr("");
    try {
      const res = await fetch("/api/promo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.code) setPromo({ code: data.code, percent: data.percent });
      else setPromoErr(f.promo.errors[(data.error as keyof typeof f.promo.errors)] ?? f.promo.errors.invalid);
    } catch {
      setPromoErr(f.errors.server);
    }
    setPromoBusy(false);
  }
  useEffect(() => {
    if (Object.values(errors).some(Boolean)) alertRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [errors]);

  useEffect(() => {
    setForm((p) => ({ ...p, startAt: initial(start, 1), endAt: initial(end, 2) }));
  }, [start, end]);

  // Band vaqtlar har safar yangidan olinadi (sahifa keshlanadi, bandlik keshlanmasin)
  const loadBusy = useCallback(async () => {
    try {
      const res = await fetch(`/api/cars/${encodeURIComponent(car.slug)}/busy`, { cache: "no-store" });
      const data = (await res.json()) as { busy?: BusyJson[] };
      setBusy(parseBusy(data.busy ?? []));
    } catch {
      setBusy([]); // yuklanmasa ham bron qilish mumkin, server baribir tekshiradi
    }
  }, [car.slug]);
  useEffect(() => { loadBusy(); }, [loadBusy]);

  const days = useMemo(() => {
    const s = new Date(form.startAt), e = new Date(form.endAt);
    return isNaN(+s) || isNaN(+e) || e <= s ? null : rentalDays(s, e);
  }, [form.startAt, form.endAt]);
  const rate = days ? dailyRate(car, days) : null;
  const full = days && rate ? rate * days : null;
  const discount = promo ? discountOf(full, promo.percent) : null;
  const conflict = !!(busy && days && rangeBlocked(busy, new Date(form.startAt), new Date(form.endAt)));

  // Taklif qilingan sanalar band bo'lsa (mijoz hali o'zi tanlamagan), eng yaqin bo'sh kunlarga suramiz
  useEffect(() => {
    if (datesTouched || !busy || !conflict) return;
    const s0 = new Date(form.startAt), e0 = new Date(form.endAt);
    const len = e0.getTime() - s0.getTime();
    for (let k = 1; k <= 90; k++) {
      const s = new Date(s0.getFullYear(), s0.getMonth(), s0.getDate() + k, s0.getHours(), s0.getMinutes());
      const e = new Date(s.getTime() + len);
      if (!rangeBlocked(busy, s, e)) {
        setForm((p) => ({ ...p, startAt: toLocalInput(s), endAt: toLocalInput(e) }));
        return;
      }
    }
  }, [busy, conflict, datesTouched, form.startAt, form.endAt]);

  function pickDay(day: Date) {
    const startDay = new Date(form.startAt);
    const sameAsStart = startDay.toDateString() === day.toDateString();
    if (pickNext === "start" || isNaN(+startDay) || day < startDay) {
      const next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
      setForm((p) => ({ ...p, startAt: withDate(p.startAt, day), endAt: withDate(p.endAt, next) }));
      setPickNext("end");
    } else if (!sameAsStart) {
      setForm((p) => ({ ...p, endAt: withDate(p.endAt, day) }));
      setPickNext("start");
    }
    setDatesTouched(true);
    setErrors((e) => ({ ...e, startAt: "", endAt: "", form: "" }));
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (k === "startAt" || k === "endAt") setDatesTouched(true);
    setForm((p) => ({ ...p, [k]: k === "phone" ? formatPhoneInput(e.target.value) : e.target.value }));
  };

  // Qaytarish manzili yetkazish manzili bilan bir xil bo'lishi mumkin
  const sameReturn = form.pickupType === "DELIVERY" && retSame;

  function validate() {
    const er: Record<string, string> = {};
    if (form.name.trim().length < 2) er.name = f.errors.name;
    if (form.phone.replace(/\D/g, "").length !== 9) er.phone = f.errors.phone;
    if (!days) er.endAt = f.errors.dates;
    if (new Date(form.startAt).getTime() < Date.now() - 60 * 60 * 1000) er.startAt = f.errors.past;
    if (days && conflict) er.endAt = f.errors.busy;
    if (form.pickupType === "DELIVERY" && form.address.trim().length < 3) er.address = f.errors.address;
    if (form.returnType === "DELIVERY" && !sameReturn && form.retAddress.trim().length < 3) er.returnAddress = f.errors.returnAddress;
    if (Object.values(docs).some((d) => d.state === "uploading")) er.docs = f.docs.wait;
    return er;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const er = validate();
    setErrors(er);
    if (Object.keys(er).length) return;
    setSending(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name, comment: form.comment, website: form.website, pickupType: form.pickupType,
          address: form.pickupType === "DELIVERY" ? form.address : "",
          lat: form.pickupType === "DELIVERY" ? point?.lat : undefined,
          lng: form.pickupType === "DELIVERY" ? point?.lng : undefined,
          returnType: form.returnType,
          ...(form.returnType === "DELIVERY" && (sameReturn
            ? { returnAddress: form.address, returnLat: point?.lat, returnLng: point?.lng }
            : { returnAddress: form.retAddress, returnLat: retPoint?.lat, returnLng: retPoint?.lng })),
          carId: car.id,
          phone: `+998${form.phone.replace(/\D/g, "")}`,
          startAt: new Date(form.startAt).toISOString(),
          endAt: new Date(form.endAt).toISOString(),
          locale,
          documents: Object.values(docs).map((d) => d.id).filter(Boolean),
          promoCode: promo?.code,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        setErrors({ endAt: f.errors.busy });
        setSending(false);
        loadBusy();
        return;
      }
      if (!res.ok) {
        if (data.field === "promo") {
          setPromo(null);
          setPromoOpen(true);
          setPromoErr(f.promo.errors[(data.reason as keyof typeof f.promo.errors)] ?? f.promo.errors.invalid);
          setErrors({ form: f.errors.promo });
          setSending(false);
          return;
        }
        if (data.field === "address" || data.field === "returnAddress") {
          setErrors({ [data.field]: f.errors[data.field as "address"] });
          setSending(false);
          return;
        }
        setErrors({ form: res.status === 429 ? f.errors.rate : (data.field && f.errors[data.field as keyof typeof f.errors]) || f.errors.server });
        setSending(false);
        return;
      }
      router.push(`/${locale}/booking/${data.code}${data.key ? `?k=${data.key}` : ""}`);
    } catch {
      setErrors({ form: f.errors.server });
      setSending(false);
    }
  }

  const err = (k: string) => errors[k] && <p className="mt-1.5 text-xs text-danger">{errors[k]}</p>;

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <label className="block">
        <span className="label">{f.name}</span>
        <div className="relative">
          <Icon name="person" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-dim" />
          <input className="field !pl-11" value={form.name} onChange={set("name")} placeholder={f.namePh} autoComplete="name" />
        </div>
        {err("name")}
      </label>
      <label className="block">
        <span className="label">{f.phone}</span>
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-gold">+998</span>
          <input className="field !pl-16" value={form.phone} onChange={set("phone")} placeholder="90 123 45 67" inputMode="tel" autoComplete="tel-national" />
        </div>
        {err("phone")}
      </label>
      <AvailabilityCalendar
        busy={busy}
        start={isNaN(+new Date(form.startAt)) ? null : new Date(form.startAt)}
        end={isNaN(+new Date(form.endAt)) ? null : new Date(form.endAt)}
        pickNext={pickNext}
        onPick={pickDay}
        locale={locale}
        t={t}
      />
      {busy && busy.length > 0 && (
        <div className="text-xs text-muted">
          <p className="label !mb-1">{f.cal.busyList}</p>
          <ul className="space-y-0.5">
            {busy.slice(0, 5).map((b) => (
              <li key={+b.start} className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-danger" />{shortFmt(b.start)} → {shortFmt(b.end)}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
        <label className="block">
          <span className="label">{f.start}</span>
          <input type="datetime-local" className="field" value={form.startAt} onChange={set("startAt")} />
          {err("startAt")}
        </label>
        <label className="block">
          <span className="label">{f.end}</span>
          <input type="datetime-local" className="field" value={form.endAt} onChange={set("endAt")} />
          {errors.endAt ? err("endAt") : conflict && <p className="mt-1.5 text-xs text-danger">{f.errors.busy}</p>}
        </label>
      </div>
      <fieldset>
        <legend className="label">{f.pickup}</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["OFFICE", "DELIVERY"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setForm((p) => ({ ...p, pickupType: v }))}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold transition ${
                form.pickupType === v ? "border-gold bg-gold/10 text-gold" : "border-line bg-card text-muted hover:text-fg"
              }`}
              aria-pressed={form.pickupType === v}
            >
              <Icon name={v === "OFFICE" ? "storefront" : "local_shipping"} className="!text-[18px]" />
              {v === "OFFICE" ? f.office : f.delivery}
            </button>
          ))}
        </div>
      </fieldset>
      {form.pickupType === "DELIVERY" && (
        <label className="block">
          <span className="label">{f.address}</span>
          <input className="field" value={form.address} onChange={set("address")} placeholder={f.addressPh} autoComplete="street-address" />
          {err("address")}
        </label>
      )}
      {form.pickupType === "DELIVERY" && (
        <MapPicker
          value={point}
          onPick={setPoint}
          onAddress={(a) => { setForm((p) => ({ ...p, address: a })); setErrors((e) => ({ ...e, address: "" })); }}
          locale={locale}
          t={f.map}
        />
      )}
      <fieldset>
        <legend className="label">{f.returnPlace}</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["OFFICE", "DELIVERY"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setForm((p) => ({ ...p, returnType: v }))}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold transition ${
                form.returnType === v ? "border-gold bg-gold/10 text-gold" : "border-line bg-card text-muted hover:text-fg"
              }`}
              aria-pressed={form.returnType === v}
            >
              <Icon name={v === "OFFICE" ? "storefront" : "home_pin"} className="!text-[18px]" />
              {v === "OFFICE" ? f.returnOffice : f.returnPickup}
            </button>
          ))}
        </div>
      </fieldset>
      {form.returnType === "DELIVERY" && form.pickupType === "DELIVERY" && (
        <label className="flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={retSame} onChange={(e) => setRetSame(e.target.checked)} className="h-4 w-4 accent-[#c9a45c]" />
          {f.sameAddress}
        </label>
      )}
      {form.returnType === "DELIVERY" && !sameReturn && (
        <>
          <label className="block">
            <span className="label">{f.returnAddress}</span>
            <input className="field" value={form.retAddress} onChange={set("retAddress")} placeholder={f.returnAddressPh} />
            {err("returnAddress")}
          </label>
          <MapPicker
            value={retPoint}
            onPick={setRetPoint}
            onAddress={(a) => { setForm((p) => ({ ...p, retAddress: a })); setErrors((e) => ({ ...e, returnAddress: "" })); }}
            locale={locale}
            t={f.map}
          />
        </>
      )}
      <DocumentUpload value={docs} onChange={setDocs} t={f.docs} optional={f.optional} />
      <label className="block">
        <span className="label flex justify-between">{f.comment}<span className="normal-case tracking-normal text-dim">{f.optional}</span></span>
        <textarea className="field min-h-20 resize-y" value={form.comment} onChange={set("comment")} placeholder={f.commentPh} rows={2} />
      </label>
      {/* honeypot: odamlar ko'rmaydi */}
      <input type="text" name="website" value={form.website} onChange={set("website")} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

      {promo ? (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-gold/50 bg-gold/10 px-4 py-3 text-sm">
          <span className="flex items-center gap-2 text-gold"><Icon name="sell" className="!text-[18px]" />{f.promo.applied}: <b>{promo.code}</b> (−{promo.percent}%)</span>
          <button type="button" onClick={() => { setPromo(null); setPromoInput(""); }} className="text-xs font-semibold text-muted hover:text-fg">{f.promo.remove}</button>
        </div>
      ) : !promoOpen ? (
        <button type="button" onClick={() => setPromoOpen(true)} className="flex items-center gap-2 text-sm font-semibold text-gold hover:underline">
          <Icon name="sell" className="!text-[18px]" />{f.promo.toggle}
        </button>
      ) : (
        <div>
          <span className="label">{f.promo.label}</span>
          <div className="flex gap-2">
            <input className="field uppercase" value={promoInput} maxLength={20} autoCapitalize="characters" autoComplete="off"
              onChange={(e) => { setPromoInput(e.target.value); setPromoErr(""); }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyPromo(); } }} placeholder="BLACK10" />
            <button type="button" onClick={applyPromo} disabled={promoBusy || !promoInput.trim()} className="btn-ghost shrink-0 !px-5 disabled:opacity-50">
              {promoBusy ? f.promo.checking : f.promo.apply}
            </button>
          </div>
          {promoErr && <p className="mt-1.5 text-xs text-danger">{promoErr}</p>}
        </div>
      )}

      <div className="space-y-2 rounded-xl border border-line bg-ink/60 p-4 text-sm">
        <div className="flex justify-between text-muted"><span>{f.days}</span><span className="text-fg">{days ? `${days} ${f.dayUnit}` : "—"}</span></div>
        {discount ? (
          <div className="flex justify-between text-muted"><span>{f.promo.discount} ({promo!.percent}%)</span><span className="text-gold">−{formatSum(discount)} {t.common.sum}</span></div>
        ) : null}
        <div className="flex items-baseline justify-between border-t border-line pt-2">
          <span className="font-display text-[12px] font-bold uppercase tracking-[0.08em]">{f.total}</span>
          <span className="font-display text-xl font-bold text-gold">
            {full ? <>{discount ? <s className="mr-2 text-sm font-normal text-dim">{formatSum(full)}</s> : null}{formatSum(full - (discount ?? 0))} {t.common.sum}</> : f.totalTbd}
          </span>
        </div>
      </div>

      {/* Xato tugma yonida ham ko'rinsin: telefonda maydonning o'zi ekrandan tashqarida qolishi mumkin */}
      {(() => {
        const msg = errors.form || ["name", "phone", "startAt", "endAt", "address", "returnAddress", "docs"].map((k) => errors[k]).find(Boolean);
        return msg ? <p ref={alertRef} role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm text-danger">{msg}</p> : null;
      })()}
      <button className="btn-gold w-full !py-4" disabled={sending}>
        {sending ? f.sending : f.submit}
        {!sending && <Icon name="arrow_forward" className="!text-[18px]" />}
      </button>
      <p className="flex gap-2 text-xs text-muted"><Icon name="verified_user" className="!text-[16px] text-gold" />{f.note}</p>
    </form>
  );
}

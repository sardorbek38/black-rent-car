"use client";
import { useState } from "react";
import type { Dict, Locale } from "@/lib/i18n";
import { Icon } from "./Icon";

export function ReviewForm({ carId, locale, t }: { carId: string; locale: Locale; t: Dict["reviews"] }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [text, setText] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState<keyof Dict["reviews"]["errors"] | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");

  if (state === "done")
    return <p className="flex items-center gap-2 rounded-xl border border-gold/40 bg-gold/10 p-4 text-sm text-gold"><Icon name="check_circle" />{t.thanks}</p>;
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-outline !px-5 !py-2.5 !text-xs">
        <Icon name="rate_review" className="!text-[18px]" />{t.write}
      </button>
    );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) return setError("name");
    if (!rating) return setError("rating");
    if (text.trim().length < 5) return setError("text");
    setError(null);
    setState("sending");
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ carId, name, rating, text, locale, website }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) return setState("done");
      setError(res.status === 429 ? "rate" : (["name", "rating", "text"].includes(data.field) ? data.field : "server"));
    } catch {
      setError("server");
    }
    setState("idle");
  }

  return (
    <form onSubmit={submit} noValidate className="card space-y-4 p-5">
      <div>
        <span className="label">{t.rating}</span>
        <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((i) => (
            <button key={i} type="button" onMouseEnter={() => setHover(i)} onClick={() => { setRating(i); setError(null); }} aria-label={`${i}`} className="text-gold">
              <Icon name="star" fill={(hover || rating) >= i} className={`!text-[32px] ${(hover || rating) >= i ? "" : "opacity-30"}`} />
            </button>
          ))}
        </div>
      </div>
      <label className="block">
        <span className="label">{t.name}</span>
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" />
      </label>
      <label className="block">
        <span className="label">{t.text}</span>
        <textarea className="field min-h-24 resize-y" value={text} onChange={(e) => setText(e.target.value)} placeholder={t.textPh} maxLength={1000} rows={3} />
      </label>
      <input type="text" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {error && <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm text-danger">{t.errors[error]}</p>}
      <button className="btn-gold w-full sm:w-auto" disabled={state === "sending"}>{state === "sending" ? t.sending : t.submit}</button>
    </form>
  );
}

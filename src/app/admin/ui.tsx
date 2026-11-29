"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { upload } from "@vercel/blob/client";
import { Icon } from "@/components/Icon";

/** Bosilgandan keyin o'chib, "Saqlanmoqda..." ko'rsatadigan tugma: ikki marta bosib bo'lmaydi. */
export function SubmitButton({ children, pendingText = "Kuting...", className = "btn-gold" }: { children: React.ReactNode; pendingText?: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={`${className} disabled:cursor-wait disabled:opacity-60`}>
      {pending ? <><Spinner />{pendingText}</> : children}
    </button>
  );
}

export function Spinner() {
  return <span className="inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />;
}

/** O'chirish: birinchi bosishda "Rostdan o'chirilsinmi?" deb so'raydi. */
export function DeleteCarButton({ action, id, name, compact = false }: { action: (fd: FormData) => Promise<void>; id: string; name: string; compact?: boolean }) {
  const [ask, setAsk] = useState(false);
  if (!ask) {
    return (
      <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setAsk(true); }}
        className={compact ? "grid h-10 w-10 shrink-0 place-items-center rounded-full border border-danger/40 text-danger hover:bg-danger/10" : "btn-ghost !border-danger/50 !text-danger"}
        aria-label={`${name} ni o'chirish`}>
        <Icon name="delete" className="!text-[18px]" />{!compact && "Mashinani o'chirish"}
      </button>
    );
  }
  return (
    <form action={action} className={`${compact ? "basis-full" : ""} flex flex-wrap items-center gap-2 rounded-xl border border-danger/40 bg-danger/10 p-2 text-sm`}>
      <input type="hidden" name="id" value={id} />
      <span className="px-1 text-danger">{name} o&apos;chirilsinmi?</span>
      <SubmitButton className="inline-flex items-center gap-2 rounded-full bg-red-600 px-4 py-2 text-xs font-bold uppercase text-white hover:bg-red-700" pendingText="O'chirilmoqda...">Ha, o&apos;chirish</SubmitButton>
      <button type="button" onClick={() => setAsk(false)} className="btn-ghost !px-4 !py-2 !text-xs">Yo&apos;q</button>
    </form>
  );
}

/** Mijoz hujjatlarini o'chirish (ijara tugagach): avval tasdiq so'raydi. */
export function DeleteDocsButton({ action, id, back }: { action: (fd: FormData) => Promise<void>; id: string; back: string }) {
  const [ask, setAsk] = useState(false);
  if (!ask) {
    return (
      <button type="button" onClick={() => setAsk(true)} className="inline-flex items-center gap-1 text-xs font-bold text-danger">
        <Icon name="delete" className="!text-[14px]" />O&apos;chirish
      </button>
    );
  }
  return (
    <form action={action} className="flex flex-wrap items-center gap-2 text-xs">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="back" value={back} />
      <span className="text-danger">Suratlar butunlay o&apos;chirilsinmi?</span>
      <SubmitButton className="inline-flex items-center gap-1 rounded-full bg-red-600 px-3 py-1.5 font-bold text-white" pendingText="O'chirilmoqda...">Ha</SubmitButton>
      <button type="button" onClick={() => setAsk(false)} className="btn-ghost !px-3 !py-1.5 !text-xs">Yo&apos;q</button>
    </form>
  );
}

// Rasmni yuklashdan oldin kichraytiramiz (telefon rasmi 5-10 MB bo'ladi), sayt tez ochilsin
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const max = 1920;
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * k);
    canvas.height = Math.round(bmp.height * k);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.85));
    return out && out.type === "image/webp" && out.size < file.size ? out : file;
  } catch {
    return file;
  }
}

/** Mashina rasmlari: yuklash, o'chirish, asosiy qilish. Natija yashirin "images" maydonida yuboriladi. */
export function ImagesField({ initial, slugHint, uploadEnabled }: { initial: string[]; slugHint: string; uploadEnabled: boolean }) {
  const [images, setImages] = useState<string[]>(initial);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState("");
  const [manual, setManual] = useState("");

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError("");
    const list = Array.from(files);
    setBusy((n) => n + list.length);
    await Promise.all(list.map(async (f) => {
      try {
        const body = await shrink(f);
        const ext = body.type === "image/webp" ? "webp" : (f.name.split(".").pop() || "jpg").toLowerCase();
        const res = await upload(`cars/${slugHint || "car"}/${Date.now()}.${ext}`, body, { access: "public", handleUploadUrl: "/api/admin/upload", contentType: body.type || f.type });
        setImages((a) => [...a, res.url]);
      } catch {
        setError("Rasm yuklanmadi. Internetni tekshirib, qayta urinib ko'ring.");
      } finally {
        setBusy((n) => n - 1);
      }
    }));
  }

  const move = (i: number) => setImages((a) => [a[i], ...a.filter((_, j) => j !== i)]);
  const remove = (i: number) => setImages((a) => a.filter((_, j) => j !== i));

  return (
    <div>
      <input type="hidden" name="images" value={images.join("\n")} />
      {/* yuklash tugamaguncha saqlab bo'lmaydi */}
      {busy > 0 && (
        <input aria-hidden tabIndex={-1} className="sr-only" value="" onChange={() => {}}
          ref={(el) => el?.setCustomValidity("Rasmlar yuklanmoqda, biroz kuting")} />
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {images.map((src, i) => (
          <div key={src + i} className={`relative aspect-[4/3] overflow-hidden rounded-xl border bg-raised ${i === 0 ? "border-gold" : "border-line"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
            {i === 0 ? (
              <span className="absolute left-2 top-2 rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold text-ink">ASOSIY</span>
            ) : (
              <button type="button" onClick={() => move(i)} className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-black">Asosiy qilish</button>
            )}
            <button type="button" onClick={() => remove(i)} aria-label="Rasmni olib tashlash" className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-black/70 text-white hover:bg-danger">
              <Icon name="close" className="!text-[18px]" />
            </button>
          </div>
        ))}
        {Array.from({ length: busy }).map((_, i) => (
          <div key={"b" + i} className="grid aspect-[4/3] place-items-center rounded-xl border border-dashed border-line bg-raised text-xs text-muted">
            <span className="flex items-center gap-2"><Spinner />Yuklanmoqda...</span>
          </div>
        ))}
        {uploadEnabled && (
          <label className="grid aspect-[4/3] cursor-pointer place-items-center rounded-xl border-2 border-dashed border-gold/50 bg-gold/5 text-center text-sm font-semibold text-gold hover:bg-gold/10">
            <span><Icon name="add_photo_alternate" className="!text-[32px]" /><br />Rasm yuklash</span>
            <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} />
          </label>
        )}
      </div>
      {!uploadEnabled && (
        <p className="mt-3 rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm text-gold">Rasm yuklash hali yoqilmagan: Vercel&apos;da Blob xotirasini ulash kerak. Hozircha rasm manzilini pastga yozib qo&apos;shishingiz mumkin.</p>
      )}
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      <p className="mt-2 text-xs text-dim">Oltin ramkali rasm asosiy: saytda birinchi shu chiqadi. Bir nechta rasmni birdaniga tanlash mumkin.</p>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted">Rasmni manzil (link) orqali qo&apos;shish</summary>
        <div className="mt-2 flex gap-2">
          <input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="https://... yoki /cars/..." className="field !py-2 font-mono text-xs" />
          <button type="button" className="btn-ghost !px-4 !py-2 !text-xs" onClick={() => { const v = manual.trim(); if (v) { setImages((a) => [...a, v]); setManual(""); } }}>Qo&apos;shish</button>
        </div>
      </details>
    </div>
  );
}

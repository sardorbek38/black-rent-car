"use client";
import { useEffect, useRef, useState } from "react";
import type { Dict } from "@/lib/i18n";
import { Icon } from "./Icon";

export type DocKind = "LICENSE" | "PASSPORT";
type Slot = { state: "idle" | "uploading" | "done" | "error"; id?: string; preview?: string; error?: string };
export type DocsState = Record<DocKind, Slot>;
export const emptyDocs = (): DocsState => ({ LICENSE: { state: "idle" }, PASSPORT: { state: "idle" } });

const MAX = 4 * 1024 * 1024;

// Telefon surati 5-10 MB bo'ladi: yuklashdan oldin 1800px gacha kichraytirib JPEG qilamiz (matn o'qiladigan sifatda)
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * k);
    canvas.height = Math.round(bmp.height * k);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    return out && out.size < file.size ? out : file;
  } catch {
    return file;
  }
}

export function DocumentUpload({ value, onChange, t, optional }: { value: DocsState; onChange: (fn: (p: DocsState) => DocsState) => void; t: Dict["form"]["docs"]; optional: string }) {
  const inputs = useRef<Record<DocKind, HTMLInputElement | null>>({ LICENSE: null, PASSPORT: null });
  // Ko'rish uchun yaratilgan vaqtinchalik havolalarni tozalaymiz
  const previews = useRef<string[]>([]);
  useEffect(() => () => previews.current.forEach((u) => URL.revokeObjectURL(u)), []);

  async function pick(kind: DocKind, file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return onChange((p) => ({ ...p, [kind]: { state: "error", error: t.badType } }));
    const preview = URL.createObjectURL(file);
    previews.current.push(preview);
    onChange((p) => ({ ...p, [kind]: { state: "uploading", preview } }));
    try {
      const blob = await shrink(file);
      if (blob.size > MAX) throw new Error("too_big");
      const fd = new FormData();
      fd.append("kind", kind);
      fd.append("file", blob, "doc.jpg");
      const res = await fetch("/api/documents", { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok || !data.id) throw new Error(data.error ?? "server");
      onChange((p) => ({ ...p, [kind]: { state: "done", id: data.id, preview } }));
    } catch (e) {
      const msg = (e as Error).message;
      onChange((p) => ({ ...p, [kind]: { state: "error", preview, error: msg === "bad_type" ? t.badType : t.failed } }));
    }
  }

  return (
    <fieldset>
      <legend className="label flex w-full justify-between">{t.title}<span className="normal-case tracking-normal text-dim">{optional}</span></legend>
      <p className="mb-2 text-xs text-muted">{t.hint}</p>
      <div className="grid grid-cols-2 gap-2">
        {(["LICENSE", "PASSPORT"] as const).map((kind) => {
          const s = value[kind];
          return (
            <div key={kind}>
              <button
                type="button"
                onClick={() => inputs.current[kind]?.click()}
                disabled={s.state === "uploading"}
                className={`relative flex h-28 w-full flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border text-sm font-semibold transition ${
                  s.state === "done" ? "border-gold" : s.state === "error" ? "border-danger/60" : "border-dashed border-line bg-card text-muted hover:text-fg"
                }`}
              >
                {s.preview && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={s.preview} alt="" className={`absolute inset-0 h-full w-full object-cover ${s.state === "done" ? "" : "opacity-40"}`} />
                )}
                <span className="relative flex flex-col items-center gap-1 rounded-lg bg-ink/70 px-2 py-1 text-fg">
                  <Icon name={s.state === "done" ? "check_circle" : "id_card"} className={`!text-[20px] ${s.state === "done" ? "text-gold" : ""}`} />
                  <span>{kind === "LICENSE" ? t.license : t.passport}</span>
                  <span className="text-[11px] font-normal text-muted">
                    {s.state === "uploading" ? t.uploading : s.state === "done" ? t.change : t.add}
                  </span>
                </span>
              </button>
              {s.state === "error" && <p className="mt-1 text-xs text-danger">{s.error}</p>}
              {s.state === "done" && (
                <button type="button" onClick={() => onChange((p) => ({ ...p, [kind]: { state: "idle" } }))} className="mt-1 text-xs text-muted hover:text-danger">
                  {t.remove}
                </button>
              )}
              <input
                ref={(el) => { inputs.current[kind] = el; }}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => { pick(kind, e.target.files?.[0]); e.target.value = ""; }}
              />
            </div>
          );
        })}
      </div>
      <p className="mt-2 flex gap-1.5 text-[11px] text-dim"><Icon name="lock" className="!text-[14px]" />{t.privacy}</p>
    </fieldset>
  );
}

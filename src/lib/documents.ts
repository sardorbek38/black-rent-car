import { createHash, randomBytes } from "crypto";
import { del, get, put } from "@vercel/blob";
import { prisma } from "@/lib/db";

// Mijoz hujjatlari (prava, pasport) maxfiy:
// - DOCS_BLOB_READ_WRITE_TOKEN berilgan bo'lsa, fayl alohida PRIVATE Blob store'ga yoziladi (havola bilan ham ochilmaydi);
// - aks holda asosiy store'ga taxmin qilib bo'lmaydigan yo'l bilan yoziladi (docs/<32 belgi>/<tasodifiy>.jpg).
// Ikki holatda ham havola faqat bazada turadi, hech kimga yuborilmaydi; admin faylni faqat kirgan holda
// /api/admin/documents/[id] orqali ko'radi (server o'zi Blob'dan o'qib beradi).

export const DOC_KINDS = ["LICENSE", "PASSPORT"] as const;
export type DocKind = (typeof DOC_KINDS)[number];
export const MAX_DOC_BYTES = 4 * 1024 * 1024; // Vercel funksiyasiga 4.5 MB dan katta so'rov kirmaydi
export const MAX_DOCS_PER_BOOKING = 4;

const ID_RE = /^doc_[a-f0-9]{32}$/;
export const isDocId = (v: unknown): v is string => typeof v === "string" && ID_RE.test(v);

function store() {
  const privateToken = process.env.DOCS_BLOB_READ_WRITE_TOKEN;
  if (privateToken) return { token: privateToken, access: "private" as const };
  if (process.env.BLOB_READ_WRITE_TOKEN) return { token: process.env.BLOB_READ_WRITE_TOKEN, access: "public" as const };
  return null;
}
export const docsEnabled = () => store() !== null;

export function hashIp(req: Request | { headers: Headers }) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  return createHash("sha256").update(`${process.env.ADMIN_SECRET ?? ""}:${ip}`).digest("hex").slice(0, 32);
}

/** Faylning birinchi baytlariga qarab rasm turini aniqlaydi (Content-Type'ga ishonmaymiz). */
export function sniffImage(b: Uint8Array): { mime: string; ext: string } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: "image/png", ext: "png" };
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { mime: "image/webp", ext: "webp" };
  if (ascii(4, 8) === "ftyp" && /^(heic|heix|heif|mif1|msf1|hevc)$/.test(ascii(8, 12))) return { mime: "image/heic", ext: "heic" };
  return null;
}

export async function saveDocument(bytes: Uint8Array, kind: DocKind, ipHash: string) {
  const s = store();
  if (!s) throw new Error("no_blob");
  const type = sniffImage(bytes);
  if (!type) throw new Error("bad_type");
  const id = `doc_${randomBytes(16).toString("hex")}`;
  const blob = await put(`docs/${randomBytes(16).toString("hex")}/${kind.toLowerCase()}.${type.ext}`, Buffer.from(bytes), {
    access: s.access,
    token: s.token,
    contentType: type.mime,
    addRandomSuffix: true,
    cacheControlMaxAge: 60,
  });
  await prisma.bookingDocument.create({
    data: { id, kind, blobUrl: blob.url, private: s.access === "private", size: bytes.length, mime: type.mime, ipHash },
  });
  return id;
}

/** Bron bilan bog'lanmagan eski fayllarni o'chiradi (mijoz yuklab, bronni yubormagan holat). */
export async function cleanupOrphans() {
  const old = await prisma.bookingDocument.findMany({
    where: { bookingId: null, customerId: null, createdAt: { lt: new Date(Date.now() - 86_400_000) } },
    take: 20,
  });
  for (const d of old) await removeDocument(d).catch(() => {});
}

export async function removeDocument(d: { id: string; blobUrl: string; private: boolean }) {
  const token = d.private ? process.env.DOCS_BLOB_READ_WRITE_TOKEN : process.env.BLOB_READ_WRITE_TOKEN;
  await del(d.blobUrl, token ? { token } : undefined).catch(() => {});
  await prisma.bookingDocument.delete({ where: { id: d.id } }).catch(() => {});
}

export async function readDocument(d: { blobUrl: string; private: boolean }) {
  const token = d.private ? process.env.DOCS_BLOB_READ_WRITE_TOKEN : process.env.BLOB_READ_WRITE_TOKEN;
  return get(d.blobUrl, { access: d.private ? "private" : "public", ...(token ? { token } : {}), useCache: false });
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { DOC_KINDS, MAX_DOC_BYTES, cleanupOrphans, docsEnabled, hashIp, saveDocument, type DocKind } from "@/lib/documents";

export const runtime = "nodejs";

// Mijoz bron formasidan prava/pasport suratini yuklaydi. Javobda faqat ichki id qaytadi (fayl havolasi emas),
// keyin bu id bron so'roviga qo'shib yuboriladi.
export async function POST(req: Request) {
  if (!docsEnabled()) return NextResponse.json({ error: "disabled" }, { status: 503 });
  if (Number(req.headers.get("content-length") ?? 0) > MAX_DOC_BYTES + 64 * 1024) return NextResponse.json({ error: "too_big" }, { status: 413 });

  let fd: FormData;
  try { fd = await req.formData(); } catch { return NextResponse.json({ error: "bad_request" }, { status: 400 }); }
  const kind = DOC_KINDS.find((k) => k === fd.get("kind")) as DocKind | undefined;
  const file = fd.get("file");
  if (!kind || !(file instanceof Blob)) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  if (file.size > MAX_DOC_BYTES) return NextResponse.json({ error: "too_big" }, { status: 413 });
  if (file.size < 1024) return NextResponse.json({ error: "bad_type" }, { status: 415 });

  const ipHash = hashIp(req);
  const recent = await prisma.bookingDocument.count({ where: { ipHash, createdAt: { gte: new Date(Date.now() - 60 * 60_000) } } });
  if (recent >= 15) return NextResponse.json({ error: "rate" }, { status: 429 });

  try {
    const id = await saveDocument(new Uint8Array(await file.arrayBuffer()), kind, ipHash);
    cleanupOrphans().catch(() => {});
    return NextResponse.json({ id }, { status: 201 });
  } catch (e) {
    const msg = (e as Error).message;
    if (msg === "bad_type") return NextResponse.json({ error: "bad_type" }, { status: 415 });
    console.error("document upload failed", e);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}

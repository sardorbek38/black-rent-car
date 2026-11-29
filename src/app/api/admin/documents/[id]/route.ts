import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isDocId, readDocument } from "@/lib/documents";

export const runtime = "nodejs";

// Hujjat suratini faqat admin ko'radi: server Blob'dan o'qib beradi, asl havola brauzerga chiqmaydi.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await verifyToken((await cookies()).get(ADMIN_COOKIE)?.value))) return new NextResponse("Unauthorized", { status: 401 });
  const { id } = await params;
  if (!isDocId(id)) return new NextResponse("Not found", { status: 404 });
  const doc = await prisma.bookingDocument.findUnique({ where: { id } });
  if (!doc) return new NextResponse("Not found", { status: 404 });
  const res = await readDocument(doc).catch(() => null);
  if (!res || res.statusCode !== 200) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(res.stream, {
    headers: {
      "Content-Type": doc.mime,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
      "Content-Disposition": `inline; filename="${doc.kind.toLowerCase()}-${doc.id.slice(4, 12)}.${doc.mime.split("/")[1].replace("jpeg", "jpg")}"`,
    },
  });
}

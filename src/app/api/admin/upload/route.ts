import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { ADMIN_COOKIE, verifyToken } from "@/lib/auth";

// Admin paneldan mashina rasmini to'g'ridan-to'g'ri Vercel Blob'ga yuklash uchun ruxsat (token) beradi.
export async function POST(request: Request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ error: "no_blob" }, { status: 503 });
  }
  const body = (await request.json()) as HandleUploadBody;
  try {
    const json = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        // Faqat admin yuklay oladi
        const ok = await verifyToken((await cookies()).get(ADMIN_COOKIE)?.value);
        if (!ok) throw new Error("unauthorized");
        if (!pathname.startsWith("cars/")) throw new Error("bad_path");
        return {
          allowedContentTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
          maximumSizeInBytes: 15 * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(json);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}

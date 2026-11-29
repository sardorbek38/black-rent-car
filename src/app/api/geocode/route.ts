import { NextResponse } from "next/server";
import { validPoint } from "@/lib/geo";
import { siteUrl } from "@/lib/site";

export const runtime = "nodejs";

// Nuqtadan manzil matnini topish (OpenStreetMap Nominatim, bepul).
// Sayt va ilova shu yerdan so'raydi: Nominatim qoidasi bo'yicha so'rovchini aniq ko'rsatamiz va natijani keshlaymiz.
export async function GET(req: Request) {
  const u = new URL(req.url);
  const p = validPoint(u.searchParams.get("lat"), u.searchParams.get("lng"));
  if (!p) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const lang = u.searchParams.get("lang") === "ru" ? "ru" : "uz";
  // ~10 metrgacha yaxlitlaymiz: yaqin nuqtalar bitta keshdan oladi
  const lat = p.lat.toFixed(4), lng = p.lng.toFixed(4);
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=${lang},ru,en`,
      { headers: { "User-Agent": `BlackRentCar/1.0 (${siteUrl})` }, next: { revalidate: 60 * 60 * 24 * 30 } },
    );
    if (!res.ok) return NextResponse.json({ address: null });
    const data = (await res.json()) as { display_name?: string; address?: Record<string, string> };
    const a = data.address ?? {};
    const street = [a.road ?? a.pedestrian ?? a.neighbourhood ?? a.quarter, a.house_number].filter(Boolean).join(", ");
    const area = a.suburb ?? a.city_district ?? a.county;
    const city = a.city ?? a.town ?? a.village ?? a.state;
    const short = [city, area, street].filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i).join(", ");
    return NextResponse.json(
      { address: (short || data.display_name || "").slice(0, 200) || null },
      { headers: { "Cache-Control": "public, max-age=86400" } },
    );
  } catch {
    return NextResponse.json({ address: null });
  }
}

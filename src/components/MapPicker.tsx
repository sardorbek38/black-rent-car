"use client";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type { Map as LMap, Marker } from "leaflet";
import type { Dict, Locale } from "@/lib/i18n";
import { TASHKENT } from "@/lib/geo";
import { Icon } from "./Icon";

export type Point = { lat: number; lng: number };

// Xaritadan nuqta tanlash. OpenStreetMap + Leaflet: bepul, API kalit kerak emas.
export function MapPicker({
  value, onPick, onAddress, locale, t,
}: {
  value: Point | null;
  onPick: (p: Point) => void;
  onAddress: (address: string) => void;
  locale: Locale;
  t: Dict["form"]["map"];
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const place = useRef<(p: Point, pan?: boolean) => void>(() => {});
  const [status, setStatus] = useState<"" | "locating" | "finding" | "noGeo">("");
  // Callback'lar o'zgarsa ham xaritani qayta yaratmaymiz
  const cb = useRef({ onPick, onAddress });
  cb.current = { onPick, onAddress };
  const initial = useRef(value);

  useEffect(() => {
    let alive = true;
    let seq = 0;
    (async () => {
      const L = (await import("leaflet")).default;
      if (!alive || !box.current || map.current) return;
      const start = initial.current;
      const m = L.map(box.current, { zoomControl: true, attributionControl: true }).setView(start ? [start.lat, start.lng] : TASHKENT, start ? 16 : 12);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
      }).addTo(m);
      const icon = L.divIcon({
        className: "",
        html: '<span class="ms" style="font-size:40px;color:#c9a45c;font-variation-settings:\'FILL\' 1;filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))">location_on</span>',
        iconSize: [40, 40],
        iconAnchor: [20, 38],
      });

      const lookup = async (p: Point) => {
        const my = ++seq;
        setStatus("finding");
        try {
          const res = await fetch(`/api/geocode?lat=${p.lat}&lng=${p.lng}&lang=${locale}`);
          const data = (await res.json()) as { address?: string | null };
          if (alive && my === seq && data.address) cb.current.onAddress(data.address);
        } catch {
          // manzil topilmasa ham nuqta saqlanadi, mijoz manzilni o'zi yozadi
        }
        if (alive && my === seq) setStatus("");
      };

      const addMarker = (p: Point) => {
        marker.current = L.marker([p.lat, p.lng], { icon, draggable: true }).addTo(m);
        marker.current.on("dragend", () => {
          const ll = marker.current!.getLatLng();
          const q = { lat: ll.lat, lng: ll.lng };
          cb.current.onPick(q);
          lookup(q);
        });
      };
      place.current = (p, pan = false) => {
        if (marker.current) marker.current.setLatLng([p.lat, p.lng]);
        else addMarker(p);
        if (pan) m.setView([p.lat, p.lng], Math.max(m.getZoom(), 16));
        cb.current.onPick(p);
        lookup(p);
      };
      if (start) addMarker(start);
      m.on("click", (e) => place.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
      map.current = m;
    })();
    return () => {
      alive = false;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
  }, [locale]);

  function locate() {
    if (!navigator.geolocation) return setStatus("noGeo");
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => place.current({ lat: pos.coords.latitude, lng: pos.coords.longitude }, true),
      () => setStatus("noGeo"),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  return (
    <div className="space-y-2">
      <div className="relative overflow-hidden rounded-xl border border-line">
        <div ref={box} className="h-56 w-full bg-raised sm:h-64" />
        <button
          type="button"
          onClick={locate}
          className="absolute right-3 top-3 z-[500] flex items-center gap-1.5 rounded-full bg-ink/90 px-3 py-2 text-xs font-semibold text-gold shadow-lg"
        >
          <Icon name="my_location" className="!text-[16px]" />
          {status === "locating" ? t.locating : t.locate}
        </button>
      </div>
      <p className={`flex items-center gap-1.5 text-xs ${status === "noGeo" ? "text-danger" : "text-muted"}`}>
        <Icon name={value ? "check_circle" : "touch_app"} className={`!text-[15px] ${value && !status ? "text-gold" : ""}`} />
        {status === "finding" ? t.finding : status === "noGeo" ? t.noGeo : value ? t.picked : t.hint}
      </p>
    </div>
  );
}

import { useMemo, useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { reverseGeocode } from "../lib/api";
import { apiLocale, type Dict, type Locale } from "../lib/i18n";
import { API_BASE } from "../lib/site";
import { c, t, themed } from "../lib/theme";
import { GoldButton, Icon } from "./ui";

export type Point = { lat: number; lng: number };

const TASHKENT: Point = { lat: 41.3111, lng: 69.2797 };

// Xarita WebView ichida: Leaflet + OpenStreetMap. Bepul, Google Maps kaliti kerak emas.
// Leaflet fayllari saytimizdan olinadi (public/vendor/leaflet), begona CDN'ga bog'liq emas.
function html(start: Point | null) {
  const p = start ?? TASHKENT;
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<link rel="stylesheet" href="${API_BASE}/vendor/leaflet/leaflet.css">
<script src="${API_BASE}/vendor/leaflet/leaflet.js"></script>
<style>html,body,#m{margin:0;height:100%;background:#F0F2EC}
.pin{width:36px;height:36px;margin:-34px 0 0 -18px;border-radius:50% 50% 50% 0;background:#D0F574;transform:rotate(-45deg);border:3px solid #181A17;box-shadow:0 2px 6px rgba(0,0,0,.5)}</style>
</head><body><div id="m"></div><script>
var m=L.map('m',{zoomControl:true}).setView([${p.lat},${p.lng}],${start ? 16 : 12});
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap'}).addTo(m);
var icon=L.divIcon({className:'',html:'<div class="pin"></div>',iconSize:[0,0]});
var mk=null;
function send(ll){window.ReactNativeWebView.postMessage(JSON.stringify({lat:ll.lat,lng:ll.lng}));}
function put(ll){if(mk)mk.setLatLng(ll);else{mk=L.marker(ll,{icon:icon,draggable:true}).addTo(m);mk.on('dragend',function(){send(mk.getLatLng());});}send(ll);}
${start ? `put(L.latLng(${start.lat},${start.lng}));` : ""}
m.on('click',function(e){put(e.latlng);});
</script></body></html>`;
}

/** To'liq ekranli xarita: nuqta tanlanadi, manzil matni avtomatik topiladi */
export function MapSheet({ visible, value, onClose, onDone, locale, d }: {
  visible: boolean; value: Point | null; onClose: () => void;
  onDone: (p: Point, address: string | null) => void; locale: Locale; d: Dict;
}) {
  const insets = useSafeAreaInsets();
  const [point, setPoint] = useState<Point | null>(value);
  const [address, setAddress] = useState<string | null>(null);
  const [finding, setFinding] = useState(false);
  const seq = useRef(0);
  // Xarita bir marta quriladi (oyna har ochilganda komponent qaytadan yaratiladi)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const source = useMemo(() => ({ html: html(value), baseUrl: API_BASE }), []);

  const onMessage = async (e: WebViewMessageEvent) => {
    let p: Point;
    try { p = JSON.parse(e.nativeEvent.data); } catch { return; }
    setPoint(p);
    const my = ++seq.current;
    setFinding(true);
    const a = await reverseGeocode(p.lat, p.lng, apiLocale(locale));
    if (my !== seq.current) return;
    setAddress(a);
    setFinding(false);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: c.surface, paddingTop: insets.top }}>
        <View style={s.head}>
          <Pressable onPress={onClose} hitSlop={12} style={s.close}><Icon name="close" size={22} color={c.onSurface} /></Pressable>
          <Text style={[t.headlineSm, { flex: 1 }]}>{d.form.mapTitle}</Text>
        </View>
        <WebView source={source} onMessage={onMessage} style={{ flex: 1, backgroundColor: c.lowest }} originWhitelist={["*"]} />
        <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Icon name={point ? "location-on" : "touch-app"} size={18} />
            <Text style={[t.bodySm, { flex: 1, color: c.onSurface }]} numberOfLines={2}>
              {finding ? d.form.mapFinding : address ?? (point ? d.form.mapPicked : d.form.mapHint)}
            </Text>
          </View>
          <GoldButton label={d.form.mapDone} icon="check" onPress={() => point && onDone(point, finding ? null : address)} style={{ opacity: point ? 1 : 0.5 }} />
        </View>
      </View>
    </Modal>
  );
}

const s = themed(() => StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.low, alignItems: "center", justifyContent: "center" },
  foot: { padding: 16, gap: 12, backgroundColor: c.container },
}));

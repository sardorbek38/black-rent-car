import { Image } from "expo-image";
import { SaveFormat, manipulateAsync } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { uploadDocument } from "../lib/api";
import type { Dict } from "../lib/i18n";
import { c, f, t } from "../lib/theme";
import { Icon } from "./ui";

export type DocKind = "LICENSE" | "PASSPORT";
type Slot = { state: "idle" | "uploading" | "done" | "error"; id?: string; uri?: string };
export type DocsState = Record<DocKind, Slot>;
export const emptyDocs = (): DocsState => ({ LICENSE: { state: "idle" }, PASSPORT: { state: "idle" } });

// Telefon surati katta bo'ladi: 1800px gacha kichraytirib JPEG qilamiz (matn o'qiladi, yuklash tez)
async function shrink(a: ImagePicker.ImagePickerAsset) {
  const big = Math.max(a.width, a.height) > 1800;
  const resize = big ? [{ resize: a.width >= a.height ? { width: 1800 } : { height: 1800 } }] : [];
  const r = await manipulateAsync(a.uri, resize, { compress: 0.8, format: SaveFormat.JPEG });
  return r.uri;
}

/** Kamera yoki galereyadan bitta rasm. Hujjat uchun 1800px JPEG fayl, avatar uchun 256px base64 (telefonda saqlanadi). */
export async function pickPhoto(from: "camera" | "gallery", d: Dict, mode: "doc" | "avatar" = "doc"): Promise<string | null> {
  const perm = from === "camera" ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted && from === "camera") { Alert.alert(d.form.docNoPerm); return null; }
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.9, allowsEditing: mode === "avatar", aspect: [1, 1] };
  const res = from === "camera" ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets?.[0]) return null;
  const a = res.assets[0];
  if (mode === "doc") return shrink(a);
  const r = await manipulateAsync(a.uri, [{ resize: { width: 256, height: 256 } }], { compress: 0.7, format: SaveFormat.JPEG, base64: true });
  return r.base64 ? `data:image/jpeg;base64,${r.base64}` : r.uri;
}

/** Kamera yoki galereya tanlash oynasi (web'da darhol galereya) */
export function askSource(title: string, d: Dict, cb: (from: "camera" | "gallery") => void) {
  if (Platform.OS === "web") return cb("gallery");
  Alert.alert(title, undefined, [
    { text: d.form.docCamera, onPress: () => cb("camera") },
    { text: d.form.docGallery, onPress: () => cb("gallery") },
    { text: d.form.docCancel, style: "cancel" },
  ]);
}

/** bare: sarlavhasiz (bron formasida bo'lim sarlavhasi bor) */
export function DocsPicker({ value, onChange, d, bare }: { value: DocsState; onChange: (fn: (p: DocsState) => DocsState) => void; d: Dict; bare?: boolean }) {
  const fd = d.form;

  async function take(kind: DocKind, from: "camera" | "gallery") {
    const perm = from === "camera" ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted && from === "camera") return Alert.alert(fd.docNoPerm);
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.9, allowsEditing: false };
    const res = from === "camera" ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    onChange((p) => ({ ...p, [kind]: { state: "uploading", uri: asset.uri } }));
    let id: string | null = null;
    try {
      id = await uploadDocument(await shrink(asset), kind);
    } catch {
      id = null;
    }
    onChange((p) => ({ ...p, [kind]: id ? { state: "done", id, uri: asset.uri } : { state: "error", uri: asset.uri } }));
  }

  function choose(kind: DocKind) {
    if (Platform.OS === "web") return take(kind, "gallery");
    Alert.alert(kind === "LICENSE" ? fd.docLicense : fd.docPassport, undefined, [
      { text: fd.docCamera, onPress: () => take(kind, "camera") },
      { text: fd.docGallery, onPress: () => take(kind, "gallery") },
      { text: fd.docCancel, style: "cancel" },
    ]);
  }

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", display: bare ? "none" : "flex" }}>
        {bare ? null : <Text style={s.label}>{fd.docsTitle}</Text>}
        {bare ? null : <Text style={[t.labelSm, { color: c.outline }]}>{fd.optional}</Text>}
      </View>
      <Text style={t.bodySm}>{fd.docsHint}</Text>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {(["LICENSE", "PASSPORT"] as const).map((kind) => {
          const sl = value[kind];
          return (
            <View key={kind} style={{ flex: 1, gap: 4 }}>
              <Pressable
                onPress={() => sl.state !== "uploading" && choose(kind)}
                style={[s.box, sl.state === "done" && { borderColor: c.primary, borderStyle: "solid" }, sl.state === "error" && { borderColor: c.error }]}
                accessibilityRole="button"
              >
                {sl.uri ? <Image source={{ uri: sl.uri }} style={[StyleSheet.absoluteFill, { opacity: sl.state === "done" ? 1 : 0.4 }]} contentFit="cover" /> : null}
                <View style={s.badge}>
                  {sl.state === "uploading" ? <ActivityIndicator color={c.primary} /> : <Icon name={sl.state === "done" ? "check-circle" : "badge"} size={22} />}
                  <Text style={[t.labelLg, { fontFamily: f.displaySemi }]}>{kind === "LICENSE" ? fd.docLicense : fd.docPassport}</Text>
                  <Text style={[t.labelSm, { color: c.onVariant }]}>
                    {sl.state === "uploading" ? fd.docUploading : sl.state === "done" ? fd.docChange : fd.docAdd}
                  </Text>
                </View>
              </Pressable>
              {sl.state === "error" ? <Text style={s.err}>{fd.docFailed}</Text> : null}
              {sl.state === "done" ? (
                <Pressable onPress={() => onChange((p) => ({ ...p, [kind]: { state: "idle" } }))} hitSlop={8}>
                  <Text style={[t.labelSm, { color: c.outline }]}>{fd.docRemove}</Text>
                </Pressable>
              ) : null}
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: "row", gap: 6, alignItems: "flex-start" }}>
        <Icon name="lock-outline" size={15} color={c.outline} />
        <Text style={[t.labelSm, { color: c.outline, flex: 1 }]}>{fd.docPrivacy}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  label: { ...t.labelMd, color: c.onVariant, textTransform: "uppercase", letterSpacing: 0.9 },
  box: { height: 118, borderRadius: 12, overflow: "hidden", backgroundColor: c.container, borderWidth: 1, borderStyle: "dashed", borderColor: c.high, alignItems: "center", justifyContent: "center" },
  badge: { alignItems: "center", gap: 3, backgroundColor: "rgba(10,10,10,0.7)", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  err: { fontFamily: f.body, fontSize: 12, color: c.error },
});

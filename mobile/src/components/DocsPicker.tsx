import { Image } from "expo-image";
import { SaveFormat, manipulateAsync } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { ActivityIndicator, Alert, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { uploadDocument } from "../lib/api";
import type { Dict } from "../lib/i18n";
import { c, f, t, themed } from "../lib/theme";
import { Icon } from "./ui";

export type DocKind = "LICENSE" | "PASSPORT";
type Slot = { state: "idle" | "uploading" | "done" | "error"; id?: string; uri?: string; code?: string };
export type DocsState = Record<DocKind, Slot>;
export const emptyDocs = (): DocsState => ({ LICENSE: { state: "idle" }, PASSPORT: { state: "idle" } });

// Telefon surati katta bo'ladi: 1800px gacha kichraytirib JPEG qilamiz (matn o'qiladi, yuklash tez)
// Kichraytirib bo'lmasa (ba'zi Android telefonlar), asl suratni yuboramiz: server JPEG/PNG/WEBP/HEIC qabul qiladi.
async function shrink(a: ImagePicker.ImagePickerAsset) {
  try {
    const big = Math.max(a.width, a.height) > 1800;
    const resize = big ? [{ resize: a.width >= a.height ? { width: 1800 } : { height: 1800 } }] : [];
    const r = await manipulateAsync(a.uri, resize, { compress: 0.8, format: SaveFormat.JPEG });
    return r.uri;
  } catch {
    return a.uri;
  }
}

/** Kamera yoki galereyadan bitta rasm. Hujjat uchun 1800px JPEG fayl, avatar uchun 256px base64 (telefonda saqlanadi). */
export async function pickPhoto(from: "camera" | "gallery", d: Dict, mode: "doc" | "avatar" = "doc"): Promise<string | null> {
  try {
    const a = await launch(from, d, mode === "avatar");
    if (!a) return null;
    if (mode === "doc") return shrink(a);
    try {
      const r = await manipulateAsync(a.uri, [{ resize: { width: 256, height: 256 } }], { compress: 0.7, format: SaveFormat.JPEG, base64: true });
      return r.base64 ? `data:image/jpeg;base64,${r.base64}` : r.uri;
    } catch {
      return a.uri;
    }
  } catch (e) {
    Alert.alert(d.form.docFailed, String((e as Error)?.message ?? e).slice(0, 160));
    return null;
  }
}

/** Kamera yoki galereyani ochadi. Ruxsat so'raladi; berilmasa sozlamalarga yo'l ko'rsatiladi. */
async function launch(from: "camera" | "gallery", d: Dict, square: boolean): Promise<ImagePicker.ImagePickerAsset | null> {
  if (from === "camera") {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(d.form.docNoPerm, undefined, perm.canAskAgain ? undefined : [{ text: d.form.docCancel, style: "cancel" }, { text: d.account.settings, onPress: () => Linking.openSettings() }]);
      return null;
    }
  }
  // Android'da tizim galereyasi ruxsatsiz ishlaydi, shuning uchun galereya ruxsatini so'ramaymiz
  const opts: ImagePicker.ImagePickerOptions = square
    ? { mediaTypes: ["images"], quality: 0.9, allowsEditing: true, aspect: [1, 1] }
    : { mediaTypes: ["images"], quality: 0.9 };
  const res = from === "camera" ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (!res.canceled && res.assets?.[0]) return res.assets[0];
  // Android kamera paytida ilovani xotiradan chiqarib yuborishi mumkin: natija keyin shu yerda qaytadi
  if (Platform.OS === "android") {
    const pending = await ImagePicker.getPendingResultAsync().catch(() => null);
    if (pending && "assets" in pending && !pending.canceled && pending.assets?.[0]) return pending.assets[0];
  }
  return null;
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
    let asset: ImagePicker.ImagePickerAsset | null = null;
    try {
      asset = await launch(from, d, false);
    } catch (e) {
      Alert.alert(fd.docFailed, String((e as Error)?.message ?? e).slice(0, 160));
    }
    if (!asset) return;
    const uri = asset.uri;
    onChange((p) => ({ ...p, [kind]: { state: "uploading", uri } }));
    const r = await uploadDocument(await shrink(asset), kind).catch(() => ({ error: "app" }));
    onChange((p) => ({ ...p, [kind]: "id" in r ? { state: "done", id: r.id, uri } : { state: "error", uri, code: r.error } }));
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
              {sl.state === "error" ? <Text style={s.err}>{fd.docFailed}{sl.code ? ` (${sl.code})` : ""}</Text> : null}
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

const s = themed(() => StyleSheet.create({
  label: { ...t.labelMd, color: c.onVariant, textTransform: "uppercase", letterSpacing: 0.9 },
  box: { height: 118, borderRadius: 12, overflow: "hidden", backgroundColor: c.container, borderWidth: 1, borderStyle: "dashed", borderColor: c.high, alignItems: "center", justifyContent: "center" },
  badge: { alignItems: "center", gap: 3, backgroundColor: "rgba(10,10,10,0.7)", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  err: { fontFamily: f.body, fontSize: 12, color: c.error },
}));

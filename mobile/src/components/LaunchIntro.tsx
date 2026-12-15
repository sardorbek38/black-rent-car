// Ilova ochilganda chiqadigan qisqa animatsiya (~2.4 s).
// G'oya: qora ekranda oltin kvadrat paydo bo'ladi, uni qora diagonal "lenta" yopib o'tadi
// (burchaklarda oltin qoladi), ichida BR logotipi chiqadi, ostidan "BLACK RENT CAR" yozuvi
// ko'tariladi, logotip ustidan yaltiroq nur o'tadi, keyin hammasi kattalashib yo'qoladi.
// Faqat React Native Animated ishlatilgan: Expo Go'da qo'shimcha paketsiz ishlaydi.
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef } from "react";
import { AccessibilityInfo, Animated, Easing, Image, Platform, Pressable, StyleSheet, View } from "react-native";
import { f } from "../lib/theme";

const TILE = 148;
const native = Platform.OS !== "web";

export function LaunchIntro({ onDone }: { onDone: () => void }) {
  const tileIn = useRef(new Animated.Value(0)).current; // kvadrat paydo bo'lishi
  const band = useRef(new Animated.Value(0)).current; // qora lenta siljishi
  const logo = useRef(new Animated.Value(0)).current; // logotip
  const word = useRef(new Animated.Value(0)).current; // yozuv
  const shine = useRef(new Animated.Value(0)).current; // yaltiroq nur
  const out = useRef(new Animated.Value(0)).current; // chiqib ketish
  const finished = useRef(false);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    onDone();
  };

  useEffect(() => {
    let anim: Animated.CompositeAnimation | null = null;
    let alive = true;
    const t = (v: Animated.Value, toValue: number, duration: number, easing = Easing.out(Easing.cubic)) =>
      Animated.timing(v, { toValue, duration, easing, useNativeDriver: native });

    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (!alive) return;
        if (reduce) {
          // Harakat kamaytirilgan bo'lsa: oddiy ko'rinib, so'nib ketadi
          tileIn.setValue(1); band.setValue(1); logo.setValue(1); word.setValue(1);
          anim = Animated.sequence([Animated.delay(700), t(out, 1, 300)]);
        } else {
          anim = Animated.sequence([
            Animated.delay(120),
            t(tileIn, 1, 380, Easing.out(Easing.back(1.4))),
            t(band, 1, 420, Easing.inOut(Easing.cubic)),
            Animated.parallel([
              t(logo, 1, 420, Easing.out(Easing.back(1.6))),
              Animated.sequence([Animated.delay(160), t(word, 1, 420)]),
            ]),
            t(shine, 1, 650, Easing.inOut(Easing.quad)),
            Animated.delay(150),
            t(out, 1, 380, Easing.in(Easing.cubic)),
          ]);
          setTimeout(() => {
            if (alive) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          }, 120 + 380 + 420);
        }
        anim.start(({ finished: ok }) => ok && finish());
      });

    // Har ehtimolga qarshi: nimadir osilib qolsa ham 4 soniyadan keyin ilova ochiladi
    const guard = setTimeout(finish, 4000);
    return () => {
      alive = false;
      anim?.stop();
      clearTimeout(guard);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tileScale = Animated.add(
    tileIn.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }),
    out.interpolate({ inputRange: [0, 1], outputRange: [0, 0.45] }),
  );

  return (
    <Animated.View
      pointerEvents="auto"
      style={[StyleSheet.absoluteFill, s.root, { opacity: out.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, 1, 0] }) }]}
    >
      {/* Bosilsa darhol o'tkazib yuboradi */}
      <Pressable style={StyleSheet.absoluteFill} onPress={finish} accessibilityLabel="Black Rent Car" />

      <Animated.View pointerEvents="none" style={[s.tile, s.glow, { opacity: tileIn, transform: [{ scale: tileScale }] }]}>
        <View style={s.clip}>
          {/* Oltin fon */}
          <LinearGradient colors={["#F2D47A", GOLD, "#9C7A1C"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />

          {/* Qora diagonal lenta: chapdan-yuqoridan siljib kelib o'rtani yopadi, burchaklarda oltin qoladi */}
          <Animated.View
            style={[
              s.band,
              {
                transform: [
                  { rotate: "45deg" },
                  { translateX: band.interpolate({ inputRange: [0, 1], outputRange: [-TILE * 1.6, 0] }) },
                ],
              },
            ]}
          />

          {/* Logotip */}
          <Animated.View
            style={[
              s.center,
              {
                opacity: logo,
                transform: [
                  { scale: logo.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
                  { rotate: logo.interpolate({ inputRange: [0, 1], outputRange: ["-20deg", "0deg"] }) },
                ],
              },
            ]}
          >
            <Image source={require("../../assets/logo.png")} style={s.logo} />
          </Animated.View>

          {/* Yaltiroq nur */}
          <Animated.View
            style={[
              s.shine,
              {
                transform: [
                  { rotate: "20deg" },
                  { translateX: shine.interpolate({ inputRange: [0, 1], outputRange: [-TILE * 1.3, TILE * 1.3] }) },
                ],
              },
            ]}
          >
            <LinearGradient
              colors={["rgba(255,255,255,0)", "rgba(255,240,200,0.55)", "rgba(255,255,255,0)"]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
        </View>
      </Animated.View>

      {/* Yozuv: pastdan ko'tariladi */}
      <Animated.View
        pointerEvents="none"
        style={{
          marginTop: 28,
          alignItems: "center",
          opacity: Animated.multiply(word, out.interpolate({ inputRange: [0, 0.5], outputRange: [1, 0], extrapolate: "clamp" })),
          transform: [{ translateY: word.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
        }}
      >
        <Animated.Text style={s.brand}>BLACK</Animated.Text>
        <View style={s.subRow}>
          <View style={s.line} />
          <Animated.Text style={s.sub}>RENT CAR</Animated.Text>
          <View style={s.line} />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

// Ochilish animatsiyasi brend ranglarida qoladi (qora fon, oltin BR logotipi)
const GOLD = "#D4AF37";

const s = StyleSheet.create({
  root: { backgroundColor: "#0A0A0A", alignItems: "center", justifyContent: "center", zIndex: 1000, elevation: 1000 },
  tile: { width: TILE, height: TILE, borderRadius: 38 },
  glow: { shadowColor: GOLD, shadowOpacity: 0.35, shadowRadius: 30, shadowOffset: { width: 0, height: 0 } },
  clip: { flex: 1, borderRadius: 38, overflow: "hidden", backgroundColor: GOLD },
  band: {
    position: "absolute",
    left: (TILE - TILE * 1.02) / 2,
    top: -TILE / 2,
    width: TILE * 1.02,
    height: TILE * 2,
    backgroundColor: "#0A0A0A",
  },
  center: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  logo: { width: TILE * 0.8, height: TILE * 0.8, borderRadius: TILE * 0.4 },
  shine: { position: "absolute", top: -TILE * 0.4, left: TILE / 2 - 30, width: 60, height: TILE * 1.8 },
  brand: { fontFamily: f.extra, fontSize: 30, letterSpacing: 8, color: "#FFFFFF", paddingLeft: 8 },
  subRow: { flexDirection: "row", alignItems: "center", marginTop: 6, gap: 10 },
  line: { width: 26, height: 1, backgroundColor: GOLD },
  sub: { fontFamily: f.bodySemi, fontSize: 12, letterSpacing: 5, color: GOLD, paddingLeft: 5 },
});

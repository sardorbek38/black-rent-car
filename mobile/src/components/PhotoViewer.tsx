import { Image } from "expo-image";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { carImage } from "../lib/images";
import { c, f, themed } from "../lib/theme";
import { Icon } from "./ui";

/** Mashina rasmlarini to'liq ekranda varaqlab ko'rish */
export function PhotoViewer({ images, index, onClose }: { images: string[]; index: number | null; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(index ?? 0);
  return (
    <Modal visible={index !== null} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={s.bg}>
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          contentOffset={{ x: (index ?? 0) * width, y: 0 }}
          onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          scrollEventThrottle={64}
        >
          {images.map((img) => (
            <View key={img} style={{ width, height, justifyContent: "center" }}>
              <Image source={carImage(img)} style={{ width, height: height * 0.62 }} contentFit="contain" transition={200} />
            </View>
          ))}
        </ScrollView>
        <View style={[s.top, { top: insets.top + 10 }]}>
          <Text style={s.counter}>{page + 1} / {images.length}</Text>
          <Pressable onPress={onClose} style={s.close} hitSlop={8} accessibilityLabel="Yopish">
            <Icon name="close" size={24} color="#fff" />
          </Pressable>
        </View>
        <View style={[s.thumbs, { bottom: insets.bottom + 24 }]}>
          {images.map((img, i) => <View key={img} style={[s.dot, i === page && s.dotOn]} />)}
        </View>
      </View>
    </Modal>
  );
}

const s = themed(() => StyleSheet.create({
  bg: { flex: 1, backgroundColor: "rgba(5,5,5,0.97)" },
  top: { position: "absolute", left: 16, right: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  counter: { fontFamily: f.display, fontSize: 14, color: "#fff", backgroundColor: "rgba(255,255,255,0.1)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, overflow: "hidden" },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.1)", alignItems: "center", justifyContent: "center" },
  thumbs: { position: "absolute", left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.25)" },
  dotOn: { width: 22, backgroundColor: c.lime },
}));

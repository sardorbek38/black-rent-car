import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { useFonts } from "expo-font";
import { DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LaunchIntro } from "../components/LaunchIntro";
import { ProfileProvider } from "../lib/profile";
import { StoreProvider } from "../lib/store";
import { c } from "../lib/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

const theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: c.surface, card: c.surface, text: c.onSurface, border: c.hairline, primary: c.primary },
};

export default function RootLayout() {
  const [loaded, error] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  // Ochilish animatsiyasi: ilova orqada yuklanadi, animatsiya ustida o'ynaydi
  const [intro, setIntro] = useState(true);

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: c.surface }}>
      <ThemeProvider value={theme}>
        <StoreProvider>
          <ProfileProvider>
          <StatusBar style={intro ? "light" : "dark"} />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.surface }, animation: "slide_from_right", animationDuration: 280 }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="car/[slug]" />
            <Stack.Screen name="book/[slug]" />
            <Stack.Screen name="done" options={{ gestureEnabled: false, animation: "fade" }} />
            <Stack.Screen name="receipt/[code]" options={{ animation: "slide_from_bottom" }} />
            <Stack.Screen name="support" />
            <Stack.Screen name="login" options={{ animation: "slide_from_bottom" }} />
          </Stack>
          </ProfileProvider>
        </StoreProvider>
      </ThemeProvider>
      {intro && <LaunchIntro onDone={() => setIntro(false)} />}
      </View>
    </SafeAreaProvider>
  );
}

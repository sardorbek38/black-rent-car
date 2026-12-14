import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { useFonts } from "expo-font";
import { DefaultTheme, router, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState, type ReactNode } from "react";
import { Platform, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LaunchIntro } from "../components/LaunchIntro";
import { ProfileProvider } from "../lib/profile";
import { StoreProvider } from "../lib/store";
import { c } from "../lib/theme";
import { ThemeModeProvider, useThemeMode } from "../lib/themeMode";

SplashScreen.preventAutoHideAsync().catch(() => {});

const navTheme = () => ({
  ...DefaultTheme,
  dark: false,
  colors: { ...DefaultTheme.colors, background: c.surface, card: c.surface, text: c.onSurface, border: c.hairline, primary: c.primary },
});

/** Rejim almashganda butun ekranlar daraxti yangi ranglar bilan qayta chiziladi */
function Themed({ intro, children }: { intro: boolean; children: ReactNode }) {
  const { rev, scheme, takeUserChange } = useThemeMode();
  // Ekranlar orasidagi tizim foni ham rejimga mos bo'lsin
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.surface).catch(() => {});
  }, [rev]);
  // Qayta chizilganda telefon ilovasi bosh sahifaga qaytib qoladi: rejim Profildan almashtirilgan bo'lsa, o'sha yerga qaytaramiz
  useEffect(() => {
    if (rev > 0 && takeUserChange() && Platform.OS !== "web") {
      const id = setTimeout(() => router.navigate("/profile"), 0);
      return () => clearTimeout(id);
    }
  }, [rev, takeUserChange]);
  return (
    <View key={rev} style={{ flex: 1, backgroundColor: c.surface }}>
      <StatusBar style={intro || scheme === "dark" ? "light" : "dark"} />
      <ThemeProvider value={navTheme()}>{children}</ThemeProvider>
    </View>
  );
}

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
      <ThemeModeProvider>
        <StoreProvider>
          <ProfileProvider>
            <Themed intro={intro}>
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.surface }, animation: "slide_from_right", animationDuration: 280 }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="car/[slug]" />
                <Stack.Screen name="book/[slug]" />
                <Stack.Screen name="done" options={{ gestureEnabled: false, animation: "fade" }} />
                <Stack.Screen name="receipt/[code]" options={{ animation: "slide_from_bottom" }} />
                <Stack.Screen name="support" />
                <Stack.Screen name="login" options={{ animation: "slide_from_bottom" }} />
              </Stack>
            </Themed>
          </ProfileProvider>
        </StoreProvider>
        {intro && <LaunchIntro onDone={() => setIntro(false)} />}
      </ThemeModeProvider>
    </SafeAreaProvider>
  );
}

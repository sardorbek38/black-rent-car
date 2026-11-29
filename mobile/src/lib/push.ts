import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

// Ilova ochiq paytda ham bildirishnoma ko'rinsin
if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

async function getToken(): Promise<string | null> {
  if (Platform.OS === "web" || !Device.isDevice) return null;
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("bookings", {
      name: "Bronlar",
      importance: Notifications.AndroidImportance.HIGH,
      sound: "default",
    });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== "granted") status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== "granted") return null;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  const { data } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
  return data || null;
}

/**
 * Bron holati o'zgarsa xabar olish uchun Expo push token. Ruxsat berilmasa, Firebase sozlanmagan bo'lsa
 * yoki 6 soniyada javob kelmasa null qaytaradi: bron baribir yuboriladi.
 */
export async function getPushToken(): Promise<string | null> {
  try {
    return await Promise.race([getToken(), new Promise<null>((r) => setTimeout(() => r(null), 6000))]);
  } catch {
    return null;
  }
}

import { Tabs } from "expo-router/tabs";
import { TabBar } from "../../components/TabBar";
import { useStore } from "../../lib/store";
import { c } from "../../lib/theme";

export default function TabsLayout() {
  const { t } = useStore();
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.surface }, animation: "shift" }}>
      <Tabs.Screen name="index" options={{ title: t.tabs.home }} />
      <Tabs.Screen name="cars" options={{ title: t.tabs.cars }} />
      <Tabs.Screen name="bookings" options={{ title: t.tabs.bookings }} />
      <Tabs.Screen name="profile" options={{ title: t.tabs.profile }} />
    </Tabs>
  );
}

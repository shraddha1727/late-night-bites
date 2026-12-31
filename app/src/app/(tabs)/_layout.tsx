import { Tabs } from "expo-router/tabs";
import { Text, type ColorValue } from "react-native";
import { useAuth } from "@/lib/auth";
import { C } from "@/components/ui";

const icon = (glyph: string) => ({ color }: { color: ColorValue }) => <Text style={{ color, fontSize: 18 }}>{glyph}</Text>;

export default function TabsLayout() {
  const { user } = useAuth();
  const isPartner = user?.role === "restaurant";
  const isCustomer = user?.role === "customer";

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: C.bg },
        headerTintColor: C.white,
        tabBarStyle: { backgroundColor: "#0b0f24", borderTopColor: C.border },
        tabBarActiveTintColor: C.moon,
        tabBarInactiveTintColor: C.dim,
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Tonight", href: isPartner ? null : undefined, tabBarIcon: icon("☾") }} />
      <Tabs.Screen name="orders" options={{ title: "Orders", href: isCustomer ? undefined : null, tabBarIcon: icon("◷") }} />
      <Tabs.Screen name="favorites" options={{ title: "Favorites", href: isCustomer ? undefined : null, tabBarIcon: icon("♥") }} />
      <Tabs.Screen name="partner" options={{ title: "Dashboard", href: isPartner ? undefined : null, tabBarIcon: icon("▤") }} />
      <Tabs.Screen name="account" options={{ title: "Account", tabBarIcon: icon("●") }} />
    </Tabs>
  );
}

import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AuthProvider } from "@/lib/auth";
import { C } from "@/components/ui";

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: C.bg, card: C.bg, primary: C.moon, text: C.white, border: C.border },
};

export default function RootLayout() {
  return (
    <AuthProvider>
      <ThemeProvider value={theme}>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: C.bg },
            headerTintColor: C.white,
            contentStyle: { backgroundColor: C.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="login" options={{ title: "Log in", presentation: "modal" }} />
          <Stack.Screen name="signup" options={{ title: "Sign up", presentation: "modal" }} />
          <Stack.Screen name="deal/[id]" options={{ title: "Deal" }} />
          <Stack.Screen name="restaurant/[id]" options={{ title: "Restaurant" }} />
          <Stack.Screen name="order/[id]" options={{ title: "Your order" }} />
          <Stack.Screen name="partner/deals" options={{ title: "Manage deals" }} />
          <Stack.Screen name="partner/profile" options={{ title: "Restaurant profile" }} />
        </Stack>
      </ThemeProvider>
    </AuthProvider>
  );
}

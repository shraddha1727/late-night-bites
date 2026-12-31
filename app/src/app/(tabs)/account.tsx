import { router } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { API_URL } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Btn, C, Logo, Muted, s } from "@/components/ui";

export default function AccountScreen() {
  const { user, logout } = useAuth();
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <View style={[s.card, { gap: 10, alignItems: "flex-start" }]}>
        <Logo size={26} />
        {user ? (
          <>
            <Text style={{ color: C.white, fontSize: 18, fontWeight: "700" }}>{user.name}</Text>
            <Muted>{user.email} · {user.role === "restaurant" ? "Restaurant partner" : "Customer"}</Muted>
          </>
        ) : (
          <Muted>Rescue late-night food at a fraction of the price.</Muted>
        )}
      </View>
      {user ? (
        <>
          {user.role === "restaurant" && <Btn variant="ghost" title="Edit restaurant profile" onPress={() => router.push("/partner/profile")} />}
          <Btn variant="danger" title="Log out" onPress={() => logout()} />
        </>
      ) : (
        <>
          <Btn title="Log in" onPress={() => router.push("/login")} />
          <Btn variant="ghost" title="Create an account" onPress={() => router.push("/signup")} />
        </>
      )}
      <Muted style={{ fontSize: 12, marginTop: 20 }}>API: {API_URL}{"\n"}Payments and delivery are mocked in this prototype.</Muted>
    </ScrollView>
  );
}

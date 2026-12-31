import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import type { Role } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Btn, Chip, ErrorText, H1, Input, Logo, Muted, s } from "./ui";

export default function AuthScreen({ mode }: { mode: "login" | "signup" }) {
  const { login, signup } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("customer");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setErr("");
    setBusy(true);
    try {
      const u = mode === "login" ? await login(email, password) : await signup({ email, password, name, role });
      router.dismissAll();
      router.replace(u.role === "restaurant" ? "/partner" : "/");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.content, { paddingTop: 24 }]} keyboardShouldPersistTaps="handled">
      <Logo size={28} />
      <H1>{mode === "login" ? "Welcome back, night owl" : "Join Moonbite"}</H1>
      {mode === "signup" && (
        <>
          <View style={s.row}>
            <Chip label="I want food" active={role === "customer"} onPress={() => setRole("customer")} />
            <Chip label="I run a restaurant" active={role === "restaurant"} onPress={() => setRole("restaurant")} />
          </View>
          <Input placeholder="Your name" value={name} onChangeText={setName} />
        </>
      )}
      <Input placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <Input placeholder="Password" secureTextEntry value={password} onChangeText={setPassword} />
      <ErrorText msg={err} />
      <Btn title={busy ? "Please wait..." : mode === "login" ? "Log in" : "Create account"} disabled={busy} onPress={submit} />
      {mode === "login" ? (
        <>
          <Muted style={{ marginTop: 8 }}>Demo accounts (password123):</Muted>
          <View style={s.row}>
            <Chip label="customer@demo.com" onPress={() => { setEmail("customer@demo.com"); setPassword("password123"); }} />
            <Chip label="restaurant@demo.com" onPress={() => { setEmail("restaurant@demo.com"); setPassword("password123"); }} />
          </View>
          <Btn variant="ghost" title="New here? Sign up" onPress={() => router.replace("/signup")} />
        </>
      ) : (
        <Btn variant="ghost" title="Already have an account? Log in" onPress={() => router.replace("/login")} />
      )}
    </ScrollView>
  );
}

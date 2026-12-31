import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView } from "react-native";
import { api, type Restaurant } from "@/lib/api";
import { Btn, ErrorText, Input, Loading, Muted, s } from "@/components/ui";

const empty = { name: "", area: "", city: "Mumbai", cuisine: "", address: "", closingTime: "23:00", imageUrl: "" };
const labels: Record<keyof typeof empty, string> = {
  name: "Restaurant name", area: "Area", city: "City", cuisine: "Cuisine", address: "Street address",
  closingTime: "Closing time (HH:MM)", imageUrl: "Cover image URL",
};

export default function PartnerProfile() {
  const [f, setF] = useState(empty);
  const [loaded, setLoaded] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    api<{ restaurant: Restaurant | null }>("/partner/restaurant")
      .then((r) => {
        if (r.restaurant) {
          const { name, area, city, cuisine, address, closingTime, imageUrl } = r.restaurant;
          setF({ name, area, city, cuisine, address, closingTime, imageUrl });
        }
      })
      .catch((e) => setErr(e.message))
      .finally(() => setLoaded(true));
  }, []);

  async function save() {
    setErr("");
    setMsg("");
    try {
      await api("/partner/restaurant", { method: "PUT", body: f });
      setMsg("Saved.");
      if (router.canGoBack()) router.back();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  if (!loaded) return <Loading />;
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      {(Object.keys(empty) as (keyof typeof empty)[]).map((k) => (
        <Input
          key={k}
          placeholder={labels[k]}
          value={f[k]}
          autoCapitalize={k === "imageUrl" ? "none" : "words"}
          onChangeText={(t) => setF({ ...f, [k]: t })}
        />
      ))}
      <ErrorText msg={err} />
      {msg ? <Muted>{msg}</Muted> : null}
      <Btn title="Save profile" onPress={save} />
    </ScrollView>
  );
}

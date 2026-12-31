import { router, Stack, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { api, type Deal, type Restaurant } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Btn, DealCard, ErrorText, H1, Loading, Muted, s } from "@/components/ui";

export default function RestaurantScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [data, setData] = useState<{ restaurant: Restaurant; deals: Deal[] } | null>(null);
  const [fav, setFav] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(() => {
    api<{ restaurant: Restaurant; deals: Deal[] }>(`/restaurants/${id}`).then(setData).catch((e) => setErr(e.message));
  }, [id]);
  useEffect(load, [load]);
  useEffect(() => {
    if (user?.role !== "customer") return;
    api<{ ids: string[] }>("/favorites").then((r) => setFav(r.ids.includes(id))).catch(() => {});
  }, [user, id]);

  async function toggleFav() {
    try {
      await api(`/favorites/${id}`, { method: fav ? "DELETE" : "POST" });
      setFav(!fav);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  if (!data) return <View style={s.screen}>{err ? <ErrorText msg={err} /> : <Loading />}</View>;
  const r = data.restaurant;
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Stack.Screen options={{ title: r.name }} />
      <View style={[s.card, { gap: 6 }]}>
        <Muted style={{ color: "#fde68a" }}>{r.cuisine.toUpperCase()}</Muted>
        <H1>{r.name}</H1>
        <Muted>{r.address ? `${r.address}, ` : ""}{r.area}, {r.city} · closes {r.closingTime}</Muted>
        {user?.role === "customer" && (
          <Btn small variant={fav ? "danger" : "ghost"} title={fav ? "♥ Favorited" : "♡ Add to favorites"} onPress={toggleFav} style={{ alignSelf: "flex-start", marginTop: 6 }} />
        )}
      </View>
      <ErrorText msg={err} />
      {data.deals.length === 0 && <Muted>No deals listed right now.</Muted>}
      {data.deals.map((d) => (
        <DealCard key={d.id} deal={{ ...d, restaurant: r }} onPress={() => router.push(`/deal/${d.id}`)} onLive={load} />
      ))}
    </ScrollView>
  );
}

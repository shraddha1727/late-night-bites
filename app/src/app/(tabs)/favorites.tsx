import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, Text } from "react-native";
import { api, type Restaurant } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { C, ErrorText, Loading, Muted, s } from "@/components/ui";

export default function FavoritesScreen() {
  const { user } = useAuth();
  const [list, setList] = useState<Restaurant[] | null>(null);
  const [err, setErr] = useState("");

  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      api<{ restaurants: Restaurant[] }>("/favorites").then((r) => setList(r.restaurants)).catch((e) => setErr(e.message));
    }, [user]),
  );

  return (
    <FlatList
      style={s.screen}
      contentContainerStyle={s.content}
      data={list ?? []}
      keyExtractor={(r) => r.id}
      ListHeaderComponent={<ErrorText msg={err} />}
      ListEmptyComponent={!user ? <Muted>Log in to save favorites.</Muted> : list ? <Muted>No favorites yet. Tap ♡ on a restaurant.</Muted> : <Loading />}
      renderItem={({ item: r }) => (
        <Pressable onPress={() => router.push(`/restaurant/${r.id}`)} style={[s.card, { gap: 4 }]}>
          <Text style={{ color: C.white, fontWeight: "700", fontSize: 16 }}>♥ {r.name}</Text>
          <Muted>{r.cuisine} · {r.area}, {r.city} · closes {r.closingTime}</Muted>
        </Pressable>
      )}
    />
  );
}

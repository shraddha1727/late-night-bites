import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { FlatList, RefreshControl, ScrollView, Text, View } from "react-native";
import { api, type Deal } from "@/lib/api";
import { C, Chip, DealCard, ErrorText, Input, Loading, Logo, Muted, s } from "@/components/ui";

interface Loc { city: string; areas: string[] }
const sorts = [
  { k: "discount", label: "Top discount" },
  { k: "price", label: "Cheapest" },
  { k: "ending", label: "Ending soon" },
];

export default function DealsScreen() {
  const [locs, setLocs] = useState<Loc[]>([]);
  const [city, setCity] = useState("");
  const [area, setArea] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState("discount");
  const [deals, setDeals] = useState<Deal[] | null>(null);
  const [err, setErr] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    api<{ cities: Loc[] }>("/meta/locations").then((r) => setLocs(r.cities)).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    const p = new URLSearchParams();
    if (city) p.set("city", city);
    if (area) p.set("area", area);
    if (vegOnly) p.set("vegOnly", "true");
    if (maxPrice) p.set("maxPrice", maxPrice);
    p.set("sort", sort);
    try {
      const r = await api<{ deals: Deal[] }>(`/deals?${p.toString()}`);
      setDeals(r.deals);
      setErr("");
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [city, area, vegOnly, maxPrice, sort]);

  useEffect(() => {
    load();
  }, [load]);

  const areas = locs.find((l) => l.city === city)?.areas ?? [];

  const header = (
    <View style={{ gap: 12, marginBottom: 6 }}>
      <View style={[s.card, { backgroundColor: "#1e1b4b", gap: 6 }]}>
        <Logo />
        <Text style={{ color: C.white, fontSize: 22, fontWeight: "800", marginTop: 6 }}>
          Tonight&apos;s leftovers, <Text style={{ color: C.moon }}>up to 70% off</Text>
        </Text>
        <Muted>Reserve unsold food from restaurants before they close.</Muted>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Chip label="All cities" active={!city} onPress={() => { setCity(""); setArea(""); }} />
        {locs.map((l) => (
          <Chip key={l.city} label={l.city} active={city === l.city} onPress={() => { setCity(l.city); setArea(""); }} />
        ))}
      </ScrollView>
      {areas.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Chip label="All areas" active={!area} onPress={() => setArea("")} />
          {areas.map((a) => <Chip key={a} label={a} active={area === a} onPress={() => setArea(a)} />)}
        </ScrollView>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, alignItems: "center" }}>
        <Chip label="Veg only" active={vegOnly} onPress={() => setVegOnly(!vegOnly)} />
        {sorts.map((x) => <Chip key={x.k} label={x.label} active={sort === x.k} onPress={() => setSort(x.k)} />)}
      </ScrollView>
      <Input placeholder="Max price (₹)" keyboardType="number-pad" value={maxPrice} onChangeText={(t) => setMaxPrice(t.replace(/\D/g, ""))} />
      <ErrorText msg={err ? `${err} — is the API reachable at EXPO_PUBLIC_API_URL?` : ""} />
    </View>
  );

  return (
    <FlatList
      style={s.screen}
      contentContainerStyle={s.content}
      data={deals ?? []}
      keyExtractor={(d) => d.id}
      ListHeaderComponent={header}
      ListEmptyComponent={deals ? <Muted>No deals match your filters.</Muted> : <Loading />}
      renderItem={({ item }) => <DealCard deal={item} onPress={() => router.push(`/deal/${item.id}`)} onLive={load} />}
      refreshControl={
        <RefreshControl
          tintColor={C.moon}
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }
    />
  );
}

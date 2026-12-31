import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { api, inr, type Order } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Btn, C, ErrorText, Loading, Muted, OrderBadge, s } from "@/components/ui";

export default function OrdersScreen() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [err, setErr] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const r = await api<{ orders: Order[] }>("/orders/mine");
      setOrders(r.orders);
      setErr("");
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (!user)
    return (
      <View style={[s.screen, s.content]}>
        <Muted>Log in to see your orders.</Muted>
        <Btn title="Log in" onPress={() => router.push("/login")} />
      </View>
    );

  return (
    <FlatList
      style={s.screen}
      contentContainerStyle={s.content}
      data={orders ?? []}
      keyExtractor={(o) => o.id}
      ListHeaderComponent={<ErrorText msg={err} />}
      ListEmptyComponent={orders ? <Muted>No orders yet. Grab a late-night deal!</Muted> : <Loading />}
      refreshControl={
        <RefreshControl tintColor={C.moon} refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />
      }
      renderItem={({ item: o }) => (
        <Pressable onPress={() => router.push(`/order/${o.id}`)} style={[s.card, { gap: 8 }]}>
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <Text style={{ color: C.white, fontWeight: "700", flex: 1 }}>{o.quantity} × {o.deal.title}</Text>
            <OrderBadge status={o.status} />
          </View>
          <Muted>{o.restaurant?.name} · {o.fulfillment === "pickup" ? "Pickup" : "Delivery"} · {inr(o.totalAmount)}</Muted>
          {(o.status === "reserved" || o.status === "ready") && (
            <Text style={{ color: C.moon, fontFamily: "monospace", fontSize: 18, letterSpacing: 4 }}>{o.pickupCode}</Text>
          )}
        </Pressable>
      )}
    />
  );
}

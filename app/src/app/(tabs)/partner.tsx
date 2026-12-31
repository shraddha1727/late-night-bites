import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { api, inr, timeOf, type Order, type OrderStatus, type Restaurant, type Stats } from "@/lib/api";
import { Btn, C, Chip, ErrorText, H1, Loading, Muted, OrderBadge, s } from "@/components/ui";

const tabs: OrderStatus[] = ["reserved", "ready", "completed", "cancelled"];

export default function PartnerDashboard() {
  const [restaurant, setRestaurant] = useState<Restaurant | null | undefined>(undefined);
  const [stats, setStats] = useState<Stats | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState<OrderStatus>("reserved");
  const [err, setErr] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api<{ restaurant: Restaurant | null }>("/partner/restaurant");
      setRestaurant(r.restaurant);
      if (!r.restaurant) return;
      const [st, o] = await Promise.all([api<Stats>("/partner/stats"), api<{ orders: Order[] }>("/partner/orders")]);
      setStats(st);
      setOrders(o.orders);
      setErr("");
    } catch (e) {
      setErr((e as Error).message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function setStatus(o: Order, status: OrderStatus) {
    try {
      await api(`/partner/orders/${o.id}/status`, { method: "PATCH", body: { status } });
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  if (restaurant === undefined) return <View style={s.screen}><Loading /><ErrorText msg={err} /></View>;
  if (restaurant === null)
    return (
      <View style={[s.screen, s.content]}>
        <Muted>Set up your restaurant profile to start listing deals.</Muted>
        <Btn title="Create profile" onPress={() => router.push("/partner/profile")} />
      </View>
    );

  const shown = orders.filter((o) => o.status === tab);
  const cards = stats
    ? [
        ["Food saved", `${stats.foodSavedKg} kg`],
        ["Revenue", inr(stats.revenue)],
        ["Portions sold", String(stats.mealsSaved)],
        ["Active deals", String(stats.activeDeals)],
      ]
    : [];

  return (
    <ScrollView
      style={s.screen}
      contentContainerStyle={s.content}
      refreshControl={<RefreshControl tintColor={C.moon} refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
    >
      <View>
        <H1>{restaurant.name}</H1>
        <Muted>{restaurant.area}, {restaurant.city} · closes {restaurant.closingTime}</Muted>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {cards.map(([k, v]) => (
          <View key={k} style={[s.card, { flexBasis: "47%", flexGrow: 1 }]}>
            <Muted style={{ fontSize: 12 }}>{k}</Muted>
            <Text style={{ color: C.white, fontSize: 20, fontWeight: "800", marginTop: 2 }}>{v}</Text>
          </View>
        ))}
      </View>
      <View style={s.row}>
        <Btn title="+ Manage deals" onPress={() => router.push("/partner/deals")} style={{ flex: 1 }} />
        <Btn title="Profile" variant="ghost" onPress={() => router.push("/partner/profile")} />
      </View>
      <ErrorText msg={err} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {tabs.map((t) => (
          <Chip key={t} label={`${t} (${orders.filter((o) => o.status === t).length})`} active={tab === t} onPress={() => setTab(t)} />
        ))}
      </ScrollView>
      {shown.length === 0 && <Muted>No {tab} orders.</Muted>}
      {shown.map((o) => (
        <View key={o.id} style={[s.card, { gap: 8 }]}>
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <Text style={{ color: C.white, fontWeight: "700", flex: 1 }}>{o.quantity} × {o.deal.title}</Text>
            <OrderBadge status={o.status} />
          </View>
          <Muted>
            {o.user?.name} · {o.fulfillment === "delivery" ? `Delivery: ${o.deliveryAddress}` : "Pickup"} · {timeOf(o.createdAt)} · {inr(o.totalAmount)}
          </Muted>
          <Text style={{ color: C.moon, fontFamily: "monospace", fontSize: 16, letterSpacing: 3 }}>{o.pickupCode}</Text>
          <View style={s.row}>
            {o.status === "reserved" && <Btn small title="Mark ready" onPress={() => setStatus(o, "ready")} />}
            {o.status === "ready" && <Btn small title={o.fulfillment === "pickup" ? "Picked up" : "Delivered"} onPress={() => setStatus(o, "completed")} />}
            {(o.status === "reserved" || o.status === "ready") && <Btn small variant="danger" title="Cancel" onPress={() => setStatus(o, "cancelled")} />}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

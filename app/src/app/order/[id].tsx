import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { api, inr, timeOf, type Order } from "@/lib/api";
import { Btn, C, ErrorText, Loading, Muted, OrderBadge, s } from "@/components/ui";

export default function OrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [err, setErr] = useState("");

  const load = useCallback(() => {
    api<{ order: Order }>(`/orders/${id}`).then((r) => setOrder(r.order)).catch((e) => setErr(e.message));
  }, [id]);
  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load]);

  async function cancel() {
    try {
      const r = await api<{ order: Order }>(`/orders/${id}/cancel`, { method: "POST" });
      setOrder(r.order);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  if (!order) return <View style={s.screen}>{err ? <ErrorText msg={err} /> : <Loading />}</View>;
  const cancelled = order.status === "cancelled";
  const lines: [string, string][] = [
    ["Item", `${order.quantity} × ${order.deal.title}`],
    ["Restaurant", `${order.restaurant?.name}, ${order.restaurant?.area}`],
    ["Fulfillment", order.fulfillment === "pickup" ? `Pickup ${timeOf(order.deal.windowStart)}–${timeOf(order.deal.windowEnd)}` : `Delivery (mock) to ${order.deliveryAddress}`],
    ["Total", inr(order.totalAmount)],
    ["You saved", inr((order.deal.originalPrice - order.unitPrice) * order.quantity)],
    ["Payment (mock)", `${order.paymentMethod.toUpperCase()} · ${order.paymentStatus}`],
  ];

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <View style={[s.card, { alignItems: "center", gap: 8, backgroundColor: "#1e1b4b", paddingVertical: 28 }]}>
        <Muted>PICKUP CODE</Muted>
        <Text
          style={{
            color: cancelled ? C.dim : C.moon, fontSize: 40, fontWeight: "800", letterSpacing: 8, fontFamily: "monospace",
            textDecorationLine: cancelled ? "line-through" : "none",
          }}
        >
          {order.pickupCode}
        </Text>
        <OrderBadge status={order.status} />
        {order.status === "ready" && <Text style={{ color: "#fde68a" }}>Your food is ready. Head over!</Text>}
      </View>
      <View style={[s.card, { gap: 10 }]}>
        {lines.map(([k, v]) => (
          <View key={k} style={[s.row, { justifyContent: "space-between", alignItems: "flex-start" }]}>
            <Muted>{k}</Muted>
            <Text style={{ color: C.white, flex: 1, textAlign: "right" }}>{v}</Text>
          </View>
        ))}
      </View>
      <ErrorText msg={err} />
      {order.status === "reserved" && <Btn variant="danger" title="Cancel reservation" onPress={cancel} />}
    </ScrollView>
  );
}

import { router, Stack, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { api, inr, timeOf, type Deal, type Order } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Btn, C, Chip, ErrorText, H1, Input, Loading, Muted, s, StatusPill, useCountdown, VegDot } from "@/components/ui";

const DELIVERY_FEE = 40; // MOCK flat fee, mirrors backend

function BigCountdown({ to, onDone }: { to: string; onDone: () => void }) {
  const left = useCountdown(to, onDone);
  return <Text style={{ color: C.white, fontSize: 40, fontWeight: "800", fontFamily: "monospace", textAlign: "center" }}>{left}</Text>;
}

export default function DealScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [deal, setDeal] = useState<Deal | null>(null);
  const [err, setErr] = useState("");
  const [qty, setQty] = useState(1);
  const [fulfillment, setFulfillment] = useState<"pickup" | "delivery">("pickup");
  const [address, setAddress] = useState("");
  const [payment, setPayment] = useState<"upi" | "card" | "wallet">("upi");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<{ deal: Deal }>(`/deals/${id}`).then((r) => setDeal(r.deal)).catch((e) => setErr(e.message));
  }, [id]);
  useEffect(load, [load]);

  if (!deal) return <View style={s.screen}>{err ? <ErrorText msg={err} /> : <Loading />}</View>;
  const r = deal.restaurant!;
  const total = deal.discountedPrice * qty + (fulfillment === "delivery" ? DELIVERY_FEE : 0);

  async function reserve() {
    if (!user) return router.push("/login");
    setErr("");
    setBusy(true);
    try {
      const res = await api<{ order: Order }>("/orders", {
        method: "POST",
        body: { dealId: deal!.id, quantity: qty, fulfillment, deliveryAddress: fulfillment === "delivery" ? address : undefined, paymentMethod: payment },
      });
      router.replace(`/order/${res.order.id}`);
    } catch (e) {
      setErr((e as Error).message);
      load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Stack.Screen options={{ title: r.name }} />
      <View style={{ height: 190, borderRadius: 18, overflow: "hidden", backgroundColor: "#312e81" }}>
        {deal.imageUrl ? <Image source={{ uri: deal.imageUrl }} style={{ width: "100%", height: "100%", opacity: 0.65 }} /> : null}
      </View>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <View style={{ flex: 1 }}>
          <H1>{deal.title}</H1>
          <Pressable onPress={() => router.push(`/restaurant/${r.id}`)}>
            <Text style={{ color: C.moon, marginTop: 2 }}>{r.name} · {r.area}, {r.city} →</Text>
          </Pressable>
        </View>
        <VegDot veg={deal.isVeg} />
      </View>
      <StatusPill deal={deal} onLive={load} />
      {deal.description ? <Text style={{ color: C.text, lineHeight: 21 }}>{deal.description}</Text> : null}
      <Muted>
        Window {timeOf(deal.windowStart)}–{timeOf(deal.windowEnd)} · closes {r.closingTime} · {deal.quantityAvailable} of {deal.quantityTotal} left
      </Muted>
      <Text>
        <Text style={{ color: C.moon, fontSize: 28, fontWeight: "800" }}>{inr(deal.discountedPrice)} </Text>
        <Text style={{ color: C.dim, textDecorationLine: "line-through" }}>{inr(deal.originalPrice)}</Text>
        <Text style={{ color: "#fde68a", fontWeight: "700" }}>  {deal.discountPct}% off</Text>
      </Text>

      {deal.status === "upcoming" ? (
        <View style={[s.card, { borderColor: "rgba(167,139,250,0.4)", gap: 6 }]}>
          <Muted style={{ textAlign: "center", color: "#ddd6fe" }}>Deal goes live at {timeOf(deal.windowStart)}</Muted>
          <BigCountdown to={deal.windowStart} onDone={load} />
        </View>
      ) : deal.status !== "live" ? (
        <ErrorText msg="This deal is no longer available." />
      ) : user?.role === "restaurant" ? (
        <Muted>Log in as a customer to reserve.</Muted>
      ) : (
        <View style={[s.card, { gap: 12 }]}>
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <Muted>Quantity</Muted>
            <View style={s.row}>
              <Btn small variant="ghost" title="−" onPress={() => setQty(Math.max(1, qty - 1))} />
              <Text style={{ color: C.white, fontWeight: "700", width: 24, textAlign: "center" }}>{qty}</Text>
              <Btn small variant="ghost" title="+" onPress={() => setQty(Math.min(deal.quantityAvailable, 10, qty + 1))} />
            </View>
          </View>
          <View style={s.row}>
            <Chip label="Self pickup" active={fulfillment === "pickup"} onPress={() => setFulfillment("pickup")} />
            <Chip label={`Delivery (+${inr(DELIVERY_FEE)})`} active={fulfillment === "delivery"} onPress={() => setFulfillment("delivery")} />
          </View>
          {fulfillment === "delivery" && <Input placeholder="Delivery address" value={address} onChangeText={setAddress} multiline />}
          <Muted>Pay with (mock)</Muted>
          <View style={s.row}>
            {(["upi", "card", "wallet"] as const).map((p) => (
              <Chip key={p} label={p.toUpperCase()} active={payment === p} onPress={() => setPayment(p)} />
            ))}
          </View>
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <Muted>Total</Muted>
            <Text style={{ color: C.white, fontSize: 18, fontWeight: "800" }}>{inr(total)}</Text>
          </View>
          <ErrorText msg={err} />
          <Btn title={busy ? "Reserving..." : user ? `Pay ${inr(total)} & reserve` : "Log in to reserve"} disabled={busy} onPress={reserve} />
        </View>
      )}
    </ScrollView>
  );
}

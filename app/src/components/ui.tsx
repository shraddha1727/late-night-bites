import { useEffect, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { inr, timeOf, type Deal, type OrderStatus } from "@/lib/api";

export const C = {
  bg: "#070a1a",
  card: "#10142b",
  cardHi: "#161b38",
  border: "rgba(255,255,255,0.09)",
  text: "#e2e8f0",
  white: "#ffffff",
  muted: "#94a3b8",
  dim: "#64748b",
  moon: "#fcd34d",
  violet: "#a78bfa",
  green: "#34d399",
  red: "#fb7185",
  sky: "#7dd3fc",
};

export function Logo({ size = 22 }: { size?: number }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.moon, overflow: "hidden" }}>
        <View
          style={{
            position: "absolute", right: -size * 0.2, top: -size * 0.2, width: size * 0.85, height: size * 0.85,
            borderRadius: size, backgroundColor: C.bg,
          }}
        />
      </View>
      <Text style={{ color: C.white, fontSize: size * 0.9, fontWeight: "700" }}>
        Moon<Text style={{ color: C.moon }}>bite</Text>
      </Text>
    </View>
  );
}

export function Btn({
  title, onPress, variant = "primary", disabled, style, small,
}: {
  title: string; onPress?: () => void; variant?: "primary" | "ghost" | "danger"; disabled?: boolean;
  style?: StyleProp<ViewStyle>; small?: boolean;
}) {
  const bg = variant === "primary" ? C.moon : "transparent";
  const fg = variant === "primary" ? "#0f172a" : variant === "danger" ? C.red : C.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        {
          backgroundColor: bg, borderRadius: 12, paddingVertical: small ? 7 : 13, paddingHorizontal: small ? 12 : 16,
          alignItems: "center", borderWidth: variant === "primary" ? 0 : 1,
          borderColor: variant === "danger" ? "rgba(251,113,133,0.4)" : C.border,
          opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      <Text style={{ color: fg, fontWeight: "700", fontSize: small ? 13 : 15 }}>{title}</Text>
    </Pressable>
  );
}

export function Input(props: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={C.dim}
      {...props}
      style={[
        {
          backgroundColor: "rgba(255,255,255,0.05)", borderWidth: 1, borderColor: C.border, borderRadius: 12,
          paddingHorizontal: 14, paddingVertical: 11, color: C.white, fontSize: 15,
        },
        props.style,
      ]}
    />
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: 13, paddingVertical: 7, borderRadius: 999, borderWidth: 1,
        borderColor: active ? C.moon : C.border, backgroundColor: active ? "rgba(252,211,77,0.12)" : "transparent",
      }}
    >
      <Text style={{ color: active ? C.moon : C.muted, fontSize: 13, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Loading() {
  return <ActivityIndicator color={C.moon} style={{ marginTop: 48 }} />;
}

export function ErrorText({ msg }: { msg: string }) {
  if (!msg) return null;
  return (
    <View style={{ backgroundColor: "rgba(244,63,94,0.12)", borderRadius: 10, padding: 10 }}>
      <Text style={{ color: "#fecdd3", fontSize: 13 }}>{msg}</Text>
    </View>
  );
}

export function VegDot({ veg }: { veg: boolean }) {
  const c = veg ? C.green : C.red;
  return (
    <View style={{ width: 14, height: 14, borderWidth: 1.5, borderColor: c, borderRadius: 3, alignItems: "center", justifyContent: "center" }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c }} />
    </View>
  );
}

function fmt(sec: number) {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), x = sec % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${p(m)}:${p(x)}` : `${p(m)}:${p(x)}`;
}

export function useCountdown(to: string, onDone?: () => void) {
  const target = new Date(to).getTime();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, Math.round((target - now) / 1000));
  const done = left === 0;
  useEffect(() => {
    if (done) onDone?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);
  return fmt(left);
}

export function StatusPill({ deal, onLive }: { deal: Deal; onLive?: () => void }) {
  if (deal.status === "upcoming") return <UpcomingPill deal={deal} onLive={onLive} />;
  const map = {
    live: { bg: "rgba(52,211,153,0.15)", fg: "#a7f3d0", label: `● Live till ${timeOf(deal.windowEnd)}` },
    ended: { bg: "rgba(255,255,255,0.08)", fg: C.muted, label: "Window ended" },
    sold_out: { bg: "rgba(255,255,255,0.08)", fg: C.muted, label: "Sold out" },
    inactive: { bg: "rgba(255,255,255,0.08)", fg: C.muted, label: "Inactive" },
  }[deal.status];
  return (
    <View style={[s.pill, { backgroundColor: map.bg }]}>
      <Text style={{ color: map.fg, fontSize: 12, fontWeight: "600" }}>{map.label}</Text>
    </View>
  );
}

function UpcomingPill({ deal, onLive }: { deal: Deal; onLive?: () => void }) {
  const left = useCountdown(deal.windowStart, onLive);
  return (
    <View style={[s.pill, { backgroundColor: "rgba(167,139,250,0.16)" }]}>
      <Text style={{ color: "#ddd6fe", fontSize: 12, fontWeight: "600" }}>
        Goes live at {timeOf(deal.windowStart)} · {left}
      </Text>
    </View>
  );
}

export function DealCard({ deal, onPress, onLive }: { deal: Deal; onPress: () => void; onLive?: () => void }) {
  const [broken, setBroken] = useState(false);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.card, { padding: 0, overflow: "hidden", opacity: pressed ? 0.85 : 1 }]}>
      <View style={{ height: 130, backgroundColor: "#312e81" }}>
        {deal.imageUrl && !broken ? (
          <Image source={{ uri: deal.imageUrl }} style={{ width: "100%", height: "100%", opacity: 0.6 }} onError={() => setBroken(true)} />
        ) : null}
        {deal.isSurpriseBag && (
          <View style={[s.badge, { left: 10, backgroundColor: C.moon }]}>
            <Text style={{ color: "#0f172a", fontWeight: "700", fontSize: 12 }}>Surprise bag</Text>
          </View>
        )}
        <View style={[s.badge, { right: 10, backgroundColor: "rgba(7,10,26,0.85)", borderWidth: 1, borderColor: "rgba(252,211,77,0.4)" }]}>
          <Text style={{ color: C.moon, fontWeight: "800" }}>-{deal.discountPct}%</Text>
        </View>
      </View>
      <View style={{ padding: 14, gap: 6 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <Text style={{ color: C.white, fontWeight: "700", fontSize: 16, flex: 1 }}>{deal.title}</Text>
          <VegDot veg={deal.isVeg} />
        </View>
        {deal.restaurant && (
          <Text style={{ color: C.muted, fontSize: 13 }}>
            {deal.restaurant.name} · {deal.restaurant.area}, {deal.restaurant.city}
          </Text>
        )}
        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
          <Text>
            <Text style={{ color: C.moon, fontWeight: "800", fontSize: 19 }}>{inr(deal.discountedPrice)} </Text>
            <Text style={{ color: C.dim, textDecorationLine: "line-through" }}>{inr(deal.originalPrice)}</Text>
          </Text>
          <Text style={{ color: C.muted, fontSize: 12 }}>{deal.quantityAvailable} left</Text>
        </View>
        <StatusPill deal={deal} onLive={onLive} />
      </View>
    </Pressable>
  );
}

const orderColors: Record<OrderStatus, [string, string]> = {
  reserved: ["rgba(125,211,252,0.15)", "#bae6fd"],
  ready: ["rgba(252,211,77,0.15)", "#fde68a"],
  completed: ["rgba(52,211,153,0.15)", "#a7f3d0"],
  cancelled: ["rgba(251,113,133,0.15)", "#fecdd3"],
};

export function OrderBadge({ status }: { status: OrderStatus }) {
  const [bg, fg] = orderColors[status];
  return (
    <View style={[s.pill, { backgroundColor: bg }]}>
      <Text style={{ color: fg, fontSize: 12, fontWeight: "700", textTransform: "capitalize" }}>{status}</Text>
    </View>
  );
}

export function H1({ children }: { children: ReactNode }) {
  return <Text style={{ color: C.white, fontSize: 26, fontWeight: "800" }}>{children}</Text>;
}

export function Muted({ children, style }: { children: ReactNode; style?: object }) {
  return <Text style={[{ color: C.muted, fontSize: 14 }, style]}>{children}</Text>;
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  card: { backgroundColor: C.card, borderRadius: 18, borderWidth: 1, borderColor: C.border, padding: 16 },
  pill: { alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  badge: { position: "absolute", top: 10, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  label: { color: C.muted, fontSize: 13, marginBottom: 4 },
});

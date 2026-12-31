import { useCallback, useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { api, inr, timeOf, type Deal } from "@/lib/api";
import { Btn, C, Chip, ErrorText, Input, Muted, s, StatusPill, VegDot } from "@/components/ui";

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "21:30" → Date today at 21:30 (local). */
function todayAt(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
}
const toHHMM = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

const blank = {
  title: "", description: "", isSurpriseBag: false, isVeg: true,
  originalPrice: "", discountedPrice: "", quantityTotal: "5", start: "21:30", end: "23:00",
};

export default function PartnerDeals() {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [f, setF] = useState(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<{ deals: Deal[] }>("/partner/deals").then((r) => setDeals(r.deals)).catch((e) => setErr(e.message));
  }, []);
  useEffect(load, [load]);

  const set = (k: keyof typeof blank, v: string | boolean) => setF({ ...f, [k]: v });

  async function submit() {
    setErr("");
    if (!HHMM.test(f.start) || !HHMM.test(f.end)) return setErr("Times must be HH:MM (24h)");
    const start = todayAt(f.start);
    const end = todayAt(f.end);
    if (end <= start) end.setDate(end.getDate() + 1); // window crosses midnight
    const body = {
      title: f.title || (f.isSurpriseBag ? "Surprise bag" : ""), description: f.description,
      isSurpriseBag: f.isSurpriseBag, isVeg: f.isVeg, originalPrice: Number(f.originalPrice),
      discountedPrice: Number(f.discountedPrice), quantityTotal: Number(f.quantityTotal),
      windowStart: start.toISOString(), windowEnd: end.toISOString(),
    };
    setBusy(true);
    try {
      if (editing) await api(`/partner/deals/${editing}`, { method: "PATCH", body });
      else await api("/partner/deals", { method: "POST", body });
      setF(blank);
      setEditing(null);
      load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function edit(d: Deal) {
    setEditing(d.id);
    setF({
      title: d.title, description: d.description, isSurpriseBag: d.isSurpriseBag, isVeg: d.isVeg,
      originalPrice: String(d.originalPrice), discountedPrice: String(d.discountedPrice),
      quantityTotal: String(d.quantityTotal), start: toHHMM(d.windowStart), end: toHHMM(d.windowEnd),
    });
  }

  async function toggle(d: Deal) {
    try {
      if (d.active) await api(`/partner/deals/${d.id}/deactivate`, { method: "POST" });
      else await api(`/partner/deals/${d.id}`, { method: "PATCH", body: { active: true } });
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <View style={[s.card, { gap: 10 }]}>
        <Text style={{ color: C.white, fontSize: 18, fontWeight: "800" }}>{editing ? "Edit deal" : "List tonight's surplus"}</Text>
        <View style={s.row}>
          <Chip label="Specific item" active={!f.isSurpriseBag} onPress={() => set("isSurpriseBag", false)} />
          <Chip label="Surprise bag" active={f.isSurpriseBag} onPress={() => set("isSurpriseBag", true)} />
          <Chip label={f.isVeg ? "Veg" : "Non-veg"} active onPress={() => set("isVeg", !f.isVeg)} />
        </View>
        <Input placeholder="Item name" value={f.title} onChangeText={(t) => set("title", t)} />
        <Input placeholder="Description" value={f.description} onChangeText={(t) => set("description", t)} />
        <View style={s.row}>
          <Input style={{ flex: 1 }} placeholder="Original ₹" keyboardType="number-pad" value={f.originalPrice} onChangeText={(t) => set("originalPrice", t)} />
          <Input style={{ flex: 1 }} placeholder="Deal ₹" keyboardType="number-pad" value={f.discountedPrice} onChangeText={(t) => set("discountedPrice", t)} />
          <Input style={{ flex: 1 }} placeholder="Qty" keyboardType="number-pad" value={f.quantityTotal} onChangeText={(t) => set("quantityTotal", t)} />
        </View>
        <View style={s.row}>
          <Input style={{ flex: 1 }} placeholder="Start HH:MM" value={f.start} onChangeText={(t) => set("start", t)} />
          <Input style={{ flex: 1 }} placeholder="End HH:MM" value={f.end} onChangeText={(t) => set("end", t)} />
        </View>
        <Muted style={{ fontSize: 12 }}>Window is for today; an end time before the start rolls over past midnight.</Muted>
        <ErrorText msg={err} />
        <Btn title={busy ? "Saving..." : editing ? "Save changes" : "Publish deal"} disabled={busy} onPress={submit} />
        {editing && <Btn variant="ghost" title="Cancel edit" onPress={() => { setEditing(null); setF(blank); }} />}
      </View>

      {deals.map((d) => (
        <View key={d.id} style={[s.card, { gap: 8, opacity: d.active ? 1 : 0.55 }]}>
          <View style={s.row}>
            <VegDot veg={d.isVeg} />
            <Text style={{ color: C.white, fontWeight: "700", flex: 1 }}>{d.title}</Text>
            <Text style={{ color: C.moon, fontWeight: "800" }}>-{d.discountPct}%</Text>
          </View>
          <Muted>
            {inr(d.discountedPrice)} · {d.quantityAvailable}/{d.quantityTotal} left · {timeOf(d.windowStart)}–{timeOf(d.windowEnd)}
          </Muted>
          <StatusPill deal={d} onLive={load} />
          <View style={s.row}>
            <Btn small variant="ghost" title="Edit" onPress={() => edit(d)} />
            <Btn small variant={d.active ? "danger" : "ghost"} title={d.active ? "Deactivate" : "Reactivate"} onPress={() => toggle(d)} />
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

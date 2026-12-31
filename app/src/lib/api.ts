import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

// For a physical device, set EXPO_PUBLIC_API_URL to your machine's LAN IP, e.g. http://192.168.1.10:4003/api
// Android emulator: http://10.0.2.2:4003/api
export const API_URL = process.env.EXPO_PUBLIC_API_URL || "http://localhost:4003/api";

export type Role = "customer" | "restaurant";
export interface User { id: string; email: string; name: string; role: Role; phone?: string | null }
export interface Restaurant {
  id: string; name: string; area: string; city: string; cuisine: string; address: string;
  closingTime: string; imageUrl: string;
}
export type DealStatus = "live" | "upcoming" | "ended" | "sold_out" | "inactive";
export interface Deal {
  id: string; restaurantId: string; title: string; isSurpriseBag: boolean; description: string;
  originalPrice: number; discountedPrice: number; quantityTotal: number; quantityAvailable: number;
  isVeg: boolean; estWeightKg: number; windowStart: string; windowEnd: string; active: boolean; imageUrl: string;
  discountPct: number; status: DealStatus; secondsToStart: number; restaurant?: Restaurant;
}
export type OrderStatus = "reserved" | "ready" | "completed" | "cancelled";
export interface Order {
  id: string; dealId: string; restaurantId: string; quantity: number; unitPrice: number; deliveryFee: number;
  totalAmount: number; fulfillment: "pickup" | "delivery"; deliveryAddress: string | null; status: OrderStatus;
  pickupCode: string; paymentMethod: string; paymentStatus: string; paymentRef: string; createdAt: string;
  deal: Deal; restaurant?: Restaurant; user?: { id: string; name: string; email: string; phone: string | null };
}
export interface Stats {
  revenue: number; foodSavedKg: number; co2SavedKg: number; mealsSaved: number; customerSavings: number;
  orders: Record<string, number>; activeDeals: number;
}

// Token storage: SecureStore on native, localStorage on web (SecureStore is native-only).
const TOKEN_KEY = "moonbite_token";
let memToken: string | null = null;
export const tokenStore = {
  async get() {
    if (memToken) return memToken;
    memToken = Platform.OS === "web" ? globalThis.localStorage?.getItem(TOKEN_KEY) ?? null : await SecureStore.getItemAsync(TOKEN_KEY);
    return memToken;
  },
  async set(t: string) {
    memToken = t;
    if (Platform.OS === "web") globalThis.localStorage?.setItem(TOKEN_KEY, t);
    else await SecureStore.setItemAsync(TOKEN_KEY, t);
  },
  async clear() {
    memToken = null;
    if (Platform.OS === "web") globalThis.localStorage?.removeItem(TOKEN_KEY);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
  },
};

export async function api<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = await tokenStore.get();
  const res = await fetch(`${API_URL}${path}`, {
    method: opts.method || "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  return data as T;
}

export const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
export const timeOf = (iso: string) => {
  const d = new Date(iso);
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${h % 12 || 12}:${m} ${h < 12 ? "am" : "pm"}`;
};

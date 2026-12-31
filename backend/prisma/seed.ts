import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Deal windows are relative to "now" so the demo always has live + upcoming deals.
// Re-run `npm run seed` if you come back later and everything has expired.
const now = Date.now();
const H = 60 * 60 * 1000;
const at = (hoursFromNow: number) => new Date(now + hoursFromNow * H);

const img = (seed: string) => `https://picsum.photos/seed/moonbite-${seed}/800/500`;

const restaurants = [
  { key: "r1", owner: "restaurant@demo.com", ownerName: "Ravi (Demo Partner)", name: "Midnight Tandoor", area: "Bandra West", city: "Mumbai", cuisine: "North Indian", closingTime: "23:30", address: "Hill Road, Bandra West" },
  { key: "r2", owner: "partner2@demo.com", ownerName: "Meera", name: "Crescent Bakehouse", area: "Andheri West", city: "Mumbai", cuisine: "Bakery & Desserts", closingTime: "22:30", address: "Lokhandwala Market" },
  { key: "r3", owner: "partner3@demo.com", ownerName: "Faiz", name: "Starlit Biryani Co.", area: "Colaba", city: "Mumbai", cuisine: "Biryani", closingTime: "23:59", address: "Near Causeway" },
  { key: "r4", owner: "partner4@demo.com", ownerName: "Anita", name: "Owl & Udupi", area: "Powai", city: "Mumbai", cuisine: "South Indian", closingTime: "22:45", address: "Hiranandani Gardens" },
  { key: "r5", owner: "partner5@demo.com", ownerName: "Karthik", name: "Nightjar Cafe", area: "Indiranagar", city: "Bangalore", cuisine: "Cafe & Continental", closingTime: "23:00", address: "100 Feet Road" },
  { key: "r6", owner: "partner6@demo.com", ownerName: "Divya", name: "Lunar Dosa Corner", area: "Koramangala", city: "Bangalore", cuisine: "South Indian", closingTime: "22:30", address: "5th Block" },
  { key: "r7", owner: "partner7@demo.com", ownerName: "Rohan", name: "Afterglow Pizza Lab", area: "HSR Layout", city: "Bangalore", cuisine: "Pizza & Italian", closingTime: "23:45", address: "27th Main" },
  { key: "r8", owner: "partner8@demo.com", ownerName: "Sana", name: "Dusk Momo House", area: "Indiranagar", city: "Bangalore", cuisine: "Tibetan & Chinese", closingTime: "23:15", address: "12th Main" },
];

type SeedDeal = {
  r: string; title: string; desc: string; orig: number; price: number; qty: number; veg: boolean;
  start: number; end: number; bag?: boolean; kg?: number;
};

const deals: SeedDeal[] = [
  { r: "r1", title: "Paneer Tikka Platter", desc: "Six pieces of smoky paneer tikka with mint chutney.", orig: 320, price: 129, qty: 6, veg: true, start: -1, end: 2.5, kg: 0.35 },
  { r: "r1", title: "Butter Chicken + 2 Naan", desc: "Tonight's leftover batch of butter chicken, freshly reheated.", orig: 420, price: 179, qty: 4, veg: false, start: -0.5, end: 2.5, kg: 0.6 },
  { r: "r1", title: "Tandoor Surprise Bag", desc: "Chef's pick of whatever is left — usually a curry, rice and breads.", orig: 500, price: 149, qty: 5, veg: false, start: 1.5, end: 3.5, bag: true, kg: 0.9 },
  { r: "r2", title: "Croissant Trio", desc: "Butter, almond and chocolate croissants baked this morning.", orig: 360, price: 99, qty: 8, veg: true, start: -2, end: 1.5, kg: 0.3 },
  { r: "r2", title: "Bakery Surprise Bag", desc: "Breads, muffins and a slice of cake — contents vary.", orig: 450, price: 129, qty: 10, veg: true, start: -1, end: 1.5, bag: true, kg: 0.8 },
  { r: "r2", title: "Red Velvet Slice x2", desc: "Two generous slices of red velvet cake.", orig: 280, price: 110, qty: 3, veg: true, start: 0.75, end: 2, kg: 0.25 },
  { r: "r3", title: "Chicken Dum Biryani (Full)", desc: "Full handi portion with raita and salan.", orig: 380, price: 159, qty: 7, veg: false, start: -1, end: 3, kg: 0.75 },
  { r: "r3", title: "Veg Biryani (Half)", desc: "Fragrant veg biryani, half portion.", orig: 220, price: 89, qty: 5, veg: true, start: -1, end: 3, kg: 0.4 },
  { r: "r3", title: "Mutton Biryani Surprise", desc: "Whatever mutton biryani is left at closing. Big portions guaranteed.", orig: 560, price: 219, qty: 4, veg: false, start: 2, end: 4, bag: true, kg: 1.0 },
  { r: "r4", title: "Masala Dosa Combo", desc: "Masala dosa, sambar, two chutneys and filter coffee.", orig: 180, price: 69, qty: 10, veg: true, start: -0.5, end: 1.75, kg: 0.45 },
  { r: "r4", title: "Idli Vada Box", desc: "4 idlis + 2 medu vadas, packed to go.", orig: 160, price: 59, qty: 8, veg: true, start: 1, end: 2.5, kg: 0.4 },
  { r: "r5", title: "Pesto Pasta Bowl", desc: "Basil pesto penne with roasted veggies.", orig: 390, price: 149, qty: 5, veg: true, start: -1.5, end: 2, kg: 0.4 },
  { r: "r5", title: "Grilled Chicken Sandwich", desc: "Sourdough, grilled chicken, chipotle mayo.", orig: 320, price: 119, qty: 6, veg: false, start: -1, end: 2, kg: 0.3 },
  { r: "r5", title: "Cafe Surprise Bag", desc: "A mix of pastries, a sandwich and a cold brew.", orig: 550, price: 179, qty: 6, veg: true, start: 0.5, end: 2.5, bag: true, kg: 0.7 },
  { r: "r6", title: "Ghee Roast Dosa x2", desc: "Two crispy ghee roast dosas with chutney.", orig: 240, price: 89, qty: 9, veg: true, start: -0.5, end: 1.5, kg: 0.4 },
  { r: "r6", title: "Bisi Bele Bath", desc: "Comforting lentil rice, tonight's last pot.", orig: 150, price: 49, qty: 6, veg: true, start: -0.5, end: 1.5, kg: 0.45 },
  { r: "r7", title: "Margherita 10\"", desc: "Wood-fired margherita, fresh out of the last batch.", orig: 450, price: 169, qty: 5, veg: true, start: -1, end: 3, kg: 0.5 },
  { r: "r7", title: "Pepperoni 10\"", desc: "Classic pepperoni, generously topped.", orig: 560, price: 219, qty: 4, veg: false, start: -1, end: 3, kg: 0.55 },
  { r: "r8", title: "Chicken Momos (10 pc)", desc: "Steamed chicken momos with fiery red chutney.", orig: 260, price: 99, qty: 12, veg: false, start: -0.25, end: 2.5, kg: 0.35 },
  { r: "r8", title: "Veg Thukpa + Momos", desc: "Hearty thukpa with 5 veg momos.", orig: 300, price: 119, qty: 5, veg: true, start: 3, end: 5, kg: 0.6 },
];

async function main() {
  console.log("Clearing old data...");
  await prisma.favorite.deleteMany();
  await prisma.order.deleteMany();
  await prisma.deal.deleteMany();
  await prisma.restaurant.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash("password123", 10);

  const customer = await prisma.user.create({
    data: { email: "customer@demo.com", name: "Asha (Demo Customer)", role: "customer", passwordHash, phone: "+91 90000 00001" },
  });

  const restIds: Record<string, string> = {};
  for (const r of restaurants) {
    const owner = await prisma.user.create({
      data: { email: r.owner, name: r.ownerName, role: "restaurant", passwordHash },
    });
    const rest = await prisma.restaurant.create({
      data: {
        ownerId: owner.id, name: r.name, area: r.area, city: r.city, cuisine: r.cuisine,
        closingTime: r.closingTime, address: r.address, imageUrl: img(r.key),
      },
    });
    restIds[r.key] = rest.id;
  }

  const dealIds: string[] = [];
  for (const [i, d] of deals.entries()) {
    const deal = await prisma.deal.create({
      data: {
        restaurantId: restIds[d.r], title: d.title, description: d.desc, isSurpriseBag: !!d.bag,
        originalPrice: d.orig, discountedPrice: d.price, quantityTotal: d.qty, quantityAvailable: d.qty,
        isVeg: d.veg, estWeightKg: d.kg ?? 0.4, windowStart: at(d.start), windowEnd: at(d.end),
        imageUrl: img(`deal-${i}`),
      },
    });
    dealIds.push(deal.id);
  }

  // A past (expired) deal with completed orders so partner stats aren't empty.
  const past = await prisma.deal.create({
    data: {
      restaurantId: restIds.r1, title: "Dal Makhani Bowl (yesterday)", description: "Last night's deal.",
      originalPrice: 260, discountedPrice: 99, quantityTotal: 6, quantityAvailable: 1, isVeg: true, estWeightKg: 0.5,
      windowStart: at(-26), windowEnd: at(-23),
    },
  });
  await prisma.order.create({
    data: {
      userId: customer.id, dealId: past.id, restaurantId: restIds.r1, quantity: 2, unitPrice: 99, totalAmount: 198,
      status: "completed", pickupCode: "MOON42", paymentRef: "MOCKPAY-SEED-1",
    },
  });
  await prisma.order.create({
    data: {
      userId: customer.id, dealId: past.id, restaurantId: restIds.r1, quantity: 3, unitPrice: 99, totalAmount: 297,
      status: "completed", pickupCode: "STAR77", paymentRef: "MOCKPAY-SEED-2",
    },
  });

  await prisma.favorite.createMany({
    data: [
      { userId: customer.id, restaurantId: restIds.r1 },
      { userId: customer.id, restaurantId: restIds.r5 },
    ],
  });

  console.log(`Seeded: 1 customer, ${restaurants.length} restaurants, ${deals.length + 1} deals (1 expired), 2 past orders.`);
  console.log("Logins (password123): customer@demo.com, restaurant@demo.com");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

# Moonbite (late-night-bites)

Restaurants and cafes list their unsold food at steep discounts in a late-night window, roughly after 9pm. Customers browse nearby deals, reserve one, pay (mock), and pick it up with a code or get it delivered (mock) before closing time. The result is less food waste and cheaper food.

Source idea: instagram.com/reel/DgPQfZ7x0ya · Ports: **API :4003**, **web :3003**

**Live:** web https://moonbite-web.vercel.app · API https://moonbite-api.vercel.app/api (both on Vercel; the database is Postgres on Neon).

```
late-night-bites/
  backend/  Express + TypeScript + Prisma (Postgres / Neon) + zod + JWT + bcryptjs → http://localhost:4003/api
  web/      Next.js 16 (App Router) + TypeScript + Tailwind v4             → http://localhost:3003
  app/      Expo SDK 58 + expo-router + TypeScript (expo-secure-store for the token)
```

## Quick start

```bash
# 1. API
cd backend
npm install
cp .env.example .env          # PORT=4003, DATABASE_URL + DIRECT_URL (Neon Postgres; use your own dev schema), JWT_SECRET
npm run setup                 # prisma db push + seed
npm run dev                   # tsx watch on :4003

# 2. Web (new terminal)
cd web
npm install
cp .env.example .env.local    # NEXT_PUBLIC_API_URL=http://localhost:4003/api
npm run dev                   # http://localhost:3003

# 3. Mobile app (new terminal)
cd app
npm install
cp .env.example .env          # EXPO_PUBLIC_API_URL=http://localhost:4003/api
npx expo start                # press w for web, or scan with Expo Go
```

To use the app on a phone, set `EXPO_PUBLIC_API_URL` to your computer's LAN IP, for example `http://192.168.1.10:4003/api`. For the Android emulator use `http://10.0.2.2:4003/api`.

### Demo accounts (password `password123`)
| Email | Role |
|---|---|
| customer@demo.com | Customer. Has 2 favorites and 2 past orders |
| restaurant@demo.com | Partner for "Midnight Tandoor", Bandra West, Mumbai |
| partner2@demo.com … partner8@demo.com | Other seeded restaurants |

**Deal windows are set relative to when you run the seed.** Each seeded restaurant has some deals that are live now and some that go live 0.5 to 3 hours later, so you can see the countdown. If you come back after a few hours and everything has expired, run `npm run seed` again against your **local/dev** database. The seed wipes the database it points at first, so never run it with the production `DATABASE_URL`.

## Features
- **Auth**: signup and login with the role `customer` or `restaurant`. Uses a JWT Bearer token that lasts 7 days.
- **Customer**
  - Browse live and upcoming deals.
  - Filter by city and area, veg only, and max price. Search by text.
  - Sort by discount %, price, or ending soonest.
  - See a deal's detail page.
  - Reserve with a quantity, choosing pickup or (mock) delivery and a (mock) UPI, card, or wallet payment.
  - Every order gets a 6-character pickup code.
  - My orders shows the status flow reserved → ready → completed, or cancelled. A customer can cancel while the order is still `reserved`, which puts the stock back.
  - Favorite restaurants.
  - A "Goes live at 9:30 pm · 01:12:09" countdown runs on deals whose window hasn't started. Reserving opens automatically when it reaches zero.
- **Restaurant partner**
  - Create and edit the restaurant profile: name, area, city, cuisine, address, closing time, image URL.
  - Create, edit, deactivate, and reactivate deals: a specific item or a surprise bag, prices, quantity, veg or non-veg, time window, and an estimated kg per portion.
  - Incoming orders: mark ready, then picked up or delivered (with optional pickup-code check), or cancel.
  - Stats: food saved (kg, estimated), CO₂e avoided (rough ×2.5 factor), revenue, portions sold, and how much customers saved.

### Overselling protection
`POST /api/orders` lowers stock with one conditional update: `UPDATE Deal SET quantityAvailable = quantityAvailable - n WHERE id = ? AND quantityAvailable >= n AND active AND window is live`. If no row is updated, the API returns 409 and no order is created. A smoke test sent 10 reservations at once against a stock of 6. Exactly 6 returned 201, 4 returned 409, and the final stock was 0.

## API (all under `/api`)
| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | /health | – | DB ping |
| POST | /auth/signup | – | `{email,password,name,role}` |
| POST | /auth/login | – | `{email,password}` → `{token,user}` |
| GET | /auth/me | any | user + restaurant (if partner) |
| GET | /deals | – | `city, area, q, vegOnly, maxPrice, sort=discount\|price\|price_desc\|ending, restaurantId`. Returns live and upcoming deals with `status`, `discountPct`, `secondsToStart` |
| GET | /deals/:id | – | includes restaurant |
| GET | /restaurants | – | `?city=` |
| GET | /restaurants/:id | – | restaurant + its current deals |
| GET | /meta/locations | – | cities → areas (for filters) |
| POST | /orders | customer | `{dealId,quantity,fulfillment:pickup\|delivery,deliveryAddress?,paymentMethod:upi\|card\|wallet}`. Returns 409 for oversell, a deal that hasn't started, or an ended deal |
| GET | /orders/mine | customer | |
| GET | /orders/:id | customer | own orders only |
| POST | /orders/:id/cancel | customer | only while `reserved`; restores stock, mock refund |
| GET | /favorites | customer | `{restaurants, ids}` |
| POST/DELETE | /favorites/:restaurantId | customer | |
| GET/PUT | /partner/restaurant | restaurant | get / upsert profile |
| GET/POST | /partner/deals | restaurant | list / create |
| PATCH | /partner/deals/:id | restaurant | partial update (incl. `active`) |
| POST | /partner/deals/:id/deactivate | restaurant | |
| GET | /partner/orders | restaurant | `?status=` |
| PATCH | /partner/orders/:id/status | restaurant | `{status: ready\|completed\|cancelled, pickupCode?}`. Only valid transitions are allowed |
| GET | /partner/stats | restaurant | revenue, foodSavedKg, co2SavedKg, mealsSaved, customerSavings (completed orders only), `pending` {revenue, meals, orders} for reserved+ready, order counts |

Smoke test: with the API running, run `npm run seed && npm run smoke` in `backend/` (needs bash and curl).

## Deployment
- `backend/` and `web/` are separate Vercel projects. Run `vercel deploy --prod --yes` inside either folder to redeploy it.
- The API runs as an Express app on Vercel (`backend/vercel.json`, `app.listen` is skipped when `VERCEL` is set). Production uses a Neon Postgres database: `DATABASE_URL` is the pooled URL and `DIRECT_URL` the direct one for `prisma db push`.
- `backend/prisma/dev.db` is a leftover from the earlier SQLite version and is unused.

## Mocks and shortcuts
- **Payments are mocked** (`// MOCK` in `backend/src/lib/core.ts`). Every charge succeeds with a fake `MOCKPAY-…` reference, and refunds are no-ops.
- **Delivery is mocked**. It is a flat ₹40 fee and a free-text address, with no courier or tracking.
- **There are no maps or geolocation**. "Nearby" means filtering by city and area (case-insensitive).
- **Anyone can sign up as a restaurant.** There is no partner verification or approval step. That is fine for a prototype, but a real launch would need KYC/manual approval before a partner account can list deals.
- **Partner stats count completed orders only.** Revenue, food saved, portions and customer savings only include orders that were picked up or delivered. Reserved and ready orders are returned separately as `pending`.
- Deal windows are absolute datetimes, not recurring nightly schedules. The web form defaults to tonight 21:30–23:00, or, if that has already started, the next half hour for 90 minutes. The mobile form takes HH:MM for today, and an end time earlier than the start rolls over past midnight.
- Food-saved kg comes from a per-deal `estWeightKg` × quantity. CO₂e uses a rough factor of 2.5.
- Seed images are placeholder photos from picsum.photos, not real food photos. Cards fall back to a gradient if an image fails to load.
- The web app is fully client-rendered and keeps the token in `localStorage`. The app uses `expo-secure-store` on native and `localStorage` on Expo web. I turned off the Next 16 `cacheComponents` default in `web/next.config.ts` to keep rendering simple.
- Orders and status changes are polled every 10–15 seconds. There are no websockets or push notifications.

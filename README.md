# Moonbite

Late-night marketplace where restaurants sell unsold food at steep discounts and customers reserve it before closing time.

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express_5-000000?logo=express&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma_6-2D3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL_(Neon)-4169E1?logo=postgresql&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js_16-000000?logo=nextdotjs&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?logo=tailwindcss&logoColor=white)
![Expo](https://img.shields.io/badge/Expo_SDK_58-000020?logo=expo&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)

**Live demo:** [moonbite-web.vercel.app](https://moonbite-web.vercel.app) · API: `https://moonbite-api.vercel.app/api`

## Overview

Restaurants and cafes throw away food that is still perfectly good at the end of the night. Moonbite gives them a window, roughly after 9 pm, to list that surplus as discounted deals or "surprise bags". Customers browse what is live nearby, reserve a quantity, pay, and either pick it up with a 6-character code or get it delivered before the kitchen closes.

The result is less food waste for partners and cheaper food for customers. Two roles use the product: **customers** (web and mobile) and **restaurant partners** who manage their profile, deals, incoming orders and impact stats. A single Express API serves both the Next.js web app and the Expo mobile app.

## Features

**Customer**
- Browse live and upcoming deals, with a live countdown on deals whose window has not opened yet; reserving unlocks automatically when it reaches zero.
- Filter by city and area, veg only and max price; full-text search; sort by discount %, price or ending soonest.
- Deal detail and restaurant pages, plus favourite restaurants.
- Reserve with a quantity, choosing pickup or delivery and a UPI, card or wallet payment (payments and delivery are mocked, see Limitations).
- Every order receives a 6-character pickup code.
- Order history with the status flow `reserved -> ready -> completed` (or `cancelled`). Cancelling while still `reserved` returns the stock to the deal.

**Restaurant partner**
- Create and edit the restaurant profile: name, area, city, cuisine, address, closing time, image URL.
- Create, edit, deactivate and reactivate deals: specific item or surprise bag, original and discounted price, quantity, veg flag, time window, estimated kg per portion.
- Incoming orders: mark ready, then picked up or delivered (with optional pickup-code check), or cancel.
- Impact stats: food saved (kg), CO2e avoided, revenue, portions sold and total customer savings, plus a `pending` bucket for reserved and ready orders.

**Auth**
- Signup and login with the role `customer` or `restaurant`; JWT Bearer tokens valid for 7 days; role-gated routes.

## Tech stack

| Layer | Technology | Why |
|---|---|---|
| API | Express 5 + TypeScript, run with `tsx` | Small, explicit REST surface shared by two clients |
| Validation | zod 4 | Schema-level request validation with typed bodies |
| Data | Prisma 6 on Postgres (Neon) | Typed queries, `updateMany` for atomic conditional updates, pooled + direct URLs |
| Auth | jsonwebtoken + bcryptjs | Stateless Bearer tokens that work identically on web and native |
| Web | Next.js 16 (App Router) + Tailwind CSS 4 | Fast client-rendered UI with route-based pages |
| Mobile | Expo SDK 58 + expo-router + expo-secure-store | One TypeScript codebase for iOS, Android and Expo web; secure token storage on device |
| Hosting | Vercel (API and web), Neon (database) | Zero-ops deploys; the Express app exports itself when `VERCEL` is set |

## Architecture

The web and mobile apps are thin clients: all business rules (stock, windows, status transitions, stats) live in the API. Both clients poll for order updates every 10-15 seconds.

```
 Next.js web (:3003)  ──┐
                        ├──>  Express API (:4003, /api)  ──>  Prisma  ──>  Postgres (Neon)
 Expo app (iOS/Android/web) ──┘        │
                                       └──>  mock payment + delivery (backend/src/lib/core.ts)
```

```
late-night-bites/
  backend/
    prisma/        schema.prisma, seed.ts
    scripts/       smoke.sh (end-to-end curl test)
    src/
      index.ts     Express app, /api/health, route mounting
      lib/core.ts  auth middleware, zod helpers, error handler, mock payments
      routes/      auth.ts, public.ts, customer.ts, partner.ts
  web/
    src/app/       deals/[id], restaurants/[id], orders, favorites, partner/*, login, signup
    src/components/  AuthForm, Guard, Navbar, ui
    src/lib/       api.ts, auth.tsx
  app/
    src/app/       (tabs)/, deal/[id], order/[id], restaurant/[id], partner/*, login, signup
    src/lib/       api.ts, auth.tsx
```

## Key engineering decisions

- **Overselling protection without locks.** `POST /api/orders` (`backend/src/routes/customer.ts`) decrements stock with a single conditional `updateMany`: `WHERE id = ? AND active AND quantityAvailable >= n AND window is live`. If zero rows change, the API returns 409 and no order row is created. A smoke run of 10 concurrent reservations against a stock of 6 produced exactly 6 x 201, 4 x 409 and a final stock of 0.
- **Guarded status transitions.** Partner status changes (`backend/src/routes/partner.ts`) check an explicit transition table (`reserved -> ready -> completed`, any non-final -> `cancelled`) and then update with `WHERE status = <previous>`. A concurrent change yields 409 instead of a silent overwrite. Cancelling, by either side, restores stock inside the same transaction.
- **Deal windows computed server-side.** `GET /api/deals` returns `status` (`upcoming | live | sold_out | ended`), `discountPct` and `secondsToStart`, so both clients render the same countdown and never reserve against stale client clocks.
- **Quantity edits keep invariants.** When a partner changes `quantityTotal`, the API shifts `quantityAvailable` by the same delta and clamps it to `[0, quantityTotal]`, so sold units are never resurrected.
- **One API, two clients.** Token storage is the only platform-specific piece: `localStorage` on web, `expo-secure-store` on native. Everything else is shared REST contracts.
- **Mocks are isolated and labelled.** Payment and delivery stubs live in one place (`// MOCK` blocks in `backend/src/lib/core.ts`), so replacing them with a real gateway does not touch route logic.

## Getting started

Prerequisites: Node.js 22+, a Postgres database (a free Neon project works; use a dedicated dev schema), and the Expo Go app for testing on a phone.

```bash
# 1. API
cd backend
npm install
cp .env.example .env          # PORT=4003, DATABASE_URL + DIRECT_URL, JWT_SECRET
npm run setup                 # prisma db push + seed
npm run dev                   # http://localhost:4003/api

# 2. Web
cd web
npm install
cp .env.example .env.local    # NEXT_PUBLIC_API_URL=http://localhost:4003/api
npm run dev                   # http://localhost:3003

# 3. Mobile
cd app
npm install
cp .env.example .env          # EXPO_PUBLIC_API_URL=http://localhost:4003/api
npx expo start                # press w for web, or scan with Expo Go
```

On a physical phone set `EXPO_PUBLIC_API_URL` to your machine's LAN IP (e.g. `http://192.168.1.10:4003/api`); on the Android emulator use `http://10.0.2.2:4003/api`.

**Demo accounts** (password `password123`):

| Email | Role |
|---|---|
| `customer@demo.com` | Customer with 2 favourites and 2 past orders |
| `restaurant@demo.com` | Partner for "Midnight Tandoor", Bandra West, Mumbai |
| `partner2@demo.com` ... `partner8@demo.com` | Other seeded restaurants |

Seeded deal windows are relative to seed time: some are live immediately, others open 0.5-3 hours later so the countdown is visible. Re-run `npm run seed` in `backend/` against your dev database if everything has expired (the seed wipes the target schema).

**Smoke test:** with the API running, `npm run seed && npm run smoke` in `backend/` (needs bash and curl). It covers login, filtering, reservation, oversell rejection, cancellation and partner flows.

## API reference

All routes are under `/api`. Auth column: `–` public, `customer` / `restaurant` require a Bearer token with that role.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | – | DB ping |
| POST | `/auth/signup` | – | `{email,password,name,role}` |
| POST | `/auth/login` | – | `{email,password}` -> `{token,user}` |
| GET | `/auth/me` | any | Current user plus restaurant (if partner) |
| GET | `/deals` | – | Filters: `city, area, q, vegOnly, maxPrice, sort=discount\|price\|price_desc\|ending, restaurantId`. Returns `status`, `discountPct`, `secondsToStart` |
| GET | `/deals/:id` | – | Deal with restaurant |
| GET | `/restaurants` | – | `?city=` |
| GET | `/restaurants/:id` | – | Restaurant with current deals |
| GET | `/meta/locations` | – | Cities -> areas for filters |
| POST | `/orders` | customer | `{dealId,quantity,fulfillment:pickup\|delivery,deliveryAddress?,paymentMethod:upi\|card\|wallet}`. 409 on oversell, not-yet-live or ended deal |
| GET | `/orders/mine` | customer | Own orders |
| GET | `/orders/:id` | customer | Own order only |
| POST | `/orders/:id/cancel` | customer | Only while `reserved`; restores stock, mock refund |
| GET | `/favorites` | customer | `{restaurants, ids}` |
| POST / DELETE | `/favorites/:restaurantId` | customer | Add / remove favourite |
| GET / PUT | `/partner/restaurant` | restaurant | Get / upsert profile |
| GET / POST | `/partner/deals` | restaurant | List / create deals |
| PATCH | `/partner/deals/:id` | restaurant | Partial update (incl. `active`) |
| POST | `/partner/deals/:id/deactivate` | restaurant | Deactivate deal |
| GET | `/partner/orders` | restaurant | `?status=` |
| PATCH | `/partner/orders/:id/status` | restaurant | `{status: ready\|completed\|cancelled, pickupCode?}`; only valid transitions |
| GET | `/partner/stats` | restaurant | Revenue, foodSavedKg, co2SavedKg, mealsSaved, customerSavings (completed only), `pending`, order counts |

## Screenshots

Screenshots coming soon.

<!-- add images under docs/screenshots and reference them here -->

## Limitations and roadmap

Current shortcuts, all deliberate for a prototype:

- **Payments are mocked.** Every charge succeeds with a `MOCKPAY-...` reference; refunds are no-ops.
- **Delivery is mocked.** Flat 40 INR fee and a free-text address; no courier or tracking.
- **No maps or geolocation.** "Nearby" means case-insensitive city and area filters.
- **No partner verification.** Anyone can sign up as a restaurant; a launch would need KYC or manual approval.
- **Stats count completed orders only.** Reserved and ready orders are reported separately as `pending`. Food-saved kg is `estWeightKg x quantity`; CO2e uses a rough 2.5x factor.
- **Deal windows are absolute datetimes**, not recurring nightly schedules. The web form defaults to tonight 21:30-23:00 (or the next half hour for 90 minutes if that has passed); the mobile form takes HH:MM and rolls an earlier end time past midnight.
- **Polling, not push.** Orders refresh every 10-15 seconds; there are no websockets or push notifications.
- Seed images are picsum.photos placeholders; the web app is fully client-rendered and keeps the token in `localStorage`.

Next steps:

1. Integrate a real payment gateway (Razorpay or Stripe) behind the existing mock interface in `core.ts`.
2. Recurring deal schedules (e.g. "every night 21:30-23:00") that generate per-night windows.
3. Partner onboarding with document upload and admin approval.
4. Push notifications (Expo Notifications) for "order ready" and "deal going live" events.

## Author

Built by [Shraddha](https://github.com/shraddha1727).

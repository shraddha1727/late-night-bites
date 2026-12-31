#!/usr/bin/env bash
# End-to-end smoke test against a running API. Usage: bash scripts/smoke.sh [baseUrl]
# Run `npm run seed` first for a clean state.
set -u
B="${1:-http://localhost:4003/api}"
j() { node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const o=JSON.parse(s);const e=process.argv[1];console.log(eval(/^[.[]/.test(e)?'o'+e:e))})" "$1"; }

for i in $(seq 1 30); do curl -sf "$B/health" >/dev/null && break; sleep 1; done
echo "== health";    curl -s "$B/health"; echo

CT=$(curl -s -X POST "$B/auth/login" -H 'Content-Type: application/json' -d '{"email":"customer@demo.com","password":"password123"}' | j '.token')
RT=$(curl -s -X POST "$B/auth/login" -H 'Content-Type: application/json' -d '{"email":"restaurant@demo.com","password":"password123"}' | j '.token')
echo "== login: customer token ${CT:0:20}... restaurant token ${RT:0:20}..."
echo "== bad login: $(curl -s -X POST "$B/auth/login" -H 'Content-Type: application/json' -d '{"email":"customer@demo.com","password":"nope"}')"

echo "== deals (all):  $(curl -s "$B/deals" | j '.deals.length') deals"
echo "== deals Mumbai vegOnly maxPrice=130 sort=price:"
curl -s "$B/deals?city=Mumbai&vegOnly=true&maxPrice=130&sort=price" | j '.deals.map(d=>`${d.title} | ₹${d.discountedPrice} | -${d.discountPct}% | ${d.status} | veg=${d.isVeg}`).join("\n")'

DEALS=$(curl -s "$B/deals?city=Mumbai&area=Bandra%20West")
DEAL=$(echo "$DEALS" | j '.deals.find(d=>d.title.startsWith("Butter Chicken")).id')
UPC=$(echo "$DEALS" | j '.deals.find(d=>d.status==="upcoming").id')
echo "== target deal $DEAL: qty=$(curl -s "$B/deals/$DEAL" | j '.deal.quantityAvailable')"

echo "== reserve 3 (pickup):"
R1=$(curl -s -X POST "$B/orders" -H "Authorization: Bearer $CT" -H 'Content-Type: application/json' -d "{\"dealId\":\"$DEAL\",\"quantity\":3,\"fulfillment\":\"pickup\",\"paymentMethod\":\"upi\"}")
echo "$R1" | j '`id=${o.order.id} status=${o.order.status} code=${o.order.pickupCode} total=${o.order.totalAmount} pay=${o.order.paymentStatus}`'
OID=$(echo "$R1" | j '.order.id')
echo "== remaining: $(curl -s "$B/deals/$DEAL" | j '.deal.quantityAvailable')"
echo "== oversell attempt (reserve 2, only 1 left): HTTP $(curl -s -o /tmp/mb_over.json -w '%{http_code}' -X POST "$B/orders" -H "Authorization: Bearer $CT" -H 'Content-Type: application/json' -d "{\"dealId\":\"$DEAL\",\"quantity\":2}") $(cat /tmp/mb_over.json)"
echo "== reserve upcoming deal: HTTP $(curl -s -o /tmp/mb_up.json -w '%{http_code}' -X POST "$B/orders" -H "Authorization: Bearer $CT" -H 'Content-Type: application/json' -d "{\"dealId\":\"$UPC\",\"quantity\":1}") $(cat /tmp/mb_up.json)"
echo "== delivery without address: HTTP $(curl -s -o /tmp/mb_da.json -w '%{http_code}' -X POST "$B/orders" -H "Authorization: Bearer $CT" -H 'Content-Type: application/json' -d "{\"dealId\":\"$DEAL\",\"quantity\":1,\"fulfillment\":\"delivery\"}") $(cat /tmp/mb_da.json)"

PANEER=$(echo "$DEALS" | j '.deals.find(d=>d.title.startsWith("Paneer")).id')
echo "== concurrency: 10 parallel reservations of 1 on a deal with stock $(curl -s "$B/deals/$PANEER" | j '.deal.quantityAvailable')"
rm -f /tmp/mb_c_*
for i in $(seq 1 10); do
  curl -s -o /dev/null -w '%{http_code}\n' -X POST "$B/orders" -H "Authorization: Bearer $CT" -H 'Content-Type: application/json' -d "{\"dealId\":\"$PANEER\",\"quantity\":1}" > /tmp/mb_c_$i &
done
wait
echo "   status codes: $(cat /tmp/mb_c_* | sort | uniq -c | tr '\n' ' ')"
echo "   stock after: $(curl -s "$B/deals/$PANEER" | j '.deal.quantityAvailable')"

echo "== customer hits partner API: HTTP $(curl -s -o /dev/null -w '%{http_code}' "$B/partner/orders" -H "Authorization: Bearer $CT")"
echo "== partner sees orders: $(curl -s "$B/partner/orders?status=reserved" -H "Authorization: Bearer $RT" | j '.orders.length') reserved"
echo "== partner marks $OID ready:"
curl -s -X PATCH "$B/partner/orders/$OID/status" -H "Authorization: Bearer $RT" -H 'Content-Type: application/json' -d '{"status":"ready"}' | j '`status=${o.order.status}`'
echo "== customer sees: $(curl -s "$B/orders/$OID" -H "Authorization: Bearer $CT" | j '.order.status')"
CODE=$(echo "$R1" | j '.order.pickupCode')
echo "== wrong pickup code: $(curl -s -X PATCH "$B/partner/orders/$OID/status" -H "Authorization: Bearer $RT" -H 'Content-Type: application/json' -d '{"status":"completed","pickupCode":"XXXXXX"}')"
echo "== picked up with code $CODE: $(curl -s -X PATCH "$B/partner/orders/$OID/status" -H "Authorization: Bearer $RT" -H 'Content-Type: application/json' -d "{\"status\":\"completed\",\"pickupCode\":\"$CODE\"}" | j '.order.status')"
echo "== illegal transition completed->ready: $(curl -s -X PATCH "$B/partner/orders/$OID/status" -H "Authorization: Bearer $RT" -H 'Content-Type: application/json' -d '{"status":"ready"}')"
echo "== partner stats: $(curl -s "$B/partner/stats" -H "Authorization: Bearer $RT")"

echo "== partner creates + edits + deactivates a deal:"
NEW=$(curl -s -X POST "$B/partner/deals" -H "Authorization: Bearer $RT" -H 'Content-Type: application/json' -d "{\"title\":\"Smoke Surprise Bag\",\"isSurpriseBag\":true,\"originalPrice\":400,\"discountedPrice\":120,\"quantityTotal\":3,\"isVeg\":true,\"windowStart\":\"$(date -u -d '+1 hour' +%Y-%m-%dT%H:%M:%SZ)\",\"windowEnd\":\"$(date -u -d '+3 hour' +%Y-%m-%dT%H:%M:%SZ)\"}")
NID=$(echo "$NEW" | j '.deal.id'); echo "   created $(echo "$NEW" | j '`${o.deal.title} status=${o.deal.status} -${o.deal.discountPct}%`')"
echo "   edited: $(curl -s -X PATCH "$B/partner/deals/$NID" -H "Authorization: Bearer $RT" -H 'Content-Type: application/json' -d '{"discountedPrice":99,"quantityTotal":5}' | j '`price=${o.deal.discountedPrice} avail=${o.deal.quantityAvailable}`')"
echo "   deactivate: $(curl -s -X POST "$B/partner/deals/$NID/deactivate" -H "Authorization: Bearer $RT")"
echo "== favorites: add $(curl -s -X POST "$B/favorites/$(echo "$DEALS" | j '.deals[0].restaurantId')" -H "Authorization: Bearer $CT") -> $(curl -s "$B/favorites" -H "Authorization: Bearer $CT" | j '.restaurants.map(r=>r.name).join(", ")')"

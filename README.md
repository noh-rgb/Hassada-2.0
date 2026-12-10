# Hassada · حصّادة

A mobile app for women farmers in Tunisia. They can check nearby market prices, manage their stock, weigh their harvest with a connected weighing cart, and get only the alerts that matter.

- **Languages:** Arabic (default, right-to-left, feminine form of address), French and English. You can switch at any time and the app does not need to restart.
- **Works offline:** the last prices are kept on the phone and stock is stored locally. Changes made offline are queued and sent when the internet comes back.
- **Simple UI:** large touch targets (56 px or more), icons and emoji for products, four main actions, and a profile button in the top corner.
- **Brand color:** `#385B35`. All design tokens are in `src/theme/index.ts`.

Built with **Expo SDK 58**, **React Native 0.88**, **Expo Router** and **TypeScript**.

---

## Run it

```bash
npm install
npx expo start
```

Then scan the QR code with **Expo Go** (it must match SDK 58). `npm run web` also runs it in a browser.

> **Bluetooth:** Expo Go cannot use Bluetooth, so the cart is simulated there. To connect the real
> weighing cart, build the app: `npm run build:apk` (EAS cloud build) or `npx expo run:android`.
> See **[docs/BLUETOOTH.md](docs/BLUETOOTH.md)**.

```bash
npm run typecheck   # tsc --noEmit
```

## Demo mode (default)

With no backend configured, the app runs on generated demo data:

| Feature | How the demo behaves |
|---|---|
| Prices | Realistic daily prices for 13 products across 14 Tunisian markets, with 14 days of history and the occasional big price change (to trigger alerts). |
| Weighing cart | In Expo Go (or with `EXPO_PUBLIC_CART_MODE=simulated`): a simulated cart that shows up in **Find my cart**. Use **Demo: put a load** / **Demo: remove load**. The 3rd connection attempt fails on purpose so you can see the troubleshooting flow. In a real build, the app uses Bluetooth. |
| Accounts | Stored locally on the device. The password-reset SMS code is **1234**. |
| Announcements | A small sample feed (`src/data/announcements.ts`). |

## Screens (sitemap)

| Area | Route(s) |
|---|---|
| Welcome & account | `/language`, `/welcome`, `/register`, `/login`, `/forgot` |
| First-time setup | `/setup/location` → `/setup/products` → `/setup/markets` → `/setup/cart` |
| **Home** (4 actions) | `/(tabs)` — Nearby Prices · My Stock · Weigh Now · Alerts |
| **Prices** | `/(tabs)/prices` (by product / by market, best-market suggestion, favorites), `/product/[id]` (14-day history and comparison), `/market/[id]` (days, hours, directions, all prices) |
| **Stock** | `/(tabs)/stock`, `/stock/add`, `/stock/[id]` (add, record a sale, correct the quantity, low-stock limit, history) |
| **Weigh** | `/(tabs)/weigh` (connect, live weight, stable indicator, zero, choose product, save + add to stock), `/cart-connect` (Bluetooth scan, pick, forget), `/weigh-history`, `/cart-help` |
| Alerts | `/alerts`, `/alert-settings` (choose the categories you receive) |
| Profile | `/profile` (photo, name, location, language, products, markets, search radius, cart, notifications, help, logout), `/help` |

Bottom navigation: **Home | Prices | Stock | Weigh**. It is mirrored in Arabic.

### Alert rules ("less is more")
- Routine price updates are grouped into **one daily summary** and are not marked important.
- **Important** alerts are: price changes of 8% or more (`BIG_CHANGE_PCT`) on your own products at your own markets, low stock, weighing-cart problems, and important announcements or market closures.
- The farmer can switch each category on or off.

## Project structure

```
src/
  app/            Expo Router screens (file = route)
  components/     UI kit (ui.tsx), Screen, AuthShell, PriceRow, domain widgets
  data/           Products, markets, regions, demo announcements
  i18n/           en.ts (source of keys), fr.ts, ar.ts — TypeScript enforces that every key is translated
  services/       prices (fetch + cache + demo generator), alerts, geo, format, storage,
                  cart.ts (driver interface + simulator), bleCart.ts (Bluetooth driver), cartProtocol.ts (protocol parser)
  store/          AppContext (state, persistence, offline queue) and types
  theme/          Colors, spacing and type scale
  config.ts       API URL, thresholds, support numbers, cart mode
docs/BLUETOOTH.md            Bluetooth protocol, build and test guide
firmware/hassada_cart/       ESP32 + HX711 firmware for the weighing cart
```

## Participatory prices (with the HASSADA server)

When the app is built with `EXPO_PUBLIC_API_URL` (for example `http://192.168.1.20:3000/api`, the computer running
`hassada-backend`), prices come **only** from farmers' declarations:

- **Prices tab:** each product shows the day's median, the Q1–Q3 range, the number of declarations and the last update,
  with search, category filter and *All Tunisia / My governorate*. A clear note says these are estimates, not official prices.
  With no or too few declarations it says so; no price is ever invented.
- **Declare my price** (`/declare`): pick a product (or add one: search first, then name, category, unit), choose the unit,
  type the price, save. One declaration per product per day: products already declared are locked, and the server refuses a second one.
- **Product detail** (`/community/<product>`): today's median, Q1, Q3, lowest–highest, unusual prices, and a 30-day chart
  (bar = Q1 to Q3, dot = median) with declarations per day.
- Sign-up and login then use the server accounts (passwords: 8 characters with letters and numbers).
  The local "forgot password" demo code does not change a server password yet.

Without `EXPO_PUBLIC_API_URL` (Expo Go, the web demo), the app shows its labelled demo market prices as before.
Server rules, statistics and endpoints: see the `hassada-backend` README.

## Going to production

1. **Price API:** copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL`. The app then calls `GET {API}/prices`, which must return a `PriceSnapshot` (see `src/services/prices.ts`):
   ```json
   { "fetchedAt": "2026-12-05T08:00:00Z",
     "quotes": [{ "marketId": "tunis-central", "productId": "tomato", "price": 1.8, "prev": 1.75,
                  "updatedAt": "2026-12-05T08:00:00Z", "history": [1.7, 1.72, "… 14 values", 1.8] }] }
   ```
   Requests time out after 8 seconds and fall back to the cached snapshot, which helps on weak connections.
2. **Authentication:** `register`, `login` and `resetPassword` in `src/store/AppContext.tsx` are local and for the demo only. Replace them with your backend and an SMS provider. The local hash is **not** secure.
3. **Offline sync:** the `pendingSync` effect in `AppContext.tsx` is where stock movements should be sent to your API.
4. **Weighing cart:** Bluetooth is built in (`src/services/bleCart.ts`). Flash `firmware/hassada_cart` on the cart, then build the app with `npm run build:apk`. Standard BLE scales (0x181D) work too. See `docs/BLUETOOTH.md`.
5. **Push notifications:** important alerts are the ones to push (`alert.important === true`). Add `expo-notifications` and send them from your server.
6. Replace `SUPPORT_PHONE` and `SUPPORT_WHATSAPP` in `src/config.ts`, and the market list in `src/data/markets.ts`. The current schedules are illustrative.

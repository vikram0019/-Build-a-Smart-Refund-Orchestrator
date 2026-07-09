# Afripay — Smart Refund Orchestrator

A full-stack app that solves ZuluMart's refund chaos: instead of the finance team
blindly clicking "refund" and hoping, the orchestrator **inspects each transaction's
payment method, automatically picks the correct refund strategy (instant / delayed /
manual), blocks impossible operations, and gives full real-time visibility** into every
refund's status.

- **Backend:** Node.js + Express (in-memory data store, background refund processor)
- **Frontend:** React + Vite
- **No database required** — deterministic seed data is generated in-memory, so it runs anywhere with Node 18+.

---

## Quick start

You need **Node.js 18+**. Two terminals (dev mode with hot reload):

```bash
# Terminal 1 — backend API on http://localhost:3000
cd backend
npm install
npm start

# Terminal 2 — React app on http://localhost:5173
cd frontend
npm install
npm run dev
```

Then open **http://localhost:5173**. The Vite dev server proxies `/api/*` to the backend,
so there's nothing else to configure.

### Single-process alternative (no proxy)

The backend also serves the built frontend, so you can run everything from one port:

```bash
cd frontend && npm install && npm run build   # produces frontend/dist
cd ../backend && npm install && npm start       # serves API + UI on http://localhost:3000
```

Open **http://localhost:3000**.

---

## Architecture overview

```
workingtask/
├── backend/                      Node.js + Express
│   ├── src/
│   │   ├── index.js              HTTP/API layer (thin — no business logic)
│   │   └── domain/               framework-agnostic business logic
│   │       ├── capabilities.js       payment-method → refund-capability registry
│   │       ├── refundRouter.js       core routing engine (pure function)
│   │       ├── store.js              in-memory data + eligibility rules
│   │       ├── processor.js          background lifecycle simulator
│   │       ├── analytics.js          dashboard metrics
│   │       └── generateTransactions.js  deterministic test-data generator
│   └── scripts/exportTestData.js  writes the dataset to /data
├── frontend/                     React + Vite
│   └── src/
│       ├── App.jsx               tabs, polling, shared state
│       ├── api.js                API client
│       └── components/           AnalyticsCards, RefundDashboard, SubmitRefund, BulkUpload, Toast
└── data/                         exported test data (CSV + JSON) + sample bulk CSV
```

### Why it's structured this way

- **The routing intelligence is a pure function** (`refundRouter.determineStrategy`) that reads a
  **capabilities registry** (`capabilities.js`). Supporting a new payment method is a one-line
  config change — no branching logic to touch. This keeps the "which refund type?" decision
  testable and in one place.
- **Business rules live in the domain layer, not the HTTP layer.** `store.js` owns eligibility
  (no double refunds, only completed transactions, unknown methods → manual). `index.js` just
  translates HTTP ↔ domain calls. Swapping Express for anything else wouldn't touch the logic.
- **In-memory store** keeps the demo dependency-free and instantly runnable. The `Store` class is
  the seam where a real database would slot in.
- **Polling (every 2s)** gives the dashboard near-real-time updates without the operational weight
  of WebSockets — appropriate for an internal finance console.

### How the routing decision works

`capabilities.js` maps each payment-method type to the refund types it supports:

| Method type     | Supported refund | Initial status | Success rate |
|-----------------|------------------|----------------|--------------|
| `credit_card`   | instant          | Pending        | 95%          |
| `mobile_wallet` | instant          | Pending        | 98%          |
| `bank_transfer` | delayed          | Pending        | 85%          |
| `bnpl`          | delayed          | Pending        | 80%          |
| `cash`          | *(none)* → manual| Manual         | n/a          |

The router picks the most preferable supported type, sets the correct initial status, and returns
a human-readable explanation + estimated timeline. Cash/pay-on-delivery has no automated path, so
it is routed to **Manual** and flagged for the finance team. Unknown method types fail safe to Manual.

---

## Using the application

1. **Request a Refund** tab
   - Browse/search the 120+ completed transactions.
   - Click one — the **Refund Strategy** panel shows exactly what will happen: refund type,
     initial status, estimated timeline, expected success rate, and a plain-English explanation.
   - Already-refunded transactions are marked `refunded` and cannot be selected. If you try to
     refund one via the API, the backend returns **409 — "Double refunds are not allowed."**
   - Click **Submit** to create the refund.

2. **Refund Dashboard** tab
   - Summary cards: total refunds, success rate, average processing time, **needs-attention**
     count (failed + manual), and the payment method with the highest failure rate.
   - A live table of every refund with transaction details, type, status, age, and notes.
   - **Filter by status** (Pending / Processing / Completed / Failed / Manual).
   - **Failed** rows are tinted red, **Manual** rows amber, so items needing action stand out.
   - Everything auto-refreshes every 2 seconds — watch new refunds move
     `Pending → Processing → Completed/Failed` on their own.

3. **Bulk Upload** tab
   - Upload the included `data/sample-bulk.csv` (or paste transaction IDs).
   - Each row is validated and routed; you get a per-row result table (created vs. rejected,
     with reasons such as "already has a refund" or "Transaction not found").

---

## Test data

- **Generated deterministically** at startup — 120 transactions across Nigeria (NGN), Kenya (KES),
  South Africa (ZAR) and Ghana (GHS), plus 3 explicit edge cases (a tiny amount, a very large
  amount, and a cash/manual case).
- **6 refunds are seeded on startup** in mixed states (Completed / Processing / Failed / Pending /
  Manual) so the dashboard and the double-refund guard have something to show immediately.
- A materialised copy lives in [`data/`](data/) — `transactions.csv`, `transactions.json`,
  `capabilities.json`. Regenerate it any time with:

  ```bash
  cd backend && npm run export-data
  ```

---

## Demo walkthrough (happy path)

1. Start both servers and open the app → land on the **Refund Dashboard** with seeded refunds.
2. Go to **Request a Refund**, pick a **card** transaction → panel shows *"Instant refund … ~2 hours,
   95%"*. Submit it.
3. Pick a **cash** transaction → panel shows *"⚠️ Manual refund required"* and Status **Manual**.
4. Try a transaction already marked `refunded` → blocked.
5. Back on the **Dashboard**, filter to **Failed** and **Manual** to see highlighted rows, and watch
   a freshly-submitted refund advance through its lifecycle automatically.

---

## Stretch goals implemented

- ✅ **Simulated refund processing** — a background processor advances refunds through their
  lifecycle on realistic (time-compressed) delays; instant refunds complete faster than delayed
  ones, and refunds fail probabilistically per the method's success rate with realistic error
  messages.
- ✅ **Refund analytics** — summary cards for totals, success rate, average processing time, and
  the method type with the highest failure rate.
- ✅ **Bulk refund upload** — CSV/paste with per-row validation and batch results.

## What I'd add with more time

- **Persistence** (Postgres/SQLite) behind the existing `Store` seam so refunds survive restarts.
- **WebSockets/SSE** instead of polling for truly push-based updates.
- **Retry workflow** for failed refunds and a "resolve" action for manual refunds.
- **Automated tests** for the routing engine and eligibility rules (the pure-function design makes
  this straightforward).
- **AuthN/Z and an audit trail** of who initiated each refund.
```

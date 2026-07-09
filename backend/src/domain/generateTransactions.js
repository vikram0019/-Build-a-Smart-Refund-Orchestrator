'use strict';

/**
 * Deterministic test-data generator.
 *
 * Produces a set of realistic "completed" transactions for ZuluMart across the
 * last 30 days, spanning Nigeria, Kenya, South Africa and Ghana with a mix of
 * payment methods. A seeded PRNG keeps the data stable between server restarts
 * so demos are reproducible.
 */

// --- tiny seeded PRNG (mulberry32) so data is deterministic ----------------
function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CUSTOMERS = [
  'Amara Okafor', 'Kwame Mensah', 'Thandiwe Dlamini', 'Wanjiru Kamau',
  'Chidi Eze', 'Ama Boateng', 'Sipho Nkosi', 'Njeri Mwangi',
  'Emeka Nwosu', 'Kofi Asante', 'Lerato Molefe', 'Otieno Ochieng',
  'Ngozi Adeyemi', 'Yaw Owusu', 'Zanele Khumalo', 'Fatima Bello',
  'Tunde Bakare', 'Akosua Frimpong', 'Bongani Zulu', 'Grace Achieng',
];

// currency + a plausible method mix per country
const COUNTRIES = [
  { country: 'Nigeria', currency: 'NGN', symbol: '₦', amountRange: [1500, 450000] },
  { country: 'Kenya', currency: 'KES', symbol: 'KSh', amountRange: [200, 90000] },
  { country: 'South Africa', currency: 'ZAR', symbol: 'R', amountRange: [50, 25000] },
  { country: 'Ghana', currency: 'GHS', symbol: 'GH₵', amountRange: [20, 12000] },
];

// payment method type -> concrete instance labels
const METHOD_INSTANCES = {
  credit_card: [
    'Visa ending in 4821', 'Mastercard ending in 7702', 'Visa ending in 1234',
    'Verve ending in 9930', 'Mastercard ending in 5567',
  ],
  mobile_wallet: [
    'M-Pesa - 0712345678', 'M-Pesa - 0798112233', 'MTN MoMo - 0244556677',
    'Airtel Money - 0733221100', 'Vodafone Cash - 0201122334',
  ],
  bank_transfer: [
    'GTBank EFT', 'Equity Bank Transfer', 'Standard Bank EFT',
    'Access Bank Transfer', 'Ecobank Direct Debit',
  ],
  bnpl: ['Lipa Later (BNPL)', 'PayJustNow (BNPL)', 'Carbon Zero (BNPL)'],
  cash: ['Pay on Delivery', 'Cash Voucher', 'Pay on Delivery'],
};

// Weighted distribution of method types (cards + wallets most common).
const METHOD_WEIGHTS = [
  ['credit_card', 0.32],
  ['mobile_wallet', 0.30],
  ['bank_transfer', 0.16],
  ['bnpl', 0.12],
  ['cash', 0.10],
];

function pickWeighted(rng, weights) {
  const r = rng();
  let acc = 0;
  for (const [value, w] of weights) {
    acc += w;
    if (r <= acc) return value;
  }
  return weights[weights.length - 1][0];
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

/**
 * @param {object} opts
 * @param {number} opts.count       how many transactions (default 120)
 * @param {number} opts.seed        PRNG seed
 * @param {number} opts.nowMs       reference "now" in ms (injected for determinism)
 */
function generateTransactions({ count = 120, seed = 42, nowMs } = {}) {
  const rng = makeRng(seed);
  const now = nowMs != null ? nowMs : Date.now();
  const DAY = 24 * 60 * 60 * 1000;
  const txns = [];

  for (let i = 0; i < count; i++) {
    const loc = pick(rng, COUNTRIES);
    const methodType = pickWeighted(rng, METHOD_WEIGHTS);
    const methodName = pick(rng, METHOD_INSTANCES[methodType]);

    // Spread over the last 30 days.
    const ageDays = rng() * 30;
    const timestamp = new Date(now - ageDays * DAY).toISOString();

    // Amount within the country's range, rounded to 2 dp.
    const [lo, hi] = loc.amountRange;
    let amount = lo + rng() * (hi - lo);
    amount = Math.round(amount * 100) / 100;

    txns.push({
      id: `TXN-${String(1000 + i)}`,
      timestamp,
      customer: pick(rng, CUSTOMERS),
      amount,
      currency: loc.currency,
      currencySymbol: loc.symbol,
      country: loc.country,
      paymentMethodType: methodType,
      paymentMethodName: methodName,
      status: 'Completed', // all seed transactions are completed & refundable
    });
  }

  // A few deliberate edge cases appended so demos always have them.
  const edgeBase = count;
  txns.push({
    id: `TXN-${String(1000 + edgeBase)}`,
    timestamp: new Date(now - 0.2 * DAY).toISOString(),
    customer: 'Amara Okafor',
    amount: 5.0, // very small
    currency: 'GHS', currencySymbol: 'GH₵', country: 'Ghana',
    paymentMethodType: 'mobile_wallet',
    paymentMethodName: 'MTN MoMo - 0244000000',
    status: 'Completed',
  });
  txns.push({
    id: `TXN-${String(1001 + edgeBase)}`,
    timestamp: new Date(now - 28 * DAY).toISOString(),
    customer: 'Emeka Nwosu',
    amount: 1985000.0, // very large
    currency: 'NGN', currencySymbol: '₦', country: 'Nigeria',
    paymentMethodType: 'bank_transfer',
    paymentMethodName: 'GTBank EFT',
    status: 'Completed',
  });
  txns.push({
    id: `TXN-${String(1002 + edgeBase)}`,
    timestamp: new Date(now - 15 * DAY).toISOString(),
    customer: 'Sipho Nkosi',
    amount: 4200.0,
    currency: 'ZAR', currencySymbol: 'R', country: 'South Africa',
    paymentMethodType: 'cash', // manual-only edge case
    paymentMethodName: 'Pay on Delivery',
    status: 'Completed',
  });

  return txns;
}

/**
 * Return the ids of transactions that should already have a refund on startup,
 * so we can demonstrate the "no double refund" logic. Chosen deterministically.
 */
function seedRefundedTransactionIds(txns) {
  // Pick a handful with a spread of payment method types.
  const chosen = [];
  const seenTypes = new Set();
  for (const t of txns) {
    if (chosen.length >= 6) break;
    // grab first few, ensuring some type diversity
    if (!seenTypes.has(t.paymentMethodType) || chosen.length < 4) {
      chosen.push(t.id);
      seenTypes.add(t.paymentMethodType);
    }
  }
  return chosen;
}

module.exports = { generateTransactions, seedRefundedTransactionIds };

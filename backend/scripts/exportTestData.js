'use strict';

/**
 * Materialises the deterministic test dataset to disk so it is visible in the
 * repository as well as served by the API. Run with:  npm run export-data
 *
 * Outputs:
 *   data/transactions.csv   the full transaction set
 *   data/transactions.json  same data as JSON
 *   data/capabilities.json  the payment-method capability reference
 */

const fs = require('fs');
const path = require('path');
const { generateTransactions } = require('../src/domain/generateTransactions');
const { CAPABILITIES } = require('../src/domain/capabilities');

const outDir = path.join(__dirname, '..', '..', 'data');
fs.mkdirSync(outDir, { recursive: true });

// Use a fixed reference time so the exported file is reproducible.
const txns = generateTransactions({ nowMs: Date.UTC(2026, 6, 9) });

const columns = [
  'id', 'timestamp', 'customer', 'amount', 'currency', 'country',
  'paymentMethodType', 'paymentMethodName', 'status',
];
const escape = (v) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = [
  columns.join(','),
  ...txns.map((t) => columns.map((c) => escape(t[c])).join(',')),
].join('\n');

fs.writeFileSync(path.join(outDir, 'transactions.csv'), csv);
fs.writeFileSync(path.join(outDir, 'transactions.json'), JSON.stringify(txns, null, 2));
fs.writeFileSync(path.join(outDir, 'capabilities.json'), JSON.stringify(CAPABILITIES, null, 2));

console.log(`Exported ${txns.length} transactions to ${outDir}`);

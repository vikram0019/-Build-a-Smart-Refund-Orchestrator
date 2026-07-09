'use strict';

/**
 * Afripay Smart Refund Orchestrator — Node.js + Express backend.
 *
 * Exposes a JSON API consumed by the React frontend. All refund business logic
 * lives in ./domain (framework-agnostic) so the HTTP layer stays thin.
 *
 *   GET  /api/health                  liveness probe
 *   GET  /api/transactions            list transactions (with refund state)
 *   GET  /api/capabilities            payment-method capability reference
 *   GET  /api/analytics               dashboard summary metrics
 *   GET  /api/refunds?status=         list refunds (optionally filtered)
 *   GET  /api/refunds/preview/:txnId  preview strategy without creating a refund
 *   POST /api/refunds                 { transactionId } -> create a refund
 *   POST /api/refunds/bulk            { transactionIds: [] } -> bulk create
 */

const path = require('path');
const express = require('express');
const cors = require('cors');

const { Store } = require('./domain/store');
const { RefundProcessor } = require('./domain/processor');
const { computeAnalytics } = require('./domain/analytics');
const { CAPABILITIES, REFUND_TYPES } = require('./domain/capabilities');
const { REFUND_STATUS } = require('./domain/refundRouter');

const PORT = process.env.PORT || 3000;

// --- domain wiring ---------------------------------------------------------
const store = new Store();
const processor = new RefundProcessor(store, { tickMs: 1000 });
processor.start();

// --- app -------------------------------------------------------------------
const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.get('/api/transactions', (_req, res) => {
  res.json({ transactions: store.getTransactions() });
});

app.get('/api/capabilities', (_req, res) => {
  res.json({ capabilities: CAPABILITIES, refundTypes: REFUND_TYPES, statuses: REFUND_STATUS });
});

app.get('/api/analytics', (_req, res) => {
  res.json(computeAnalytics(store.getRefunds()));
});

app.get('/api/refunds', (req, res) => {
  const statusFilter = req.query.status;
  let refunds = store.getRefunds();
  if (statusFilter && statusFilter !== 'all') {
    refunds = refunds.filter((r) => r.status.toLowerCase() === String(statusFilter).toLowerCase());
  }
  res.json({ refunds });
});

app.get('/api/refunds/preview/:txnId', (req, res) => {
  res.json(store.previewRefund(req.params.txnId));
});

app.post('/api/refunds', asyncRoute((req, res) => {
  const { transactionId } = req.body || {};
  if (!transactionId) return res.status(400).json({ error: 'transactionId is required.' });
  try {
    const refund = store.createRefund(transactionId);
    res.status(201).json({ refund });
  } catch (err) {
    res.status(err.statusCode || 400).json({ error: err.message });
  }
}));

app.post('/api/refunds/bulk', asyncRoute((req, res) => {
  const ids = Array.isArray(req.body && req.body.transactionIds) ? req.body.transactionIds : [];
  if (ids.length === 0) return res.status(400).json({ error: 'transactionIds array is required.' });

  const results = ids.map((id) => {
    const trimmed = String(id).trim();
    try {
      const refund = store.createRefund(trimmed);
      return { transactionId: trimmed, ok: true, refundId: refund.id, type: refund.refundType, status: refund.status };
    } catch (err) {
      return { transactionId: trimmed, ok: false, error: err.message };
    }
  });
  const created = results.filter((r) => r.ok).length;
  res.json({ summary: { submitted: ids.length, created, failed: ids.length - created }, results });
}));

// Optionally serve the built frontend (frontend/dist) if it exists, so the whole
// app can run from a single process in "production" mode.
const distDir = path.join(__dirname, '..', '..', 'frontend', 'dist');
app.use(express.static(distDir));
app.get(/^(?!\/api).*/, (_req, res, next) => {
  res.sendFile(path.join(distDir, 'index.html'), (err) => (err ? next() : undefined));
});

// error handler
app.use((err, _req, res, _next) => {
  res.status(500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log('\n  Afripay Smart Refund Orchestrator — backend');
  console.log('  -------------------------------------------');
  console.log(`  API running at   http://localhost:${PORT}/api`);
  console.log(`  Transactions:    ${store.transactions.length}`);
  console.log(`  Seeded refunds:  ${store.refunds.length}`);
  console.log('  Background processor: ON (refunds advance every ~1s)\n');
});

module.exports = { app, store, processor };

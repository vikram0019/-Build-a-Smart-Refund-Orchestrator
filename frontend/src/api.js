// Thin API client for the orchestrator backend.

async function get(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`GET ${url} failed (${r.status})`);
  return r.json();
}

async function post(url, body) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || `POST ${url} failed (${r.status})`);
  return data;
}

export const api = {
  getTransactions: () => get('/api/transactions'),
  getRefunds: () => get('/api/refunds'),
  getAnalytics: () => get('/api/analytics'),
  previewRefund: (txnId) => get(`/api/refunds/preview/${encodeURIComponent(txnId)}`),
  createRefund: (transactionId) => post('/api/refunds', { transactionId }),
  bulkRefund: (transactionIds) => post('/api/refunds/bulk', { transactionIds }),
};

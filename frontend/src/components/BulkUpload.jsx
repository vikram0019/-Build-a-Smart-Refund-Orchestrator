import React, { useState } from 'react';
import { api } from '../api.js';

// Parse pasted text or CSV content into a list of transaction IDs. Accepts
// one-per-line or a CSV whose first column is the transaction id; skips a
// `transaction_id` header if present.
function parseIds(text) {
  return text
    .split(/[\r\n,]+/)
    .map((line) => line.split(',')[0].trim())
    .filter((v) => v && !/^transaction_?id$/i.test(v));
}

export default function BulkUpload({ onProcessed, showToast }) {
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  function onFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setText(String(reader.result));
    reader.readAsText(file);
  }

  async function submit() {
    const ids = parseIds(text);
    if (ids.length === 0) return showToast('No transaction IDs found.', 'err');
    setBusy(true);
    try {
      const data = await api.bulkRefund(ids);
      setResult(data);
      showToast(`Batch done · ${data.summary.created} created, ${data.summary.failed} rejected`, 'ok');
      await onProcessed();
    } catch (e) {
      showToast(e.message, 'err');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Bulk Refund Upload</h2>
      </div>
      <div className="bulk">
        <p className="hint">
          Upload a CSV or paste transaction IDs (one per line, or a{' '}
          <code>transaction_id</code> column). The orchestrator validates each,
          routes it, and reports per-row results.
        </p>
        <div className="bulk-inputs">
          <input type="file" accept=".csv,text/csv" onChange={onFile} />
          <textarea
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={'TXN-1000\nTXN-1001\nTXN-1002'}
          />
          <button className="btn primary" onClick={submit} disabled={busy}>
            {busy ? 'Processing…' : 'Process Batch'}
          </button>
        </div>

        {result && (
          <div className="bulk-results">
            <div className="bulk-summary">
              <div>
                <div className="dim">Submitted</div>
                <div className="b">{result.summary.submitted}</div>
              </div>
              <div>
                <div className="dim">Created</div>
                <div className="b" style={{ color: 'var(--green)' }}>
                  {result.summary.created}
                </div>
              </div>
              <div>
                <div className="dim">Rejected</div>
                <div className="b" style={{ color: 'var(--red)' }}>
                  {result.summary.failed}
                </div>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Transaction</th>
                    <th>Result</th>
                    <th>Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {result.results.map((r, i) => (
                    <tr key={i} className={r.ok ? '' : 'row-failed'}>
                      <td className="mono">{r.transactionId}</td>
                      <td>
                        {r.ok ? (
                          <span className="status s-completed">OK</span>
                        ) : (
                          <span className="status s-failed">Rejected</span>
                        )}
                      </td>
                      <td className="dim">
                        {r.ok ? `${r.refundId} · ${r.type} · ${r.status}` : r.error}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

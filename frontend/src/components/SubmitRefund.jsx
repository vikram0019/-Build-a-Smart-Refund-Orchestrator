import React, { useMemo, useState } from 'react';
import { api } from '../api.js';
import { fmtMoney, fmtDate, statusClass } from '../format.js';

export default function SubmitRefund({ transactions, onSubmitted, showToast }) {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [preview, setPreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const rows = useMemo(() => {
    const q = query.toLowerCase();
    return transactions
      .filter((t) =>
        !q ? true : `${t.id}${t.customer}${t.paymentMethodName}${t.country}`.toLowerCase().includes(q)
      )
      .slice(0, 200);
  }, [transactions, query]);

  async function select(id) {
    setSelectedId(id);
    setPreview(null);
    try {
      const p = await api.previewRefund(id);
      setPreview(p);
    } catch (e) {
      showToast(e.message, 'err');
    }
  }

  async function submit(id) {
    setSubmitting(true);
    try {
      const { refund } = await api.createRefund(id);
      showToast(`Refund ${refund.id} created · ${refund.refundType} · ${refund.status}`, 'ok');
      setSelectedId(null);
      setPreview(null);
      await onSubmitted();
    } catch (e) {
      showToast(e.message, 'err');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="split">
      <div className="panel">
        <div className="panel-head">
          <h2>Completed Transactions</h2>
          <input
            type="search"
            placeholder="Search customer / id / method…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="table-wrap tall">
          <table>
            <thead>
              <tr>
                <th>Transaction</th>
                <th>Customer</th>
                <th>Amount</th>
                <th>Method</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr
                  key={t.id}
                  className={selectedId === t.id ? 'selected' : ''}
                  onClick={() => select(t.id)}
                >
                  <td className="mono">
                    {t.id}
                    <div className="dim">{fmtDate(t.timestamp)}</div>
                  </td>
                  <td>
                    {t.customer}
                    <div className="dim">{t.country}</div>
                  </td>
                  <td className="amount">
                    {fmtMoney(t.currencySymbol, t.amount)} <span className="dim">{t.currency}</span>
                  </td>
                  <td>{t.paymentMethodName}</td>
                  <td>
                    {t.refund ? (
                      <span className={`badge type-${t.refund.type}`} title="Already refunded">
                        refunded
                      </span>
                    ) : (
                      <button className="btn small">Select</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2>Refund Strategy</h2>
        </div>
        <StrategyPanel preview={preview} submitting={submitting} onSubmit={submit} />
      </div>
    </div>
  );
}

function StrategyPanel({ preview, submitting, onSubmit }) {
  if (!preview) {
    return (
      <div className="strategy-empty">
        <p className="empty">
          Select a transaction to see how the orchestrator will route its refund.
        </p>
      </div>
    );
  }

  const t = preview.transaction;
  if (!t) {
    return (
      <div className="strategy-body">
        <p className="empty">{preview.reason || 'Transaction not found.'}</p>
      </div>
    );
  }

  const txnCard = (
    <div className="strat-txn">
      <Row k="Transaction" v={<span className="mono">{t.id}</span>} />
      <Row k="Customer" v={t.customer} />
      <Row
        k="Amount"
        v={
          <span className="amount">
            {fmtMoney(t.currencySymbol, t.amount)} {t.currency}
          </span>
        }
      />
      <Row k="Method" v={t.paymentMethodName} />
    </div>
  );

  if (!preview.eligible) {
    return (
      <div className="strategy-body">
        {txnCard}
        <div className="strat-verdict blocked">
          <h3>⛔ Refund not allowed</h3>
          <p>{preview.reason}</p>
        </div>
      </div>
    );
  }

  const s = preview.strategy;
  const isManual = s.refundType === 'manual';

  return (
    <div className="strategy-body">
      {txnCard}
      <div className={`strat-verdict ${isManual ? 'manual' : 'ok'}`}>
        <h3>{isManual ? '⚠️ Manual refund required' : '✅ Automated refund available'}</h3>
        <p>{s.explanation}</p>
      </div>
      <div className="strat-meta">
        <Meta k="Refund Type" v={<span className={`badge type-${s.refundType}`}>{s.refundType}</span>} />
        <Meta
          k="Initial Status"
          v={<span className={`status ${statusClass(s.initialStatus)}`}>{s.initialStatus}</span>}
        />
        <Meta k="Est. Timeline" v={s.timeline} />
        <Meta k="Expected Success" v={`${Math.round(s.successRate * 100)}%`} />
      </div>
      <button className="btn primary" disabled={submitting} onClick={() => onSubmit(t.id)}>
        {submitting
          ? 'Submitting…'
          : isManual
          ? 'Log Manual Refund'
          : `Submit ${s.refundType} Refund`}
      </button>
    </div>
  );
}

function Row({ k, v }) {
  return (
    <div className="row">
      <span className="k">{k}</span>
      <span>{v}</span>
    </div>
  );
}

function Meta({ k, v }) {
  return (
    <div className="m">
      <div className="k">{k}</div>
      <div className="v">{v}</div>
    </div>
  );
}

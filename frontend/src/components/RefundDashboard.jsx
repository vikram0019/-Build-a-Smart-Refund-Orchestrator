import React, { useMemo, useState } from 'react';
import { fmtMoney, fmtDate, timeAgo, statusClass } from '../format.js';

const STATUS_ORDER = ['all', 'Pending', 'Processing', 'Completed', 'Failed', 'Manual'];

export default function RefundDashboard({ refunds }) {
  const [filter, setFilter] = useState('all');

  const counts = useMemo(() => {
    const c = { all: refunds.length };
    refunds.forEach((r) => {
      c[r.status] = (c[r.status] || 0) + 1;
    });
    return c;
  }, [refunds]);

  const rows = useMemo(
    () => (filter === 'all' ? refunds : refunds.filter((r) => r.status === filter)),
    [refunds, filter]
  );

  return (
    <div className="panel">
      <div className="panel-head">
        <h2>All Refunds</h2>
        <div className="filters">
          {STATUS_ORDER.map((s) => (
            <button
              key={s}
              className={filter === s ? 'active' : ''}
              onClick={() => setFilter(s)}
            >
              {s === 'all' ? 'All' : s}
              <span className="count">{counts[s] || 0}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Refund</th>
              <th>Transaction</th>
              <th>Customer</th>
              <th>Amount</th>
              <th>Method</th>
              <th>Type</th>
              <th>Status</th>
              <th>Age</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.id}
                className={
                  r.status === 'Failed'
                    ? 'row-failed'
                    : r.status === 'Manual'
                    ? 'row-manual'
                    : ''
                }
              >
                <td className="mono">{r.id}</td>
                <td className="mono">
                  {r.transactionId}
                  <div className="dim">{fmtDate(r.transactionDate)}</div>
                </td>
                <td>
                  {r.customer}
                  <div className="dim">{r.country}</div>
                </td>
                <td className="amount">
                  {fmtMoney(r.currencySymbol, r.amount)} <span className="dim">{r.currency}</span>
                </td>
                <td>
                  {r.paymentMethodName}
                  <div className="dim">{r.paymentMethodLabel}</div>
                </td>
                <td>
                  <span className={`badge type-${r.refundType}`}>{r.refundType}</span>
                </td>
                <td>
                  <span className={`status ${statusClass(r.status)}`}>{r.status}</span>
                </td>
                <td className="dim">{timeAgo(r.requestedAt)}</td>
                <td className="dim">{r.note || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="empty">No refunds match this filter.</p>}
      </div>
    </div>
  );
}

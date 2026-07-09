import React from 'react';
import { pct } from '../format.js';

export default function AnalyticsCards({ analytics }) {
  if (!analytics) return null;

  const avg =
    analytics.avgProcessingMinutes == null
      ? '—'
      : analytics.avgProcessingMinutes < 60
      ? `${Math.round(analytics.avgProcessingMinutes)} min`
      : `${(analytics.avgProcessingMinutes / 60).toFixed(1)} h`;

  const worst = analytics.methodFailureRates.find((m) => m.total > 0);

  const cards = [
    { k: 'Total Refunds', v: analytics.total, sub: `${analytics.completedCount} completed` },
    { k: 'Success Rate', v: pct(analytics.successRate), sub: 'of processed refunds' },
    { k: 'Avg Processing', v: avg, sub: 'request → completed' },
    {
      k: 'Needs Attention',
      v: analytics.needsAttention,
      sub: 'failed + manual',
      alert: analytics.needsAttention > 0,
    },
    {
      k: 'Top Failure Method',
      v: worst ? pct(worst.failureRate) : '—',
      sub: worst ? worst.label : 'n/a',
    },
  ];

  return (
    <div className="cards">
      {cards.map((c) => (
        <div key={c.k} className={`card ${c.alert ? 'alert' : ''}`}>
          <div className="k">{c.k}</div>
          <div className="v">{c.v}</div>
          <div className="sub">{c.sub}</div>
        </div>
      ))}
    </div>
  );
}

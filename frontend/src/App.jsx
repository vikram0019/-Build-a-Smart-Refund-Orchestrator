import React, { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import AnalyticsCards from './components/AnalyticsCards.jsx';
import RefundDashboard from './components/RefundDashboard.jsx';
import SubmitRefund from './components/SubmitRefund.jsx';
import BulkUpload from './components/BulkUpload.jsx';
import Toast from './components/Toast.jsx';

const TABS = [
  { id: 'dashboard', label: 'Refund Dashboard' },
  { id: 'submit', label: 'Request a Refund' },
  { id: 'bulk', label: 'Bulk Upload' },
];

const POLL_MS = 2000;

export default function App() {
  const [tab, setTab] = useState('dashboard');
  const [refunds, setRefunds] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [toast, setToast] = useState(null);
  const [error, setError] = useState(null);

  const showToast = useCallback((message, kind = '') => {
    setToast({ message, kind, at: Date.now() });
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [r, t, a] = await Promise.all([
        api.getRefunds(),
        api.getTransactions(),
        api.getAnalytics(),
      ]);
      setRefunds(r.refunds);
      setTransactions(t.transactions);
      setAnalytics(a);
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  // Poll for near-real-time updates so the dashboard reflects background
  // processing without manual page refreshes.
  useEffect(() => {
    refresh();
    const id = setInterval(refresh, POLL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo">◈</span>
          <div>
            <h1>
              Afripay <span className="muted">Smart Refund Orchestrator</span>
            </h1>
            <p className="subtitle">
              ZuluMart finance console · intelligent refund routing &amp; monitoring
            </p>
          </div>
        </div>
        <div className="live-indicator">
          <span className="dot" /> Live · auto-refresh
        </div>
      </header>

      <nav className="tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`tab ${tab === t.id ? 'active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <main>
        {error && <div className="banner err">Backend unreachable: {error}</div>}

        {tab === 'dashboard' && (
          <>
            <AnalyticsCards analytics={analytics} />
            <RefundDashboard refunds={refunds} />
          </>
        )}

        {tab === 'submit' && (
          <SubmitRefund
            transactions={transactions}
            onSubmitted={refresh}
            showToast={showToast}
          />
        )}

        {tab === 'bulk' && <BulkUpload onProcessed={refresh} showToast={showToast} />}
      </main>

      <Toast toast={toast} />
    </div>
  );
}

// Small display helpers shared across components.

export function fmtMoney(symbol, amount) {
  return (
    symbol +
    Number(amount).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export function timeAgo(iso) {
  const ms = Date.now() - new Date(iso).getTime();
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export function fmtDate(iso) {
  return new Date(iso).toLocaleDateString();
}

export function statusClass(status) {
  return 's-' + String(status).toLowerCase();
}

export function pct(v) {
  return v == null ? '—' : Math.round(v * 100) + '%';
}

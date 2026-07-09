import React, { useEffect, useState } from 'react';

// Auto-dismissing toast. Re-shows whenever a new toast object (with a fresh
// `at` timestamp) is passed in.
export default function Toast({ toast }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!toast) return;
    setVisible(true);
    const id = setTimeout(() => setVisible(false), 4200);
    return () => clearTimeout(id);
  }, [toast]);

  if (!toast || !visible) return null;
  return <div className={`toast ${toast.kind}`}>{toast.message}</div>;
}

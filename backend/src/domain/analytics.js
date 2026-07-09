'use strict';

const { REFUND_STATUS } = require('./refundRouter');
const { CAPABILITIES } = require('./capabilities');

/**
 * Compute dashboard summary metrics from the current set of refunds.
 */
function computeAnalytics(refunds) {
  const total = refunds.length;
  const byStatus = {};
  const byType = {};
  const byMethod = {}; // paymentMethodType -> { total, failed, completed }

  let completedCount = 0;
  let failedCount = 0;
  let processedCount = 0; // completed + failed (terminal automated outcomes)
  let totalProcessingMs = 0;
  let processingSamples = 0;

  for (const r of refunds) {
    byStatus[r.status] = (byStatus[r.status] || 0) + 1;
    byType[r.refundType] = (byType[r.refundType] || 0) + 1;

    const m = (byMethod[r.paymentMethodType] = byMethod[r.paymentMethodType] || {
      type: r.paymentMethodType,
      label: (CAPABILITIES[r.paymentMethodType] || {}).label || r.paymentMethodType,
      total: 0,
      failed: 0,
      completed: 0,
    });
    m.total += 1;

    if (r.status === REFUND_STATUS.COMPLETED) {
      completedCount += 1;
      processedCount += 1;
      m.completed += 1;
      if (r.completedAt) {
        totalProcessingMs += new Date(r.completedAt) - new Date(r.requestedAt);
        processingSamples += 1;
      }
    } else if (r.status === REFUND_STATUS.FAILED) {
      failedCount += 1;
      processedCount += 1;
      m.failed += 1;
    }
  }

  const successRate = processedCount > 0 ? completedCount / processedCount : null;
  const avgProcessingMinutes =
    processingSamples > 0 ? totalProcessingMs / processingSamples / 60000 : null;

  const methodFailureRates = Object.values(byMethod)
    .map((m) => ({
      ...m,
      failureRate: m.total > 0 ? m.failed / m.total : 0,
    }))
    .sort((a, b) => b.failureRate - a.failureRate);

  return {
    total,
    byStatus,
    byType,
    completedCount,
    failedCount,
    needsAttention:
      (byStatus[REFUND_STATUS.FAILED] || 0) + (byStatus[REFUND_STATUS.MANUAL] || 0),
    successRate, // 0-1 or null
    avgProcessingMinutes, // number or null
    methodFailureRates,
  };
}

module.exports = { computeAnalytics };

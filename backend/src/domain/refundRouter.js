'use strict';

const { REFUND_TYPES, getCapability } = require('./capabilities');

/**
 * Refund lifecycle states.
 */
const REFUND_STATUS = {
  PENDING: 'Pending', // requested, waiting to be picked up
  PROCESSING: 'Processing', // actively being sent to the processor
  COMPLETED: 'Completed', // money returned to customer
  FAILED: 'Failed', // automated attempt failed
  MANUAL: 'Manual', // needs a human (no automated path)
};

/**
 * Format an estimated-minutes number into a friendly timeline string.
 */
function formatTimeline(minutes) {
  if (minutes == null) return 'N/A';
  if (minutes < 60) return `~${minutes} minutes`;
  const hours = minutes / 60;
  if (hours < 24) return `~${Math.round(hours)} hour${Math.round(hours) === 1 ? '' : 's'}`;
  const days = Math.round(hours / 24);
  return `~${days} business day${days === 1 ? '' : 's'}`;
}

/**
 * Core intelligence of the orchestrator.
 *
 * Given a transaction, decide:
 *   - which refund TYPE to use (instant / delayed / manual)
 *   - which initial STATUS the refund record should carry
 *   - a human-readable explanation + estimated timeline
 *
 * This function is pure: it makes no side effects and does not care about
 * whether a refund already exists (that eligibility check lives separately).
 *
 * @returns {{
 *   refundType: string,
 *   initialStatus: string,
 *   estimatedMinutes: number|null,
 *   timeline: string,
 *   explanation: string,
 *   successRate: number,
 *   requiresManualIntervention: boolean
 * }}
 */
function determineStrategy(transaction) {
  const capability = getCapability(transaction.paymentMethodType);

  if (!capability) {
    // Unknown method type — safest fallback is manual handling.
    return {
      refundType: REFUND_TYPES.MANUAL,
      initialStatus: REFUND_STATUS.MANUAL,
      estimatedMinutes: null,
      timeline: 'N/A',
      explanation: `Unknown payment method type "${transaction.paymentMethodType}". This refund must be handled manually.`,
      successRate: 0,
      requiresManualIntervention: true,
    };
  }

  const supported = capability.supportedRefundTypes;

  // No automated refund path -> manual refund (e.g. cash / pay-on-delivery).
  if (!supported || supported.length === 0) {
    return {
      refundType: REFUND_TYPES.MANUAL,
      initialStatus: REFUND_STATUS.MANUAL,
      estimatedMinutes: capability.estimatedMinutes,
      timeline: formatTimeline(capability.estimatedMinutes),
      explanation: capability.description,
      successRate: capability.successRate,
      requiresManualIntervention: true,
    };
  }

  // Pick the most preferable supported refund type (first in the list).
  const refundType = supported[0];
  const timeline = formatTimeline(capability.estimatedMinutes);

  const explanation =
    refundType === REFUND_TYPES.INSTANT
      ? `Instant refund via ${capability.label}. ${capability.description} Estimated completion: ${timeline}.`
      : `Delayed refund via ${capability.label}. ${capability.description} Estimated completion: ${timeline}.`;

  return {
    refundType,
    initialStatus: REFUND_STATUS.PENDING,
    estimatedMinutes: capability.estimatedMinutes,
    timeline,
    explanation,
    successRate: capability.successRate,
    requiresManualIntervention: false,
  };
}

module.exports = {
  REFUND_STATUS,
  determineStrategy,
  formatTimeline,
};

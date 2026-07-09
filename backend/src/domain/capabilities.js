'use strict';

/**
 * Payment Method Capabilities Registry
 * -------------------------------------
 * This is the single source of truth that the orchestrator consults to decide
 * HOW a given payment method can be refunded. Adding support for a new payment
 * method type is just a matter of adding an entry here — no logic changes needed.
 *
 * Fields:
 *   label            Human friendly name for the method type
 *   supportedRefundTypes  Ordered list of refund types this method can do.
 *                    The orchestrator picks the first (most preferable) one.
 *                    An empty list means NO automated refund is possible.
 *   successRate      Probability (0-1) that an automated refund succeeds.
 *                    Used by the simulated processor and analytics.
 *   estimatedMinutes Rough time-to-complete for the chosen refund type.
 *   description      Explanation surfaced to the finance user.
 */

const REFUND_TYPES = {
  INSTANT: 'instant',
  DELAYED: 'delayed',
  MANUAL: 'manual',
};

const CAPABILITIES = {
  credit_card: {
    label: 'Credit / Debit Card',
    supportedRefundTypes: [REFUND_TYPES.INSTANT],
    successRate: 0.95,
    estimatedMinutes: 120, // ~2 hours to land back on card
    description:
      'Cards support instant refunds. Funds are returned to the card within minutes to a few hours.',
  },
  mobile_wallet: {
    label: 'Mobile Wallet',
    supportedRefundTypes: [REFUND_TYPES.INSTANT],
    successRate: 0.98,
    estimatedMinutes: 15, // near instant
    description:
      'Mobile wallets (M-Pesa, mobile money) support fast, highly reliable instant refunds to the wallet.',
  },
  bank_transfer: {
    label: 'Bank Transfer / EFT',
    supportedRefundTypes: [REFUND_TYPES.DELAYED],
    successRate: 0.85,
    estimatedMinutes: 60 * 24 * 5, // ~5 business days
    description:
      'Bank transfers only support delayed refunds. Funds take 3-7 business days due to bank processing windows.',
  },
  bnpl: {
    label: 'Buy Now, Pay Later',
    supportedRefundTypes: [REFUND_TYPES.DELAYED],
    successRate: 0.8,
    estimatedMinutes: 60 * 24 * 7, // ~7 days, waits for settlement
    description:
      'BNPL refunds are delayed — they must wait for settlement before the refund can be issued.',
  },
  cash: {
    label: 'Cash / Pay-on-Delivery',
    supportedRefundTypes: [], // no automated refund path at all
    successRate: 0,
    estimatedMinutes: null,
    description:
      'Cash and pay-on-delivery payments cannot be refunded automatically. A manual bank transfer must be arranged by the finance team.',
  },
};

/** Convenience: list of all payment method type keys. */
const PAYMENT_METHOD_TYPES = Object.keys(CAPABILITIES);

function getCapability(paymentMethodType) {
  return CAPABILITIES[paymentMethodType] || null;
}

module.exports = {
  REFUND_TYPES,
  CAPABILITIES,
  PAYMENT_METHOD_TYPES,
  getCapability,
};

'use strict';

const { generateTransactions, seedRefundedTransactionIds } = require('./generateTransactions');
const { determineStrategy, REFUND_STATUS } = require('./refundRouter');
const { getCapability } = require('./capabilities');

/**
 * In-memory data store + orchestration facade.
 *
 * Holds all transactions and refunds for the process lifetime. In a real system
 * this would be a database; keeping it in memory keeps the demo dependency-free
 * and instantly runnable. All refund-creation business rules live here so the
 * HTTP layer stays thin.
 */
class Store {
  constructor() {
    this.transactions = generateTransactions();
    this.transactionsById = new Map(this.transactions.map((t) => [t.id, t]));
    this.refunds = [];
    this.refundsByTxnId = new Map();
    this._seq = 1;

    this._seedExistingRefunds();
  }

  _nextRefundId() {
    return `RFD-${String(2000 + this._seq++)}`;
  }

  /**
   * Create a few refunds up-front (in mixed states) so the dashboard and the
   * "no double refund" guard have something to demonstrate on first load.
   */
  _seedExistingRefunds() {
    const ids = seedRefundedTransactionIds(this.transactions);
    // Force a spread of statuses across the seeded refunds.
    const forcedStatuses = [
      REFUND_STATUS.COMPLETED,
      REFUND_STATUS.COMPLETED,
      REFUND_STATUS.PROCESSING,
      REFUND_STATUS.FAILED,
      REFUND_STATUS.PENDING,
      null, // let router decide (may be Manual for cash)
    ];
    ids.forEach((txnId, idx) => {
      const forced = forcedStatuses[idx % forcedStatuses.length];
      this._createRefundInternal(txnId, { forcedStatus: forced, seeded: true });
    });
  }

  getTransactions() {
    // Attach current refund state so the UI can show what's refundable.
    return this.transactions.map((t) => {
      const refund = this.refundsByTxnId.get(t.id);
      return {
        ...t,
        refund: refund
          ? { id: refund.id, status: refund.status, type: refund.refundType }
          : null,
      };
    });
  }

  getTransaction(id) {
    return this.transactionsById.get(id) || null;
  }

  getRefunds() {
    // Most recent first.
    return [...this.refunds].sort(
      (a, b) => new Date(b.requestedAt) - new Date(a.requestedAt)
    );
  }

  getRefund(id) {
    return this.refunds.find((r) => r.id === id) || null;
  }

  /**
   * Preview the strategy for a transaction without creating anything.
   * Returns { transaction, strategy, eligible, reason }.
   */
  previewRefund(txnId) {
    const txn = this.getTransaction(txnId);
    if (!txn) {
      return { eligible: false, reason: 'Transaction not found.' };
    }
    const existing = this.refundsByTxnId.get(txnId);
    if (existing) {
      return {
        transaction: txn,
        strategy: determineStrategy(txn),
        eligible: false,
        reason: `This transaction already has a refund (${existing.id}, status: ${existing.status}). Double refunds are not allowed.`,
      };
    }
    if (txn.status !== 'Completed') {
      return {
        transaction: txn,
        eligible: false,
        reason: `Only completed transactions can be refunded (current status: ${txn.status}).`,
      };
    }
    return { transaction: txn, strategy: determineStrategy(txn), eligible: true };
  }

  /**
   * Create a refund for a transaction, enforcing all business rules.
   * Throws an Error with a user-friendly message when not allowed.
   */
  createRefund(txnId) {
    const preview = this.previewRefund(txnId);
    if (!preview.transaction) {
      const err = new Error('Transaction not found.');
      err.statusCode = 404;
      throw err;
    }
    if (!preview.eligible) {
      const err = new Error(preview.reason);
      err.statusCode = 409; // conflict
      throw err;
    }
    return this._createRefundInternal(txnId);
  }

  _createRefundInternal(txnId, { forcedStatus = null, seeded = false } = {}) {
    const txn = this.getTransaction(txnId);
    const strategy = determineStrategy(txn);
    const capability = getCapability(txn.paymentMethodType);
    const nowIso = new Date().toISOString();

    const refund = {
      id: this._nextRefundId(),
      transactionId: txn.id,
      // snapshot of transaction details for the dashboard
      customer: txn.customer,
      amount: txn.amount,
      currency: txn.currency,
      currencySymbol: txn.currencySymbol,
      country: txn.country,
      paymentMethodType: txn.paymentMethodType,
      paymentMethodName: txn.paymentMethodName,
      paymentMethodLabel: capability ? capability.label : txn.paymentMethodType,
      transactionDate: txn.timestamp,

      refundType: strategy.refundType,
      status: forcedStatus || strategy.initialStatus,
      estimatedMinutes: strategy.estimatedMinutes,
      timeline: strategy.timeline,
      explanation: strategy.explanation,
      successRate: strategy.successRate,
      requiresManualIntervention: strategy.requiresManualIntervention,

      requestedAt: nowIso,
      updatedAt: nowIso,
      completedAt: null,
      note: strategy.requiresManualIntervention
        ? 'Awaiting manual bank transfer by finance team.'
        : null,
      seeded,
      // internal scheduling hint for the processor (ms timestamp of next step)
      _nextStepAt: null,
    };

    this.refunds.push(refund);
    this.refundsByTxnId.set(txn.id, refund);
    return refund;
  }
}

module.exports = { Store };

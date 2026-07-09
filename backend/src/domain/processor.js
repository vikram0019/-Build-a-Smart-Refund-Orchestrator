'use strict';

const { REFUND_STATUS } = require('./refundRouter');

/**
 * Simulated refund processor.
 *
 * Runs on an interval and advances automated refunds through their lifecycle:
 *
 *   Pending  --> Processing --> Completed | Failed
 *
 * To keep a live demo watchable, real-world durations are compressed into
 * seconds. Instant refunds move faster than delayed ones, and each attempt has
 * a chance of failing based on the payment method's success rate (with a
 * realistic error message). Manual refunds are left untouched — they require a
 * human.
 */

// Demo-time step durations (ms) keyed by refund type.
const STEP_TIMING = {
  instant: { toProcessing: 2000, toComplete: 4000 },
  delayed: { toProcessing: 4000, toComplete: 9000 },
};

const FAILURE_REASONS = [
  'Processor timeout — no response from acquiring bank.',
  'Insufficient settlement balance to issue refund.',
  'Refund rejected by issuer (card no longer active).',
  'Bank processing window closed; retry required.',
  'Duplicate refund reference reported by processor.',
];

class RefundProcessor {
  /**
   * @param {import('./store').Store} store
   * @param {object} opts
   * @param {number} opts.tickMs         how often to advance state
   * @param {() => number} opts.random   injectable RNG (0-1) for testability
   * @param {(refund) => void} opts.onChange  callback when a refund changes
   */
  constructor(store, { tickMs = 1000, random = Math.random, onChange = () => {} } = {}) {
    this.store = store;
    this.tickMs = tickMs;
    this.random = random;
    this.onChange = onChange;
    this._timer = null;
  }

  start() {
    if (this._timer) return;
    this._timer = setInterval(() => this.tick(), this.tickMs);
    if (this._timer.unref) this._timer.unref();
  }

  stop() {
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
  }

  /** Advance every eligible refund by at most one step this tick. */
  tick() {
    const now = Date.now();
    for (const refund of this.store.refunds) {
      if (this._isTerminal(refund) || refund.status === REFUND_STATUS.MANUAL) continue;

      const timing = STEP_TIMING[refund.refundType] || STEP_TIMING.delayed;

      // Schedule the first transition the first time we see this refund.
      if (refund._nextStepAt == null) {
        refund._nextStepAt = now + timing.toProcessing;
        continue;
      }
      if (now < refund._nextStepAt) continue;

      if (refund.status === REFUND_STATUS.PENDING) {
        this._transition(refund, REFUND_STATUS.PROCESSING);
        refund._nextStepAt = now + timing.toComplete;
      } else if (refund.status === REFUND_STATUS.PROCESSING) {
        // Decide success vs failure using the method's success rate.
        const succeeds = this.random() <= (refund.successRate ?? 0.9);
        if (succeeds) {
          this._transition(refund, REFUND_STATUS.COMPLETED, {
            completedAt: new Date(now).toISOString(),
            note: 'Refund confirmed by payment processor.',
          });
        } else {
          const reason =
            FAILURE_REASONS[Math.floor(this.random() * FAILURE_REASONS.length)];
          this._transition(refund, REFUND_STATUS.FAILED, { note: reason });
        }
        refund._nextStepAt = null;
      }
    }
  }

  _isTerminal(refund) {
    return (
      refund.status === REFUND_STATUS.COMPLETED ||
      refund.status === REFUND_STATUS.FAILED
    );
  }

  _transition(refund, status, extra = {}) {
    refund.status = status;
    refund.updatedAt = new Date().toISOString();
    if (extra.note !== undefined) refund.note = extra.note;
    if (extra.completedAt !== undefined) refund.completedAt = extra.completedAt;
    this.onChange(refund);
  }
}

module.exports = { RefundProcessor, FAILURE_REASONS };

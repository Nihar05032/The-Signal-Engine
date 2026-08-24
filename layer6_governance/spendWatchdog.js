const config = require('../core/config');
const logger = require('../core/logger');
const eventBus = require('../core/eventBus');

class SpendWatchdog {
  constructor() {
    this.usage = {
      firecrawl: { requests: 0, estimatedCostDollars: 0.00, cap: config.spendCaps.firecrawl },
      apify: { requests: 0, estimatedCostDollars: 0.00, cap: config.spendCaps.apify },
      resend: { emails: 0, estimatedCostDollars: 0.00, cap: config.spendCaps.resend },
      hunter: { verifications: 0, estimatedCostDollars: 0.00, cap: config.spendCaps.hunter }
    };
  }

  /**
   * Checks if an action is permitted within configured spend cap
   */
  canProceed(serviceName) {
    const s = this.usage[serviceName];
    if (!s) return true;

    if (s.estimatedCostDollars > s.cap && s.cap > 0) {
      logger.error('GOVERNANCE', 'SPEND_CAP_EXCEEDED', { service: serviceName, usage: s });
      eventBus.emitSignal('LAYER_6_GOVERNANCE', 'SPEND_CAP_BREACH', { service: serviceName, usage: s });
      return false;
    }
    return true;
  }

  recordUsage(serviceName, units = 1, costPerUnit = 0.00) {
    if (!this.usage[serviceName]) {
      this.usage[serviceName] = { units: 0, estimatedCostDollars: 0, cap: 0.00 };
    }
    this.usage[serviceName].units = (this.usage[serviceName].units || 0) + units;
    this.usage[serviceName].estimatedCostDollars += units * costPerUnit;

    logger.info('GOVERNANCE', 'SPEND_RECORDED', { service: serviceName, usage: this.usage[serviceName] });
    return this.usage[serviceName];
  }

  getSpendSummary() {
    const totalEstimated = Object.values(this.usage).reduce((acc, s) => acc + (s.estimatedCostDollars || 0), 0);
    return {
      status: totalEstimated === 0 ? 'ZERO_COST_FREE_TIER' : 'CONTROLLED_BUDGET',
      totalEstimatedDollars: totalEstimated.toFixed(2),
      services: this.usage,
      safeguardActive: true,
      lastAudited: new Date().toISOString()
    };
  }
}

module.exports = new SpendWatchdog();

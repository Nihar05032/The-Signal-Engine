const logger = require('../core/logger');
const hermesAgent = require('./hermesAgent');
const telegramGateway = require('./telegramGateway');

class ProactiveScheduler {
  constructor() {
    this.intervalHandle = null;
    this.isRunning = false;
  }

  start(intervalMs = 300000) { // 5 minutes default
    if (this.isRunning) return;
    this.isRunning = true;
    logger.info('AGENT', 'PROACTIVE_SCHEDULER_STARTED', { intervalMs });

    this.intervalHandle = setInterval(async () => {
      try {
        logger.info('AGENT', 'SCHEDULED_CHECKIN_PULSE');
        const briefing = await hermesAgent.generateDailyBriefing();
        telegramGateway.sendBotMessage(`⏰ **Periodic Market Pulse**: Pipeline active with ${briefing.pipelineSummary.totalLeads} leads.`);
      } catch (err) {
        logger.error('AGENT', 'SCHEDULER_ERROR', { error: err.message });
      }
    }, intervalMs);
  }

  stop() {
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
    this.isRunning = false;
    logger.info('AGENT', 'PROACTIVE_SCHEDULER_STOPPED');
  }
}

module.exports = new ProactiveScheduler();

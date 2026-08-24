const config = require('../core/config');
const logger = require('../core/logger');
const eventBus = require('../core/eventBus');

class N8nWorkflowBridge {
  constructor() {
    this.webhookUrl = config.n8nWebhookUrl;
    this.listenToEvents();
  }

  listenToEvents() {
    // Forward hot leads to n8n workflow canvas
    eventBus.on('LEAD_CAPTURED_HOT', async (lead) => {
      await this.triggerN8nWorkflow('HOT_LEAD_INGESTED', {
        leadId: lead.id,
        fullName: lead.fullName,
        email: lead.email,
        company: lead.company,
        score: lead.score,
        tier: lead.tier,
        budget: lead.budget,
        timestamp: new Date().toISOString()
      });
    });

    // Forward competitor market shifts to n8n
    eventBus.on('SIGNALS_ANALYZED', async (analysis) => {
      if (analysis.avgVulnerabilityScore > 70) {
        await this.triggerN8nWorkflow('COMPETITOR_VULNERABILITY_SPIKE', {
          vulnerabilityScore: analysis.avgVulnerabilityScore,
          marketGaps: analysis.marketGaps,
          timestamp: new Date().toISOString()
        });
      }
    });
  }

  /**
   * Dispatches a webhook trigger to an active n8n instance
   */
  async triggerN8nWorkflow(eventType, payload) {
    if (!this.webhookUrl) {
      logger.info('AGENT', 'N8N_WEBHOOK_SIMULATED', { eventType, status: 'No N8N_WEBHOOK_URL set in .env' });
      return { status: 'mock_triggered', eventType };
    }

    try {
      logger.info('AGENT', 'DISPATCHING_N8N_WEBHOOK', { url: this.webhookUrl, eventType });
      let response = await fetch(this.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'The-Signal-Engine-Bridge/1.0' },
        body: JSON.stringify({
          source: 'The Signal Engine',
          eventType,
          data: payload,
          timestamp: new Date().toISOString()
        })
      });

      // If production URL returns 404 (workflow in test/editor mode), attempt test webhook fallback
      if (response.status === 404 && this.webhookUrl.includes('/webhook/')) {
        const testUrl = this.webhookUrl.replace('/webhook/', '/webhook-test/');
        try {
          const testRes = await fetch(testUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ source: 'The Signal Engine', eventType, data: payload })
          });
          if (testRes.ok) {
            logger.info('AGENT', 'N8N_TEST_WEBHOOK_SUCCESS', { eventType, url: testUrl });
            return { status: 'delivered_test_canvas', eventType };
          }
        } catch (_) {}
      }

      if (response.ok) {
        logger.info('AGENT', 'N8N_WEBHOOK_SUCCESS', { eventType });
        return { status: 'delivered', eventType };
      } else {
        logger.warn('AGENT', 'N8N_WEBHOOK_STATUS_ERROR', { status: response.status });
        return { status: 'error', code: response.status };
      }
    } catch (err) {
      logger.warn('AGENT', 'N8N_WEBHOOK_NETWORK_FAIL', { error: err.message });
      return { status: 'network_failed', error: err.message };
    }
  }

  /**
   * Handles incoming webhook triggered FROM n8n into The Signal Engine
   */
  handleIncomingFromN8n(payload) {
    logger.info('AGENT', 'INCOMING_N8N_WEBHOOK_RECEIVED', payload);
    eventBus.emitSignal('LAYER_5_AGENT', 'N8N_WORKFLOW_EXECUTED', payload);
    return { success: true, message: 'n8n payload ingested by The Signal Engine' };
  }
}

module.exports = new N8nWorkflowBridge();

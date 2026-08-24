const logger = require('../core/logger');
const eventBus = require('../core/eventBus');

class StripeSandboxEngine {
  /**
   * Generates a sandbox/test checkout session for pilot onboarding
   * @param {Object} lead 
   * @param {string} planTier 
   */
  static createDemoCheckout(lead, planTier = 'pilot_pro') {
    const plans = {
      pilot_starter: { name: 'Signal Engine Starter Pilot', price: 0, interval: 'month' },
      pilot_pro: { name: 'Signal Engine Pro Acquisition Engine', price: 499, interval: 'month' },
      enterprise_custom: { name: 'Custom Dedicated Memory & Agent Hub', price: 1499, interval: 'month' }
    };

    const selectedPlan = plans[planTier] || plans.pilot_pro;
    const sessionId = 'cs_test_' + Math.random().toString(36).substring(2, 12);
    const mockCheckoutUrl = `https://checkout.stripe.com/c/pay/${sessionId}#sandbox_demo`;

    const sessionData = {
      sessionId,
      checkoutUrl: mockCheckoutUrl,
      leadId: lead?.id,
      customerEmail: lead?.email,
      plan: selectedPlan,
      mode: 'test_sandbox',
      currency: 'usd',
      status: 'open',
      createdAt: new Date().toISOString()
    };

    logger.info('CAPTURE', 'STRIPE_CHECKOUT_SESSION_CREATED', sessionData);
    eventBus.emitSignal('LAYER_3_CAPTURE', 'STRIPE_CHECKOUT_OPENED', sessionData);

    return sessionData;
  }

  /**
   * Simulates a Stripe Webhook checkout.session.completed event
   */
  static simulateWebhookSuccess(sessionId, leadId) {
    const eventPayload = {
      id: 'evt_test_' + Math.random().toString(36).substring(2, 10),
      type: 'checkout.session.completed',
      data: {
        object: {
          id: sessionId,
          leadId,
          payment_status: 'paid',
          amount_total: 49900,
          currency: 'usd'
        }
      },
      livemode: false,
      created: Math.floor(Date.now() / 1000)
    };

    logger.info('CAPTURE', 'STRIPE_WEBHOOK_SIMULATED', eventPayload);
    eventBus.emitSignal('LAYER_3_CAPTURE', 'PAYMENT_CONFIRMED', eventPayload);
    return eventPayload;
  }
}

module.exports = StripeSandboxEngine;

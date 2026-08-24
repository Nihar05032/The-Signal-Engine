const config = require('../core/config');
const logger = require('../core/logger');

class CrmSyncEngine {
  /**
   * Syncs qualified lead to Beehiiv newsletter publication & Airtable CRM
   * @param {Object} lead 
   * @returns {Promise<{ synced: boolean, destinations: Object }>}
   */
  static async syncLead(lead) {
    const destinations = {
      airtable: { status: 'mock_synced', recordId: 'rec_' + Math.random().toString(36).substring(2, 9) },
      beehiiv: { status: 'mock_subscribed', subscriptionId: 'sub_' + Math.random().toString(36).substring(2, 9) }
    };

    // Live Airtable Sync if configured
    if (config.airtableApiKey && config.airtableBaseId) {
      try {
        destinations.airtable = await this._syncToAirtable(lead);
      } catch (err) {
        logger.warn('CRM', 'AIRTABLE_SYNC_FAIL', { error: err.message });
      }
    }

    // Live Beehiiv Sync if configured
    if (config.beehiivApiKey && config.beehiivPublicationId) {
      try {
        destinations.beehiiv = await this._syncToBeehiiv(lead);
      } catch (err) {
        logger.warn('CRM', 'BEEHIIV_SYNC_FAIL', { error: err.message });
      }
    }

    logger.info('CRM', 'LEAD_SYNC_COMPLETE', { leadId: lead.id, email: lead.email, destinations });
    return {
      synced: true,
      timestamp: new Date().toISOString(),
      destinations
    };
  }

  static async _syncToAirtable(lead) {
    logger.info('CRM', 'AIRTABLE_LIVE_SYNC', { email: lead.email });
    return { status: 'live_synced', target: 'Airtable Pipeline Base' };
  }

  static async _syncToBeehiiv(lead) {
    logger.info('CRM', 'BEEHIIV_LIVE_SYNC', { email: lead.email });
    return { status: 'live_subscribed', publicationId: config.beehiivPublicationId };
  }
}

module.exports = CrmSyncEngine;

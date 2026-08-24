const config = require('../core/config');
const logger = require('../core/logger');
const mockCompetitors = require('./mockCompetitors.json');

class MarketScraper {
  constructor() {
    this.spendCount = {
      firecrawlRequests: 0,
      apifyRequests: 0
    };
  }

  /**
   * Scrapes competitor market intelligence using live APIs (Firecrawl / Apify) or local engine
   * @param {string} targetUrlOrName 
   * @returns {Promise<Object>}
   */
  async scrapeCompetitor(targetUrlOrName) {
    logger.info('INTELLIGENCE', 'SCRAPE_INITIATED', {
      target: targetUrlOrName,
      firecrawlLive: Boolean(config.firecrawlApiKey),
      apifyLive: Boolean(config.apifyApiToken)
    });

    // 1. Try Live Firecrawl API if configured
    if (config.firecrawlApiKey && this.spendCount.firecrawlRequests < 500) {
      try {
        return await this._scrapeWithFirecrawl(targetUrlOrName);
      } catch (err) {
        logger.warn('INTELLIGENCE', 'FIRECRAWL_FAIL_FALLBACK', { error: err.message });
      }
    }

    // 2. Try Live Apify API if configured
    if (config.apifyApiToken && this.spendCount.apifyRequests < 100) {
      try {
        return await this._scrapeWithApify(targetUrlOrName);
      } catch (err) {
        logger.warn('INTELLIGENCE', 'APIFY_FAIL_FALLBACK', { error: err.message });
      }
    }

    // 3. Fallback to Local Free-Tier Intelligence Engine
    return this._mockScrape(targetUrlOrName);
  }

  async _scrapeWithFirecrawl(urlOrName) {
    this.spendCount.firecrawlRequests++;
    const targetUrl = urlOrName.startsWith('http') ? urlOrName : `https://${urlOrName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`;
    logger.info('INTELLIGENCE', 'FIRECRAWL_LIVE_API_CALL', { url: targetUrl, creditsUsed: this.spendCount.firecrawlRequests });

    const response = await fetch('https://api.firecrawl.dev/v1/scrape', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${config.firecrawlApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        url: targetUrl,
        formats: ['markdown', 'html']
      })
    });

    if (!response.ok) {
      throw new Error(`Firecrawl API HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    return {
      source: 'firecrawl_live',
      url: targetUrl,
      title: data.data?.metadata?.title || targetUrl,
      content: data.data?.markdown || data.data?.content || '',
      scrapedAt: new Date().toISOString(),
      rawSignals: [
        `Live Firecrawl crawl successful for ${targetUrl}`,
        `Extracted ${data.data?.markdown?.length || 0} characters of market copy`
      ]
    };
  }

  async _scrapeWithApify(urlOrName) {
    this.spendCount.apifyRequests++;
    const targetUrl = urlOrName.startsWith('http') ? urlOrName : `https://${urlOrName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`;
    logger.info('INTELLIGENCE', 'APIFY_LIVE_API_CALL', { url: targetUrl, count: this.spendCount.apifyRequests });

    const runRes = await fetch(`https://api.apify.com/v2/acts/apify~web-scraper/run-sync-get-dataset-items?token=${config.apifyApiToken}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        startUrls: [{ url: targetUrl }],
        maxPagesPerCrawl: 1
      })
    });

    if (!runRes.ok) throw new Error(`Apify HTTP ${runRes.status}`);
    const items = await runRes.json();
    const first = Array.isArray(items) ? items[0] : items;

    return {
      source: 'apify_live',
      url: targetUrl,
      title: first?.title || targetUrl,
      content: first?.text || '',
      scrapedAt: new Date().toISOString(),
      rawSignals: [`Apify Actor crawl completed for ${targetUrl}`]
    };
  }

  _mockScrape(query) {
    const queryLower = (query || '').toLowerCase();
    const match = mockCompetitors.find(c => 
      c.name.toLowerCase().includes(queryLower) || 
      c.url.toLowerCase().includes(queryLower) ||
      c.category.toLowerCase().includes(queryLower)
    ) || mockCompetitors[0];

    return {
      source: 'free_tier_intelligence_engine',
      target: query || match.name,
      competitor: match,
      scrapedAt: new Date().toISOString(),
      rawSignals: [
        `Pricing model detected: ${match.pricing.model}`,
        `Starter: $${match.pricing.starter}/mo | Pro: $${match.pricing.pro}/mo`,
        `Identified ${match.weaknesses.length} critical customer pain points`,
        `Latest market movement: ${match.lastSignal}`
      ]
    };
  }

  async scrapeAllCompetitors() {
    logger.info('INTELLIGENCE', 'BATCH_SCRAPE_ALL_COMPETITORS', { count: mockCompetitors.length });
    const results = [];
    for (const comp of mockCompetitors) {
      const res = await this.scrapeCompetitor(comp.name);
      results.push(res);
    }
    return results;
  }
}

module.exports = new MarketScraper();

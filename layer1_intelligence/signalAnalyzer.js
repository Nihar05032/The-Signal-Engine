const logger = require('../core/logger');
const eventBus = require('../core/eventBus');
const mockCompetitors = require('./mockCompetitors.json');

class SignalAnalyzer {
  /**
   * Evaluates competitor signals and produces strategic opportunity insights
   */
  analyzeSignals(competitors = mockCompetitors) {
    logger.info('INTELLIGENCE', 'ANALYZING_MARKET_SIGNALS', { competitorCount: competitors.length });

    const totalWeaknesses = competitors.reduce((acc, c) => acc + (c.weaknesses?.length || 0), 0);
    const avgVulnerability = Math.round(
      competitors.reduce((acc, c) => acc + (c.vulnerabilityScore || 50), 0) / competitors.length
    );

    const keyMarketGaps = [
      {
        gap: 'Lack of Closed-Loop Architecture',
        description: 'Most competitors offer siloed tools (scraping only or email only) without continuous self-repositioning or persistent memory.',
        exploitationAngle: 'Pitch The Signal Engine as the only all-in-one system with connected 6-layer memory and autonomous Hermes agent.',
        priority: 'CRITICAL'
      },
      {
        gap: 'High Bounce Rates & Opaque Verification',
        description: 'Legacy tools charge high per-seat fees while delivering 10-15% bounce rates and stale contacts.',
        exploitationAngle: 'Highlight Day-1 pre-flight email verification (Hunter.io / syntax) and 0% spam filter delivery.',
        priority: 'HIGH'
      },
      {
        gap: 'Security & Spend Cap Vulnerability',
        description: 'Enterprise buyers are wary of unconstrained AI agents and data leakage.',
        exploitationAngle: 'Emphasize built-in Row-Level Security, prompt injection sanitization, and strict $0-$50 spend cap controls.',
        priority: 'HIGH'
      }
    ];

    const analysisReport = {
      timestamp: new Date().toISOString(),
      competitorCount: competitors.length,
      avgVulnerabilityScore: avgVulnerability,
      totalWeaknessesIdentified: totalWeaknesses,
      marketGaps: keyMarketGaps,
      strategicActionPlan: [
        'Dynamically highlight $0 free-tier compatibility and self-hosted privacy.',
        'Target high-intent B2B leads dissatisfied with Apollo/SynthOutreach pricing models.',
        'Push Obsidian memory vault sync as a key differentiator for institutional knowledge retention.'
      ]
    };

    eventBus.emitSignal('LAYER_1_INTELLIGENCE', 'SIGNALS_ANALYZED', analysisReport);
    return analysisReport;
  }
}

module.exports = new SignalAnalyzer();

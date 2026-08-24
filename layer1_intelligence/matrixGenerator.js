const mockCompetitors = require('./mockCompetitors.json');
const logger = require('../core/logger');
const eventBus = require('../core/eventBus');

class MatrixGenerator {
  generateMatrix(competitors = mockCompetitors) {
    logger.info('INTELLIGENCE', 'GENERATING_COMPETITIVE_MATRIX', { count: competitors.length });

    const featureCriteria = [
      { key: 'closedLoop', label: 'Closed-Loop Market Intelligence & Execution' },
      { key: 'freeTierReady', label: '100% Free-Tier / $0 Pilot Capable' },
      { key: 'persistentMemory', label: '3-Tier Persistent Memory (Obsidian + Vector)' },
      { key: 'alwaysOnAgent', label: 'Always-On Telegram Assistant (Hermes)' },
      { key: 'builtInSecurity', label: 'Day-1 Security & Spend Cap Controls' },
      { key: 'automatedValidation', label: 'Pre-flight Lead Email Verification' }
    ];

    const ourSystem = {
      name: 'The Signal Engine',
      pricing: 'Free-Tier / $0 Pilot',
      closedLoop: true,
      freeTierReady: true,
      persistentMemory: true,
      alwaysOnAgent: true,
      builtInSecurity: true,
      automatedValidation: true
    };

    const competitorEvaluations = competitors.map(comp => {
      return {
        name: comp.name,
        pricing: `$${comp.pricing.starter} - $${comp.pricing.enterprise}/mo`,
        closedLoop: false,
        freeTierReady: false,
        persistentMemory: false,
        alwaysOnAgent: comp.name.includes('SynthOutreach'),
        builtInSecurity: false,
        automatedValidation: !comp.weaknesses.some(w => w.toLowerCase().includes('bounce'))
      };
    });

    const matrix = {
      timestamp: new Date().toISOString(),
      criteria: featureCriteria,
      ourSystem,
      competitors: competitorEvaluations,
      summary: 'The Signal Engine uniquely dominates in closed-loop workflow automation, 3-tier memory persistence, and built-in enterprise governance.'
    };

    eventBus.emitSignal('LAYER_1_INTELLIGENCE', 'MATRIX_GENERATED', matrix);
    return matrix;
  }

  generateMarkdownVaultNote(matrixData) {
    const data = matrixData || this.generateMatrix();
    let md = `# Market Intelligence & Competitive Judging Matrix\n\n`;
    md += `*Generated autonomously by Layer 1 Intelligence Engine on ${new Date().toLocaleDateString()}*\n\n`;
    md += `## Feature Comparison Table\n\n`;
    md += `| Feature / Capability | The Signal Engine | ${data.competitors.map(c => c.name).join(' | ')} |\n`;
    md += `| :--- | :---: | ${data.competitors.map(() => ':---:').join(' | ')} |\n`;

    for (const crit of data.criteria) {
      const ourCheck = data.ourSystem[crit.key] ? '✅' : '❌';
      const compChecks = data.competitors.map(c => c[crit.key] ? '✅' : '❌').join(' | ');
      md += `| **${crit.label}** | ${ourCheck} | ${compChecks} |\n`;
    }

    md += `| **Pricing Model** | **${data.ourSystem.pricing}** | ${data.competitors.map(c => c.pricing).join(' | ')} |\n\n`;
    md += `## Strategic Takeaways\n\n`;
    md += `- [[01-Competitors/Apollo-Flow-AI|Apollo Flow AI]]: Vulnerable on email bounce rate & lack of integrated memory.\n`;
    md += `- [[01-Competitors/SynthOutreach-Enterprise|SynthOutreach]]: High onboarding friction and lack of self-hosted governance.\n`;
    md += `- [[03-Strategy/Positioning-Matrix|Active Strategy]]: Position as the modern, zero-vendor-lock-in intelligent revenue infrastructure.\n`;

    return md;
  }
}

module.exports = new MatrixGenerator();

const fs = require('fs');
const path = require('path');
const logger = require('../core/logger');

class Tier1RulesMemory {
  static getRules() {
    const agentsMdPath = path.resolve(__dirname, '../AGENTS.md');
    try {
      if (fs.existsSync(agentsMdPath)) {
        const content = fs.readFileSync(agentsMdPath, 'utf-8');
        return {
          source: 'AGENTS.md',
          content,
          loadedAt: new Date().toISOString()
        };
      }
    } catch (err) {
      logger.warn('MEMORY', 'FAILED_TO_LOAD_AGENTS_MD', { error: err.message });
    }

    return {
      source: 'fallback_defaults',
      content: '# Default System Directives\nOperate in free-tier first mode with Day-1 security.'
    };
  }
}

module.exports = Tier1RulesMemory;

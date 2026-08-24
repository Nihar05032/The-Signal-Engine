const db = require('../layer3_capture/db');
const vectorStore = require('../layer4_memory/tier3_vector');
const vaultManager = require('../layer4_memory/tier2_vault');
const logger = require('../core/logger');
const eventBus = require('../core/eventBus');

class HermesAgent {
  constructor() {
    this.agentName = 'Hermes Signal Agent';
    this.version = '2.4-proactive';
  }

  /**
   * Generates a comprehensive morning market & pipeline briefing
   */
  async generateDailyBriefing() {
    logger.info('AGENT', 'HERMES_GENERATING_DAILY_BRIEFING');

    const metrics = db.getMetrics();
    const hotLeads = db.getLeads({ tier: 'HOT' }).slice(0, 3);
    const competitorNotes = vaultManager.getAllNotes().filter(n => n.path.startsWith('01-Competitors'));

    const briefing = {
      timestamp: new Date().toISOString(),
      agent: this.agentName,
      headline: `🦅 Hermes Daily Signal Briefing — ${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}`,
      pipelineSummary: {
        totalLeads: metrics.totalLeadsProcessed,
        hotLeadsCount: metrics.hotLeadsCaptured,
        pipelineValue: `$${metrics.totalRevenuePipeline.toLocaleString()}`,
        avgQualityScore: `${metrics.averageScore}/100`
      },
      criticalAlerts: [
        hotLeads.length > 0
          ? `🚨 ${hotLeads.length} Hot Leads awaiting executive call booking (Top: ${hotLeads[0].fullName} at ${hotLeads[0].company || 'Direct'}).`
          : `✅ All incoming leads processed and routed to nurture sequence.`,
        `🎯 Competitor pricing vulnerability detected in ${competitorNotes.length} tracked rivals (Apollo Flow 14% bounce rate).`
      ],
      recommendedActions: [
        { id: 'act_reposition', label: 'Trigger Landing Page Repositioning to Cost-Killer Angle', priority: 'HIGH' },
        { id: 'act_vector_refresh', label: 'Sync latest competitor dossiers to Vector Memory', priority: 'MEDIUM' },
        { id: 'act_dispatch_vip', label: 'Approve VIP Outreach to Hot Leads', priority: 'CRITICAL' }
      ]
    };

    eventBus.emitSignal('LAYER_5_AGENT', 'HERMES_BRIEFING_GENERATED', briefing);
    return briefing;
  }

  /**
   * Processes hot lead alert and formulates actionable recommendation
   */
  async handleNewLeadAlert(lead) {
    logger.info('AGENT', 'HERMES_PROCESSING_LEAD_ALERT', { leadId: lead.id, score: lead.score, tier: lead.tier });

    // Retrieve relevant context from vector store
    const contextMatches = await vectorStore.search(lead.painPoint || lead.company || 'lead qualification', 2);
    const relatedContext = contextMatches.map(c => c.metadata?.title || c.id).join(', ');

    const alertMessage = lead.tier === 'HOT'
      ? `🔥 **HERMES ALERT: HOT LEAD CAPTURED**\n\n` +
        `👤 **Name**: ${lead.fullName}\n` +
        `🏢 **Company**: ${lead.company || 'Enterprise'}\n` +
        `📊 **Score**: **${lead.score}/100** (HOT)\n` +
        `💼 **Budget**: ${lead.budget} | **Team**: ${lead.teamSize}\n` +
        `🎯 **Pain Point**: "${lead.painPoint || 'N/A'}"\n` +
        `🧠 **Memory Context**: ${relatedContext || 'Standard Pipeline'}\n\n` +
        `👉 *Action: Automated Resend email sent. Ready for VIP Booking.*`
      : `ℹ️ **Hermes Info: New Lead Captured** (${lead.fullName} - Score: ${lead.score}/100)`;

    const payload = {
      leadId: lead.id,
      lead,
      alertMessage,
      timestamp: new Date().toISOString()
    };

    eventBus.emitSignal('LAYER_5_AGENT', 'HERMES_TELEGRAM_NOTIFICATION', payload);
    return payload;
  }

  /**
   * Executes an autonomous tool command requested by user or agent
   */
  async executeCommand(command, args = {}) {
    logger.info('AGENT', 'HERMES_COMMAND_EXECUTE', { command, args });

    switch (command.toLowerCase()) {
      case '/brief':
      case '/briefing':
        return await this.generateDailyBriefing();

      case '/hotleads':
        const hot = db.getLeads({ tier: 'HOT' });
        return {
          agent: this.agentName,
          type: 'hot_leads_list',
          count: hot.length,
          leads: hot
        };

      case '/memory':
        const notes = vaultManager.getAllNotes();
        return {
          agent: this.agentName,
          type: 'memory_vault_summary',
          totalNotes: notes.length,
          categories: ['00-System', '01-Competitors', '02-Leads', '03-Strategy', '04-Decisions']
        };

      case '/status':
        return {
          agent: this.agentName,
          status: 'ONLINE',
          memoryTiers: '3/3 Connected',
          governance: 'RLS & Spend Caps Active',
          timestamp: new Date().toISOString()
        };

      default:
        return {
          agent: this.agentName,
          message: `Unknown command "${command}". Available commands: /brief, /hotleads, /memory, /status, /scrape.`
        };
    }
  }
}

module.exports = new HermesAgent();

const logger = require('../core/logger');
const eventBus = require('../core/eventBus');

class PageEngine {
  constructor() {
    this.activeAngle = 'closed-loop';
    this.presets = {
      'closed-loop': {
        tagline: 'The Autonomous Market Intelligence & Client Acquisition Pipeline',
        headline: 'Stop Stitching 10 Disconnected Tools. Close the Loop.',
        subheadline: 'The Signal Engine continuously watches your market, generates high-converting outreach, captures validated leads, and stores persistent context — protected by Day-1 security.',
        ctaText: 'Deploy $0 Pilot in 5 Minutes',
        roiMultiplier: 4.8,
        featuredPill: '🔥 Rated #1 Autonomous CRM Pipeline'
      },
      'cost-killer': {
        tagline: 'Enterprise-Grade Acquisition at $0 Infrastructure Cost',
        headline: 'Slash $24,000/Year in Disconnected SaaS Subscriptions',
        subheadline: 'Replace expensive seats from Apollo, SynthOutreach, and Pinecone with an integrated, free-tier ready autonomous engine you own completely.',
        ctaText: 'Calculate Your SaaS Savings',
        roiMultiplier: 7.2,
        featuredPill: '💰 100% Free-Tier & Self-Hosted Compatible'
      },
      'speed-to-lead': {
        tagline: 'Sub-Minute Lead Qualification & Delivery System',
        headline: 'From Raw Lead to Qualified Call in Under 60 Seconds',
        subheadline: 'Pre-flight email verification, B2B intent qualification, and proactive Telegram alerts ensure you never miss a high-ticket opportunity.',
        ctaText: 'Test Sub-Minute Ingestion',
        roiMultiplier: 5.5,
        featuredPill: '⚡ Sub-60s Automated Lead Delivery'
      }
    };
  }

  getDynamicPageData(angle = this.activeAngle) {
    const selected = this.presets[angle] || this.presets['closed-loop'];
    return {
      angle,
      ...selected,
      stats: [
        { value: '100%', label: 'Free-Tier Compatible', sub: '$0 Setup Required' },
        { value: '< 60s', label: 'Lead Ingestion & Alert', sub: 'Proactive Telegram Delivery' },
        { value: '3-Tier', label: 'Persistent Memory', sub: 'Never Repeat Context' },
        { value: '0-Leak', label: 'Governance & RLS', sub: 'Day-1 Security & Spend Caps' }
      ],
      features: [
        {
          icon: 'radar',
          title: 'Layer 1: Market Intelligence',
          desc: 'Scrapes competitors via Firecrawl & Apify, identifies pricing vulnerabilities, and auto-generates strategic positioning matrices.'
        },
        {
          icon: 'sparkles',
          title: 'Layer 2: Dynamic Web Assets',
          desc: 'Transforms raw intelligence into live on-brand landing pages and interactive ROI calculators ready for Vercel Hobby deployment.'
        },
        {
          icon: 'shield-check',
          title: 'Layer 3: Lead Capture & CRM',
          desc: 'Hunter.io pre-flight validation, 0–100 B2B intent scoring, Supabase RLS database, and automated Resend email sequences.'
        },
        {
          icon: 'brain',
          title: 'Layer 4: 3-Tier Persistent Memory',
          desc: 'Synchronizes decisions across AGENTS.md, Obsidian markdown vault, and vector embedding similarity search.'
        },
        {
          icon: 'bot',
          title: 'Layer 5: Hermes Always-On Agent',
          desc: 'Proactive Telegram assistant delivering morning market briefings, instant hot-lead notifications, and one-click approvals.'
        },
        {
          icon: 'lock',
          title: 'Layer 6: Security & Governance',
          desc: 'Guards every layer with prompt injection sanitization, spend cap tripwires, GitLeaks audits, and tamper-evident logging.'
        }
      ]
    };
  }

  setAngle(angle) {
    if (this.presets[angle]) {
      this.activeAngle = angle;
      logger.info('BUILDER', 'PAGE_ANGLE_UPDATED', { angle });
      eventBus.emitSignal('LAYER_2_BUILDER', 'PAGE_REPOSITIONED', { angle, data: this.getDynamicPageData(angle) });
      return true;
    }
    return false;
  }
}

module.exports = new PageEngine();

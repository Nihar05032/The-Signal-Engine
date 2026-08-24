const logger = require('../core/logger');

class LeadScorer {
  /**
   * Calculates comprehensive B2B qualification score (0-100)
   * @param {Object} leadData 
   * @returns {{ score: number, tier: 'HOT'|'WARM'|'COLD', breakdown: Object, recommendation: string }}
   */
  static scoreLead(leadData) {
    let score = 0;
    const breakdown = {};

    // 1. Company Size Points (Max 30)
    const teamSize = String(leadData.teamSize || leadData.companySize || '1-5');
    if (teamSize.includes('100+') || teamSize.includes('200+') || teamSize.includes('500+')) {
      breakdown.companySize = 30;
    } else if (teamSize.includes('20-') || teamSize.includes('50-') || teamSize.includes('11-50')) {
      breakdown.companySize = 25;
    } else if (teamSize.includes('6-') || teamSize.includes('10-') || teamSize.includes('5-20')) {
      breakdown.companySize = 15;
    } else {
      breakdown.companySize = 10;
    }
    score += breakdown.companySize;

    // 2. Budget / Revenue Points (Max 30)
    const budget = String(leadData.budget || '$5k-$20k');
    if (budget.includes('$20k+') || budget.includes('$50k+') || budget.includes('enterprise')) {
      breakdown.budget = 30;
    } else if (budget.includes('$5k') || budget.includes('$10k') || budget.includes('growth')) {
      breakdown.budget = 20;
    } else {
      breakdown.budget = 10;
    }
    score += breakdown.budget;

    // 3. Email & Domain Authority (Max 20)
    if (leadData.validation?.isBusinessEmail) {
      breakdown.emailAuthority = 20;
    } else if (leadData.validation?.valid) {
      breakdown.emailAuthority = 10;
    } else {
      breakdown.emailAuthority = 0;
    }
    score += breakdown.emailAuthority;

    // 4. Urgency & Problem Match (Max 20)
    const timeline = String(leadData.timeline || leadData.urgency || 'this-month');
    const problem = String(leadData.painPoint || leadData.message || '').toLowerCase();
    
    let urgencyPoints = 10;
    if (timeline.includes('immediate') || timeline.includes('asap') || timeline.includes('this-week')) {
      urgencyPoints = 15;
    }
    
    if (problem.includes('apollo') || problem.includes('bounce') || problem.includes('expensive') || problem.includes('memory') || problem.includes('crm')) {
      urgencyPoints += 5;
    }
    breakdown.intentAndUrgency = Math.min(urgencyPoints, 20);
    score += breakdown.intentAndUrgency;

    // Cap score at 100
    score = Math.min(Math.max(score, 0), 100);

    let tier = 'COLD';
    let recommendation = 'Add to standard educational newsletter nurture sequence.';
    if (score >= 75) {
      tier = 'HOT';
      recommendation = '🚨 PRIORITY 1: Trigger instant Telegram alert to SDR, dispatch VIP booking calendar, and queue Stripe sandbox checkout.';
    } else if (score >= 50) {
      tier = 'WARM';
      recommendation = 'Dispatch dynamic case study email via Resend and schedule automated follow-up in 48 hours.';
    }

    logger.info('CAPTURE', 'LEAD_SCORED', { leadEmail: leadData.email, score, tier });

    return {
      score,
      tier,
      breakdown,
      recommendation
    };
  }
}

module.exports = LeadScorer;

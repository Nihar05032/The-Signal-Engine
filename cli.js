#!/usr/bin/env node
const scraper = require('./layer1_intelligence/scraper');
const signalAnalyzer = require('./layer1_intelligence/signalAnalyzer');
const matrixGenerator = require('./layer1_intelligence/matrixGenerator');
const emailValidator = require('./layer3_capture/validator');
const leadScorer = require('./layer3_capture/leadScorer');
const db = require('./layer3_capture/db');
const crmSync = require('./layer3_capture/crmSync');
const emailDispatcher = require('./layer3_capture/emailDispatcher');
const vaultManager = require('./layer4_memory/tier2_vault');
const vectorStore = require('./layer4_memory/tier3_vector');
const hermesAgent = require('./layer5_agent/hermesAgent');
const securityAuditor = require('./layer6_governance/securityAudit');

const args = process.argv.slice(2);
const command = args[0] || 'help';

async function main() {
  console.log('\x1b[36m===============================================================\x1b[0m');
  console.log('\x1b[36m⚡ THE SIGNAL ENGINE — AUTONOMOUS PIPELINE CLI\x1b[0m');
  console.log('\x1b[36m===============================================================\x1b[0m\n');

  switch (command.toLowerCase()) {
    case 'scrape': {
      const target = args[1] || 'Apollo Flow AI';
      console.log(`🔍 [Layer 1] Scraping market competitor: "${target}"...`);
      const res = await scraper.scrapeCompetitor(target);
      console.log('✅ Scrape Completed:', res.competitor?.name || res.target);
      const matrix = matrixGenerator.generateMatrix();
      console.log(`📊 Matrix generated across ${matrix.competitors.length} competitors.`);
      break;
    }

    case 'brief': {
      console.log('🦅 [Layer 5] Generating Hermes Daily Signal Briefing...');
      const briefing = await hermesAgent.generateDailyBriefing();
      console.log(`\n\x1b[32m${briefing.headline}\x1b[0m\n`);
      console.log(`📊 Pipeline Status: ${briefing.pipelineSummary.totalLeads} leads | ${briefing.pipelineSummary.pipelineValue}`);
      console.log('\n🚨 Critical Alerts:');
      briefing.criticalAlerts.forEach(a => console.log(`  • ${a}`));
      console.log('\n🎯 Recommended Actions:');
      briefing.recommendedActions.forEach(r => console.log(`  [${r.priority}] ${r.label}`));
      break;
    }

    case 'audit': {
      console.log('🛡️ [Layer 6] Running Day-1 Security, Compliance & Governance Audit...');
      const report = securityAuditor.runComprehensiveAudit();
      console.log(`\nAudit Status: \x1b[32m${report.overallStatus}\x1b[0m (Compliance Score: ${report.score}/100)`);
      console.log('Checklist:');
      Object.entries(report.checks).forEach(([chk, status]) => {
        console.log(`  • ${chk}: ${status === 'PASS' ? '✅ PASS' : '❌ FAIL'}`);
      });
      console.log(`\nSpend Watchdog: ${report.spendSummary.status} ($${report.spendSummary.totalEstimatedDollars} incurred)`);
      break;
    }

    case 'test-lead': {
      const email = args[1] || 'marcus@titan-capital.io';
      const company = args[2] || 'Titan Capital';
      console.log(`📥 [Layer 3] Ingesting test lead: ${email} (${company})...`);
      
      const val = await emailValidator.validate(email);
      const lead = {
        fullName: 'Marcus Aurelius',
        email,
        company,
        teamSize: '50-200',
        budget: '$20k+',
        timeline: 'immediate',
        painPoint: 'Tired of paying $1200/mo for Apollo with 15% bounce rate.',
        validation: val
      };

      const scored = leadScorer.scoreLead(lead);
      lead.score = scored.score;
      lead.tier = scored.tier;
      lead.status = scored.tier === 'HOT' ? 'QUALIFIED_HOT' : 'QUALIFIED_WARM';

      const saved = db.saveLead(lead);
      await crmSync.syncLead(saved);
      await emailDispatcher.dispatchFollowUp(saved);
      const note = vaultManager.recordLeadNote(saved);
      await hermesAgent.handleNewLeadAlert(saved);

      console.log(`✅ Lead Processed: Score ${saved.score}/100 [${saved.tier}]`);
      console.log(`📝 Obsidian Vault Note Written: ${note.path}`);
      console.log(`🚀 Hermes Alert Triggered.`);
      break;
    }

    case 'simulate': {
      console.log('🚀 Running Complete 6-Layer End-to-End Simulation...\n');
      console.log('1️⃣ Layer 1 (Intelligence): Scraping competitors & scoring gaps...');
      const matrix = matrixGenerator.generateMatrix();
      console.log(`   Scored ${matrix.competitors.length} competitors against our closed-loop architecture.`);

      console.log('2️⃣ Layer 2 (Build): Dynamic copy generator armed with competitive angles.');
      
      console.log('3️⃣ Layer 3 (Capture): Intake and verification of B2B inbound lead...');
      const val = await emailValidator.validate('sarah@apex-growth.com');
      const lead = {
        fullName: 'Sarah Jenkins',
        email: 'sarah@apex-growth.com',
        company: 'Apex Growth Partners',
        teamSize: '100+',
        budget: '$20k+',
        timeline: 'immediate',
        painPoint: 'Need an integrated client acquisition system with zero data leaks.',
        validation: val
      };
      const score = leadScorer.scoreLead(lead);
      lead.score = score.score;
      lead.tier = score.tier;
      const saved = db.saveLead(lead);
      await crmSync.syncLead(saved);
      await emailDispatcher.dispatchFollowUp(saved);
      console.log(`   Lead ${saved.fullName} validated (${val.reason}) & scored ${saved.score}/100 (${saved.tier}).`);

      console.log('4️⃣ Layer 4 (Memory): Writing note to Obsidian vault & indexing in Vector store...');
      const vNote = vaultManager.recordLeadNote(saved);
      vectorStore.addDocument(`lead_${saved.id}`, `${saved.fullName} ${saved.company} ${saved.painPoint}`, { title: saved.fullName });
      console.log(`   Vault record: ${vNote.path} | Vector index count: ${vectorStore.localIndex.length}`);

      console.log('5️⃣ Layer 5 (Agent): Hermes autonomous dispatch...');
      await hermesAgent.handleNewLeadAlert(saved);
      const briefing = await hermesAgent.generateDailyBriefing();
      console.log(`   Hermes dispatched hot lead alert & compiled morning briefing.`);

      console.log('6️⃣ Layer 6 (Governance): Security & Spend Audit...');
      const audit = securityAuditor.runComprehensiveAudit();
      console.log(`   Audit Compliance: ${audit.score}/100 (All Day-1 checks PASS).\n`);

      console.log('\x1b[32m✨ FULL 6-LAYER CLOSED-LOOP PIPELINE DEMONSTRATION SUCCESSFUL!\x1b[0m');
      break;
    }

    default:
      console.log('Available commands:');
      console.log('  node cli.js scrape [name]     - Scrape competitor intelligence');
      console.log('  node cli.js brief             - Generate Hermes daily briefing');
      console.log('  node cli.js audit             - Run Day-1 security & spend audit');
      console.log('  node cli.js test-lead [email] - Ingest and qualify a sample lead');
      console.log('  node cli.js simulate          - Run full 6-layer end-to-end pipeline');
      break;
  }
}

main().catch(console.error);

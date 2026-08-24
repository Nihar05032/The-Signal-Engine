#!/usr/bin/env node
/**
 * Model Context Protocol (MCP) Server for The Signal Engine
 * Allows Cursor, Claude Desktop, Antigravity, and Obsidian MCP plugins
 * to execute Signal Engine tools natively via JSON-RPC 2.0.
 */

const readline = require('readline');
const scraper = require('./layer1_intelligence/scraper');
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
const logger = require('./core/logger');

const TOOLS = [
  {
    name: 'signal_scrape_competitor',
    description: 'Scrapes competitor pricing, feature coverage, and market vulnerabilities via Layer 1 Intelligence.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'Name or URL of the competitor (e.g. Apollo Flow AI, SynthOutreach)' }
      },
      required: ['target']
    }
  },
  {
    name: 'signal_qualify_lead',
    description: 'Ingests, verifies email deliverability, and calculates 0-100 B2B intent score for a prospect.',
    inputSchema: {
      type: 'object',
      properties: {
        fullName: { type: 'string', description: 'Prospect full name' },
        email: { type: 'string', description: 'Work email address' },
        company: { type: 'string', description: 'Company name' },
        teamSize: { type: 'string', description: 'Team size (e.g. 1-5, 11-50, 50-200, 200+)' },
        budget: { type: 'string', description: 'Monthly budget (e.g. <$5k, $5k-$20k, $20k+)' },
        painPoint: { type: 'string', description: 'Identified problem or objection' }
      },
      required: ['fullName', 'email']
    }
  },
  {
    name: 'signal_search_memory',
    description: 'Performs semantic vector similarity search across Obsidian markdown dossiers and architecture notes.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Natural language search query' },
        topK: { type: 'number', description: 'Number of results to return (default 3)' }
      },
      required: ['query']
    }
  },
  {
    name: 'signal_hermes_briefing',
    description: 'Generates proactive Hermes market intelligence briefing with hot leads and strategic actions.',
    inputSchema: {
      type: 'object',
      properties: {}
    }
  },
  {
    name: 'signal_security_audit',
    description: 'Runs Day-1 compliance, GitLeaks secrets scan, and spend cap tripwire audit.',
    inputSchema: {
      type: 'object',
      properties: {}
    }
  }
];

async function handleToolCall(name, args) {
  switch (name) {
    case 'signal_scrape_competitor': {
      const res = await scraper.scrapeCompetitor(args.target || 'Apollo Flow AI');
      const matrix = matrixGenerator.generateMatrix();
      return { scrape: res, matrixSummary: matrix.summary };
    }

    case 'signal_qualify_lead': {
      const val = await emailValidator.validate(args.email);
      const lead = {
        fullName: args.fullName,
        email: args.email,
        company: args.company || 'Enterprise',
        teamSize: args.teamSize || '11-50',
        budget: args.budget || '$5k-$20k',
        timeline: args.timeline || 'immediate',
        painPoint: args.painPoint || '',
        validation: val
      };
      const scoreResult = leadScorer.scoreLead(lead);
      lead.score = scoreResult.score;
      lead.tier = scoreResult.tier;
      lead.status = lead.tier === 'HOT' ? 'QUALIFIED_HOT' : 'QUALIFIED_WARM';

      const saved = db.saveLead(lead);
      await crmSync.syncLead(saved);
      await emailDispatcher.dispatchFollowUp(saved);
      const note = vaultManager.recordLeadNote(saved);
      await hermesAgent.handleNewLeadAlert(saved);

      return { lead: saved, vaultNote: note.path, validation: val };
    }

    case 'signal_search_memory': {
      const results = await vectorStore.search(args.query || '', args.topK || 3);
      return { query: args.query, matches: results };
    }

    case 'signal_hermes_briefing': {
      return await hermesAgent.generateDailyBriefing();
    }

    case 'signal_security_audit': {
      return securityAuditor.runComprehensiveAudit();
    }

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

// --------------------------------------------------------------------------
// JSON-RPC 2.0 MCP Protocol Handler
// --------------------------------------------------------------------------
function processMessage(message) {
  try {
    const { id, method, params } = message;

    if (method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          serverInfo: {
            name: 'the-signal-engine',
            version: '1.0.0'
          },
          capabilities: {
            tools: {}
          }
        }
      };
    }

    if (method === 'tools/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: { tools: TOOLS }
      };
    }

    if (method === 'tools/call') {
      return handleToolCall(params.name, params.arguments || {})
        .then(toolResult => ({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(toolResult, null, 2)
              }
            ]
          }
        }))
        .catch(err => ({
          jsonrpc: '2.0',
          id,
          error: { code: -32603, message: err.message }
        }));
    }

    if (method === 'ping') {
      return { jsonrpc: '2.0', id, result: {} };
    }

    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method '${method}' not found` }
    };
  } catch (err) {
    return {
      jsonrpc: '2.0',
      id: message?.id,
      error: { code: -32700, message: `Parse error: ${err.message}` }
    };
  }
}

// --------------------------------------------------------------------------
// CLI & Test Runner
// --------------------------------------------------------------------------
if (process.argv.includes('--test')) {
  console.log('🧪 Testing Signal Engine MCP Server Tools...');
  (async () => {
    const listRes = processMessage({ id: 1, method: 'tools/list' });
    console.log(`✓ Tools registered: ${listRes.result.tools.length}`);

    const callRes = await processMessage({
      id: 2,
      method: 'tools/call',
      params: { name: 'signal_hermes_briefing', arguments: {} }
    });
    console.log('✓ Tool call executed successfully:');
    console.log(callRes.result.content[0].text.substring(0, 150) + '...');
    console.log('✨ MCP Server Ready for Claude Desktop, Cursor & Antigravity.');
  })();
} else {
  // Readline interface for standard input/output MCP communication
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false
  });

  rl.on('line', async (line) => {
    if (!line.trim()) return;
    try {
      const msg = JSON.parse(line);
      const response = await processMessage(msg);
      process.stdout.write(JSON.stringify(response) + '\n');
    } catch (err) {
      process.stdout.write(JSON.stringify({ jsonrpc: '2.0', error: { code: -32700, message: err.message } }) + '\n');
    }
  });
}

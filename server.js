const express = require('express');
const cors = require('cors');
const path = require('path');
const config = require('./core/config');
const logger = require('./core/logger');
const eventBus = require('./core/eventBus');
const inputSanitizer = require('./core/sanitizer');

// Layer modules
const scraper = require('./layer1_intelligence/scraper');
const signalAnalyzer = require('./layer1_intelligence/signalAnalyzer');
const matrixGenerator = require('./layer1_intelligence/matrixGenerator');
const pageEngine = require('./layer2_builder/pageEngine');
const vercelDeployManager = require('./layer2_builder/vercelConfig');
const emailValidator = require('./layer3_capture/validator');
const leadScorer = require('./layer3_capture/leadScorer');
const db = require('./layer3_capture/db');
const crmSync = require('./layer3_capture/crmSync');
const emailDispatcher = require('./layer3_capture/emailDispatcher');
const stripeSandbox = require('./layer3_capture/stripeSandbox');
const tier1Rules = require('./layer4_memory/tier1_rules');
const vaultManager = require('./layer4_memory/tier2_vault');
const vectorStore = require('./layer4_memory/tier3_vector');
const hermesAgent = require('./layer5_agent/hermesAgent');
const telegramGateway = require('./layer5_agent/telegramGateway');
const scheduler = require('./layer5_agent/scheduler');
const securityAuditor = require('./layer6_governance/securityAudit');
const spendWatchdog = require('./layer6_governance/spendWatchdog');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// --------------------------------------------------------------------------
// Real-Time Event Stream (SSE)
// --------------------------------------------------------------------------
app.get('/api/events/stream', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive'
  });
  res.write(`data: ${JSON.stringify({ type: 'CONNECTED', message: 'SSE Stream Connected to Signal Engine' })}\n\n`);
  eventBus.registerSSEClient(res);
});

app.get('/api/events/history', (req, res) => {
  res.json({ events: eventBus.getHistory() });
});

// --------------------------------------------------------------------------
// System Diagnostics & Overall Pipeline Status
// --------------------------------------------------------------------------
app.get('/api/status', (req, res) => {
  const metrics = db.getMetrics();
  const spend = spendWatchdog.getSpendSummary();
  const notes = vaultManager.getAllNotes();

  res.json({
    status: 'ONLINE',
    app: config.appName,
    version: '1.0.0',
    freeTierActive: true,
    layers: {
      layer1_intelligence: { status: 'ACTIVE', competitorsTracked: 3, lastScrape: new Date().toISOString() },
      layer2_builder: { status: 'ACTIVE', activeAngle: pageEngine.activeAngle, readyForVercel: true },
      layer3_capture: { status: 'ACTIVE', leadsTotal: metrics.totalLeadsProcessed, hotLeads: metrics.hotLeadsCaptured },
      layer4_memory: { status: 'ACTIVE', tier1Rules: true, vaultNotes: notes.length, vectorStore: 'ONLINE' },
      layer5_agent: { status: 'ACTIVE', name: hermesAgent.agentName, schedulerRunning: scheduler.isRunning },
      layer6_governance: { status: 'ACTIVE', spendSafeguards: spend.safeguardActive, rlsEnabled: true }
    },
    metrics,
    spend
  });
});

// --------------------------------------------------------------------------
// Layer 1: Market Intelligence Endpoints
// --------------------------------------------------------------------------
app.get('/api/intelligence/competitors', (req, res) => {
  const competitors = require('./layer1_intelligence/mockCompetitors.json');
  res.json({ competitors });
});

app.post('/api/intelligence/scrape', async (req, res) => {
  const target = req.body.target || 'Apollo Flow AI';
  try {
    const scrapeResult = await scraper.scrapeCompetitor(target);
    const analysis = signalAnalyzer.analyzeSignals();
    const matrix = matrixGenerator.generateMatrix();
    
    // Save updated note to Obsidian vault
    const vaultNote = matrixGenerator.generateMarkdownVaultNote(matrix);
    vaultManager.writeNote('03-Strategy', 'Positioning-Matrix', vaultNote, {
      title: 'Active Market Positioning Matrix',
      type: 'strategy',
      tags: ['strategy', 'intelligence', 'competitor-matrix']
    });

    res.json({ success: true, scrapeResult, analysis, matrix });
  } catch (err) {
    logger.error('INTELLIGENCE', 'SCRAPE_ENDPOINT_ERROR', { error: err.message });
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/intelligence/matrix', (req, res) => {
  const matrix = matrixGenerator.generateMatrix();
  res.json({ matrix });
});

// --------------------------------------------------------------------------
// Layer 2: Dynamic Builder Endpoints
// --------------------------------------------------------------------------
app.get('/api/builder/page-data', (req, res) => {
  const angle = req.query.angle || pageEngine.activeAngle;
  const pageData = pageEngine.getDynamicPageData(angle);
  res.json({ pageData });
});

app.post('/api/builder/set-angle', (req, res) => {
  const { angle } = req.body;
  const success = pageEngine.setAngle(angle);
  res.json({ success, activeAngle: pageEngine.activeAngle, pageData: pageEngine.getDynamicPageData() });
});

app.get('/api/builder/build-health', (req, res) => {
  const health = vercelDeployManager.checkBuildHealth();
  res.json(health);
});

// --------------------------------------------------------------------------
// Layer 3: Lead Capture & CRM Endpoints
// --------------------------------------------------------------------------
app.post('/api/capture/lead', async (req, res) => {
  try {
    const rawPayload = req.body;
    logger.info('CAPTURE', 'INCOMING_LEAD_SUBMISSION', { email: rawPayload.email, company: rawPayload.company });

    // Step 1: Layer 6 Sanitization Check
    const sanitizedInspection = inputSanitizer.sanitizePayload(rawPayload);
    const cleanLead = sanitizedInspection.data;

    // Step 2: Layer 3 Email Pre-flight Verification
    const validation = await emailValidator.validate(cleanLead.email);
    cleanLead.validation = validation;

    // Step 3: Layer 3 Intent & B2B Lead Scoring (0-100)
    const scoreResult = leadScorer.scoreLead(cleanLead);
    cleanLead.score = scoreResult.score;
    cleanLead.tier = scoreResult.tier;
    cleanLead.status = cleanLead.tier === 'HOT' ? 'QUALIFIED_HOT' : cleanLead.tier === 'WARM' ? 'QUALIFIED_WARM' : 'NURTURE';
    cleanLead.scoreBreakdown = scoreResult.breakdown;
    cleanLead.recommendation = scoreResult.recommendation;

    // Step 4: Persist in Local / Supabase DB
    const savedRecord = db.saveLead(cleanLead);

    // Step 5: CRM Sync (Airtable / Beehiiv)
    const crmResult = await crmSync.syncLead(savedRecord);
    savedRecord.crmSynced = crmResult.synced;

    // Step 6: Automated Resend Follow-up Email
    const emailResult = await emailDispatcher.dispatchFollowUp(savedRecord);
    savedRecord.emailDispatched = Boolean(emailResult.id);

    // Step 7: Layer 4 Memory Synchronization (Obsidian Vault Note + Vector Indexing)
    const vaultNote = vaultManager.recordLeadNote(savedRecord);
    vectorStore.addDocument(
      `lead_${savedRecord.id}`,
      `${savedRecord.fullName} ${savedRecord.company} ${savedRecord.email} ${savedRecord.painPoint} ${savedRecord.tier} lead`,
      { title: `Lead: ${savedRecord.fullName}`, tier: savedRecord.tier, score: savedRecord.score }
    );

    // Step 8: Layer 5 Hermes Proactive Agent Alert
    await hermesAgent.handleNewLeadAlert(savedRecord);
    if (savedRecord.tier === 'HOT') {
      eventBus.emitSignal('LAYER_3_CAPTURE', 'LEAD_CAPTURED_HOT', savedRecord);
    }

    res.json({
      success: true,
      lead: savedRecord,
      validation,
      scoreResult,
      vaultNotePath: vaultNote.path,
      sanitized: sanitizedInspection.flagged
    });
  } catch (err) {
    logger.error('CAPTURE', 'LEAD_INTAKE_ERROR', { error: err.message });
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/capture/leads', (req, res) => {
  const filter = {};
  if (req.query.tier) filter.tier = req.query.tier;
  if (req.query.status) filter.status = req.query.status;
  const leads = db.getLeads(filter);
  const metrics = db.getMetrics();
  res.json({ leads, metrics });
});

app.post('/api/capture/checkout-demo', (req, res) => {
  const { leadId, planTier } = req.body;
  const lead = db.getLeadById(leadId) || { id: 'lead_guest', fullName: 'Pilot Tester', email: 'tester@enterprise.io' };
  const session = stripeSandbox.createDemoCheckout(lead, planTier);
  res.json(session);
});

app.post('/api/capture/webhook-simulate', (req, res) => {
  const { sessionId, leadId } = req.body;
  const webhookResult = stripeSandbox.simulateWebhookSuccess(sessionId, leadId);
  res.json({ success: true, webhookResult });
});

// --------------------------------------------------------------------------
// Layer 4: Memory System Endpoints
// --------------------------------------------------------------------------
app.get('/api/memory/notes', (req, res) => {
  const notes = vaultManager.getAllNotes();
  const rules = tier1Rules.getRules();
  res.json({ notes, rulesCount: 1, vaultCount: notes.length });
});

app.get('/api/memory/note', (req, res) => {
  const notePath = req.query.path;
  const note = vaultManager.getNote(notePath);
  if (!note) return res.status(404).json({ error: 'Note not found' });
  res.json({ note });
});

app.post('/api/memory/search', async (req, res) => {
  const query = req.body.query || '';
  const results = await vectorStore.search(query, 5);
  res.json({ query, results });
});

// --------------------------------------------------------------------------
// Layer 5: Hermes Agent, LLM & n8n Endpoints
// --------------------------------------------------------------------------
const localLLM = require('./layer5_agent/llmConnector');
const n8nBridge = require('./layer5_agent/n8nBridge');

app.get('/api/agent/llm-status', async (req, res) => {
  const status = await localLLM.checkOllamaStatus();
  res.json({ status, configuredModel: config.ollamaModel, baseUrl: config.ollamaBaseUrl });
});

app.get('/api/agent/messages', (req, res) => {
  res.json({ messages: telegramGateway.getRecentMessages() });
});

app.post('/api/agent/message', async (req, res) => {
  const { message, sender } = req.body;
  if (!message) return res.status(400).json({ error: 'Missing message' });
  const reply = await telegramGateway.handleUserMessage(message, sender || 'User');
  res.json({ reply, messages: telegramGateway.getRecentMessages() });
});

app.post('/api/agent/command', async (req, res) => {
  const { command, args } = req.body;
  const result = await hermesAgent.executeCommand(command, args);
  res.json(result);
});

app.post('/api/n8n/webhook', (req, res) => {
  const result = n8nBridge.handleIncomingFromN8n(req.body);
  res.json(result);
});

app.post('/api/n8n/trigger', async (req, res) => {
  const { eventType, payload } = req.body;
  const result = await n8nBridge.triggerN8nWorkflow(eventType || 'MANUAL_TEST_EVENT', payload || { test: true });
  res.json(result);
});

// --------------------------------------------------------------------------
// Layer 6: Governance & Security Endpoints
// --------------------------------------------------------------------------
app.get('/api/governance/audit', (req, res) => {
  const auditResult = securityAuditor.runComprehensiveAudit();
  res.json(auditResult);
});

app.get('/api/governance/spend', (req, res) => {
  res.json(spendWatchdog.getSpendSummary());
});

app.get('/api/governance/logs', (req, res) => {
  res.json({ logs: logger.getRecentLogs(50) });
});

app.post('/api/governance/test-sanitize', (req, res) => {
  const { text } = req.body;
  const result = inputSanitizer.inspect(text || '');
  res.json(result);
});

// --------------------------------------------------------------------------
// Start Server
// --------------------------------------------------------------------------
if (process.env.NODE_ENV !== 'test') {
  const server = app.listen(config.port, () => {
    logger.info('SYSTEM', 'SIGNAL_ENGINE_ONLINE', {
      port: config.port,
      url: `http://localhost:${config.port}`,
      environment: config.env,
      freeTierReady: true
    });
    // Start proactive scheduler
    scheduler.start(300000);
  });
}

module.exports = app;

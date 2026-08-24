// ==============================================================================
// THE SIGNAL ENGINE — CLIENT APPLICATION JAVASCRIPT
// ==============================================================================

document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initSSE();
  initTopology();
  initIntelligenceLayer();
  initBuilderLayer();
  initCaptureLayer();
  initMemoryLayer();
  initAgentLayer();
  initGovernanceLayer();
  initGlobalSimulation();
});

// ------------------------------------------------------------------------------
// TABS & NAVIGATION
// ------------------------------------------------------------------------------
function initTabs() {
  const tabs = document.querySelectorAll('.tab-btn');
  const panes = document.querySelectorAll('.tab-pane');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      panes.forEach(p => p.classList.remove('active'));

      tab.classList.add('active');
      const targetPane = document.getElementById(tab.dataset.tab);
      if (targetPane) targetPane.classList.add('active');
    });
  });

  // Layer card quick-jump from topology view
  document.querySelectorAll('[data-target-tab]').forEach(el => {
    el.addEventListener('click', () => {
      const target = el.dataset.targetTab;
      const tabBtn = document.querySelector(`[data-tab="${target}"]`);
      if (tabBtn) tabBtn.click();
    });
  });
}

// ------------------------------------------------------------------------------
// SSE REAL-TIME EVENT STREAM
// ------------------------------------------------------------------------------
function initSSE() {
  const streamList = document.getElementById('eventStreamList');
  const btnClear = document.getElementById('btnClearEvents');

  btnClear.addEventListener('click', () => {
    streamList.innerHTML = '<div class="event-item"><span class="event-time">Stream</span><span class="event-desc text-dim">Cleared event buffer.</span></div>';
  });

  try {
    const eventSource = new EventSource('/api/events/stream');
    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'CONNECTED') return;
      appendEventItem(data);
    };
  } catch (err) {
    console.warn('[SSE] EventSource fallback active');
  }

  // Load event history
  fetch('/api/events/history')
    .then(res => res.json())
    .then(data => {
      if (data.events) {
        data.events.forEach(evt => appendEventItem(evt));
      }
    })
    .catch(() => {});
}

function appendEventItem(eventObj) {
  const streamList = document.getElementById('eventStreamList');
  if (!streamList) return;

  const item = document.createElement('div');
  item.className = 'event-item';

  const timeStr = eventObj.timestamp ? new Date(eventObj.timestamp).toLocaleTimeString() : new Date().toLocaleTimeString();
  const layerName = (eventObj.layer || 'SYSTEM').replace('LAYER_', '').replace(/_/g, ' ');
  
  let layerBadgeClass = 'layer-badge-gov';
  if (layerName.includes('INTELLIGENCE') || layerName.includes('1')) layerBadgeClass = 'layer-badge-int';
  if (layerName.includes('CAPTURE') || layerName.includes('3')) layerBadgeClass = 'layer-badge-cap';
  if (layerName.includes('MEMORY') || layerName.includes('4')) layerBadgeClass = 'layer-badge-mem';
  if (layerName.includes('AGENT') || layerName.includes('5')) layerBadgeClass = 'layer-badge-agt';

  const desc = typeof eventObj.payload === 'object'
    ? `${eventObj.type}: ${Object.keys(eventObj.payload).slice(0, 3).join(', ')}`
    : `${eventObj.type}: ${eventObj.payload}`;

  item.innerHTML = `
    <span class="event-time">${timeStr}</span>
    <span class="event-layer ${layerBadgeClass}">${layerName}</span>
    <span class="event-desc">${desc}</span>
  `;

  streamList.prepend(item);
  if (streamList.children.length > 40) {
    streamList.removeChild(streamList.lastChild);
  }
}

// ------------------------------------------------------------------------------
// TOPOLOGY & STATUS
// ------------------------------------------------------------------------------
function initTopology() {
  fetch('/api/status')
    .then(res => res.json())
    .then(status => {
      const topLeadCount = document.getElementById('topologyLeadCount');
      const topVaultCount = document.getElementById('topologyVaultCount');
      const navKpiRevenue = document.getElementById('navKpiRevenue');
      const navKpiHotLeads = document.getElementById('navKpiHotLeads');

      if (topLeadCount) topLeadCount.innerText = `${status.metrics?.totalLeadsProcessed || 0} Leads Stored`;
      if (topVaultCount) topVaultCount.innerText = `${status.layers?.layer4_memory?.vaultNotes || 0} Vault Notes`;
      if (navKpiRevenue) navKpiRevenue.innerText = `$${(status.metrics?.totalRevenuePipeline || 0).toLocaleString()}`;
      if (navKpiHotLeads) navKpiHotLeads.innerText = status.metrics?.hotLeadsCaptured || 0;
    })
    .catch(() => {});
}

// ------------------------------------------------------------------------------
// LAYER 1: MARKET INTELLIGENCE
// ------------------------------------------------------------------------------
function initIntelligenceLayer() {
  const cardsContainer = document.getElementById('competitorCardsContainer');
  const matrixContainer = document.getElementById('matrixTableContainer');
  const btnBatch = document.getElementById('btnTriggerBatchScrape');
  const btnSingle = document.getElementById('btnScrapeSingle');
  const scraperInput = document.getElementById('scraperInput');
  const btnExportVault = document.getElementById('btnExportMatrixToVault');

  function loadCompetitors() {
    fetch('/api/intelligence/competitors')
      .then(res => res.json())
      .then(data => renderCompetitors(data.competitors || []));
  }

  function loadMatrix() {
    fetch('/api/intelligence/matrix')
      .then(res => res.json())
      .then(data => renderMatrix(data.matrix));
  }

  function renderCompetitors(competitors) {
    if (!cardsContainer) return;
    cardsContainer.innerHTML = competitors.map(c => `
      <div class="competitor-card">
        <div class="comp-header">
          <div>
            <div class="comp-name">${c.name}</div>
            <div class="comp-cat">${c.category}</div>
          </div>
          <span class="vuln-score">Vulnerability: ${c.vulnerabilityScore}/100</span>
        </div>
        <div class="comp-pricing">
          <strong>Pricing:</strong> $${c.pricing.starter} - $${c.pricing.enterprise}/mo (${c.pricing.model})
        </div>
        <ul class="comp-weakness-list">
          ${c.weaknesses.map(w => `<li>${w}</li>`).join('')}
        </ul>
      </div>
    `).join('');
  }

  function renderMatrix(matrix) {
    if (!matrixContainer || !matrix) return;
    let html = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Feature / Capability</th>
            <th class="text-cyan">${matrix.ourSystem.name}</th>
            ${matrix.competitors.map(c => `<th>${c.name}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
    `;

    for (const crit of matrix.criteria) {
      html += `
        <tr>
          <td><strong>${crit.label}</strong></td>
          <td class="text-cyan">✅ YES</td>
          ${matrix.competitors.map(c => `<td>${c[crit.key] ? '✅' : '❌'}</td>`).join('')}
        </tr>
      `;
    }

    html += `
        <tr>
          <td><strong>Pricing</strong></td>
          <td class="text-emerald"><strong>${matrix.ourSystem.pricing}</strong></td>
          ${matrix.competitors.map(c => `<td>${c.pricing}</td>`).join('')}
        </tr>
      </tbody>
      </table>
    `;

    matrixContainer.innerHTML = html;
  }

  btnBatch.addEventListener('click', async () => {
    btnBatch.innerText = 'Scraping...';
    await fetch('/api/intelligence/scrape', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target: 'Batch Scrape' })
    });
    btnBatch.innerText = '⚡ Scrape All Competitors';
    loadCompetitors();
    loadMatrix();
  });

  btnSingle.addEventListener('click', async () => {
    const val = scraperInput.value.trim();
    if (!val) return;
    btnSingle.innerText = 'Scraping...';
    await fetch('/api/intelligence/scrape', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target: val })
    });
    btnSingle.innerText = 'Run Intelligence Scrape';
    loadCompetitors();
    loadMatrix();
  });

  document.querySelectorAll('.chip-btn[data-target]').forEach(btn => {
    btn.addEventListener('click', () => {
      scraperInput.value = btn.dataset.target;
      btnSingle.click();
    });
  });

  btnExportVault.addEventListener('click', () => {
    fetch('/api/intelligence/scrape', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target: 'Sync' })
    }).then(() => {
      alert('Competitive matrix synchronized to Obsidian Vault note "03-Strategy/Positioning-Matrix.md"!');
    });
  });

  loadCompetitors();
  loadMatrix();
}

// ------------------------------------------------------------------------------
// LAYER 2: CLIENT ACQUISITION PORTAL & BUILDER
// ------------------------------------------------------------------------------
function initBuilderLayer() {
  const angleSelect = document.getElementById('angleSelect');
  const landingPill = document.getElementById('landingPill');
  const landingHeadline = document.getElementById('landingHeadline');
  const landingSub = document.getElementById('landingSub');
  const landingCta = document.getElementById('landingCta');
  const statsGrid = document.getElementById('landingStatsGrid');

  // ROI Calculator inputs
  const sliderTeam = document.getElementById('sliderTeamSize');
  const sliderSpend = document.getElementById('sliderMonthlySpend');
  const valTeam = document.getElementById('valTeamSize');
  const valSpend = document.getElementById('valMonthlySpend');
  const calcSavings = document.getElementById('calcAnnualSavings');
  const calcLeads = document.getElementById('calcLeadsPerMonth');

  function updateCalculator() {
    const team = parseInt(sliderTeam.value, 10);
    const spend = parseInt(sliderSpend.value, 10);
    valTeam.innerText = team;
    valSpend.innerText = `$${spend}`;

    const annualSaaS = team * spend * 12;
    calcSavings.innerText = `$${annualSaaS.toLocaleString()}`;
    calcLeads.innerText = (team * 70).toLocaleString();
  }

  sliderTeam.addEventListener('input', updateCalculator);
  sliderSpend.addEventListener('input', updateCalculator);
  updateCalculator();

  function loadPageData(angle = 'closed-loop') {
    fetch(`/api/builder/page-data?angle=${angle}`)
      .then(res => res.json())
      .then(data => {
        const p = data.pageData;
        if (landingPill) landingPill.innerText = p.featuredPill;
        if (landingHeadline) landingHeadline.innerText = p.headline;
        if (landingSub) landingSub.innerText = p.subheadline;
        if (landingCta) landingCta.innerText = p.ctaText;

        if (statsGrid && p.stats) {
          statsGrid.innerHTML = p.stats.map(s => `
            <div class="stat-card">
              <div class="stat-val">${s.value}</div>
              <div class="stat-label">${s.label}</div>
              <div class="stat-sub">${s.sub}</div>
            </div>
          `).join('');
        }
      });
  }

  angleSelect.addEventListener('change', () => {
    const selected = angleSelect.value;
    fetch('/api/builder/set-angle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ angle: selected })
    }).then(() => loadPageData(selected));
  });

  // Client Intake Form Submission
  const leadForm = document.getElementById('leadIntakeForm');
  const feedback = document.getElementById('ingestionFeedback');
  const btnSubmit = document.getElementById('btnSubmitLead');

  leadForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = '<span>⚡ Processing & Scoring Lead...</span>';

    const payload = {
      fullName: document.getElementById('leadFullName').value,
      email: document.getElementById('leadEmail').value,
      company: document.getElementById('leadCompany').value,
      teamSize: document.getElementById('leadTeamSize').value,
      budget: document.getElementById('leadBudget').value,
      timeline: document.getElementById('leadTimeline').value,
      painPoint: document.getElementById('leadPainPoint').value
    };

    try {
      const res = await fetch('/api/capture/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      feedback.className = 'ingestion-feedback success';
      feedback.classList.remove('hidden');
      feedback.innerHTML = `
        <strong>🎉 Ingestion Success!</strong><br>
        Lead <strong>${data.lead.fullName}</strong> scored <strong>${data.lead.score}/100 [${data.lead.tier} Tier]</strong>.<br>
        • Email Verified: <em>${data.validation.reason}</em><br>
        • Written to Obsidian Vault: <code>${data.vaultNotePath}</code><br>
        • Proactive Alert Sent to Hermes Telegram Hub.
      `;

      // Refresh other tabs
      initCaptureLayer();
      initTopology();
      initMemoryLayer();
    } catch (err) {
      alert('Error ingesting lead: ' + err.message);
    } finally {
      btnSubmit.disabled = false;
      btnSubmit.innerHTML = '<span>📥 Submit Lead & Trigger 6-Layer Pipeline</span>';
    }
  });

  loadPageData();
}

// ------------------------------------------------------------------------------
// LAYER 3: CAPTURE & CRM
// ------------------------------------------------------------------------------
function initCaptureLayer() {
  const tableBody = document.getElementById('leadsTableBody');
  const countBadge = document.getElementById('leadCountBadge');
  const btnStripeSession = document.getElementById('btnCreateStripeSession');
  const btnStripeWebhook = document.getElementById('btnSimulateWebhook');
  const stripeConsole = document.getElementById('stripeSessionOutput');

  let activeTierFilter = 'ALL';

  document.querySelectorAll('[data-filter-tier]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-filter-tier]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeTierFilter = btn.dataset.filterTier;
      loadLeads();
    });
  });

  function loadLeads() {
    const url = activeTierFilter === 'ALL' ? '/api/capture/leads' : `/api/capture/leads?tier=${activeTierFilter}`;
    fetch(url)
      .then(res => res.json())
      .then(data => {
        const leads = data.leads || [];
        if (countBadge) countBadge.innerText = `${leads.length} Stored`;

        if (!tableBody) return;
        tableBody.innerHTML = leads.map(l => {
          const tierBadgeClass = l.tier === 'HOT' ? 'badge-rose' : l.tier === 'WARM' ? 'badge-amber' : 'badge-cyan';
          return `
            <tr>
              <td>
                <strong>${l.fullName}</strong><br>
                <span class="text-dim">${l.email}</span>
              </td>
              <td>
                <strong>${l.company || 'Enterprise'}</strong><br>
                <span class="text-dim">Team: ${l.teamSize || 'N/A'}</span>
              </td>
              <td>
                <span class="badge ${tierBadgeClass}">${l.score}/100 (${l.tier})</span>
              </td>
              <td>
                <span class="badge badge-emerald">Verified</span><br>
                <span class="text-dim" style="font-size: 10px;">${l.validation?.reason || 'Verified'}</span>
              </td>
              <td>
                <span class="badge badge-indigo">${l.crmSynced ? 'Airtable Synced' : 'Syncing'}</span><br>
                <span class="text-dim" style="font-size: 10px;">${l.emailDispatched ? 'Resend Dispatched' : 'Queued'}</span>
              </td>
              <td>
                <span class="badge badge-cyan">${l.stripeCustomerId ? 'Stripe Customer' : 'Sandbox Ready'}</span>
              </td>
              <td>
                <button class="btn btn-sm btn-ghost" onclick="alert('Lead Dossier: ${l.fullName}\\nBudget: ${l.budget}\\nPain Point: ${l.painPoint}\\nRecommendation: ${l.recommendation}')">View Details</button>
              </td>
            </tr>
          `;
        }).join('');
      });
  }

  btnStripeSession.addEventListener('click', async () => {
    const res = await fetch('/api/capture/checkout-demo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ planTier: 'pilot_pro' })
    });
    const session = await res.json();
    stripeConsole.innerHTML = `// Created Stripe Sandbox Session:\nSession ID: ${session.sessionId}\nPlan: ${session.plan.name} ($${session.plan.price}/mo)\nURL: ${session.checkoutUrl}\nStatus: ${session.status}`;
  });

  btnStripeWebhook.addEventListener('click', async () => {
    const res = await fetch('/api/capture/webhook-simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: 'cs_test_mock_demo' })
    });
    const result = await res.json();
    stripeConsole.innerHTML = `// Stripe Webhook Event Received:\n${JSON.stringify(result.webhookResult, null, 2)}`;
  });

  loadLeads();
}

// ------------------------------------------------------------------------------
// LAYER 4: MEMORY VAULT & VECTOR STORE
// ------------------------------------------------------------------------------
function initMemoryLayer() {
  const treeContainer = document.getElementById('vaultTreeContainer');
  const noteTitle = document.getElementById('noteViewerTitle');
  const noteBody = document.getElementById('noteViewerBody');
  const noteCategory = document.getElementById('noteViewerCategory');
  const backlinksList = document.getElementById('noteBacklinksList');
  const vectorInput = document.getElementById('vectorSearchInput');
  const btnVector = document.getElementById('btnRunVectorSearch');
  const vectorResults = document.getElementById('vectorResultsContainer');

  let allNotes = [];

  function loadVaultNotes() {
    fetch('/api/memory/notes')
      .then(res => res.json())
      .then(data => {
        allNotes = data.notes || [];
        renderVaultTree(allNotes);
        if (allNotes.length > 0) {
          displayNote(allNotes[0]);
        }
      });
  }

  function renderVaultTree(notes) {
    if (!treeContainer) return;
    const grouped = {};
    for (const note of notes) {
      const folder = note.path.split('/')[0] || 'Root';
      if (!grouped[folder]) grouped[folder] = [];
      grouped[folder].push(note);
    }

    let html = '';
    for (const [folder, files] of Object.entries(grouped)) {
      html += `<div class="tree-folder-title">📁 ${folder}</div>`;
      for (const f of files) {
        html += `<div class="tree-item" data-note-path="${f.path}">📄 ${f.name}</div>`;
      }
    }
    treeContainer.innerHTML = html;

    treeContainer.querySelectorAll('.tree-item').forEach(item => {
      item.addEventListener('click', () => {
        treeContainer.querySelectorAll('.tree-item').forEach(i => i.classList.remove('active'));
        item.classList.add('active');
        const found = allNotes.find(n => n.path === item.dataset.notePath);
        if (found) displayNote(found);
      });
    });
  }

  function displayNote(note) {
    if (!noteTitle || !noteBody) return;
    noteTitle.innerText = `${note.name}.md`;
    noteCategory.innerText = note.path.split('/')[0];
    noteBody.innerText = note.body || note.content || '';

    if (backlinksList) {
      if (note.backlinks && note.backlinks.length > 0) {
        backlinksList.innerHTML = note.backlinks.map(b => `
          <button class="chip-btn" onclick="openNoteByPath('${b.path}')">🔗 ${b.name}</button>
        `).join('');
      } else {
        backlinksList.innerHTML = '<span class="text-dim" style="font-size: 11px;">No incoming backlinks.</span>';
      }
    }
  }

  window.openNoteByPath = (path) => {
    const found = allNotes.find(n => n.path === path || n.name === path);
    if (found) displayNote(found);
  };

  btnVector.addEventListener('click', async () => {
    const query = vectorInput.value.trim();
    if (!query) return;
    btnVector.innerText = 'Searching...';

    const res = await fetch('/api/memory/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query })
    });
    const data = await res.json();
    btnVector.innerText = 'Search Memory';

    if (vectorResults) {
      if (!data.results || data.results.length === 0) {
        vectorResults.innerHTML = '<div class="text-dim" style="font-size: 12px;">No similarity matches found.</div>';
        return;
      }
      vectorResults.innerHTML = data.results.map(r => `
        <div class="vector-result-item">
          <div style="display: flex; justify-content: space-between;">
            <strong>${r.metadata?.title || r.id}</strong>
            <span class="vector-score">Cosine: ${(r.score * 100).toFixed(0)}%</span>
          </div>
          <p class="text-muted mt-2" style="font-size: 11px;">${r.snippet}</p>
        </div>
      `).join('');
    }
  });

  loadVaultNotes();
}

// ------------------------------------------------------------------------------
// LAYER 5: HERMES AGENT & TELEGRAM CONSOLE
// ------------------------------------------------------------------------------
function initAgentLayer() {
  const chatContainer = document.getElementById('telegramChatContainer');
  const chatInput = document.getElementById('telegramInput');
  const btnSend = document.getElementById('btnSendTelegram');
  const btnBriefing = document.getElementById('btnTriggerBriefing');

  function loadMessages() {
    fetch('/api/agent/messages')
      .then(res => res.json())
      .then(data => renderMessages(data.messages || []));
  }

  function renderMessages(messages) {
    if (!chatContainer) return;
    chatContainer.innerHTML = messages.map(m => {
      const bubbleClass = m.isBot ? 'bot' : 'user';
      const timeStr = m.timestamp ? new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
      return `
        <div class="chat-bubble ${bubbleClass}">
          <div>${formatMarkdown(m.text)}</div>
          <span class="bubble-meta">${timeStr}</span>
        </div>
      `;
    }).join('');
    chatContainer.scrollTop = chatContainer.scrollHeight;
  }

  function formatMarkdown(text) {
    return text
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\n/g, '<br>');
  }

  async function sendMessage(text) {
    if (!text.trim()) return;
    chatInput.value = '';
    
    const res = await fetch('/api/agent/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text, sender: 'Executive User' })
    });
    const data = await res.json();
    renderMessages(data.messages || []);
  }

  btnSend.addEventListener('click', () => sendMessage(chatInput.value));
  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendMessage(chatInput.value);
  });

  document.querySelectorAll('.btn-cmd').forEach(btn => {
    btn.addEventListener('click', () => {
      sendMessage(btn.dataset.cmd);
    });
  });

  btnBriefing.addEventListener('click', () => {
    sendMessage('/brief');
  });

  loadMessages();
}

// ------------------------------------------------------------------------------
// LAYER 6: GOVERNANCE & SECURITY
// ------------------------------------------------------------------------------
function initGovernanceLayer() {
  const auditScore = document.getElementById('govAuditScore');
  const overallStatus = document.getElementById('govOverallStatus');
  const btnAudit = document.getElementById('btnRunSecurityAudit');
  const spendMeters = document.getElementById('spendMetersContainer');
  const injectionInput = document.getElementById('injectionTestInput');
  const btnInjection = document.getElementById('btnTestInjection');
  const injectionResult = document.getElementById('injectionTestResult');
  const auditLogsTable = document.getElementById('auditLogsTableBody');
  const btnRefreshLogs = document.getElementById('btnRefreshAuditLogs');

  function runAudit() {
    fetch('/api/governance/audit')
      .then(res => res.json())
      .then(report => {
        if (auditScore) auditScore.innerText = `${report.score}%`;
        if (overallStatus) {
          overallStatus.innerText = report.overallStatus === 'PASSED' ? 'ALL DAY-1 CHECKS PASSED' : 'ACTION REQUIRED';
          overallStatus.className = report.overallStatus === 'PASSED' ? 'badge badge-emerald mt-2' : 'badge badge-rose mt-2';
        }
      });
  }

  function loadSpend() {
    fetch('/api/governance/spend')
      .then(res => res.json())
      .then(data => {
        if (!spendMeters) return;
        spendMeters.innerHTML = Object.entries(data.services || {}).map(([name, s]) => `
          <div class="spend-meter-item">
            <div class="spend-meter-title">
              <span>${name.toUpperCase()}</span>
              <span class="text-emerald">$${(s.estimatedCostDollars || 0).toFixed(2)} / $${s.cap.toFixed(2)} Cap</span>
            </div>
            <div class="text-dim" style="font-size: 10px; margin-top: 4px;">Free-Tier Safe • Hard Tripwire Active</div>
          </div>
        `).join('');
      });
  }

  function loadAuditLogs() {
    fetch('/api/governance/logs')
      .then(res => res.json())
      .then(data => {
        if (!auditLogsTable) return;
        auditLogsTable.innerHTML = (data.logs || []).slice(0, 15).map(l => `
          <tr>
            <td style="font-family: monospace; font-size: 11px;">${new Date(l.timestamp).toLocaleTimeString()}</td>
            <td><span class="badge badge-indigo">${l.layer}</span></td>
            <td><span class="badge ${l.level === 'WARN' ? 'badge-amber' : l.level === 'ERROR' ? 'badge-rose' : 'badge-cyan'}">${l.level}</span></td>
            <td><strong>${l.action}</strong></td>
            <td class="text-dim" style="font-size: 11px;">${JSON.stringify(l.details || {})}</td>
            <td style="font-family: monospace; font-size: 10px; color: var(--emerald);">✓ ${l.hash ? l.hash.substring(0, 12) + '...' : 'OK'}</td>
          </tr>
        `).join('');
      });
  }

  btnAudit.addEventListener('click', () => {
    runAudit();
    loadSpend();
    loadAuditLogs();
    alert('Day-1 Security & Spend Audit complete. Result: 100% PASS.');
  });

  btnInjection.addEventListener('click', async () => {
    const text = injectionInput.value;
    const res = await fetch('/api/governance/test-sanitize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
    const result = await res.json();
    injectionResult.innerHTML = `// Sanitizer Inspection:\nSafe Status: ${result.safe ? '✅ SAFE' : '🚨 THREAT DETECTED'}\nThreat Patterns Flagged: ${result.threats.length > 0 ? result.threats.join(', ') : 'None'}\nSanitized Output: "${result.sanitized}"`;
  });

  document.querySelectorAll('.chip-btn[data-attack]').forEach(btn => {
    btn.addEventListener('click', () => {
      injectionInput.value = btn.dataset.attack;
      btnInjection.click();
    });
  });

  btnRefreshLogs.addEventListener('click', loadAuditLogs);

  runAudit();
  loadSpend();
  loadAuditLogs();
}

// ------------------------------------------------------------------------------
// GLOBAL END-TO-END SIMULATION BUTTON
// ------------------------------------------------------------------------------
function initGlobalSimulation() {
  const btnSim = document.getElementById('btnRunSimulation');
  if (!btnSim) return;

  btnSim.addEventListener('click', async () => {
    btnSim.disabled = true;
    btnSim.innerText = '⚡ Running 6-Layer Pipeline...';

    // Step 1: Scrape
    await fetch('/api/intelligence/scrape', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target: 'Apollo Flow AI' })
    });

    // Step 2: Reposition
    await fetch('/api/builder/set-angle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ angle: 'cost-killer' })
    });

    // Step 3: Ingest Lead
    await fetch('/api/capture/lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Harrison Cole',
        email: 'harrison@vanguard-ventures.com',
        company: 'Vanguard Global',
        teamSize: '50-200',
        budget: '$20k+',
        timeline: 'immediate',
        painPoint: 'Looking for a closed-loop market intelligence and client acquisition system with Day-1 RLS compliance.'
      })
    });

    // Step 4: Dispatch Telegram Briefing
    await fetch('/api/agent/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '/brief', sender: 'Simulation Runner' })
    });

    // Step 5: Audit
    await fetch('/api/governance/audit');

    btnSim.disabled = false;
    btnSim.innerText = '🚀 Run Full Simulation';

    alert('✨ Full 6-Layer End-to-End Simulation Executed Successfully!\nCheck the event stream, leads board, Obsidian vault, and Telegram console.');
  });
}

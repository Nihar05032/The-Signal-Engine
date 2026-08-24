const config = require('../core/config');
const logger = require('../core/logger');
const eventBus = require('../core/eventBus');
const hermesAgent = require('./hermesAgent');
const localLLM = require('./llmConnector');

class TelegramGateway {
  constructor() {
    this.token = config.telegramBotToken;
    this.allowedUserId = config.telegramAllowedUserId ? String(config.telegramAllowedUserId).trim() : '';
    this.pollingOffset = 0;
    this.isPolling = false;
    this.messages = [
      {
        id: 'msg_welcome',
        sender: 'Hermes AI',
        text: '🦅 **Hermes Autonomous Agent Online**\nConnected to all 6 layers of The Signal Engine. Type `/brief` for market overview, `/hotleads` for qualified prospects, or `/status` for health diagnostics.',
        timestamp: new Date(Date.now() - 3600000).toISOString(),
        isBot: true
      }
    ];

    this.initLivePolling();
    this.listenToEngineEvents();
  }

  /**
   * Initializes real Telegram Bot long-polling loop
   */
  async initLivePolling() {
    if (!this.token) {
      logger.info('AGENT', 'TELEGRAM_SIMULATOR_ACTIVE', { mode: 'Interactive UI Console (Add TELEGRAM_BOT_TOKEN for real Telegram)' });
      return;
    }

    try {
      // Verify bot token with Telegram API
      const res = await fetch(`https://api.telegram.org/bot${this.token}/getMe`);
      const data = await res.json();
      if (data.ok) {
        logger.info('AGENT', 'TELEGRAM_LIVE_BOT_CONNECTED', {
          botUsername: data.result.username,
          botName: data.result.first_name,
          allowedUser: this.allowedUserId || 'ALL (Warning: open to all users, configure TELEGRAM_ALLOWED_USER_ID for security)'
        });
        this.isPolling = true;
        this.startLongPollingLoop();
      } else {
        logger.error('AGENT', 'TELEGRAM_AUTH_FAILED', { description: data.description });
      }
    } catch (err) {
      logger.warn('AGENT', 'TELEGRAM_CONNECTION_ERROR', { error: err.message });
    }
  }

  /**
   * Continuous long-polling loop for real Telegram messages
   */
  async startLongPollingLoop() {
    while (this.isPolling) {
      try {
        const url = `https://api.telegram.org/bot${this.token}/getUpdates?offset=${this.pollingOffset}&timeout=25`;
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          if (data.ok && Array.isArray(data.result)) {
            for (const update of data.result) {
              this.pollingOffset = update.update_id + 1;
              if (update.message && update.message.text) {
                await this._handleRealTelegramMessage(update.message);
              }
            }
          }
        }
      } catch (err) {
        // Sleep briefly on network error before retrying
        await new Promise(r => setTimeout(r, 5000));
      }
    }
  }

  /**
   * Handles an incoming message from the real Telegram Bot API
   */
  async _handleRealTelegramMessage(msg) {
    const senderId = String(msg.from.id);
    const senderName = msg.from.first_name || msg.from.username || 'Telegram User';
    const text = msg.text.trim();
    const chatId = msg.chat.id;

    logger.info('AGENT', 'REAL_TELEGRAM_MESSAGE_RECEIVED', { senderId, senderName, text });

    // Security Whitelist check
    if (this.allowedUserId && senderId !== this.allowedUserId) {
      logger.warn('GOVERNANCE', 'UNAUTHORIZED_TELEGRAM_USER_BLOCKED', { senderId, senderName });
      await this.sendRealTelegramMessage(chatId, '⛔ Access Denied: This Hermes Signal Agent is locked to an authorized administrator ID.');
      return;
    }

    // Process message through Hermes execution engine
    const reply = await this.handleUserMessage(text, senderName);

    // Send real response back to Telegram chat
    await this.sendRealTelegramMessage(chatId, reply.text);
  }

  /**
   * Sends a real message via Telegram Bot API
   */
  async sendRealTelegramMessage(chatId, text) {
    if (!this.token || !chatId) return false;

    try {
      const response = await fetch(`https://api.telegram.org/bot${this.token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: text.replace(/\*\*/g, '*'), // Clean markdown for standard Telegram
          parse_mode: 'Markdown'
        })
      });
      const data = await response.json();
      return data.ok;
    } catch (err) {
      logger.error('AGENT', 'TELEGRAM_SEND_ERROR', { error: err.message, chatId });
      return false;
    }
  }

  listenToEngineEvents() {
    // Proactively post to Telegram when new hot lead arrives
    eventBus.on('LEAD_CAPTURED_HOT', async (lead) => {
      const alertText = `🚨 **HOT LEAD INGESTED**: ${lead.fullName} (${lead.company || 'Enterprise'})\n` +
        `📊 Score: **${lead.score}/100** | Budget: ${lead.budget}\n` +
        `🎯 Pain Point: "${lead.painPoint || 'N/A'}"\n` +
        `⚡ Action: Automated Resend sequence dispatched.`;
      
      this.sendBotMessage(alertText);

      // If live Telegram allowed user ID is set, push real notification to their phone
      if (this.token && this.allowedUserId) {
        await this.sendRealTelegramMessage(this.allowedUserId, alertText);
      }
    });
  }

  /**
   * Dispatches a message from Hermes to the Telegram stream
   */
  sendBotMessage(text) {
    const msg = {
      id: 'msg_bot_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      sender: 'Hermes AI',
      text,
      timestamp: new Date().toISOString(),
      isBot: true
    };
    this.messages.push(msg);
    logger.info('AGENT', 'TELEGRAM_OUTGOING_MESSAGE', { text: text.substring(0, 80) });
    eventBus.emitSignal('LAYER_5_AGENT', 'TELEGRAM_MESSAGE_POSTED', msg);
    return msg;
  }

  /**
   * Handles user message (from Web console or real Telegram loop)
   */
  async handleUserMessage(userText, senderName = 'Executive User') {
    const userMsg = {
      id: 'msg_user_' + Date.now(),
      sender: senderName,
      text: userText,
      timestamp: new Date().toISOString(),
      isBot: false
    };
    this.messages.push(userMsg);
    eventBus.emitSignal('LAYER_5_AGENT', 'TELEGRAM_USER_MESSAGE', userMsg);

    // Process slash commands
    if (userText.startsWith('/')) {
      const response = await hermesAgent.executeCommand(userText);
      let replyText = '';
      if (response.headline) {
        replyText = `${response.headline}\n\n` +
          `📊 **Pipeline**: ${response.pipelineSummary.totalLeads} leads | ${response.pipelineSummary.pipelineValue}\n` +
          `🚨 **Alerts**:\n${response.criticalAlerts.map(a => `• ${a}`).join('\n')}\n\n` +
          `🎯 **Recommended Actions**:\n${response.recommendedActions.map(r => `• ${r.label}`).join('\n')}`;
      } else if (response.leads) {
        replyText = `🔥 **Hot Leads Pipeline (${response.count})**:\n` +
          response.leads.map(l => `• **${l.fullName}** (${l.company || 'N/A'}) — Score: ${l.score}/100 — Status: ${l.status}`).join('\n');
      } else if (response.status) {
        replyText = `✅ **System Status: ${response.status}**\n• Memory Tiers: ${response.memoryTiers}\n• Governance: ${response.governance}\n• Ollama / Hermes LLM: Active`;
      } else {
        replyText = response.message || JSON.stringify(response);
      }
      return this.sendBotMessage(replyText);
    }

    // Process natural language queries via local Hermes LLM
    const llmResponse = await localLLM.generateReasoning(userText);
    return this.sendBotMessage(llmResponse);
  }

  getRecentMessages() {
    return this.messages.slice(-30);
  }
}

module.exports = new TelegramGateway();

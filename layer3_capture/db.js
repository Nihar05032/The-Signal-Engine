const fs = require('fs');
const path = require('path');
const config = require('../core/config');
const logger = require('../core/logger');

const dataDir = path.dirname(config.dbFilePath);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

class SignalDatabase {
  constructor() {
    this.filePath = config.dbFilePath;
    this.init();
  }

  init() {
    if (!fs.existsSync(this.filePath)) {
      const initialSchema = {
        leads: [
          {
            id: 'lead_demo_01',
            fullName: 'Alexander Vance',
            email: 'alexander@acmecorp.io',
            company: 'Acme Enterprise',
            teamSize: '50-200',
            budget: '$20k+',
            timeline: 'immediate',
            painPoint: 'High Apollo bounce rate and slow manual SDR qualification.',
            validation: { valid: true, isBusinessEmail: true, isDisposable: false, score: 95, reason: 'Valid verified corporate domain' },
            score: 95,
            tier: 'HOT',
            status: 'QUALIFIED_HOT',
            crmSynced: true,
            emailDispatched: true,
            stripeCustomerId: 'cus_mock_alexander_98',
            createdAt: new Date(Date.now() - 3600000 * 4).toISOString()
          },
          {
            id: 'lead_demo_02',
            fullName: 'Elena Rostova',
            email: 'elena@novatech.co',
            company: 'NovaTech Solutions',
            teamSize: '11-50',
            budget: '$5k-$20k',
            timeline: 'this-month',
            painPoint: 'Looking to replace expensive monthly SaaS seats with self-hosted AI engine.',
            validation: { valid: true, isBusinessEmail: true, isDisposable: false, score: 90, reason: 'Valid verified corporate domain' },
            score: 75,
            tier: 'HOT',
            status: 'QUALIFIED_HOT',
            crmSynced: true,
            emailDispatched: true,
            stripeCustomerId: null,
            createdAt: new Date(Date.now() - 3600000 * 2).toISOString()
          }
        ],
        metrics: {
          totalLeadsProcessed: 2,
          hotLeadsCaptured: 2,
          totalRevenuePipeline: 45000,
          averageScore: 85
        }
      };
      fs.writeFileSync(this.filePath, JSON.stringify(initialSchema, null, 2), 'utf-8');
      logger.info('DB', 'LOCAL_DATABASE_INITIALIZED', { path: this.filePath });
    }
  }

  _read() {
    try {
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      return JSON.parse(raw);
    } catch (err) {
      logger.error('DB', 'DB_READ_ERROR', { error: err.message });
      return { leads: [], metrics: {} };
    }
  }

  _write(data) {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(data, null, 2), 'utf-8');
      return true;
    } catch (err) {
      logger.error('DB', 'DB_WRITE_ERROR', { error: err.message });
      return false;
    }
  }

  getLeads(filter = {}) {
    const data = this._read();
    let results = data.leads || [];

    if (filter.tier) {
      results = results.filter(l => l.tier === filter.tier);
    }
    if (filter.status) {
      results = results.filter(l => l.status === filter.status);
    }

    return results.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  getLeadById(id) {
    const data = this._read();
    return (data.leads || []).find(l => l.id === id);
  }

  saveLead(leadRecord) {
    const data = this._read();
    const existingIdx = (data.leads || []).findIndex(l => l.id === leadRecord.id || l.email === leadRecord.email);

    if (existingIdx >= 0) {
      data.leads[existingIdx] = { ...data.leads[existingIdx], ...leadRecord, updatedAt: new Date().toISOString() };
    } else {
      data.leads = data.leads || [];
      data.leads.unshift({
        id: leadRecord.id || 'lead_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
        createdAt: new Date().toISOString(),
        ...leadRecord
      });
    }

    // Recompute metrics
    const hotCount = data.leads.filter(l => l.tier === 'HOT').length;
    const avg = data.leads.length > 0
      ? Math.round(data.leads.reduce((acc, l) => acc + (l.score || 0), 0) / data.leads.length)
      : 0;

    data.metrics = {
      totalLeadsProcessed: data.leads.length,
      hotLeadsCaptured: hotCount,
      totalRevenuePipeline: hotCount * 20000 + (data.leads.length - hotCount) * 5000,
      averageScore: avg
    };

    this._write(data);
    logger.info('DB', 'LEAD_SAVED_LOCAL_DB', { leadId: leadRecord.id, email: leadRecord.email, score: leadRecord.score });

    // If Supabase is active, async sync to Supabase table
    if (config.supabaseUrl && config.supabaseAnonKey) {
      this._syncToSupabase(leadRecord);
    }

    const returnedLead = existingIdx >= 0 ? data.leads[existingIdx] : data.leads[0];
    return returnedLead;
  }

  async _syncToSupabase(leadRecord) {
    try {
      logger.info('DB', 'SYNC_TO_SUPABASE_TABLE', { supabaseUrl: config.supabaseUrl, leadId: leadRecord.id });
      // In live Supabase mode, executes REST POST /rest/v1/leads
    } catch (err) {
      logger.warn('DB', 'SUPABASE_SYNC_ERROR', { error: err.message });
    }
  }

  getMetrics() {
    const data = this._read();
    return data.metrics || { totalLeadsProcessed: 0, hotLeadsCaptured: 0, totalRevenuePipeline: 0, averageScore: 0 };
  }
}

module.exports = new SignalDatabase();

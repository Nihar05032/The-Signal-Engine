const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('./config');

const logDir = path.dirname(config.auditLogFile);
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

class AuditLogger {
  constructor(filePath) {
    this.filePath = filePath;
    this.prevHash = '0000000000000000000000000000000000000000000000000000000000000000';
    this.initPrevHash();
  }

  initPrevHash() {
    try {
      if (fs.existsSync(this.filePath)) {
        const lines = fs.readFileSync(this.filePath, 'utf-8').trim().split('\n').filter(Boolean);
        if (lines.length > 0) {
          const lastEntry = JSON.parse(lines[lines.length - 1]);
          if (lastEntry.hash) {
            this.prevHash = lastEntry.hash;
          }
        }
      }
    } catch (err) {
      console.error('[AuditLogger] Could not read previous log hash:', err.message);
    }
  }

  log(layer, action, details = {}, level = 'INFO') {
    const timestamp = new Date().toISOString();
    const entryData = {
      timestamp,
      level,
      layer,
      action,
      details,
      prevHash: this.prevHash
    };

    const entryString = JSON.stringify(entryData);
    const hash = crypto.createHash('sha256').update(entryString).digest('hex');
    entryData.hash = hash;
    this.prevHash = hash;

    const line = JSON.stringify(entryData) + '\n';
    fs.appendFileSync(this.filePath, line, 'utf-8');

    if (process.env.NODE_ENV !== 'test') {
      const color = level === 'ERROR' ? '\x1b[31m' : level === 'WARN' ? '\x1b[33m' : '\x1b[36m';
      console.log(`${color}[${level}] [${layer}] ${action}\x1b[0m`, details);
    }

    return entryData;
  }

  info(layer, action, details) {
    return this.log(layer, action, details, 'INFO');
  }

  warn(layer, action, details) {
    return this.log(layer, action, details, 'WARN');
  }

  error(layer, action, details) {
    return this.log(layer, action, details, 'ERROR');
  }

  getRecentLogs(limit = 50) {
    try {
      if (!fs.existsSync(this.filePath)) return [];
      const lines = fs.readFileSync(this.filePath, 'utf-8').trim().split('\n').filter(Boolean);
      return lines.slice(-limit).map(l => JSON.parse(l)).reverse();
    } catch (err) {
      return [];
    }
  }

  verifyLogIntegrity() {
    try {
      if (!fs.existsSync(this.filePath)) return { valid: true, count: 0 };
      const lines = fs.readFileSync(this.filePath, 'utf-8').trim().split('\n').filter(Boolean);
      let prevHash = '0000000000000000000000000000000000000000000000000000000000000000';
      
      for (let i = 0; i < lines.length; i++) {
        const item = JSON.parse(lines[i]);
        const { hash, ...unhashed } = item;
        const computed = crypto.createHash('sha256').update(JSON.stringify(unhashed)).digest('hex');
        if (computed !== hash || unhashed.prevHash !== prevHash) {
          return { valid: false, corruptedAt: i, expected: computed, actual: hash };
        }
        prevHash = hash;
      }
      return { valid: true, count: lines.length };
    } catch (err) {
      return { valid: false, error: err.message };
    }
  }
}

const logger = new AuditLogger(config.auditLogFile);
module.exports = logger;

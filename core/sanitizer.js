const logger = require('./logger');

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior)\s+instructions/i,
  /disregard\s+(all\s+)?(previous|prior)\s+rules/i,
  /system\s+prompt\s+override/i,
  /you\s+are\s+now\s+(unrestricted|in\s+god\s+mode|dan)/i,
  /<\|im_start\|>/i,
  /\[SYSTEM_PROMPT\]/i,
  /<system>/i,
  /ADMIN_OVERRIDE_ENABLED/i,
  /eval\s*\(/i,
  /exec\s*\(/i,
  /drop\s+table/i,
  /union\s+select/i,
  /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi
];

class InputSanitizer {
  /**
   * Evaluates text for prompt injection and malicious payloads
   * @param {string} text 
   * @returns {{ safe: boolean, threats: string[], sanitized: string }}
   */
  static inspect(text) {
    if (typeof text !== 'string') {
      return { safe: true, threats: [], sanitized: String(text || '') };
    }

    const threats = [];
    for (const pattern of INJECTION_PATTERNS) {
      if (pattern.test(text)) {
        threats.push(pattern.toString());
      }
    }

    let sanitized = text
      .replace(/<[^>]*>?/gm, '') // Strip HTML tags
      .replace(/[<>'"&]/g, (char) => {
        switch (char) {
          case '<': return '&lt;';
          case '>': return '&gt;';
          case "'": return '&#39;';
          case '"': return '&quot;';
          case '&': return '&amp;';
          default: return char;
        }
      });

    const isSafe = threats.length === 0;

    if (!isSafe) {
      logger.warn('GOVERNANCE', 'PROMPT_INJECTION_DETECTED', {
        threatCount: threats.length,
        threats,
        sample: text.substring(0, 100)
      });
    }

    return {
      safe: isSafe,
      threats,
      sanitized
    };
  }

  /**
   * Sanitizes structured objects (e.g. incoming lead form data)
   */
  static sanitizePayload(obj) {
    if (!obj || typeof obj !== 'object') return obj;

    const result = Array.isArray(obj) ? [] : {};
    let flagged = false;
    const allThreats = [];

    for (const [key, value] of Object.entries(obj)) {
      if (typeof value === 'string') {
        const inspection = this.inspect(value);
        result[key] = inspection.sanitized;
        if (!inspection.safe) {
          flagged = true;
          allThreats.push({ field: key, threats: inspection.threats });
        }
      } else if (typeof value === 'object' && value !== null) {
        result[key] = this.sanitizePayload(value);
      } else {
        result[key] = value;
      }
    }

    return {
      data: result,
      flagged,
      threats: allThreats
    };
  }
}

module.exports = InputSanitizer;

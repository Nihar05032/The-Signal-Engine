const fs = require('fs');
const path = require('path');
const config = require('../core/config');
const logger = require('../core/logger');
const eventBus = require('../core/eventBus');

class ObsidianVaultManager {
  constructor() {
    this.vaultPath = config.vaultPath;
    this.initDirectories();
  }

  initDirectories() {
    const folders = ['00-System', '01-Competitors', '02-Leads', '03-Strategy', '04-Decisions'];
    for (const folder of folders) {
      const full = path.join(this.vaultPath, folder);
      if (!fs.existsSync(full)) {
        fs.mkdirSync(full, { recursive: true });
      }
    }
  }

  /**
   * Scans the Obsidian vault and returns all markdown notes with parsed metadata & wikilinks
   */
  getAllNotes() {
    const notes = [];
    if (!fs.existsSync(this.vaultPath)) return notes;

    const walk = (dir, relDir = '') => {
      const files = fs.readdirSync(dir, { withFileTypes: true });
      for (const f of files) {
        if (f.isDirectory()) {
          walk(path.join(dir, f.name), path.join(relDir, f.name));
        } else if (f.name.endsWith('.md')) {
          const fullPath = path.join(dir, f.name);
          const relPath = path.join(relDir, f.name).replace(/\\/g, '/');
          const content = fs.readFileSync(fullPath, 'utf-8');
          const parsed = this._parseMarkdown(content, relPath, f.name);
          notes.push({
            id: relPath,
            name: f.name.replace('.md', ''),
            path: relPath,
            fullPath,
            ...parsed
          });
        }
      }
    };

    walk(this.vaultPath);
    return this._calculateBacklinks(notes);
  }

  _parseMarkdown(content, relPath, fileName) {
    let frontmatter = {};
    let body = content;

    if (content.startsWith('---')) {
      const parts = content.split('---');
      if (parts.length >= 3) {
        const rawYaml = parts[1];
        body = parts.slice(2).join('---').trim();
        frontmatter = this._parseSimpleYaml(rawYaml);
      }
    }

    // Extract [[WikiLinks]]
    const wikiLinkRegex = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;
    const links = [];
    let match;
    while ((match = wikiLinkRegex.exec(content)) !== null) {
      links.push({
        target: match[1],
        label: match[2] || match[1]
      });
    }

    return {
      title: frontmatter.title || fileName.replace('.md', ''),
      frontmatter,
      links,
      body
    };
  }

  _parseSimpleYaml(yamlStr) {
    const obj = {};
    const lines = yamlStr.split('\n');
    let currentKey = null;
    let isList = false;

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;

      if (trimmed.startsWith('- ') && currentKey) {
        if (!Array.isArray(obj[currentKey])) obj[currentKey] = [];
        obj[currentKey].push(trimmed.substring(2).trim());
        continue;
      }

      const colonIdx = line.indexOf(':');
      if (colonIdx > -1) {
        const key = line.substring(0, colonIdx).trim();
        const value = line.substring(colonIdx + 1).trim();
        currentKey = key;
        if (value === '') {
          isList = true;
          obj[key] = [];
        } else {
          isList = false;
          obj[key] = value.replace(/^['"]|['"]$/g, '');
        }
      }
    }
    return obj;
  }

  _calculateBacklinks(notes) {
    for (const note of notes) {
      note.backlinks = [];
    }

    for (const source of notes) {
      for (const link of source.links) {
        const targetNote = notes.find(n => 
          n.name.toLowerCase() === link.target.toLowerCase() ||
          n.path.toLowerCase().includes(link.target.toLowerCase())
        );
        if (targetNote && !targetNote.backlinks.some(b => b.path === source.path)) {
          targetNote.backlinks.push({
            path: source.path,
            title: source.title,
            name: source.name
          });
        }
      }
    }
    return notes;
  }

  getNote(notePath) {
    const all = this.getAllNotes();
    return all.find(n => n.path === notePath || n.name === notePath);
  }

  /**
   * Saves or updates a markdown note into the Obsidian vault
   */
  writeNote(relativeFolder, fileName, content, frontmatter = {}) {
    const cleanName = fileName.endsWith('.md') ? fileName : `${fileName}.md`;
    const folderPath = path.join(this.vaultPath, relativeFolder);
    if (!fs.existsSync(folderPath)) {
      fs.mkdirSync(folderPath, { recursive: true });
    }

    let fileContent = '';
    if (Object.keys(frontmatter).length > 0) {
      fileContent += '---\n';
      for (const [k, v] of Object.entries(frontmatter)) {
        if (Array.isArray(v)) {
          fileContent += `${k}:\n${v.map(item => `  - ${item}`).join('\n')}\n`;
        } else {
          fileContent += `${k}: ${v}\n`;
        }
      }
      fileContent += '---\n\n';
    }
    fileContent += content;

    const targetFilePath = path.join(folderPath, cleanName);
    fs.writeFileSync(targetFilePath, fileContent, 'utf-8');

    logger.info('MEMORY', 'VAULT_NOTE_WRITTEN', { folder: relativeFolder, file: cleanName });
    eventBus.emitSignal('LAYER_4_MEMORY', 'VAULT_UPDATED', { path: `${relativeFolder}/${cleanName}`, title: frontmatter.title || cleanName });

    return { path: `${relativeFolder}/${cleanName}`, fullPath: targetFilePath };
  }

  /**
   * Automatically persists an ingested lead to the Obsidian Vault
   */
  recordLeadNote(lead) {
    const fileName = `${lead.fullName.replace(/[^a-zA-Z0-9]/g, '-')}-${lead.id}`;
    const frontmatter = {
      title: `Lead Dossier: ${lead.fullName} (${lead.company || 'Direct'})`,
      lead_id: lead.id,
      email: lead.email,
      score: lead.score,
      tier: lead.tier,
      company: lead.company || 'Unknown',
      date: new Date().toISOString().split('T')[0],
      tags: ['lead', lead.tier.toLowerCase() + '-lead', 'crm-capture']
    };

    const content = `# Lead Dossier: ${lead.fullName}\n\n` +
      `## Overview\n` +
      `- **Company**: ${lead.company || 'N/A'}\n` +
      `- **Email**: \`${lead.email}\` (${lead.validation?.isBusinessEmail ? 'Verified Business' : 'Personal'})\n` +
      `- **Team Size**: ${lead.teamSize || 'N/A'}\n` +
      `- **Budget**: ${lead.budget || 'N/A'}\n` +
      `- **Qualification Score**: **${lead.score}/100** ([[00-System/System-Architecture|Tier]]: **${lead.tier}**)\n\n` +
      `## Identified Pain Points & Intent\n` +
      `> "${lead.painPoint || lead.message || 'No additional notes provided.'}"\n\n` +
      `## Next Autonomous Actions\n` +
      `- [[03-Strategy/Positioning-Matrix|Strategy Match]]: Aligned with high-velocity SDR automation.\n` +
      `- Resend Onboarding Sequence: Dispatched.\n` +
      `- CRM Record Synced to Airtable/Beehiiv.\n`;

    return this.writeNote('02-Leads', fileName, content, frontmatter);
  }
}

module.exports = new ObsidianVaultManager();

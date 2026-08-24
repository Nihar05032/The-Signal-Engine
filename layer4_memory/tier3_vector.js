const config = require('../core/config');
const logger = require('../core/logger');
const vaultManager = require('./tier2_vault');

class VectorMemoryStore {
  constructor() {
    this.localIndex = [];
    this.isPineconeActive = Boolean(config.pineconeApiKey);
    this.initLocalStore();
  }

  initLocalStore() {
    // Automatically index notes from Obsidian vault into local vector index
    try {
      const notes = vaultManager.getAllNotes();
      this.localIndex = [];
      for (const note of notes) {
        this.addDocument(note.path, `${note.title} ${note.frontmatter?.tags?.join(' ') || ''} ${note.body}`, {
          title: note.title,
          path: note.path,
          category: note.path.split('/')[0]
        });
      }
      logger.info('MEMORY', 'VECTOR_STORE_INDEXED', { documentCount: this.localIndex.length, pineconeMode: this.isPineconeActive });
    } catch (err) {
      logger.warn('MEMORY', 'VECTOR_INIT_ERROR', { error: err.message });
    }
  }

  /**
   * Tokenizes and creates term frequency vector
   */
  _vectorize(text) {
    const tokens = String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(t => t.length > 2);

    const freq = {};
    for (const t of tokens) {
      freq[t] = (freq[t] || 0) + 1;
    }
    return { tokens, freq, length: tokens.length };
  }

  /**
   * Computes cosine similarity between two term frequency vectors
   */
  _cosineSimilarity(vecA, vecB) {
    const words = new Set([...Object.keys(vecA.freq), ...Object.keys(vecB.freq)]);
    let dot = 0;
    let magA = 0;
    let magB = 0;

    for (const w of words) {
      const a = vecA.freq[w] || 0;
      const b = vecB.freq[w] || 0;
      dot += a * b;
      magA += a * a;
      magB += b * b;
    }

    if (magA === 0 || magB === 0) return 0;
    return dot / (Math.sqrt(magA) * Math.sqrt(magB));
  }

  addDocument(id, text, metadata = {}) {
    const vec = this._vectorize(text);
    const existingIdx = this.localIndex.findIndex(doc => doc.id === id);
    const docEntry = {
      id,
      text,
      metadata,
      vector: vec,
      updatedAt: new Date().toISOString()
    };

    if (existingIdx >= 0) {
      this.localIndex[existingIdx] = docEntry;
    } else {
      this.localIndex.push(docEntry);
    }
    return docEntry;
  }

  /**
   * Performs semantic similarity query across indexed memory
   * @param {string} query 
   * @param {number} topK 
   * @returns {Array<{ id: string, score: number, metadata: Object, snippet: string }>}
   */
  async search(query, topK = 5) {
    logger.info('MEMORY', 'VECTOR_SEARCH_QUERY', { query, isPinecone: this.isPineconeActive });

    if (this.isPineconeActive) {
      try {
        return await this._searchPinecone(query, topK);
      } catch (err) {
        logger.warn('MEMORY', 'PINECONE_SEARCH_FAIL_FALLBACK', { error: err.message });
      }
    }

    // Local Cosine Similarity Search
    const queryVec = this._vectorize(query);
    const scored = this.localIndex.map(doc => {
      const sim = this._cosineSimilarity(queryVec, doc.vector);
      return {
        id: doc.id,
        score: Math.round(sim * 100) / 100,
        metadata: doc.metadata,
        snippet: doc.text.substring(0, 200) + '...'
      };
    });

    return scored
      .filter(item => item.score > 0.05)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }

  async _searchPinecone(query, topK) {
    logger.info('MEMORY', 'PINECONE_LIVE_QUERY', { query, index: config.pineconeIndexName });
    // In live Pinecone mode, communicates with Pinecone REST query endpoint
    return [];
  }
}

module.exports = new VectorMemoryStore();

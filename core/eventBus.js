const EventEmitter = require('events');
const logger = require('./logger');

class SignalEventBus extends EventEmitter {
  constructor() {
    super();
    this.sseClients = new Set();
    this.history = [];
    this.maxHistory = 100;
  }

  emitSignal(layer, type, payload) {
    const eventObj = {
      id: 'evt_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
      timestamp: new Date().toISOString(),
      layer,
      type,
      payload
    };

    // Store in history
    this.history.unshift(eventObj);
    if (this.history.length > this.maxHistory) {
      this.history.pop();
    }

    // Log to audit trail
    logger.info(layer, `EVENT:${type}`, { eventId: eventObj.id, type, summary: typeof payload === 'object' ? Object.keys(payload) : payload });

    // Emit locally in process
    this.emit(type, eventObj);
    this.emit('*', eventObj);

    // Broadcast to SSE connected web clients
    this.broadcastSSE(eventObj);

    return eventObj;
  }

  registerSSEClient(res) {
    this.sseClients.add(res);
    res.on('close', () => {
      this.sseClients.delete(res);
    });
  }

  broadcastSSE(eventObj) {
    const data = `data: ${JSON.stringify(eventObj)}\n\n`;
    for (const client of this.sseClients) {
      try {
        client.write(data);
      } catch (err) {
        this.sseClients.delete(client);
      }
    }
  }

  getHistory(limit = 30) {
    return this.history.slice(0, limit);
  }
}

const eventBus = new SignalEventBus();
module.exports = eventBus;

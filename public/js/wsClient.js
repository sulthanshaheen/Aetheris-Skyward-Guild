/**
 * Lightweight Native WebSocket Client (drop-in replacement for window.io())
 * Talks directly to Cloudflare Durable Object WebSocket Hibernation endpoint (/ws).
 */
(function () {
  function genId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID().replace(/-/g, '').slice(0, 16);
    }
    return 'ws-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  }

  class NativeGameSocket {
    constructor() {
      this.id = genId();
      this.connected = false;
      this.ws = null;
      this.listeners = new Map();
      this.outQueue = [];
      this.manualClose = false;
      this.reconnectTimer = null;
      this.pingTimer = null;
      this.lastJoinPayload = null;
      this.connect();
    }

    on(event, fn) {
      if (!this.listeners.has(event)) this.listeners.set(event, new Set());
      this.listeners.get(event).add(fn);
      return this;
    }

    off(event, fn) {
      const set = this.listeners.get(event);
      if (set) set.delete(fn);
      return this;
    }

    _dispatch(event, data) {
      const set = this.listeners.get(event);
      if (!set) return;
      for (const fn of Array.from(set)) {
        try {
          fn(data);
        } catch (err) {
          console.error('[WS] Handler error for', event, err);
        }
      }
    }

    connect() {
      this.manualClose = false;
      if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
        return this;
      }
      clearTimeout(this.reconnectTimer);

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws?sid=${encodeURIComponent(this.id)}`;
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.addEventListener('open', () => {
        if (this.ws !== ws) return;
        this.connected = true;
        // Flush queued emits
        while (this.outQueue.length > 0 && ws.readyState === WebSocket.OPEN) {
          ws.send(this.outQueue.shift());
        }
        clearInterval(this.pingTimer);
        this.pingTimer = setInterval(() => {
          if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ e: 'ping', d: Date.now() }));
          }
        }, 15000);
        this._dispatch('connect');
      });

      ws.addEventListener('message', (ev) => {
        if (this.ws !== ws) return;
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch (e) {
          return;
        }
        if (!msg || !msg.e) return;
        if (msg.e === 'welcome' && msg.d && msg.d.socketId) {
          this.id = msg.d.socketId;
          return;
        }
        if (msg.e === 'pong') return;
        this._dispatch(msg.e, msg.d);
      });

      ws.addEventListener('close', () => {
        if (this.ws !== ws) return;
        this.connected = false;
        clearInterval(this.pingTimer);
        this._dispatch('disconnect');
        if (!this.manualClose) {
          clearTimeout(this.reconnectTimer);
          this.reconnectTimer = setTimeout(() => {
            if (!this.manualClose) {
              this.connect();
              if (this.lastJoinPayload) {
                this.emit('join_room', this.lastJoinPayload);
              }
            }
          }, 1600);
        }
      });

      ws.addEventListener('error', () => {
        // Close handler manages reconnect cleanly
      });

      return this;
    }

    disconnect() {
      this.manualClose = true;
      this.connected = false;
      this.lastJoinPayload = null;
      this.outQueue = [];
      clearTimeout(this.reconnectTimer);
      clearInterval(this.pingTimer);
      if (this.ws) {
        try {
          this.ws.close(1000, 'client_disconnect');
        } catch (e) {}
        this.ws = null;
      }
      return this;
    }

    emit(event, data) {
      if (event === 'join_room' && data) {
        this.lastJoinPayload = data;
      }
      const frame = JSON.stringify({ e: event, d: data });
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(frame);
      } else if (!this.manualClose) {
        if (event === 'player_state') return this; // Drop volatile movement packets while disconnected
        if (this.outQueue.length < 32) this.outQueue.push(frame);
        if (!this.ws || this.ws.readyState === WebSocket.CLOSED) {
          this.connect();
        }
      }
      return this;
    }
  }

  window.io = function createNativeGameSocket() {
    return new NativeGameSocket();
  };
})();

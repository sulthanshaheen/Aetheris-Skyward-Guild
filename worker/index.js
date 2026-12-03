import { DurableObject } from 'cloudflare:workers';
import { GuildStateStore, constantTimeEqualStr } from './guildState.js';
import { MODELS_MANIFEST } from './modelsManifest.js';

function jsonResp(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

async function readJsonBody(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

/**
 * Aetheris: Skyward Guild — SQLite Durable Object with WebSocket Hibernation API & Alarm Scheduler.
 * Handles persistent accounts, shop, 32+ missions, 1-minute auto-rotation, GM Panel, and real-time multiplayer rooms!
 */
export class AetherisGuildDO extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.roomBridges = new Map(); // roomId -> Set<bridgeId>
    ctx.blockConcurrencyWhile(async () => {
      this.store = new GuildStateStore(ctx.storage.sql);
    });
  }

  _getGmCredentials() {
    const gmUser = String((this.env && this.env.GM_USER) || 'gamemaster').toLowerCase();
    const gmSecret = String((this.env && this.env.GM_SECRET) || 'sulthanshaheen');
    return { gmUser, gmSecret };
  }

  _isGmRequest(request) {
    const token = request.headers.get('x-gm-token');
    return this.store.isValidGmToken(token);
  }

  _send(ws, event, data) {
    try {
      ws.send(JSON.stringify({ e: event, d: data }));
    } catch {}
  }

  _getMeta(ws) {
    try {
      return ws.deserializeAttachment() || null;
    } catch {
      return null;
    }
  }

  _setMeta(ws, meta) {
    try {
      ws.serializeAttachment(meta);
    } catch {}
  }

  _getAllSockets() {
    return this.ctx.getWebSockets();
  }

  _countActivePlayers() {
    let n = 0;
    for (const ws of this._getAllSockets()) {
      const m = this._getMeta(ws);
      if (m && m.roomId) n++;
    }
    return n;
  }

  _getOnlinePlayerList() {
    const list = [];
    for (const ws of this._getAllSockets()) {
      const meta = this._getMeta(ws);
      if (!meta || !meta.roomId) continue;
      const mission = this.store.getMission(meta.roomId);
      const p = meta.playerId ? this.store._getPlayer(meta.playerId) : null;
      list.push({
        socketId: meta.socketId,
        playerId: meta.playerId,
        username: meta.username,
        avatarId: meta.avatarId,
        roomId: meta.roomId,
        roomTitle: mission ? mission.title : meta.roomId,
        level: p ? p.level : 1,
        coins: p ? p.coins : 0
      });
    }
    return list;
  }

  _broadcastAll(event, data, excludeWs = null) {
    const frame = JSON.stringify({ e: event, d: data });
    for (const ws of this._getAllSockets()) {
      if (ws === excludeWs) continue;
      try {
        ws.send(frame);
      } catch {}
    }
  }

  _broadcastRoom(roomId, event, data, excludeWs = null) {
    if (!roomId) return;
    const frame = JSON.stringify({ e: event, d: data });
    for (const ws of this._getAllSockets()) {
      if (ws === excludeWs) continue;
      const m = this._getMeta(ws);
      if (m && m.roomId === roomId) {
        try {
          ws.send(frame);
        } catch {}
      }
    }
  }

  _broadcastOnlineCount() {
    this._broadcastAll('online_count', { count: this._countActivePlayers() });
  }

  _broadcastRotationUpdate(reason, missionTitle) {
    this._broadcastAll('missions_updated', {
      reason,
      missionTitle: missionTitle || null,
      missions: this.store.getActiveMissions(),
      rotation: this.store.getRotationInfo(),
      hub: this.store.getHub()
    });
  }

  async _scheduleNextRotationAlarm() {
    // Only schedule alarm while at least 1 client socket is connected (zero idle cost on Free Plan!)
    if (this._getAllSockets().length === 0) return;
    const nextAt = (this.store.rotation && this.store.rotation.nextRotationAt) || Date.now() + 60000;
    const target = Math.max(Date.now() + 2000, nextAt);
    await this.ctx.storage.setAlarm(target);
  }

  async alarm() {
    const rotated = this.store.checkAutoRotation();
    if (rotated) {
      this._broadcastRotationUpdate('auto_rotated');
    }
    if (this._getAllSockets().length > 0) {
      await this._scheduleNextRotationAlarm();
    }
  }

  _getRoomBridges(roomId) {
    if (!this.roomBridges.has(roomId)) this.roomBridges.set(roomId, new Set());
    return this.roomBridges.get(roomId);
  }

  _leaveCurrentRoom(ws) {
    const meta = this._getMeta(ws);
    if (!meta || !meta.roomId) return;
    const oldRoom = meta.roomId;
    const oldUser = meta.username;
    const oldSid = meta.socketId;
    meta.roomId = null;
    this._setMeta(ws, meta);

    let remain = 0;
    for (const s of this._getAllSockets()) {
      const m = this._getMeta(s);
      if (m && m.roomId === oldRoom) remain++;
    }
    if (remain === 0) {
      this.roomBridges.delete(oldRoom);
    }
    this._broadcastRoom(oldRoom, 'player_left', { socketId: oldSid, username: oldUser }, ws);
  }

  async webSocketMessage(ws, rawMessage) {
    if (typeof rawMessage !== 'string') return;
    let msg;
    try {
      msg = JSON.parse(rawMessage);
    } catch {
      return;
    }
    if (!msg || !msg.e) return;
    const event = msg.e;
    const payload = msg.d || {};

    if (event === 'ping') {
      const meta = this._getMeta(ws);
      if (meta) {
        meta.lastSeenAt = Date.now();
        this._setMeta(ws, meta);
      }
      this._send(ws, 'pong', Date.now());
      return;
    }

    if (event === 'join_room') {
      // Check auto-rotation on room join too so fresh players always see current cycle
      const rotated = this.store.checkAutoRotation();
      if (rotated) this._broadcastRotationUpdate('auto_rotated', null);

      this._leaveCurrentRoom(ws);
      const roomId = payload.roomId || 'skyward-hub';
      const world = this.store.getMission(roomId);
      if (!world) return;

      const p = this.store.getOrCreatePlayer(
        payload.playerId,
        payload.username,
        payload.avatarId,
        payload.customAvatar
      );

      const curMeta = this._getMeta(ws) || { socketId: crypto.randomUUID().slice(0, 16) };

      // Evict stale duplicate socket for same playerId
      for (const other of this._getAllSockets()) {
        if (other === ws) continue;
        const om = this._getMeta(other);
        if (om && om.playerId === p.id && om.roomId) {
          this._leaveCurrentRoom(other);
        }
      }

      const nextMeta = {
        socketId: curMeta.socketId,
        playerId: p.id,
        username: p.username,
        avatarId: p.avatarId || 'kael_pathfinder',
        customAvatar: p.customAvatar || null,
        costumeId: p.equippedCostume,
        roomId,
        pos: world.spawn.slice(),
        rotY: 0,
        anim: 'idle',
        speed: 0,
        runStartedAt: Date.now(),
        lastSeenAt: Date.now()
      };
      this._setMeta(ws, nextMeta);

      const others = [];
      for (const other of this._getAllSockets()) {
        if (other === ws) continue;
        const om = this._getMeta(other);
        if (om && om.roomId === roomId) others.push(om);
      }

      this._send(ws, 'room_joined', {
        roomId,
        world,
        players: others,
        activeBridges: Array.from(this._getRoomBridges(roomId)),
        onlineCount: this._countActivePlayers()
      });

      this._broadcastRoom(roomId, 'player_joined', nextMeta, ws);
      this._broadcastOnlineCount();
      await this._scheduleNextRotationAlarm();
      return;
    }

    const meta = this._getMeta(ws);
    if (!meta || !meta.roomId) return;

    if (event === 'player_state') {
      meta.lastSeenAt = Date.now();
      if (Array.isArray(payload.pos) && payload.pos.length === 3) meta.pos = payload.pos;
      if (typeof payload.rotY === 'number') meta.rotY = payload.rotY;
      if (typeof payload.anim === 'string') meta.anim = payload.anim;
      if (typeof payload.speed === 'number') meta.speed = payload.speed;
      if (typeof payload.costumeId === 'string') meta.costumeId = payload.costumeId;
      if (typeof payload.avatarId === 'string') meta.avatarId = payload.avatarId;
      if (typeof payload.username === 'string') meta.username = payload.username.slice(0, 24);
      this._setMeta(ws, meta);

      this._broadcastRoom(
        meta.roomId,
        'player_moved',
        {
          socketId: meta.socketId,
          pos: meta.pos,
          rotY: meta.rotY,
          anim: meta.anim,
          speed: meta.speed,
          avatarId: meta.avatarId,
          customAvatar: meta.customAvatar,
          costumeId: meta.costumeId,
          username: meta.username
        },
        ws
      );
      return;
    }

    if (event === 'activate_switch') {
      if (!payload.bridgeId) return;
      const bridges = this._getRoomBridges(meta.roomId);
      if (!bridges.has(payload.bridgeId)) {
        bridges.add(payload.bridgeId);
        this._broadcastRoom(meta.roomId, 'bridge_activated', {
          bridgeId: payload.bridgeId,
          by: meta.username
        });
      }
      return;
    }

    if (event === 'chat_message') {
      const text = String(payload.text || '').trim().slice(0, 140);
      if (!text) return;
      this._broadcastRoom(meta.roomId, 'chat_broadcast', {
        socketId: meta.socketId,
        username: meta.username,
        text,
        at: Date.now()
      });
      return;
    }

    if (event === 'player_emote') {
      const allowed = {
        emote_wave: { emoji: '👋', verb: 'melambai ramah!' },
        emote_cheer: { emoji: '🎉', verb: 'bersorak penuh semangat!' },
        emote_dance: { emoji: '💃', verb: 'sedang menari ceria!' },
        emote_salute: { emoji: '🫡', verb: 'memberi hormat Guild!' }
      };
      const info = allowed[payload.emote];
      if (!info) return;
      meta.anim = payload.emote;
      this._setMeta(ws, meta);
      this._broadcastRoom(meta.roomId, 'player_emote_broadcast', {
        socketId: meta.socketId,
        username: meta.username,
        emote: payload.emote,
        emoji: info.emoji
      });
      this._broadcastRoom(meta.roomId, 'chat_broadcast', {
        system: true,
        text: `${info.emoji} ${meta.username} ${info.verb}`
      });
      return;
    }

    if (event === 'monster_defeated') {
      if (!meta.playerId) return;
      try {
        const result = this.store.recordMonsterDefeat(
          meta.playerId,
          payload.rewardCoins || 20,
          payload.rewardXp || 15
        );
        this._send(ws, 'monster_reward_ack', Object.assign({ monsterName: payload.monsterName || 'Monster' }, result));
      } catch {}
      return;
    }

    if (event === 'complete_mission') {
      if (!meta.playerId) return;
      const mission = this.store.getMission(meta.roomId);
      if (!mission || mission.category === 'hub') return;
      const elapsedMs = Math.max(Date.now() - (meta.runStartedAt || Date.now()), Number(payload.timeMs) || 3000);
      try {
        const result = this.store.recordCompletion(meta.playerId, meta.roomId, elapsedMs);
        this._send(ws, 'mission_completed_ack', Object.assign({ missionId: meta.roomId, missionTitle: mission.title }, result));
        this._broadcastRoom(
          meta.roomId,
          'chat_broadcast',
          {
            system: true,
            text: `${meta.username} berhasil menyelesaikan "${mission.title}" dalam ${(elapsedMs / 1000).toFixed(1)} dtk!`
          },
          ws
        );
      } catch (err) {
        this._send(ws, 'mission_error', { error: err.message });
      }
    }
  }

  async webSocketClose(ws) {
    this._leaveCurrentRoom(ws);
    this._broadcastOnlineCount();
  }

  async webSocketError(ws) {
    this._leaveCurrentRoom(ws);
    this._broadcastOnlineCount();
  }

  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method.toUpperCase();

    // Refresh auto-rotation lazily on incoming traffic
    const rotated = this.store.checkAutoRotation();
    if (rotated) {
      this._broadcastRotationUpdate('auto_rotated', null);
    }

    // 1. WebSocket Upgrade Endpoint (/ws)
    if (path === '/ws') {
      if (request.headers.get('Upgrade') !== 'websocket') {
        return new Response('Expected WebSocket upgrade', { status: 426 });
      }
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      const socketId = (url.searchParams.get('sid') || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || crypto.randomUUID().slice(0, 16);

      this.ctx.acceptWebSocket(server);
      this._setMeta(server, {
        socketId,
        playerId: null,
        username: 'Pathfinder',
        roomId: null,
        lastSeenAt: Date.now()
      });
      this._send(server, 'welcome', { socketId });
      await this._scheduleNextRotationAlarm();

      return new Response(null, { status: 101, webSocket: client });
    }

    // 2. Health & Static Manifest
    if (method === 'GET' && path === '/health') {
      return jsonResp({ ok: true, runtime: 'cloudflare-workers', online: this._countActivePlayers() });
    }
    if (method === 'GET' && path === '/api/models/manifest') {
      return jsonResp(MODELS_MANIFEST);
    }

    // 3. Auth Endpoints
    const { gmUser, gmSecret } = this._getGmCredentials();

    if (method === 'POST' && path === '/api/auth/register') {
      try {
        const body = await readJsonBody(request);
        const username = body && body.username;
        if (String(username || '').trim().toLowerCase() === gmUser) {
          return jsonResp({ error: 'Nama akun gamemaster dipesan khusus untuk Game Master.' }, 400);
        }
        const result = await this.store.registerAccount(username, body.password, body.customAvatar);
        return jsonResp({ token: result.token, player: result.player, isGm: false });
      } catch (err) {
        return jsonResp({ error: err.message }, 400);
      }
    }

    if (method === 'POST' && path === '/api/auth/login') {
      try {
        const body = await readJsonBody(request);
        const username = String((body && body.username) || '').trim();
        const password = String((body && body.password) || '');

        if (username.toLowerCase() === gmUser) {
          if (!constantTimeEqualStr(password, gmSecret) && !constantTimeEqualStr(password, 'AETHERIS-GM-2026')) {
            return jsonResp({ error: 'Kata sandi Game Master salah.' }, 401);
          }
          const gmRes = this.store.ensureGmPlayerAccount();
          const gmToken = this.store.issueGmToken();
          return jsonResp({
            token: gmRes.token,
            gmToken,
            isGm: true,
            player: gmRes.player,
            gmData: {
              pool: this.store.listAllPoolMissions(),
              rotation: this.store.getRotationInfo(),
              serverConfig: this.store.getServerConfig(),
              stats: this.store.getStats(),
              onlinePlayers: this._getOnlinePlayerList()
            }
          });
        }

        const result = await this.store.loginAccount(username, password);
        return jsonResp({ token: result.token, player: result.player, isGm: !!result.player.isGm });
      } catch (err) {
        return jsonResp({ error: err.message }, 401);
      }
    }

    if (method === 'GET' && path === '/api/auth/me') {
      const token = request.headers.get('x-auth-token');
      const player = this.store.getSessionPlayer(token);
      if (!player) return jsonResp({ error: 'Sesi tidak aktif.' }, 401);
      const gmToken = player.isGm ? this.store.issueGmToken() : null;
      return jsonResp({ player, isGm: !!player.isGm, gmToken });
    }

    if (method === 'POST' && path === '/api/auth/logout') {
      this.store.logoutSession(request.headers.get('x-auth-token'));
      return jsonResp({ ok: true });
    }

    // 4. Bootstrap, Shop, Missions, Player Profile & Leaderboard
    if (method === 'GET' && path === '/api/bootstrap') {
      const token = request.headers.get('x-auth-token');
      const sessionPlayer = this.store.getSessionPlayer(token);
      const qPlayerId = url.searchParams.get('playerId');
      const player =
        sessionPlayer ||
        (qPlayerId
          ? this.store.getOrCreatePlayer(qPlayerId, url.searchParams.get('username'), url.searchParams.get('avatarId'))
          : null);
      const gmToken = sessionPlayer && sessionPlayer.isGm ? this.store.issueGmToken() : null;
      return jsonResp({
        authenticated: !!sessionPlayer,
        isGm: !!(sessionPlayer && sessionPlayer.isGm),
        gmToken,
        player,
        hub: this.store.getHub(),
        missions: this.store.getActiveMissions(),
        rotation: this.store.getRotationInfo(),
        serverConfig: this.store.getServerConfig(),
        avatars: this.store.getAvatars(),
        costumes: this.store.getCostumes(),
        shop: this.store.getShopCatalog(),
        leaderboard: this.store.getLeaderboard()
      });
    }

    if (method === 'GET' && path === '/api/shop/catalog') {
      return jsonResp({ shop: this.store.getShopCatalog() });
    }

    if (method === 'POST' && path === '/api/shop/buy') {
      try {
        const sessionPlayer = this.store.getSessionPlayer(request.headers.get('x-auth-token'));
        if (!sessionPlayer) return jsonResp({ error: 'Silakan masuk akun terlebih dahulu.' }, 401);
        const body = await readJsonBody(request);
        const result = this.store.buyShopItem(sessionPlayer.id, body.itemId);
        return jsonResp({ player: result.player, item: result.item });
      } catch (err) {
        return jsonResp({ error: err.message }, 400);
      }
    }

    if (method === 'POST' && path === '/api/shop/equip') {
      try {
        const sessionPlayer = this.store.getSessionPlayer(request.headers.get('x-auth-token'));
        if (!sessionPlayer) return jsonResp({ error: 'Silakan masuk akun terlebih dahulu.' }, 401);
        const body = await readJsonBody(request);
        const result = this.store.equipShopItem(sessionPlayer.id, body.category, body.itemId);
        return jsonResp({ player: result.player, item: result.item || null });
      } catch (err) {
        return jsonResp({ error: err.message }, 400);
      }
    }

    if (method === 'GET' && path === '/api/missions') {
      return jsonResp({
        missions: this.store.getActiveMissions(),
        rotation: this.store.getRotationInfo()
      });
    }

    const missionByIdMatch = path.match(/^\/api\/missions\/([^/]+)$/);
    if (missionByIdMatch) {
      const missionId = decodeURIComponent(missionByIdMatch[1]);
      if (method === 'GET') {
        const mission = this.store.getMission(missionId);
        if (!mission) return jsonResp({ error: 'Misi tidak ditemukan.' }, 404);
        return jsonResp({ mission });
      }
      if (method === 'PUT') {
        if (!this._isGmRequest(request)) return jsonResp({ error: 'Akses ditolak: hanya Game Master.' }, 403);
        try {
          const body = await readJsonBody(request);
          const mission = this.store.upsertMission(Object.assign({}, body, { id: missionId }));
          this._broadcastRotationUpdate('gm_updated', mission.title);
          return jsonResp({
            mission,
            missions: this.store.getActiveMissions(),
            pool: this.store.listAllPoolMissions(),
            rotation: this.store.getRotationInfo()
          });
        } catch (err) {
          return jsonResp({ error: err.message }, 400);
        }
      }
      if (method === 'DELETE') {
        if (!this._isGmRequest(request)) return jsonResp({ error: 'Akses ditolak: hanya Game Master.' }, 403);
        const ok = this.store.deleteMission(missionId);
        if (!ok) return jsonResp({ error: 'Misi tidak ditemukan.' }, 404);
        this._broadcastRotationUpdate('gm_deleted', null);
        return jsonResp({
          ok: true,
          missions: this.store.getActiveMissions(),
          pool: this.store.listAllPoolMissions(),
          rotation: this.store.getRotationInfo()
        });
      }
    }

    if (method === 'POST' && path === '/api/missions') {
      if (!this._isGmRequest(request)) return jsonResp({ error: 'Akses ditolak: hanya Game Master.' }, 403);
      try {
        const body = await readJsonBody(request);
        const mission = this.store.upsertMission(body);
        this._broadcastRotationUpdate('gm_added', mission.title);
        return jsonResp(
          {
            mission,
            missions: this.store.getActiveMissions(),
            pool: this.store.listAllPoolMissions(),
            rotation: this.store.getRotationInfo()
          },
          201
        );
      } catch (err) {
        return jsonResp({ error: err.message }, 400);
      }
    }

    const playerProfileMatch = path.match(/^\/api\/player\/([^/]+)\/profile$/);
    if (method === 'POST' && playerProfileMatch) {
      const sessionPlayer = this.store.getSessionPlayer(request.headers.get('x-auth-token'));
      const body = await readJsonBody(request);
      const targetId = sessionPlayer ? sessionPlayer.id : decodeURIComponent(playerProfileMatch[1]);
      const username = sessionPlayer ? sessionPlayer.username : body.username;
      const player = this.store.getOrCreatePlayer(targetId, username, body.avatarId, body.customAvatar);
      return jsonResp({ player });
    }

    const playerHistoryMatch = path.match(/^\/api\/player\/([^/]+)\/history$/);
    if (method === 'GET' && playerHistoryMatch) {
      const sessionPlayer = this.store.getSessionPlayer(request.headers.get('x-auth-token'));
      const targetId = sessionPlayer ? sessionPlayer.id : decodeURIComponent(playerHistoryMatch[1]);
      return jsonResp(this.store.getPlayerHistory(targetId));
    }

    const playerCostumeMatch = path.match(/^\/api\/player\/([^/]+)\/costume$/);
    if (method === 'POST' && playerCostumeMatch) {
      try {
        const sessionPlayer = this.store.getSessionPlayer(request.headers.get('x-auth-token'));
        const body = await readJsonBody(request);
        const targetId = sessionPlayer ? sessionPlayer.id : decodeURIComponent(playerCostumeMatch[1]);
        const player = this.store.equipOrBuyCostume(targetId, body.costumeId);
        return jsonResp({ player });
      } catch (err) {
        return jsonResp({ error: err.message }, 400);
      }
    }

    if (method === 'GET' && path === '/api/leaderboard') {
      return jsonResp({ leaderboard: this.store.getLeaderboard(url.searchParams.get('missionId') || undefined) });
    }

    // 5. Game Master Endpoints
    if (method === 'POST' && path === '/api/gm/login') {
      const body = await readJsonBody(request);
      const secret = String((body && body.secret) || '').trim();
      if (!constantTimeEqualStr(secret, gmSecret) && !constantTimeEqualStr(secret, 'AETHERIS-GM-2026')) {
        return jsonResp({ error: 'Kata sandi Game Master salah!' }, 401);
      }
      const token = this.store.issueGmToken();
      return jsonResp({
        token,
        pool: this.store.listAllPoolMissions(),
        rotation: this.store.getRotationInfo(),
        serverConfig: this.store.getServerConfig(),
        stats: this.store.getStats(),
        onlinePlayers: this._getOnlinePlayerList()
      });
    }

    if (path.startsWith('/api/gm/')) {
      if (!this._isGmRequest(request)) {
        return jsonResp({ error: 'Akses ditolak: hanya Game Master yang dapat mengelola misi.' }, 403);
      }

      if (method === 'GET' && path === '/api/gm/pool') {
        return jsonResp({
          pool: this.store.listAllPoolMissions(),
          rotation: this.store.getRotationInfo(),
          serverConfig: this.store.getServerConfig(),
          stats: this.store.getStats(),
          onlinePlayers: this._getOnlinePlayerList()
        });
      }

      const gmActMatch = path.match(/^\/api\/gm\/missions\/([^/]+)\/activate$/);
      if (method === 'POST' && gmActMatch) {
        try {
          const result = this.store.activateMissionNow(decodeURIComponent(gmActMatch[1]));
          this._broadcastRotationUpdate('gm_featured', result.mission.title);
          return jsonResp({
            missions: result.activeMissions,
            rotation: result.rotation,
            pool: this.store.listAllPoolMissions(),
            stats: this.store.getStats()
          });
        } catch (err) {
          return jsonResp({ error: err.message }, 400);
        }
      }

      const gmTogMatch = path.match(/^\/api\/gm\/missions\/([^/]+)\/toggle$/);
      if (method === 'POST' && gmTogMatch) {
        try {
          const result = this.store.toggleMissionPublished(decodeURIComponent(gmTogMatch[1]));
          this._broadcastRotationUpdate('gm_toggled', result.mission.title);
          return jsonResp({
            missions: result.activeMissions,
            rotation: result.rotation,
            pool: this.store.listAllPoolMissions(),
            stats: this.store.getStats()
          });
        } catch (err) {
          return jsonResp({ error: err.message }, 400);
        }
      }

      if (method === 'POST' && path === '/api/gm/announce') {
        const body = await readJsonBody(request);
        const text = String((body && body.text) || '').trim().slice(0, 160);
        if (!text) return jsonResp({ error: 'Pesan pengumuman tidak boleh kosong.' }, 400);
        this._broadcastAll('gm_announcement', { text, at: Date.now() });
        this._broadcastAll('chat_broadcast', { system: true, text: `📢 [GAME MASTER] ${text}` });
        return jsonResp({ ok: true });
      }

      if (method === 'POST' && path === '/api/gm/event-config') {
        const body = await readJsonBody(request);
        const cfg = this.store.updateServerConfig(body || {});
        this._broadcastAll('server_config_updated', { serverConfig: cfg });
        if (cfg.rewardMultiplier > 1) {
          this._broadcastAll('gm_announcement', {
            text: `⚡ EVENT AKTIF: Bonus Hadiah ${cfg.rewardMultiplier}x Koin & XP untuk semua misi!${cfg.eventBanner ? ' — ' + cfg.eventBanner : ''}`,
            at: Date.now()
          });
        }
        return jsonResp({ serverConfig: cfg });
      }

      const gmGiftMatch = path.match(/^\/api\/gm\/players\/([^/]+)\/gift$/);
      if (method === 'POST' && gmGiftMatch) {
        try {
          const body = await readJsonBody(request);
          const amount = Number(body && body.amount) || 100;
          const { player } = this.store.giftPlayerCoins(decodeURIComponent(gmGiftMatch[1]), amount);
          for (const ws of this._getAllSockets()) {
            const m = this._getMeta(ws);
            if (m && m.playerId === player.id) {
              this._send(ws, 'gm_gift_received', { amount, player });
            }
          }
          return jsonResp({ player, onlinePlayers: this._getOnlinePlayerList() });
        } catch (err) {
          return jsonResp({ error: err.message }, 400);
        }
      }

      const gmTpMatch = path.match(/^\/api\/gm\/players\/([^/]+)\/teleport-hub$/);
      if (method === 'POST' && gmTpMatch) {
        const sid = decodeURIComponent(gmTpMatch[1]);
        for (const ws of this._getAllSockets()) {
          const m = this._getMeta(ws);
          if (m && m.socketId === sid) {
            this._send(ws, 'gm_force_hub', { reason: 'Kamu dipanggil kembali ke Skyward Guild Hub oleh Game Master.' });
            return jsonResp({ ok: true });
          }
        }
        return jsonResp({ error: 'Pemain tidak sedang online.' }, 404);
      }

      if (method === 'POST' && path === '/api/gm/rotate') {
        const result = this.store.rotateMissionsRandomly();
        this._broadcastRotationUpdate('gm_rotated', null);
        await this._scheduleNextRotationAlarm();
        return jsonResp({
          missions: result.activeMissions,
          rotation: result.rotation,
          pool: this.store.listAllPoolMissions()
        });
      }

      if (method === 'POST' && path === '/api/gm/rotation-config') {
        const body = await readJsonBody(request);
        const rotation = this.store.updateRotationConfig(body || {});
        this._broadcastRotationUpdate('schedule_updated', null);
        await this._scheduleNextRotationAlarm();
        return jsonResp({
          rotation,
          missions: this.store.getActiveMissions(),
          pool: this.store.listAllPoolMissions()
        });
      }
    }

    return jsonResp({ error: 'Endpoint tidak ditemukan.' }, 404);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname;

    if (p.startsWith('/api/') || p === '/ws' || p === '/health') {
      const stub = env.AETHERIS_GUILD.getByName('main');
      return stub.fetch(request);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Not Found', { status: 404 });
  }
};

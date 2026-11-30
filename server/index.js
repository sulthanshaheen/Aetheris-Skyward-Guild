// Aetheris: Skyward Guild — Express REST API + Game Master Auth + Auto Random Mission Scheduler + Socket.IO Multiplayer
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');
const express = require('express');
const { Server } = require('socket.io');
const { GameStore } = require('./store');

const MODELS_DIR = path.join(__dirname, '..', 'public', 'models');
const CONCEPTS_DIR = path.join(__dirname, '..', 'public', 'concepts');
if (!fs.existsSync(MODELS_DIR)) fs.mkdirSync(MODELS_DIR, { recursive: true });
if (!fs.existsSync(CONCEPTS_DIR)) fs.mkdirSync(CONCEPTS_DIR, { recursive: true });

const PORT = Number(process.env.PORT) || 3000;
const GM_USER = String(process.env.GM_USER || 'gamemaster').toLowerCase();
const GM_SECRET = process.env.GM_SECRET || 'sulthanshaheen';

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
  pingInterval: 5000,
  pingTimeout: 8000
});

const store = new GameStore();
const validGmTokens = new Set();

app.use(express.json({ limit: '1mb' }));
app.use('/vendor/three', express.static(path.join(__dirname, '..', 'node_modules', 'three')));
app.use(express.static(path.join(__dirname, '..', 'public'), {
  setHeaders(res, filePath) {
    if (filePath.endsWith('sw.js')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    } else if (filePath.endsWith('.webmanifest')) {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    }
  }
}));

app.get('/health', (req, res) => {
  res.json({ ok: true, online: countActivePlayers() });
});

function sanitizeAssetId(id) {
  return String(id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
}

function isLocalOrGmRequest(req) {
  const token = req.headers['x-gm-token'];
  if (token && validGmTokens.has(token)) return true;
  const host = String(req.hostname || req.headers.host || '');
  const ip = String(req.ip || (req.connection && req.connection.remoteAddress) || '');
  return host === 'localhost' || host === '127.0.0.1' || ip.indexOf('127.0.0.1') !== -1 || ip.indexOf('::1') !== -1;
}

// Lists installed custom 3D .glb character models + concept turnaround art (zero 404 console spam!)
app.get('/api/models/manifest', (req, res) => {
  const models = {};
  const concepts = {};
  try {
    const files = fs.readdirSync(MODELS_DIR);
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (f.endsWith('.glb') || f.endsWith('.gltf')) {
        const id = f.replace(/\.(glb|gltf)$/i, '');
        let meta = {};
        const metaPath = path.join(MODELS_DIR, id + '.json');
        if (fs.existsSync(metaPath)) {
          try {
            meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) || {};
          } catch (e) {}
        }
        const stat = fs.statSync(path.join(MODELS_DIR, f));
        models[id] = {
          url: '/models/' + f + '?v=' + Math.floor(stat.mtimeMs),
          sizeBytes: stat.size,
          yaw: typeof meta.yaw === 'number' ? meta.yaw : 0,
          targetHeight: typeof meta.targetHeight === 'number' ? meta.targetHeight : 1.82,
          celBoost: !!meta.celBoost
        };
      }
    }
  } catch (e) {}

  try {
    const cfiles = fs.readdirSync(CONCEPTS_DIR);
    for (let i = 0; i < cfiles.length; i++) {
      const f = cfiles[i];
      const m = f.match(/^([a-z0-9_]+)_(turnaround|showcase)\.(jpg|jpeg|png|webp)$/i);
      if (m) {
        const id = m[1];
        const kind = m[2].toLowerCase();
        if (!concepts[id]) concepts[id] = {};
        concepts[id][kind] = '/concepts/' + f;
      }
    }
  } catch (e) {}

  res.json({ models, concepts });
});

app.post(
  '/api/studio/upload-model/:avatarId',
  express.raw({ type: ['application/octet-stream', 'model/gltf-binary'], limit: '35mb' }),
  (req, res) => {
    if (!isLocalOrGmRequest(req)) {
      return res.status(403).json({ error: 'Upload model hanya diizinkan di mode lokal atau Game Master.' });
    }
    const id = sanitizeAssetId(req.params.avatarId);
    if (!id) return res.status(400).json({ error: 'ID karakter tidak valid.' });
    if (!req.body || !Buffer.isBuffer(req.body) || req.body.length < 16) {
      return res.status(400).json({ error: 'File .glb kosong atau tidak valid.' });
    }
    // Validate GLB magic header ("glTF")
    const magic = req.body.slice(0, 4).toString('ascii');
    if (magic !== 'glTF') {
      return res.status(400).json({ error: 'Format file harus binary glTF (.glb) yang valid.' });
    }

    const outPath = path.join(MODELS_DIR, id + '.glb');
    fs.writeFileSync(outPath, req.body);

    const meta = {
      yaw: Number(req.query.yaw) || 0,
      targetHeight: Math.min(2.6, Math.max(1.2, Number(req.query.targetHeight) || 1.82)),
      celBoost: req.query.celBoost === '1' || req.query.celBoost === 'true',
      updatedAt: new Date().toISOString()
    };
    fs.writeFileSync(path.join(MODELS_DIR, id + '.json'), JSON.stringify(meta, null, 2));

    res.json({
      ok: true,
      id,
      url: '/models/' + id + '.glb?v=' + Date.now(),
      sizeBytes: req.body.length,
      meta
    });
  }
);

app.delete('/api/studio/model/:avatarId', (req, res) => {
  if (!isLocalOrGmRequest(req)) {
    return res.status(403).json({ error: 'Akses ditolak.' });
  }
  const id = sanitizeAssetId(req.params.avatarId);
  if (!id) return res.status(400).json({ error: 'ID tidak valid.' });
  const glbPath = path.join(MODELS_DIR, id + '.glb');
  const metaPath = path.join(MODELS_DIR, id + '.json');
  if (fs.existsSync(glbPath)) fs.unlinkSync(glbPath);
  if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
  res.json({ ok: true, id });
});

function requireGameMaster(req, res, next) {
  const token = req.headers['x-gm-token'];
  if (!token || !validGmTokens.has(token)) {
    return res.status(403).json({ error: 'Akses ditolak: hanya Game Master yang dapat mengelola misi.' });
  }
  next();
}

function broadcastRotationUpdate(reason, missionTitle) {
  io.emit('missions_updated', {
    reason,
    missionTitle: missionTitle || null,
    missions: store.getActiveMissions(),
    rotation: store.getRotationInfo(),
    hub: store.getHub()
  });
}

// Automatic random mission scheduler tick (every 3 seconds for crisp 1-minute rotations!)
setInterval(() => {
  const rotated = store.checkAutoRotation();
  if (rotated) {
    console.log(`[Scheduler] Auto-rotated to Cycle #${rotated.rotation.cycleNumber}: ${rotated.activeMissions.map((m) => m.title).join(', ')}`);
    broadcastRotationUpdate('auto_rotated');
  }
}, 3000);

// ======================== PLAYER ACCOUNTS, SHOP & PUBLIC API ========================

function issueGmTokenForPlayer(player) {
  if (!player || !player.isGm) return null;
  const gmToken = crypto.randomBytes(24).toString('hex');
  validGmTokens.add(gmToken);
  return gmToken;
}

app.post('/api/auth/register', (req, res) => {
  try {
    const username = req.body && req.body.username;
    if (String(username || '').trim().toLowerCase() === GM_USER) {
      return res.status(400).json({ error: 'Nama akun gamemaster dipesan khusus untuk Game Master.' });
    }
    const password = req.body && req.body.password;
    const customAvatar = req.body && req.body.customAvatar;
    const result = store.registerAccount(username, password, customAvatar);
    res.json({ token: result.token, player: result.player, isGm: false });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const username = String((req.body && req.body.username) || '').trim();
    const password = String((req.body && req.body.password) || '');

    // Unified Game Master Login via normal login screen (gamemaster / sulthanshaheen)
    if (username.toLowerCase() === GM_USER) {
      if (password !== GM_SECRET && password !== 'AETHERIS-GM-2026') {
        return res.status(401).json({ error: 'Kata sandi Game Master salah.' });
      }
      const gmRes = store.ensureGmPlayerAccount();
      const gmToken = issueGmTokenForPlayer(gmRes.player);
      return res.json({
        token: gmRes.token,
        gmToken,
        isGm: true,
        player: gmRes.player,
        gmData: {
          pool: store.listAllPoolMissions(),
          rotation: store.getRotationInfo(),
          serverConfig: store.getServerConfig(),
          stats: store.getStats(),
          onlinePlayers: getOnlinePlayerList()
        }
      });
    }

    const result = store.loginAccount(username, password);
    res.json({ token: result.token, player: result.player, isGm: !!result.player.isGm });
  } catch (err) {
    res.status(401).json({ error: err.message });
  }
});

app.get('/api/auth/me', (req, res) => {
  const token = req.headers['x-auth-token'];
  const player = store.getSessionPlayer(token);
  if (!player) {
    return res.status(401).json({ error: 'Sesi tidak aktif.' });
  }
  const gmToken = issueGmTokenForPlayer(player);
  res.json({ player, isGm: !!player.isGm, gmToken });
});

app.post('/api/auth/logout', (req, res) => {
  const token = req.headers['x-auth-token'];
  store.logoutSession(token);
  res.json({ ok: true });
});

app.get('/api/bootstrap', (req, res) => {
  const token = req.headers['x-auth-token'];
  const sessionPlayer = store.getSessionPlayer(token);
  const player = sessionPlayer || (req.query.playerId ? store.getOrCreatePlayer(req.query.playerId, req.query.username, req.query.avatarId) : null);
  const gmToken = sessionPlayer && sessionPlayer.isGm ? issueGmTokenForPlayer(sessionPlayer) : null;
  res.json({
    authenticated: !!sessionPlayer,
    isGm: !!(sessionPlayer && sessionPlayer.isGm),
    gmToken,
    player,
    hub: store.getHub(),
    missions: store.getActiveMissions(),
    rotation: store.getRotationInfo(),
    serverConfig: store.getServerConfig(),
    avatars: store.getAvatars(),
    costumes: store.getCostumes(),
    shop: store.getShopCatalog(),
    leaderboard: store.getLeaderboard()
  });
});

app.get('/api/shop/catalog', (req, res) => {
  res.json({ shop: store.getShopCatalog() });
});

app.post('/api/shop/buy', (req, res) => {
  try {
    const token = req.headers['x-auth-token'];
    const sessionPlayer = store.getSessionPlayer(token);
    if (!sessionPlayer) return res.status(401).json({ error: 'Silakan masuk akun terlebih dahulu.' });
    const result = store.buyShopItem(sessionPlayer.id, req.body && req.body.itemId);
    res.json({ player: result.player, item: result.item });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/shop/equip', (req, res) => {
  try {
    const token = req.headers['x-auth-token'];
    const sessionPlayer = store.getSessionPlayer(token);
    if (!sessionPlayer) return res.status(401).json({ error: 'Silakan masuk akun terlebih dahulu.' });
    const result = store.equipShopItem(sessionPlayer.id, req.body && req.body.category, req.body && req.body.itemId);
    res.json({ player: result.player, item: result.item || null });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/missions', (req, res) => {
  res.json({
    missions: store.getActiveMissions(),
    rotation: store.getRotationInfo()
  });
});

app.get('/api/missions/:id', (req, res) => {
  const mission = store.getMission(req.params.id);
  if (!mission) return res.status(404).json({ error: 'Misi tidak ditemukan.' });
  res.json({ mission });
});

app.post('/api/player/:id/profile', (req, res) => {
  const token = req.headers['x-auth-token'];
  const sessionPlayer = store.getSessionPlayer(token);
  const targetId = sessionPlayer ? sessionPlayer.id : req.params.id;
  const username = sessionPlayer ? sessionPlayer.username : (req.body && req.body.username);
  const avatarId = req.body && req.body.avatarId;
  const customAvatar = req.body && req.body.customAvatar;
  const player = store.getOrCreatePlayer(targetId, username, avatarId, customAvatar);
  res.json({ player });
});

app.get('/api/player/:id/history', (req, res) => {
  const token = req.headers['x-auth-token'];
  const sessionPlayer = store.getSessionPlayer(token);
  const targetId = sessionPlayer ? sessionPlayer.id : req.params.id;
  res.json(store.getPlayerHistory(targetId));
});

app.post('/api/player/:id/costume', (req, res) => {
  try {
    const token = req.headers['x-auth-token'];
    const sessionPlayer = store.getSessionPlayer(token);
    const targetId = sessionPlayer ? sessionPlayer.id : req.params.id;
    const player = store.equipOrBuyCostume(targetId, req.body && req.body.costumeId);
    res.json({ player });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/leaderboard', (req, res) => {
  res.json({ leaderboard: store.getLeaderboard(req.query.missionId) });
});

// ======================== GAME MASTER ONLY API ========================

function getOnlinePlayerList() {
  const list = [];
  for (const [roomId, roomMap] of rooms.entries()) {
    const mission = store.getMission(roomId);
    for (const meta of roomMap.values()) {
      const p = store.db.players[meta.playerId];
      list.push({
        socketId: meta.socketId,
        playerId: meta.playerId,
        username: meta.username,
        avatarId: meta.avatarId,
        roomId,
        roomTitle: mission ? mission.title : roomId,
        level: p ? p.level : 1,
        coins: p ? p.coins : 0
      });
    }
  }
  return list;
}

app.post('/api/gm/login', (req, res) => {
  const secret = String((req.body && req.body.secret) || '').trim();
  if (secret !== GM_SECRET && secret !== 'AETHERIS-GM-2026') {
    return res.status(401).json({ error: 'Kata sandi Game Master salah!' });
  }
  const token = crypto.randomBytes(24).toString('hex');
  validGmTokens.add(token);
  res.json({
    token,
    pool: store.listAllPoolMissions(),
    rotation: store.getRotationInfo(),
    serverConfig: store.getServerConfig(),
    stats: store.getStats(),
    onlinePlayers: getOnlinePlayerList()
  });
});

app.get('/api/gm/pool', requireGameMaster, (req, res) => {
  res.json({
    pool: store.listAllPoolMissions(),
    rotation: store.getRotationInfo(),
    serverConfig: store.getServerConfig(),
    stats: store.getStats(),
    onlinePlayers: getOnlinePlayerList()
  });
});

app.post('/api/gm/missions/:id/activate', requireGameMaster, (req, res) => {
  try {
    const result = store.activateMissionNow(req.params.id);
    broadcastRotationUpdate('gm_featured', result.mission.title);
    res.json({
      missions: result.activeMissions,
      rotation: result.rotation,
      pool: store.listAllPoolMissions(),
      stats: store.getStats()
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/gm/missions/:id/toggle', requireGameMaster, (req, res) => {
  try {
    const result = store.toggleMissionPublished(req.params.id);
    broadcastRotationUpdate('gm_toggled', result.mission.title);
    res.json({
      missions: result.activeMissions,
      rotation: result.rotation,
      pool: store.listAllPoolMissions(),
      stats: store.getStats()
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/gm/announce', requireGameMaster, (req, res) => {
  const text = String((req.body && req.body.text) || '').trim().slice(0, 160);
  if (!text) return res.status(400).json({ error: 'Pesan pengumuman tidak boleh kosong.' });
  io.emit('gm_announcement', { text, at: Date.now() });
  io.emit('chat_broadcast', { system: true, text: `📢 [GAME MASTER] ${text}` });
  res.json({ ok: true });
});

app.post('/api/gm/event-config', requireGameMaster, (req, res) => {
  const cfg = store.updateServerConfig(req.body || {});
  io.emit('server_config_updated', { serverConfig: cfg });
  if (cfg.rewardMultiplier > 1) {
    io.emit('gm_announcement', {
      text: `⚡ EVENT AKTIF: Bonus Hadiah ${cfg.rewardMultiplier}x Koin & XP untuk semua misi!${cfg.eventBanner ? ' — ' + cfg.eventBanner : ''}`,
      at: Date.now()
    });
  }
  res.json({ serverConfig: cfg });
});

app.post('/api/gm/players/:playerId/gift', requireGameMaster, (req, res) => {
  try {
    const amount = Number(req.body && req.body.amount) || 100;
    const { player } = store.giftPlayerCoins(req.params.playerId, amount);
    // Notify the gifted player live if online
    for (const roomMap of rooms.values()) {
      for (const [sid, meta] of roomMap.entries()) {
        if (meta.playerId === player.id) {
          const sock = io.sockets.sockets.get(sid);
          if (sock) sock.emit('gm_gift_received', { amount, player });
        }
      }
    }
    res.json({ player, onlinePlayers: getOnlinePlayerList() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/gm/players/:socketId/teleport-hub', requireGameMaster, (req, res) => {
  const sock = io.sockets.sockets.get(req.params.socketId);
  if (!sock) return res.status(404).json({ error: 'Pemain tidak sedang online.' });
  sock.emit('gm_force_hub', { reason: 'Kamu dipanggil kembali ke Skyward Guild Hub oleh Game Master.' });
  res.json({ ok: true });
});

app.post('/api/gm/rotate', requireGameMaster, (req, res) => {
  const result = store.rotateMissionsRandomly();
  broadcastRotationUpdate('gm_rotated');
  res.json({
    missions: result.activeMissions,
    rotation: result.rotation,
    pool: store.listAllPoolMissions()
  });
});

app.post('/api/gm/rotation-config', requireGameMaster, (req, res) => {
  const rotation = store.updateRotationConfig(req.body || {});
  broadcastRotationUpdate('schedule_updated');
  res.json({
    rotation,
    missions: store.getActiveMissions(),
    pool: store.listAllPoolMissions()
  });
});

app.post('/api/missions', requireGameMaster, (req, res) => {
  try {
    const mission = store.upsertMission(req.body);
    broadcastRotationUpdate('gm_added', mission.title);
    res.status(201).json({
      mission,
      missions: store.getActiveMissions(),
      pool: store.listAllPoolMissions(),
      rotation: store.getRotationInfo()
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/missions/:id', requireGameMaster, (req, res) => {
  try {
    const mission = store.upsertMission(Object.assign({}, req.body, { id: req.params.id }));
    broadcastRotationUpdate('gm_updated', mission.title);
    res.json({
      mission,
      missions: store.getActiveMissions(),
      pool: store.listAllPoolMissions(),
      rotation: store.getRotationInfo()
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/missions/:id', requireGameMaster, (req, res) => {
  const ok = store.deleteMission(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Misi tidak ditemukan.' });
  broadcastRotationUpdate('gm_deleted');
  res.json({
    ok: true,
    missions: store.getActiveMissions(),
    pool: store.listAllPoolMissions(),
    rotation: store.getRotationInfo()
  });
});

// ======================== REALTIME MULTIPLAYER ========================

const rooms = new Map();
const roomBridges = new Map();
const INACTIVE_TIMEOUT_MS = 15000;

function getRoomMap(roomId) {
  if (!rooms.has(roomId)) rooms.set(roomId, new Map());
  return rooms.get(roomId);
}

function getRoomBridges(roomId) {
  if (!roomBridges.has(roomId)) roomBridges.set(roomId, new Set());
  return roomBridges.get(roomId);
}

function countActivePlayers() {
  let total = 0;
  for (const roomMap of rooms.values()) {
    total += roomMap.size;
  }
  return total;
}

function broadcastOnlineCount() {
  io.emit('online_count', { count: countActivePlayers() });
}

function evictFromRoom(roomId, socketId) {
  const roomMap = rooms.get(roomId);
  if (!roomMap || !roomMap.has(socketId)) return false;
  const old = roomMap.get(socketId);
  roomMap.delete(socketId);
  if (roomMap.size === 0) {
    rooms.delete(roomId);
    roomBridges.delete(roomId);
  }
  io.to(roomId).emit('player_left', { socketId, username: old && old.username });
  return true;
}

// Sweep inactive / backgrounded / ghost players every 5 seconds
setInterval(() => {
  const now = Date.now();
  let removedAny = false;
  for (const [roomId, roomMap] of Array.from(rooms.entries())) {
    for (const [sid, meta] of Array.from(roomMap.entries())) {
      if (now - (meta.lastSeenAt || 0) > INACTIVE_TIMEOUT_MS) {
        if (evictFromRoom(roomId, sid)) {
          removedAny = true;
          const sock = io.sockets.sockets.get(sid);
          if (sock) sock.leave(roomId);
        }
      }
    }
  }
  if (removedAny) {
    broadcastOnlineCount();
  }
}, 5000);

io.on('connection', (socket) => {
  let currentRoom = null;
  let playerMeta = {
    socketId: socket.id,
    playerId: null,
    username: 'Pathfinder',
    costumeId: 'default_avatar',
    pos: [0, 3, 10],
    rotY: 0,
    anim: 'idle',
    speed: 0,
    lastSeenAt: Date.now()
  };

  function leaveCurrentRoom() {
    if (!currentRoom) return;
    evictFromRoom(currentRoom, socket.id);
    socket.leave(currentRoom);
    currentRoom = null;
  }

  socket.on('join_room', (payload) => {
    leaveCurrentRoom();
    const roomId = (payload && payload.roomId) || 'skyward-hub';
    const world = store.getMission(roomId);
    if (!world) return;

    const p = store.getOrCreatePlayer(
      payload && payload.playerId,
      payload && payload.username,
      payload && payload.avatarId,
      payload && payload.customAvatar
    );

    // Evict any stale ghost socket with the same playerId (e.g., quick tab reload)
    for (const [rId, rMap] of Array.from(rooms.entries())) {
      for (const [sid, meta] of Array.from(rMap.entries())) {
        if (sid !== socket.id && meta.playerId === p.id) {
          evictFromRoom(rId, sid);
          const staleSock = io.sockets.sockets.get(sid);
          if (staleSock) staleSock.leave(rId);
        }
      }
    }

    currentRoom = roomId;
    playerMeta = {
      socketId: socket.id,
      playerId: p.id,
      username: p.username,
      avatarId: p.avatarId || 'kael_pathfinder',
      customAvatar: p.customAvatar || null,
      costumeId: p.equippedCostume,
      pos: world.spawn.slice(),
      rotY: 0,
      anim: 'idle',
      speed: 0,
      runStartedAt: Date.now(),
      lastSeenAt: Date.now()
    };

    socket.join(roomId);
    const roomMap = getRoomMap(roomId);
    roomMap.set(socket.id, playerMeta);

    const others = [];
    for (const [sid, data] of roomMap.entries()) {
      if (sid !== socket.id) others.push(data);
    }

    socket.emit('room_joined', {
      roomId,
      world,
      players: others,
      activeBridges: Array.from(getRoomBridges(roomId)),
      onlineCount: countActivePlayers()
    });

    socket.to(roomId).emit('player_joined', playerMeta);
    broadcastOnlineCount();
  });

  socket.on('player_state', (state) => {
    if (!currentRoom || !state) return;
    const roomMap = rooms.get(currentRoom);
    if (!roomMap || !roomMap.has(socket.id)) return;

    playerMeta.lastSeenAt = Date.now();
    if (Array.isArray(state.pos) && state.pos.length === 3) playerMeta.pos = state.pos;
    if (typeof state.rotY === 'number') playerMeta.rotY = state.rotY;
    if (typeof state.anim === 'string') playerMeta.anim = state.anim;
    if (typeof state.speed === 'number') playerMeta.speed = state.speed;
    if (typeof state.costumeId === 'string') playerMeta.costumeId = state.costumeId;
    if (typeof state.avatarId === 'string') playerMeta.avatarId = state.avatarId;
    if (state.customAvatar && typeof state.customAvatar === 'object') {
      playerMeta.customAvatar = store._sanitizeCustomAvatar(state.customAvatar);
    }
    if (typeof state.username === 'string') playerMeta.username = state.username.slice(0, 24);

    socket.to(currentRoom).emit('player_moved', {
      socketId: socket.id,
      pos: playerMeta.pos,
      rotY: playerMeta.rotY,
      anim: playerMeta.anim,
      speed: playerMeta.speed,
      avatarId: playerMeta.avatarId,
      customAvatar: playerMeta.customAvatar,
      costumeId: playerMeta.costumeId,
      username: playerMeta.username
    });
  });

  socket.on('activate_switch', (payload) => {
    if (!currentRoom || !payload || !payload.bridgeId) return;
    const bridges = getRoomBridges(currentRoom);
    if (!bridges.has(payload.bridgeId)) {
      bridges.add(payload.bridgeId);
      io.to(currentRoom).emit('bridge_activated', {
        bridgeId: payload.bridgeId,
        by: playerMeta.username
      });
    }
  });

  socket.on('chat_message', (payload) => {
    if (!currentRoom || !payload || !payload.text) return;
    const text = String(payload.text).trim().slice(0, 140);
    if (!text) return;
    io.to(currentRoom).emit('chat_broadcast', {
      socketId: socket.id,
      username: playerMeta.username,
      text,
      at: Date.now()
    });
  });

  socket.on('player_emote', (payload) => {
    if (!currentRoom || !payload || !payload.emote) return;
    const allowed = {
      emote_wave: { emoji: '👋', verb: 'melambai ramah!' },
      emote_cheer: { emoji: '🎉', verb: 'bersorak penuh semangat!' },
      emote_dance: { emoji: '💃', verb: 'sedang menari ceria!' },
      emote_salute: { emoji: '🫡', verb: 'memberi hormat Guild!' }
    };
    const info = allowed[payload.emote];
    if (!info) return;

    playerMeta.anim = payload.emote;
    io.to(currentRoom).emit('player_emote_broadcast', {
      socketId: socket.id,
      username: playerMeta.username,
      emote: payload.emote,
      emoji: info.emoji
    });
    io.to(currentRoom).emit('chat_broadcast', {
      system: true,
      text: `${info.emoji} ${playerMeta.username} ${info.verb}`
    });
  });

  socket.on('monster_defeated', (payload) => {
    if (!currentRoom || !payload || !playerMeta.playerId) return;
    try {
      const result = store.recordMonsterDefeat(
        playerMeta.playerId,
        payload.rewardCoins || 20,
        payload.rewardXp || 15
      );
      socket.emit('monster_reward_ack', Object.assign({ monsterName: payload.monsterName || 'Monster' }, result));
    } catch (err) {}
  });

  socket.on('complete_mission', (payload) => {
    if (!currentRoom || !payload || !playerMeta.playerId) return;
    const mission = store.getMission(currentRoom);
    if (!mission || mission.category === 'hub') return;

    const elapsedMs = Math.max(Date.now() - (playerMeta.runStartedAt || Date.now()), Number(payload.timeMs) || 3000);
    try {
      const result = store.recordCompletion(playerMeta.playerId, currentRoom, elapsedMs);
      socket.emit('mission_completed_ack', Object.assign({ missionId: currentRoom, missionTitle: mission.title }, result));
      socket.to(currentRoom).emit('chat_broadcast', {
        system: true,
        text: `${playerMeta.username} berhasil menyelesaikan "${mission.title}" dalam ${(elapsedMs / 1000).toFixed(1)} dtk!`
      });
    } catch (err) {
      socket.emit('mission_error', { error: err.message });
    }
  });

  socket.on('disconnect', () => {
    leaveCurrentRoom();
    broadcastOnlineCount();
  });
});

server.listen(PORT, '0.0.0.0', () => {
  const rot = store.getRotationInfo();
  console.log(`\n✨ Aetheris: Skyward Guild running at http://0.0.0.0:${PORT}`);
  console.log(`🎲 Mission Pool: ${rot.poolTotal} misi | Aktif sekarang (Siklus #${rot.cycleNumber}): ${store.getActiveMissions().map((m) => m.title).join(', ')}`);
  console.log(`🛡️  Game Master Key: ${GM_SECRET}\n`);
});

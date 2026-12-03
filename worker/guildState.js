import { buildHubWorld, SEED_MISSIONS } from './seedMissions.js';
import { AVATAR_CATALOG, COSTUME_CATALOG, SHOP_CATALOG } from './catalogs.js';

function shuffle(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function bytesToHex(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function randomHex(byteLen = 24) {
  const buf = new Uint8Array(byteLen);
  crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

function constantTimeEqualStr(a, b) {
  const s1 = String(a || '');
  const s2 = String(b || '');
  const len = Math.max(s1.length, s2.length);
  let diff = s1.length ^ s2.length;
  for (let i = 0; i < len; i++) {
    diff |= (s1.charCodeAt(i) || 0) ^ (s2.charCodeAt(i) || 0);
  }
  return diff === 0;
}

async function hashPassword(password, salt) {
  const enc = new TextEncoder();
  const keyMat = await crypto.subtle.importKey('raw', enc.encode(String(password)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: enc.encode(String(salt)),
      iterations: 60000,
      hash: 'SHA-256'
    },
    keyMat,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

/**
 * Persistent SQLite-backed Game Store inside Cloudflare Durable Object!
 * Stores missions, rotation, serverConfig, accounts, sessions, players, completions, and GM tokens.
 */
export class GuildStateStore {
  constructor(sql) {
    this.sql = sql;
    this._initSchema();
    this.missions = this._getJson('missions', null) || SEED_MISSIONS.slice();
    this.rotation = this._getJson('rotation', null);
    this.serverConfig = this._getJson('serverConfig', null);
    this.completions = this._getJson('completions', null) || [];
    this._ensurePoolAndRotation();
  }

  _initSchema() {
    this.sql.exec('CREATE TABLE IF NOT EXISTS kv_state (key TEXT PRIMARY KEY, val TEXT NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS accounts (username_lower TEXT PRIMARY KEY, data TEXT NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, player_id TEXT NOT NULL, username TEXT NOT NULL, created_at TEXT NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, data TEXT NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS gm_tokens (token TEXT PRIMARY KEY, created_at INTEGER NOT NULL)');
  }

  _getJson(key, fallback = null) {
    const rows = this.sql.exec('SELECT val FROM kv_state WHERE key = ?', key).toArray();
    if (!rows.length) return fallback;
    try {
      return JSON.parse(rows[0].val);
    } catch {
      return fallback;
    }
  }

  _setJson(key, value) {
    this.sql.exec('INSERT OR REPLACE INTO kv_state (key, val) VALUES (?, ?)', key, JSON.stringify(value));
  }

  _getPlayer(playerId) {
    const rows = this.sql.exec('SELECT data FROM players WHERE id = ?', String(playerId)).toArray();
    if (!rows.length) return null;
    try {
      return JSON.parse(rows[0].data);
    } catch {
      return null;
    }
  }

  _savePlayer(player) {
    this.sql.exec('INSERT OR REPLACE INTO players (id, data) VALUES (?, ?)', player.id, JSON.stringify(player));
  }

  _getAllPlayers() {
    const rows = this.sql.exec('SELECT data FROM players').toArray();
    const out = [];
    for (const r of rows) {
      try {
        out.push(JSON.parse(r.data));
      } catch {}
    }
    return out;
  }

  _ensurePoolAndRotation() {
    let missionsChanged = false;
    for (const seed of SEED_MISSIONS) {
      const idx = this.missions.findIndex((m) => m.id === seed.id);
      if (idx === -1) {
        this.missions.push(seed);
        missionsChanged = true;
      } else if ((seed.version || 1) > (this.missions[idx].version || 1)) {
        const keepPublished = this.missions[idx].isPublished !== false;
        this.missions[idx] = Object.assign({}, seed, { isPublished: keepPublished });
        missionsChanged = true;
      }
    }
    if (missionsChanged || !this._getJson('missions', null)) {
      this._setJson('missions', this.missions);
    }

    let rotChanged = false;
    if (!this.rotation) {
      this.rotation = {
        slots: 3,
        intervalMinutes: 1,
        cycleNumber: 0,
        activeMissionIds: [],
        lastRotatedAt: 0,
        nextRotationAt: 0
      };
      rotChanged = true;
    }

    if (!this.serverConfig) {
      this.serverConfig = { rewardMultiplier: 1, eventBanner: '' };
      this._setJson('serverConfig', this.serverConfig);
    }

    const validActive = (this.rotation.activeMissionIds || []).filter((id) =>
      this.missions.some((m) => m.id === id && m.isPublished !== false)
    );
    if (validActive.length === 0 || Date.now() >= (this.rotation.nextRotationAt || 0)) {
      this.rotateMissionsRandomly();
    } else if (rotChanged) {
      this._setJson('rotation', this.rotation);
    }
  }

  issueGmToken() {
    const token = randomHex(24);
    this.sql.exec('INSERT OR REPLACE INTO gm_tokens (token, created_at) VALUES (?, ?)', token, Date.now());
    // Trim old tokens (> 60)
    const rows = this.sql.exec('SELECT token FROM gm_tokens ORDER BY created_at DESC LIMIT -1 OFFSET 60').toArray();
    for (const r of rows) {
      this.sql.exec('DELETE FROM gm_tokens WHERE token = ?', r.token);
    }
    return token;
  }

  isValidGmToken(token) {
    if (!token) return false;
    const rows = this.sql.exec('SELECT token FROM gm_tokens WHERE token = ?', String(token)).toArray();
    return rows.length > 0;
  }

  rotateMissionsRandomly() {
    const published = this.missions.filter((m) => m.isPublished !== false);
    const slots = Math.max(1, Math.min(6, Number(this.rotation.slots) || 3));
    const prevSet = new Set(this.rotation.activeMissionIds || []);

    const freshCandidates = published.filter((m) => !prevSet.has(m.id));
    const pool = freshCandidates.length >= slots ? freshCandidates : published;

    const chosen = [];
    const chosenIds = new Set();

    if (slots >= 3) {
      for (const tier of ['Pemula', 'Menengah', 'Mahir']) {
        const tierList = shuffle(pool.filter((m) => m.difficulty === tier && !chosenIds.has(m.id)));
        if (tierList.length > 0 && chosen.length < slots) {
          chosen.push(tierList[0]);
          chosenIds.add(tierList[0].id);
        }
      }
    }

    for (const m of shuffle(pool.filter((x) => !chosenIds.has(x.id)))) {
      if (chosen.length >= slots) break;
      chosen.push(m);
      chosenIds.add(m.id);
    }

    if (chosen.length < slots) {
      for (const m of shuffle(published.filter((x) => !chosenIds.has(x.id)))) {
        if (chosen.length >= slots) break;
        chosen.push(m);
        chosenIds.add(m.id);
      }
    }

    const now = Date.now();
    const intervalMs = Math.max(1, Number(this.rotation.intervalMinutes) || 1) * 60 * 1000;

    this.rotation.activeMissionIds = chosen.map((m) => m.id);
    this.rotation.cycleNumber = (this.rotation.cycleNumber || 0) + 1;
    this.rotation.lastRotatedAt = now;
    this.rotation.nextRotationAt = now + intervalMs;
    this._setJson('rotation', this.rotation);

    return {
      activeMissions: this.getActiveMissions(),
      rotation: this.getRotationInfo()
    };
  }

  checkAutoRotation() {
    if (Date.now() >= (this.rotation.nextRotationAt || 0)) {
      return this.rotateMissionsRandomly();
    }
    return null;
  }

  updateRotationConfig({ slots, intervalMinutes }) {
    if (slots !== undefined) {
      this.rotation.slots = Math.max(1, Math.min(6, Number(slots) || 3));
    }
    if (intervalMinutes !== undefined) {
      this.rotation.intervalMinutes = Math.max(1, Math.min(1440, Number(intervalMinutes) || 1));
      this.rotation.userCustomizedInterval = true;
    }
    const intervalMs = this.rotation.intervalMinutes * 60 * 1000;
    this.rotation.nextRotationAt = Date.now() + intervalMs;
    if ((this.rotation.activeMissionIds || []).length !== this.rotation.slots) {
      this.rotateMissionsRandomly();
    } else {
      this._setJson('rotation', this.rotation);
    }
    return this.getRotationInfo();
  }

  activateMissionNow(missionId) {
    const mission = this.missions.find((m) => m.id === missionId);
    if (!mission) throw new Error('Misi tidak ditemukan di pool.');
    mission.isPublished = true;
    this._setJson('missions', this.missions);

    const slots = this.rotation.slots || 3;
    const ids = (this.rotation.activeMissionIds || []).filter((id) => id !== missionId);
    ids.unshift(missionId);
    this.rotation.activeMissionIds = ids.slice(0, slots);
    this._setJson('rotation', this.rotation);
    return {
      mission,
      activeMissions: this.getActiveMissions(),
      rotation: this.getRotationInfo()
    };
  }

  toggleMissionPublished(missionId) {
    const mission = this.missions.find((m) => m.id === missionId);
    if (!mission) throw new Error('Misi tidak ditemukan.');
    mission.isPublished = mission.isPublished === false ? true : false;
    this._setJson('missions', this.missions);

    if (!mission.isPublished) {
      this.rotation.activeMissionIds = (this.rotation.activeMissionIds || []).filter((id) => id !== missionId);
      const published = this.missions.filter((m) => m.isPublished !== false);
      const activeSet = new Set(this.rotation.activeMissionIds);
      const replacement = published.find((m) => !activeSet.has(m.id));
      if (replacement && this.rotation.activeMissionIds.length < (this.rotation.slots || 3)) {
        this.rotation.activeMissionIds.push(replacement.id);
      }
      this._setJson('rotation', this.rotation);
    }
    return {
      mission,
      activeMissions: this.getActiveMissions(),
      rotation: this.getRotationInfo()
    };
  }

  getServerConfig() {
    return Object.assign({ rewardMultiplier: 1, eventBanner: '' }, this.serverConfig || {});
  }

  updateServerConfig({ rewardMultiplier, eventBanner }) {
    if (!this.serverConfig) this.serverConfig = { rewardMultiplier: 1, eventBanner: '' };
    if (rewardMultiplier !== undefined) {
      this.serverConfig.rewardMultiplier = Math.max(1, Math.min(5, Number(rewardMultiplier) || 1));
    }
    if (eventBanner !== undefined) {
      this.serverConfig.eventBanner = String(eventBanner || '').trim().slice(0, 64);
    }
    this._setJson('serverConfig', this.serverConfig);
    return this.getServerConfig();
  }

  giftPlayerCoins(playerId, amount) {
    const player = this._getPlayer(playerId);
    if (!player) throw new Error('Pemain tidak ditemukan.');
    const cleanAmt = Math.max(1, Math.min(5000, Number(amount) || 100));
    player.coins = (player.coins || 0) + cleanAmt;
    this._savePlayer(player);
    return { player, amount: cleanAmt };
  }

  getStats() {
    const players = this._getAllPlayers();
    return {
      poolTotal: this.missions.length,
      publishedTotal: this.missions.filter((m) => m.isPublished !== false).length,
      activeTotal: (this.rotation.activeMissionIds || []).length,
      totalPlayers: players.length,
      totalCompletions: this.completions.length,
      cycleNumber: this.rotation.cycleNumber || 1
    };
  }

  getRotationInfo() {
    return {
      slots: this.rotation.slots || 3,
      intervalMinutes: this.rotation.intervalMinutes || 1,
      cycleNumber: this.rotation.cycleNumber || 1,
      lastRotatedAt: this.rotation.lastRotatedAt || Date.now(),
      nextRotationAt: this.rotation.nextRotationAt || Date.now() + 60 * 1000,
      poolTotal: this.missions.length,
      activeMissionIds: this.rotation.activeMissionIds || []
    };
  }

  getActiveMissions() {
    return (this.rotation.activeMissionIds || [])
      .map((id) => this.missions.find((m) => m.id === id))
      .filter(Boolean);
  }

  listAllPoolMissions() {
    const activeSet = new Set(this.rotation.activeMissionIds || []);
    return this.missions.map((m) => Object.assign({}, m, { isActiveNow: activeSet.has(m.id) }));
  }

  getHub() {
    return buildHubWorld(this.getActiveMissions());
  }

  getCostumes() {
    return COSTUME_CATALOG;
  }

  getShopCatalog() {
    return SHOP_CATALOG;
  }

  getAvatars() {
    return AVATAR_CATALOG;
  }

  getMission(id) {
    if (id === 'skyward-hub') return this.getHub();
    return this.missions.find((m) => m.id === id) || null;
  }

  upsertMission(missionInput) {
    if (!missionInput || !missionInput.title) {
      throw new Error('Judul misi wajib diisi.');
    }
    const cleanId =
      missionInput.id && String(missionInput.id).trim()
        ? String(missionInput.id).trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-')
        : 'gm-' + Date.now();

    const existingIdx = this.missions.findIndex((m) => m.id === cleanId);
    const mission = {
      id: cleanId,
      version: existingIdx >= 0 ? (this.missions[existingIdx].version || 1) + 1 : 1,
      title: String(missionInput.title).slice(0, 80),
      subtitle: String(missionInput.subtitle || 'Misi baru dari Game Master Aetheris!').slice(0, 160),
      category: ['daily', 'weekly', 'event', 'permanent'].includes(missionInput.category) ? missionInput.category : 'daily',
      difficulty: ['Pemula', 'Menengah', 'Mahir'].includes(missionInput.difficulty) ? missionInput.difficulty : 'Menengah',
      boss: missionInput.boss || null,
      isPublished: missionInput.isPublished !== false,
      reward: {
        coins: Math.max(25, Math.min(2000, Number((missionInput.reward && missionInput.reward.coins) || 200))),
        xp: Math.max(25, Math.min(2000, Number((missionInput.reward && missionInput.reward.xp) || 150))),
        costumeUnlock: (missionInput.reward && missionInput.reward.costumeUnlock) || null
      },
      objectives:
        Array.isArray(missionInput.objectives) && missionInput.objectives.length > 0
          ? missionInput.objectives
          : [
              { id: 'obj_collect', type: 'collect', label: 'Kumpulkan Kristal Aether', targetTag: 'aether_relic', requiredCount: 3 },
              { id: 'obj_goal', type: 'reach_zone', label: 'Masuki Gerbang Portal Puncak', targetId: 'finish_portal' }
            ],
      environment: missionInput.environment || SEED_MISSIONS[0].environment,
      spawn: Array.isArray(missionInput.spawn) ? missionInput.spawn : [0, 2.5, 2],
      pieces:
        Array.isArray(missionInput.pieces) && missionInput.pieces.length > 0
          ? missionInput.pieces
          : SEED_MISSIONS[0].pieces
    };

    if (existingIdx >= 0) this.missions[existingIdx] = mission;
    else this.missions.unshift(mission);
    this._setJson('missions', this.missions);

    if (missionInput.featureNow) {
      const ids = (this.rotation.activeMissionIds || []).filter((id) => id !== mission.id);
      ids.unshift(mission.id);
      this.rotation.activeMissionIds = ids.slice(0, this.rotation.slots || 3);
      this._setJson('rotation', this.rotation);
    }
    return mission;
  }

  deleteMission(id) {
    const idx = this.missions.findIndex((m) => m.id === id);
    if (idx < 0) return false;
    this.missions.splice(idx, 1);
    this._setJson('missions', this.missions);
    this.rotation.activeMissionIds = (this.rotation.activeMissionIds || []).filter((mid) => mid !== id);
    if (this.rotation.activeMissionIds.length === 0 && this.missions.length > 0) {
      this.rotateMissionsRandomly();
    } else {
      this._setJson('rotation', this.rotation);
    }
    return true;
  }

  _getUnlockedAvatarTraits(ownedShopItems) {
    const owned = new Set(Array.isArray(ownedShopItems) ? ownedShopItems : ['wpn_sky_blade']);
    owned.add('wpn_sky_blade');
    const outfits = ['champion'];
    const capes = ['none'];
    const bottoms = ['long_pants', 'shorts', 'pleated_skirt'];
    const backGears = ['master_sword', 'none'];

    for (const item of SHOP_CATALOG) {
      if (!owned.has(item.id)) continue;
      if (item.outfitStyle && !outfits.includes(item.outfitStyle)) outfits.push(item.outfitStyle);
      if (item.capeStyle && !capes.includes(item.capeStyle)) capes.push(item.capeStyle);
      if (item.bottomStyle && !bottoms.includes(item.bottomStyle)) bottoms.push(item.bottomStyle);
      if (item.backGear && !backGears.includes(item.backGear)) backGears.push(item.backGear);
    }
    return { outfits, capes, bottoms, backGears };
  }

  _sanitizeCustomAvatar(raw, ownedShopItems) {
    if (!raw || typeof raw !== 'object') return null;
    const pick = (val, allowed, fallback) => (allowed.includes(val) ? val : fallback);
    const cleanHex = (val, fallback) => (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val) ? val : fallback);
    const rc = raw.colors && typeof raw.colors === 'object' ? raw.colors : {};
    const unlocked = this._getUnlockedAvatarTraits(ownedShopItems);
    const gender = pick(raw.gender, ['male', 'female'], 'male');
    const rawBody = raw.bodyType === 'athletic' ? 'chubby' : raw.bodyType;
    const maleHairs = ['male_kael', 'male_beach', 'male_short', 'male_spiky', 'male_parted'];
    const femaleHairs = ['female_long', 'female_wavy', 'female_ponytail', 'female_bob', 'female_punk'];
    const allowedHairs = gender === 'female' ? femaleHairs : maleHairs;
    const defaultHair = gender === 'female' ? 'female_long' : 'male_kael';
    const defaultBottom = gender === 'female' ? 'pleated_skirt' : 'long_pants';
    return {
      id: 'custom_hero',
      name: 'Petualang',
      role: 'Skyward Hero',
      gender,
      bodyType: pick(rawBody, ['slim', 'standard', 'chubby'], 'standard'),
      hairStyle: pick(raw.hairStyle, allowedHairs, defaultHair),
      facialHair: gender === 'female' ? 'none' : pick(raw.facialHair, ['none', 'mustache', 'goatee', 'full_beard'], 'none'),
      outfitStyle: pick(raw.outfitStyle, unlocked.outfits, 'champion'),
      bottomStyle: pick(raw.bottomStyle, unlocked.bottoms, defaultBottom),
      capeStyle: pick(raw.capeStyle, unlocked.capes, 'none'),
      backGear: pick(raw.backGear, unlocked.backGears, 'master_sword'),
      colors: {
        tunic: cleanHex(rc.tunic, '#1c85d0'),
        tunicTrim: cleanHex(rc.tunicTrim, '#f2e8c9'),
        shirt: cleanHex(rc.shirt, '#efe7d2'),
        cape: cleanHex(rc.cape, '#1969a8'),
        capeTrim: cleanHex(rc.capeTrim, '#f2c95c'),
        pants: cleanHex(rc.pants, '#5c3c24'),
        boots: cleanHex(rc.boots, '#5e3c24'),
        gloves: cleanHex(rc.gloves, '#4a3120'),
        hair: cleanHex(rc.hair, '#c9973e'),
        skin: cleanHex(rc.skin, '#f3caa7'),
        eyeIris: cleanHex(rc.eyeIris, '#1ea0e6')
      }
    };
  }

  _sanitizeUsername(raw) {
    const clean = String(raw || '').trim().replace(/\s+/g, ' ').slice(0, 20);
    if (clean.length < 2) throw new Error('Nama akun minimal 2 karakter.');
    if (!/^[a-zA-Z0-9 _-]+$/.test(clean)) {
      throw new Error('Nama akun hanya boleh huruf, angka, spasi, garis bawah, atau tanda hubung.');
    }
    return clean;
  }

  _createSessionForPlayer(player) {
    const token = randomHex(24);
    this.sql.exec(
      'INSERT OR REPLACE INTO sessions (token, player_id, username, created_at) VALUES (?, ?, ?, ?)',
      token,
      player.id,
      player.username,
      new Date().toISOString()
    );
    const oldRows = this.sql.exec('SELECT token FROM sessions ORDER BY created_at DESC LIMIT -1 OFFSET 250').toArray();
    for (const r of oldRows) {
      this.sql.exec('DELETE FROM sessions WHERE token = ?', r.token);
    }
    return token;
  }

  async registerAccount(usernameRaw, passwordRaw, customAvatar) {
    const username = this._sanitizeUsername(usernameRaw);
    const password = String(passwordRaw || '');
    if (password.length < 4) throw new Error('Kata sandi minimal 4 karakter.');
    const key = username.toLowerCase();
    const exists = this.sql.exec('SELECT username_lower FROM accounts WHERE username_lower = ?', key).toArray();
    if (exists.length > 0) {
      throw new Error('Nama akun sudah terdaftar. Silakan masuk dengan kata sandimu.');
    }

    const salt = randomHex(16);
    const passwordHash = await hashPassword(password, salt);
    const playerId = 'acct-' + randomHex(6);
    const player = this.getOrCreatePlayer(playerId, username, 'kael_pathfinder', customAvatar);
    player.isRegistered = true;
    player.lastLoginAt = new Date().toISOString();
    this._savePlayer(player);

    const acctObj = {
      usernameLower: key,
      username,
      playerId,
      salt,
      passwordHash,
      createdAt: new Date().toISOString()
    };
    this.sql.exec('INSERT INTO accounts (username_lower, data) VALUES (?, ?)', key, JSON.stringify(acctObj));
    const token = this._createSessionForPlayer(player);
    return { token, player };
  }

  async loginAccount(usernameRaw, passwordRaw) {
    const username = this._sanitizeUsername(usernameRaw);
    const password = String(passwordRaw || '');
    const key = username.toLowerCase();
    const rows = this.sql.exec('SELECT data FROM accounts WHERE username_lower = ?', key).toArray();
    if (!rows.length) {
      throw new Error('Akun tidak ditemukan. Silakan daftar baru terlebih dahulu.');
    }
    const acct = JSON.parse(rows[0].data);
    const computed = await hashPassword(password, acct.salt);
    if (!constantTimeEqualStr(computed, acct.passwordHash)) {
      throw new Error('Kata sandi salah.');
    }
    const player = this.getOrCreatePlayer(acct.playerId, acct.username);
    player.isRegistered = true;
    player.lastLoginAt = new Date().toISOString();
    this._savePlayer(player);
    const token = this._createSessionForPlayer(player);
    return { token, player };
  }

  getSessionPlayer(token) {
    if (!token) return null;
    const rows = this.sql.exec('SELECT player_id FROM sessions WHERE token = ?', String(token)).toArray();
    if (!rows.length) return null;
    const player = this._getPlayer(rows[0].player_id);
    if (!player) return null;
    if (!Array.isArray(player.history)) player.history = [];
    if (this._ensurePlayerShopFields(player)) this._savePlayer(player);
    return player;
  }

  logoutSession(token) {
    if (!token) return;
    this.sql.exec('DELETE FROM sessions WHERE token = ?', String(token));
  }

  getPlayerHistory(playerId) {
    const player = this._getPlayer(playerId);
    if (!player) {
      return {
        history: [],
        completedMissions: {},
        stats: { totalClears: 0, uniqueMissions: 0, level: 1, xp: 0, coins: 0 }
      };
    }
    const history = Array.isArray(player.history) ? player.history : [];
    const completed = player.completedMissions || {};
    let totalClears = 0;
    const compKeys = Object.keys(completed);
    for (const k of compKeys) {
      totalClears += (completed[k] && completed[k].clears) || 0;
    }
    return {
      history,
      completedMissions: completed,
      stats: {
        totalClears,
        uniqueMissions: compKeys.length,
        level: player.level || 1,
        xp: player.xp || 0,
        coins: player.coins || 0
      }
    };
  }

  _ensurePlayerShopFields(player) {
    let changed = false;
    if (!Array.isArray(player.ownedShopItems)) {
      player.ownedShopItems = ['wpn_sky_blade'];
      changed = true;
    } else if (!player.ownedShopItems.includes('wpn_sky_blade')) {
      player.ownedShopItems.unshift('wpn_sky_blade');
      changed = true;
    }
    if (!player.equippedWeapon) {
      player.equippedWeapon = 'wpn_sky_blade';
      changed = true;
    }
    if (player.equippedPet === undefined) {
      player.equippedPet = null;
      changed = true;
    }
    if (player.equippedUniform === undefined) {
      player.equippedUniform = null;
      changed = true;
    }
    if (player.equippedAccessory === undefined) {
      player.equippedAccessory = null;
      changed = true;
    }
    if (typeof player.monstersDefeated !== 'number') {
      player.monstersDefeated = 0;
      changed = true;
    }
    return changed;
  }

  ensureGmPlayerAccount() {
    const playerId = 'acct-gamemaster';
    const player = this.getOrCreatePlayer(playerId, 'GameMaster', 'kael_pathfinder');
    player.isRegistered = true;
    player.isGm = true;
    if ((player.coins || 0) < 5000) player.coins = 5000;
    this._ensurePlayerShopFields(player);
    this._savePlayer(player);
    const token = this._createSessionForPlayer(player);
    return { token, player };
  }

  buyShopItem(playerId, itemId) {
    const player = this.getOrCreatePlayer(playerId);
    this._ensurePlayerShopFields(player);
    const item = SHOP_CATALOG.find((x) => x.id === itemId);
    if (!item) throw new Error('Item toko tidak ditemukan.');

    if (!player.ownedShopItems.includes(item.id)) {
      if (player.coins < item.price) {
        throw new Error(`Koin belum cukup (butuh ${item.price} Koin, kamu punya ${player.coins}).`);
      }
      player.coins -= item.price;
      player.ownedShopItems.push(item.id);
    }
    this._applyShopEquip(player, item.category, item.id);
    this._savePlayer(player);
    return { player, item };
  }

  equipShopItem(playerId, category, itemId) {
    const player = this.getOrCreatePlayer(playerId);
    this._ensurePlayerShopFields(player);
    if (!itemId) {
      if (category === 'uniform') {
        player.equippedUniform = null;
        if (player.customAvatar) {
          player.customAvatar.outfitStyle = 'champion';
          player.customAvatar.capeStyle = 'none';
          if (player.customAvatar.bottomStyle === 'armored_greaves' || player.customAvatar.bottomStyle === 'long_skirt') {
            player.customAvatar.bottomStyle = player.customAvatar.gender === 'female' ? 'pleated_skirt' : 'long_pants';
          }
        }
      } else if (category === 'accessory') {
        player.equippedAccessory = null;
      } else if (category === 'pet') {
        player.equippedPet = null;
      } else if (category === 'weapon') {
        player.equippedWeapon = 'wpn_sky_blade';
        if (player.customAvatar) player.customAvatar.backGear = 'master_sword';
      }
      this._savePlayer(player);
      return { player };
    }
    const item = SHOP_CATALOG.find((x) => x.id === itemId);
    if (!item) throw new Error('Item toko tidak ditemukan.');
    if (!player.ownedShopItems.includes(item.id)) {
      throw new Error('Item ini belum kamu miliki. Beli terlebih dahulu di Toko Guild.');
    }
    this._applyShopEquip(player, item.category, item.id);
    this._savePlayer(player);
    return { player, item };
  }

  _applyShopEquip(player, category, itemId) {
    const item = SHOP_CATALOG.find((x) => x.id === itemId);
    if (!item) return;
    if (category === 'uniform') {
      player.equippedUniform = item.id;
      if (player.customAvatar) {
        if (item.outfitStyle) player.customAvatar.outfitStyle = item.outfitStyle;
        if (item.capeStyle) player.customAvatar.capeStyle = item.capeStyle;
        if (item.bottomStyle) player.customAvatar.bottomStyle = item.bottomStyle;
        if (item.colors) {
          player.customAvatar.colors = Object.assign({}, player.customAvatar.colors, item.colors);
        }
      }
    } else if (category === 'accessory') {
      player.equippedAccessory = item.id;
    } else if (category === 'pet') {
      player.equippedPet = item.id;
    } else if (category === 'weapon') {
      player.equippedWeapon = item.id;
      if (player.customAvatar && item.backGear) {
        player.customAvatar.backGear = item.backGear;
      }
    }
  }

  recordMonsterDefeat(playerId, baseCoins, baseXp) {
    const player = this.getOrCreatePlayer(playerId);
    this._ensurePlayerShopFields(player);
    const mult = (this.serverConfig && this.serverConfig.rewardMultiplier) || 1;
    const coinsEarned = Math.max(5, Math.min(480, Math.round((Number(baseCoins) || 20) * mult)));
    const xpEarned = Math.max(5, Math.min(400, Math.round((Number(baseXp) || 15) * mult)));
    player.coins += coinsEarned;
    player.xp += xpEarned;
    player.level = 1 + Math.floor(player.xp / 250);
    player.monstersDefeated = (player.monstersDefeated || 0) + 1;
    this._savePlayer(player);
    return { player, coinsEarned, xpEarned };
  }

  getOrCreatePlayer(playerId, username, avatarId, customAvatar) {
    const id = String(playerId || 'guest-' + randomHex(4));
    const validAvatar = AVATAR_CATALOG.find((a) => a.id === avatarId);
    let existing = this._getPlayer(id);
    const ownedForSanitize = existing && Array.isArray(existing.ownedShopItems) ? existing.ownedShopItems : ['wpn_sky_blade'];
    const cleanCustom = this._sanitizeCustomAvatar(customAvatar, ownedForSanitize);
    if (!existing) {
      existing = {
        id,
        username: String(username || 'Petualang').slice(0, 24),
        avatarId: validAvatar ? validAvatar.id : AVATAR_CATALOG[0].id,
        customAvatar: cleanCustom || this._sanitizeCustomAvatar({}, ['wpn_sky_blade']),
        coins: 50,
        xp: 0,
        level: 1,
        equippedCostume: 'default_avatar',
        unlockedCostumes: ['default_avatar', 'skyward_pathfinder'],
        ownedShopItems: ['wpn_sky_blade'],
        equippedUniform: null,
        equippedAccessory: null,
        equippedWeapon: 'wpn_sky_blade',
        equippedPet: null,
        monstersDefeated: 0,
        completedMissions: {},
        history: [],
        createdAt: new Date().toISOString()
      };
      this._savePlayer(existing);
    } else {
      let changed = this._ensurePlayerShopFields(existing);
      if (!Array.isArray(existing.history)) {
        existing.history = [];
        changed = true;
      }
      if (!existing.avatarId) {
        existing.avatarId = AVATAR_CATALOG[0].id;
        changed = true;
      }
      if (!existing.customAvatar) {
        existing.customAvatar = this._sanitizeCustomAvatar({}, existing.ownedShopItems);
        changed = true;
      }
      if (username && String(username).trim()) {
        existing.username = String(username).trim().slice(0, 24);
        changed = true;
      }
      if (validAvatar) {
        existing.avatarId = validAvatar.id;
        existing.equippedCostume = 'default_avatar';
        changed = true;
      }
      if (cleanCustom) {
        existing.customAvatar = cleanCustom;
        existing.equippedCostume = 'default_avatar';
        changed = true;
      }
      if (changed) this._savePlayer(existing);
    }
    return existing;
  }

  equipOrBuyCostume(playerId, costumeId) {
    const player = this.getOrCreatePlayer(playerId);
    if (costumeId === 'default_avatar') {
      player.equippedCostume = 'default_avatar';
      this._savePlayer(player);
      return player;
    }
    const costume = COSTUME_CATALOG.find((c) => c.id === costumeId);
    if (!costume) throw new Error('Kostum tidak ditemukan.');

    if (!player.unlockedCostumes.includes(costumeId)) {
      if (player.coins < costume.price) throw new Error('Koin belum cukup untuk membuka kostum ini.');
      player.coins -= costume.price;
      player.unlockedCostumes.push(costumeId);
    }
    player.equippedCostume = costumeId;
    this._savePlayer(player);
    return player;
  }

  recordCompletion(playerId, missionId, timeMs) {
    const player = this.getOrCreatePlayer(playerId);
    const mission = this.getMission(missionId);
    if (!mission || mission.category === 'hub') {
      throw new Error('Misi tidak valid.');
    }

    const prev = player.completedMissions[missionId];
    const isFirstClear = !prev;
    const baseCoins = (mission.reward && mission.reward.coins) || 100;
    const baseXp = (mission.reward && mission.reward.xp) || 80;
    const eventMult = (this.serverConfig && this.serverConfig.rewardMultiplier) || 1;
    const coinsEarned = Math.round((isFirstClear ? baseCoins : Math.round(baseCoins * 0.45)) * eventMult);
    const xpEarned = Math.round((isFirstClear ? baseXp : Math.round(baseXp * 0.45)) * eventMult);

    player.coins += coinsEarned;
    player.xp += xpEarned;
    player.level = 1 + Math.floor(player.xp / 250);

    let unlockedCostume = null;
    if (mission.reward && mission.reward.costumeUnlock && !player.unlockedCostumes.includes(mission.reward.costumeUnlock)) {
      player.unlockedCostumes.push(mission.reward.costumeUnlock);
      unlockedCostume = mission.reward.costumeUnlock;
    }

    const cleanTime = Math.max(1000, Math.round(Number(timeMs) || 30000));
    player.completedMissions[missionId] = {
      clears: (prev ? prev.clears : 0) + 1,
      bestTimeMs: prev ? Math.min(prev.bestTimeMs, cleanTime) : cleanTime,
      lastClearedAt: new Date().toISOString()
    };

    if (!Array.isArray(player.history)) player.history = [];
    player.history.unshift({
      missionId,
      missionTitle: mission.title,
      difficulty: mission.difficulty || 'Menengah',
      timeMs: cleanTime,
      coinsEarned,
      xpEarned,
      isFirstClear,
      at: new Date().toISOString()
    });
    if (player.history.length > 60) player.history = player.history.slice(0, 60);

    this.completions.push({
      playerId: player.id,
      username: player.username,
      missionId,
      missionTitle: mission.title,
      timeMs: cleanTime,
      at: new Date().toISOString()
    });
    if (this.completions.length > 500) {
      this.completions = this.completions.slice(-500);
    }

    this._savePlayer(player);
    this._setJson('completions', this.completions);
    return {
      player,
      isFirstClear,
      coinsEarned,
      xpEarned,
      eventMultiplier: eventMult,
      unlockedCostume,
      bestTimeMs: player.completedMissions[missionId].bestTimeMs
    };
  }

  getLeaderboard(missionId) {
    if (missionId) {
      const bestByPlayer = new Map();
      for (const c of this.completions) {
        if (c.missionId !== missionId) continue;
        const cur = bestByPlayer.get(c.playerId);
        if (!cur || c.timeMs < cur.timeMs) bestByPlayer.set(c.playerId, c);
      }
      return Array.from(bestByPlayer.values())
        .sort((a, b) => a.timeMs - b.timeMs)
        .slice(0, 15);
    }

    return this._getAllPlayers()
      .map((p) => ({
        playerId: p.id,
        username: p.username,
        level: p.level,
        xp: p.xp,
        coins: p.coins,
        missionsCleared: Object.keys(p.completedMissions || {}).length
      }))
      .sort((a, b) => b.xp - a.xp || b.missionsCleared - a.missionsCleared)
      .slice(0, 15);
  }
}

export { constantTimeEqualStr };

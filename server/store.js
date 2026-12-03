// Persistent JSON database + Accounts/History + Automatic Random Mission Scheduler for Aetheris: Skyward Guild
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { buildHubWorld, SEED_MISSIONS } = require('./data/seedMissions');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
const DB_PATH = path.join(DATA_DIR, 'db.json');

const AVATAR_CATALOG = [
  {
    id: 'kael_pathfinder',
    name: 'Petualang',
    role: 'Skyward Hero',
    icon: '🏹',
    description: 'Pahlawan Langit bertunik Champion biru, Ancient Bow & Quiver, Master Blade, serta Aether Slate di pinggang.',
    hairStyle: 'spiky',
    accessory: 'compass',
    bodyType: 'standard',
    capeStyle: 'none',
    backGear: 'hero_arsenal',
    colors: {
      tunic: '#1c85d0',
      tunicTrim: '#f2e8c9',
      shirt: '#efe7d2',
      cape: '#1969a8',
      capeTrim: '#f2c95c',
      pants: '#cfc7ad',
      boots: '#5e3c24',
      gloves: '#4a3120',
      hair: '#c9973e',
      skin: '#f3caa7',
      eyeIris: '#1ea0e6'
    }
  },
  {
    id: 'lyra_scout',
    name: 'Lyra',
    role: 'Windrunner Archer',
    icon: '🍃',
    description: 'Pemanah Hylian berkuncir emas dengan kacamata terbang, Wind Bow & Quiver panah bercahaya.',
    hairStyle: 'ponytail',
    accessory: 'goggles',
    bodyType: 'slim',
    capeStyle: 'scarf',
    backGear: 'wind_bow',
    colors: {
      tunic: '#1f8a65',
      tunicTrim: '#f4d36a',
      shirt: '#f7f2e0',
      cape: '#24b4c4',
      capeTrim: '#fff0a8',
      pants: '#d2cbb6',
      boots: '#6e472b',
      gloves: '#52341e',
      hair: '#dca23c',
      skin: '#f6ceb0',
      eyeIris: '#24b37e'
    }
  },
  {
    id: 'ronan_paladin',
    name: 'Ronan',
    role: 'Royal Sky Knight',
    icon: '🛡️',
    description: 'Ksatria Pengawal Kerajaan berzirah bahu emas, sirklet permata, Royal Claymore & perisai puncak.',
    hairStyle: 'swept_short',
    accessory: 'knight_pauldrons',
    bodyType: 'athletic',
    capeStyle: 'long',
    backGear: 'paladin_sword',
    colors: {
      tunic: '#e6edf7',
      tunicTrim: '#f0bc3c',
      shirt: '#214d91',
      cape: '#1b5ec2',
      capeTrim: '#ffe078',
      pants: '#28344f',
      boots: '#634124',
      gloves: '#4a321d',
      hair: '#cf9538',
      skin: '#efc29e',
      eyeIris: '#2570d9'
    }
  },
  {
    id: 'sora_mage',
    name: 'Sora',
    role: 'Astral Sage',
    icon: '🔮',
    description: 'Sage Bintang bertopi penyihir langit, jubah konstelasi ungu & tongkat kristal Aether melayang.',
    hairStyle: 'long_bob',
    accessory: 'mage_hat',
    bodyType: 'slim',
    capeStyle: 'long',
    backGear: 'astral_staff',
    colors: {
      tunic: '#4a2c7a',
      tunicTrim: '#ffd86b',
      shirt: '#efe8ff',
      cape: '#6434b0',
      capeTrim: '#7ce8ff',
      pants: '#261b42',
      boots: '#4a316b',
      gloves: '#3a2654',
      hair: '#d2e2ff',
      skin: '#f6d4be',
      eyeIris: '#7c5cff'
    }
  },
  {
    id: 'zayn_strider',
    name: 'Zayn',
    role: 'Sheikah Strider',
    icon: '⚡',
    description: 'Ninja langit bertudung Sheikah terbuka, masker rune zamrud & sepasang bilah kembar menyilang.',
    hairStyle: 'hooded',
    accessory: 'hood_visor',
    bodyType: 'standard',
    capeStyle: 'scarf',
    backGear: 'twin_blades',
    colors: {
      tunic: '#232c45',
      tunicTrim: '#34f0c8',
      shirt: '#394666',
      cape: '#177d78',
      capeTrim: '#7afce3',
      pants: '#1a2033',
      boots: '#2d283d',
      gloves: '#231f30',
      hair: '#22283a',
      skin: '#e8b994',
      eyeIris: '#2ef0ce'
    }
  },
  {
    id: 'maya_ranger',
    name: 'Maya',
    role: 'Ember Ranger',
    icon: '🔥',
    description: 'Penjelajah api berambut cepol pita emas, Ember Bow, ransel petualang & syal senja berkibar.',
    hairStyle: 'twin_buns',
    accessory: 'ranger_sash',
    bodyType: 'slim',
    capeStyle: 'scarf',
    backGear: 'ranger_pack',
    colors: {
      tunic: '#a62e3c',
      tunicTrim: '#f5be4e',
      shirt: '#faf0d7',
      cape: '#e37b32',
      capeTrim: '#ffe28a',
      pants: '#3a2a33',
      boots: '#693b24',
      gloves: '#4f2c1b',
      hair: '#3b221c',
      skin: '#edbe9a',
      eyeIris: '#d96926'
    }
  }
];

const COSTUME_CATALOG = [
  {
    id: 'skyward_pathfinder',
    name: 'Skyward Pathfinder',
    description: 'Kostum standar Penjelajah Guild: tunik teal-krem & jubah merah emas.',
    price: 0,
    colors: {
      tunic: '#1d7a82',
      tunicTrim: '#e8b954',
      shirt: '#f4ecd8',
      cape: '#b32d3b',
      capeTrim: '#f0c45c',
      pants: '#2c3548',
      boots: '#6e472b',
      gloves: '#5a3a26',
      hair: '#7a4b2a',
      skin: '#f2c6a0'
    }
  },
  {
    id: 'sunlit_vanguard',
    name: 'Sunlit Vanguard',
    description: 'Kostum ksatria cahaya keemasan dengan jubah biru langit.',
    price: 150,
    colors: {
      tunic: '#e8eef5',
      tunicTrim: '#f2be42',
      shirt: '#2a5a9e',
      cape: '#1f6fd4',
      capeTrim: '#ffd966',
      pants: '#28324a',
      boots: '#7c5328',
      gloves: '#614122',
      hair: '#d99a3a',
      skin: '#f4ccb0'
    }
  },
  {
    id: 'storm_strider',
    name: 'Storm Strider',
    description: 'Kostum pelari angin senja dengan aksen zamrud bercahaya.',
    price: 300,
    colors: {
      tunic: '#2b3148',
      tunicTrim: '#34e8c4',
      shirt: '#3f4a6b',
      cape: '#19948b',
      capeTrim: '#7afce3',
      pants: '#1b2030',
      boots: '#3d3345',
      gloves: '#292433',
      hair: '#2a2d3d',
      skin: '#ebba96'
    }
  },
  {
    id: 'astral_scholar',
    name: 'Astral Scholar',
    description: 'Jubah cendekiawan bintang ungu-emas dari Menara Astral.',
    price: 500,
    colors: {
      tunic: '#4a2c7a',
      tunicTrim: '#ffd66b',
      shirt: '#ebe3ff',
      cape: '#6d39b8',
      capeTrim: '#7ce8ff',
      pants: '#22183a',
      boots: '#4e356b',
      gloves: '#3c2954',
      hair: '#d6e4ff',
      skin: '#f2cab0'
    }
  }
];

// Rich Guild Shop Catalog: Uniforms, 3D Accessories, High-Impact Weapons, and Monster Pets!
const SHOP_CATALOG = [
  // === SERAGAM & KOSTUM (UNLOCKABLE OUTFIT STYLES & CAPES) ===
  {
    id: 'uni_ranger_explorer',
    category: 'uniform',
    name: 'Jaket Penjelajah Rimba',
    description: 'Jaket kulit petualang dengan syal berkibar untuk penjelajah lincah. (+10 Max HP, +4% Lari)',
    price: 110,
    stats: { maxHpBonus: 10, damageBonus: 0, speedBonus: 0.04 },
    outfitStyle: 'ranger',
    capeStyle: 'scarf',
    bottomStyle: 'long_pants',
    colors: { tunic: '#1f8a5b', tunicTrim: '#f4d36a', cape: '#186b49', pants: '#4d3a26' }
  },
  {
    id: 'uni_sky_guardian',
    category: 'uniform',
    name: 'Seragam Penjaga Langit',
    description: 'Tunik biru kerajaan dengan jubah panjang emas berkilau. (+15 Max HP, +4 DMG)',
    price: 160,
    stats: { maxHpBonus: 15, damageBonus: 4 },
    outfitStyle: 'champion',
    capeStyle: 'long',
    bottomStyle: 'long_pants',
    colors: { tunic: '#1b64c8', tunicTrim: '#f5cf64', cape: '#124694', pants: '#27344f' }
  },
  {
    id: 'uni_sun_paladin',
    category: 'uniform',
    name: 'Zirah Ksatria Surya',
    description: 'Zirah baja putih gading & pelindung kaki ksatria dengan jubah emas. (+25 Max HP, +8 DMG)',
    price: 240,
    stats: { maxHpBonus: 25, damageBonus: 8 },
    outfitStyle: 'paladin',
    capeStyle: 'long',
    bottomStyle: 'armored_greaves',
    colors: { tunic: '#eef3fa', tunicTrim: '#f2be42', cape: '#1d5ec4', pants: '#2b3650' }
  },
  {
    id: 'uni_astral_mage',
    category: 'uniform',
    name: 'Jubah Cendekiawan Astral',
    description: 'Jubah bintang ungu-sian elegan penambah daya serang sihir Aether. (+15 Max HP, +14 DMG)',
    price: 320,
    stats: { maxHpBonus: 15, damageBonus: 14 },
    outfitStyle: 'mage',
    capeStyle: 'long',
    bottomStyle: 'long_skirt',
    colors: { tunic: '#4e2c82', tunicTrim: '#6ef2ff', cape: '#6e3bc4', pants: '#211838' }
  },
  {
    id: 'uni_crimson_vanguard',
    category: 'uniform',
    name: 'Zirah Pengintai Senja',
    description: 'Zirah taktis merah marun, syal tempur & pelindung baja garis depan. (+35 Max HP, +12 DMG)',
    price: 400,
    stats: { maxHpBonus: 35, damageBonus: 12 },
    outfitStyle: 'sheikah',
    capeStyle: 'scarf',
    bottomStyle: 'armored_greaves',
    colors: { tunic: '#a62639', tunicTrim: '#f7c95c', cape: '#6e1624', pants: '#24222c' }
  },

  // === AKSESORIS 3D (ACCESSORIES) ===
  {
    id: 'acc_cloud_goggles',
    category: 'accessory',
    name: 'Kacamata Pilot Awan',
    description: 'Kacamata perunggu berlensa kristal sian di dahi karakter. (+6% Lari)',
    price: 100,
    stats: { speedBonus: 0.06 }
  },
  {
    id: 'acc_aether_crown',
    category: 'accessory',
    name: 'Mahkota Emas Aether',
    description: 'Mahkota emas kuno bertahta kristal Aether bercahaya. (+15 Max HP, +5 DMG)',
    price: 180,
    stats: { maxHpBonus: 15, damageBonus: 5 }
  },
  {
    id: 'acc_star_halo',
    category: 'accessory',
    name: 'Halo Bintang Kuno',
    description: 'Cincin emas suci yang berputar lembut di atas kepala. (+10 DMG)',
    price: 250,
    stats: { damageBonus: 10 }
  },
  {
    id: 'acc_sky_wings',
    category: 'accessory',
    name: 'Sayap Kristal Langit',
    description: 'Sepasang sayap cahaya Aether yang mengepak indah di punggung. (+10% Lari, +15 Max HP)',
    price: 360,
    stats: { speedBonus: 0.10, maxHpBonus: 15 }
  },

  // === SENJATA TEMPUR (STARTER + 5 VARIASI KUAT DI TOKO) ===
  {
    id: 'wpn_sky_blade',
    category: 'weapon',
    name: 'Pedang Langit',
    description: 'Pedang & perisai bawaan pemula. Beli senjata di Toko untuk serangan jauh lebih besar!',
    price: 0,
    backGear: 'master_sword',
    combat: { kind: 'melee', damage: 24, range: 3.4, cooldown: 0.42, color: '#52fff0' }
  },
  {
    id: 'wpn_wind_bow',
    category: 'weapon',
    name: 'Busur Angin',
    description: 'Menembakkan panah cahaya Aether jarak jauh dengan daya rusak tinggi.',
    price: 160,
    backGear: 'wind_bow',
    combat: { kind: 'ranged', damage: 42, range: 16, cooldown: 0.44, speed: 30, color: '#7dffb3' }
  },
  {
    id: 'wpn_paladin_greatsword',
    category: 'weapon',
    name: 'Pedang Suci Paladin',
    description: 'Pedang besar berkekuatan tebasan emas super lebar dan daya hancur masif!',
    price: 260,
    backGear: 'paladin_sword',
    combat: { kind: 'melee', damage: 68, range: 4.3, cooldown: 0.52, color: '#ffd866' }
  },
  {
    id: 'wpn_astral_staff',
    category: 'weapon',
    name: 'Tongkat Astral',
    description: 'Meluncurkan bola energi bintang jarak jauh dengan ledakan area dahsyat!',
    price: 340,
    backGear: 'astral_staff',
    combat: { kind: 'ranged', damage: 76, range: 18, cooldown: 0.54, speed: 26, splash: 3.2, color: '#c47dff' }
  },
  {
    id: 'wpn_hero_arsenal',
    category: 'weapon',
    name: 'Arsenal Legenda Guild',
    description: 'Kombinasi lengkap pedang, busur & perisai kuno dengan tebasan Aether dahsyat!',
    price: 410,
    backGear: 'hero_arsenal',
    combat: { kind: 'melee', damage: 86, range: 4.2, cooldown: 0.42, color: '#42f5ff' }
  },
  {
    id: 'wpn_twin_aether',
    category: 'weapon',
    name: 'Pedang Kembar Aether',
    description: 'Tebasan ganda super cepat dengan serangan tertinggi untuk menaklukkan Raja Monster!',
    price: 480,
    backGear: 'twin_blades',
    combat: { kind: 'melee', damage: 95, range: 3.9, cooldown: 0.34, color: '#38ffe6' }
  },

  // === MONSTER PET PENDAMPING (SEMUA DIBELI DI TOKO — TIDAK GRATIS UNTUK AKUN BARU!) ===
  {
    id: 'pet_emerald_slime',
    category: 'pet',
    name: 'Puff Slime Zamrud',
    description: 'Slime jinak pertama yang menembakkan percikan zamrud ke monster & menarik Relik di dekatmu.',
    price: 90,
    pet: { kind: 'slime', damage: 13, fireRate: 2.0, range: 11.5, magnetRadius: 3.4, healPer5s: 0, color: '#52ff9b' }
  },
  {
    id: 'pet_wind_fox',
    category: 'pet',
    name: 'Rubah Angin Aether',
    description: 'Rubah langit lincah penembak pusaran angin & magnet Relik Aether jarak lebar.',
    price: 180,
    pet: { kind: 'fox', damage: 20, fireRate: 1.7, range: 13, magnetRadius: 4.6, healPer5s: 0, color: '#72f7ff' }
  },
  {
    id: 'pet_sky_dragon',
    category: 'pet',
    name: 'Naga Langit Mini',
    description: 'Naga kristal berkepak yang menyemburkan bola api emas mematikan ke monster & Raja Monster!',
    price: 300,
    pet: { kind: 'dragon', damage: 32, fireRate: 1.4, range: 15, magnetRadius: 4.0, healPer5s: 0, color: '#ff9d3b' }
  },
  {
    id: 'pet_astral_owl',
    category: 'pet',
    name: 'Burung Hantu Astral',
    description: 'Pendamping bintang yang menembakkan sinar astral, menyedot Relik 5m, & memulihkan +5 HP berkala!',
    price: 380,
    pet: { kind: 'owl', damage: 25, fireRate: 1.55, range: 15, magnetRadius: 5.2, healPer5s: 5, color: '#c48aff' }
  }
];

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

function createDefaultDb() {
  return {
    missions: SEED_MISSIONS.slice(),
    rotation: {
      slots: 3,
      intervalMinutes: 1,
      cycleNumber: 0,
      activeMissionIds: [],
      lastRotatedAt: 0,
      nextRotationAt: 0
    },
    serverConfig: {
      rewardMultiplier: 1,
      eventBanner: ''
    },
    accounts: {},
    sessions: {},
    players: {},
    completions: []
  };
}

class GameStore {
  constructor() {
    this.db = this.load();
    this._ensurePoolAndRotation();
  }

  load() {
    try {
      if (fs.existsSync(DB_PATH)) {
        const raw = fs.readFileSync(DB_PATH, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.missions)) {
          return parsed;
        }
      }
    } catch (err) {
      console.error('[Store] Failed to load db.json, recreating:', err.message);
    }
    const fresh = createDefaultDb();
    this.save(fresh);
    return fresh;
  }

  _ensurePoolAndRotation() {
    let changed = false;

    if (!this.db.accounts || typeof this.db.accounts !== 'object') {
      this.db.accounts = {};
      changed = true;
    }
    if (!this.db.sessions || typeof this.db.sessions !== 'object') {
      this.db.sessions = {};
      changed = true;
    }

    // Ensure all built-in seed missions exist and upgrade patched seed versions cleanly
    for (const seed of SEED_MISSIONS) {
      const idx = this.db.missions.findIndex((m) => m.id === seed.id);
      if (idx === -1) {
        this.db.missions.push(seed);
        changed = true;
      } else if ((seed.version || 1) > (this.db.missions[idx].version || 1)) {
        const keepPublished = this.db.missions[idx].isPublished !== false;
        this.db.missions[idx] = Object.assign({}, seed, { isPublished: keepPublished });
        changed = true;
      }
    }

    if (!this.db.rotation) {
      this.db.rotation = {
        slots: 3,
        intervalMinutes: 1,
        cycleNumber: 0,
        activeMissionIds: [],
        lastRotatedAt: 0,
        nextRotationAt: 0
      };
      changed = true;
    } else if (this.db.rotation.intervalMinutes !== 1 && !this.db.rotation.userCustomizedInterval) {
      // Speed up mission rotation to every 1 minute by default!
      this.db.rotation.intervalMinutes = 1;
      this.db.rotation.nextRotationAt = Date.now() + 60 * 1000;
      changed = true;
    }

    if (!this.db.serverConfig) {
      this.db.serverConfig = { rewardMultiplier: 1, eventBanner: '' };
      changed = true;
    }

    // Trigger initial random schedule if none active or expired
    const validActive = (this.db.rotation.activeMissionIds || []).filter((id) =>
      this.db.missions.some((m) => m.id === id && m.isPublished !== false)
    );
    if (validActive.length === 0 || Date.now() >= (this.db.rotation.nextRotationAt || 0)) {
      this.rotateMissionsRandomly();
    } else if (changed) {
      this.save();
    }
  }

  save(data) {
    const target = data || this.db;
    const tmpPath = DB_PATH + '.tmp';
    fs.writeFileSync(tmpPath, JSON.stringify(target, null, 2), 'utf8');
    fs.renameSync(tmpPath, DB_PATH);
  }

  /**
   * Randomly selects a balanced fresh batch of missions from the Mission Pool!
   * Avoids immediately repeating the previous cycle's missions whenever possible,
   * and tries to include varied difficulties (Pemula / Menengah / Mahir).
   */
  rotateMissionsRandomly() {
    const published = this.db.missions.filter((m) => m.isPublished !== false);
    const slots = Math.max(1, Math.min(6, Number(this.db.rotation.slots) || 3));
    const prevSet = new Set(this.db.rotation.activeMissionIds || []);

    const freshCandidates = published.filter((m) => !prevSet.has(m.id));
    const pool = freshCandidates.length >= slots ? freshCandidates : published;

    const chosen = [];
    const chosenIds = new Set();

    // Try picking 1 from each difficulty tier for balanced fun when slots >= 3
    if (slots >= 3) {
      for (const tier of ['Pemula', 'Menengah', 'Mahir']) {
        const tierList = shuffle(pool.filter((m) => m.difficulty === tier && !chosenIds.has(m.id)));
        if (tierList.length > 0 && chosen.length < slots) {
          chosen.push(tierList[0]);
          chosenIds.add(tierList[0].id);
        }
      }
    }

    // Fill any remaining slots randomly from remaining pool
    const remaining = shuffle(pool.filter((m) => !chosenIds.has(m.id)));
    for (const m of remaining) {
      if (chosen.length >= slots) break;
      chosen.push(m);
      chosenIds.add(m.id);
    }

    // Fallback if freshCandidates had fewer than slots
    if (chosen.length < slots) {
      const backup = shuffle(published.filter((m) => !chosenIds.has(m.id)));
      for (const m of backup) {
        if (chosen.length >= slots) break;
        chosen.push(m);
        chosenIds.add(m.id);
      }
    }

    const now = Date.now();
    const intervalMs = Math.max(1, Number(this.db.rotation.intervalMinutes) || 1) * 60 * 1000;

    this.db.rotation.activeMissionIds = chosen.map((m) => m.id);
    this.db.rotation.cycleNumber = (this.db.rotation.cycleNumber || 0) + 1;
    this.db.rotation.lastRotatedAt = now;
    this.db.rotation.nextRotationAt = now + intervalMs;
    this.save();

    return {
      activeMissions: this.getActiveMissions(),
      rotation: this.getRotationInfo()
    };
  }

  checkAutoRotation() {
    if (Date.now() >= (this.db.rotation.nextRotationAt || 0)) {
      return this.rotateMissionsRandomly();
    }
    return null;
  }

  updateRotationConfig({ slots, intervalMinutes }) {
    if (slots !== undefined) {
      this.db.rotation.slots = Math.max(1, Math.min(6, Number(slots) || 3));
    }
    if (intervalMinutes !== undefined) {
      this.db.rotation.intervalMinutes = Math.max(1, Math.min(10080, Number(intervalMinutes) || 1));
      this.db.rotation.userCustomizedInterval = true;
    }
    const intervalMs = this.db.rotation.intervalMinutes * 60 * 1000;
    this.db.rotation.nextRotationAt = Date.now() + intervalMs;
    this.save();
    return this.getRotationInfo();
  }

  getServerConfig() {
    return this.db.serverConfig || { rewardMultiplier: 1, eventBanner: '' };
  }

  updateServerConfig({ rewardMultiplier, eventBanner }) {
    if (!this.db.serverConfig) this.db.serverConfig = { rewardMultiplier: 1, eventBanner: '' };
    if (rewardMultiplier !== undefined) {
      const val = Number(rewardMultiplier);
      if ([1, 1.5, 2, 3].includes(val)) {
        this.db.serverConfig.rewardMultiplier = val;
      }
    }
    if (eventBanner !== undefined) {
      this.db.serverConfig.eventBanner = String(eventBanner).trim().slice(0, 100);
    }
    this.save();
    return this.db.serverConfig;
  }

  activateMissionNow(missionId) {
    const m = this.db.missions.find((x) => x.id === missionId);
    if (!m) throw new Error('Misi tidak ditemukan.');
    m.isPublished = true;
    const slots = this.db.rotation.slots || 3;
    const ids = (this.db.rotation.activeMissionIds || []).filter((id) => id !== missionId);
    ids.unshift(missionId);
    this.db.rotation.activeMissionIds = ids.slice(0, slots);
    this.save();
    return {
      mission: m,
      activeMissions: this.getActiveMissions(),
      rotation: this.getRotationInfo()
    };
  }

  toggleMissionPublished(missionId) {
    const m = this.db.missions.find((x) => x.id === missionId);
    if (!m) throw new Error('Misi tidak ditemukan.');
    m.isPublished = m.isPublished === false ? true : false;
    if (!m.isPublished) {
      this.db.rotation.activeMissionIds = (this.db.rotation.activeMissionIds || []).filter((id) => id !== missionId);
      if (this.db.rotation.activeMissionIds.length === 0) {
        this.rotateMissionsRandomly();
      }
    }
    this.save();
    return {
      mission: m,
      activeMissions: this.getActiveMissions(),
      rotation: this.getRotationInfo()
    };
  }

  giftPlayerCoins(playerId, amount) {
    const player = this.db.players[playerId];
    if (!player) throw new Error('Pemain tidak ditemukan.');
    const delta = Math.max(10, Math.min(5000, Math.round(Number(amount) || 100)));
    player.coins += delta;
    this.save();
    return { player, amount: delta };
  }

  getStats() {
    return {
      totalPlayers: Object.keys(this.db.players).length,
      totalCompletions: this.db.completions.length,
      poolTotal: this.db.missions.length,
      publishedCount: this.db.missions.filter((m) => m.isPublished !== false).length,
      cycleNumber: this.db.rotation.cycleNumber || 1
    };
  }

  getRotationInfo() {
    return {
      slots: this.db.rotation.slots,
      intervalMinutes: this.db.rotation.intervalMinutes,
      cycleNumber: this.db.rotation.cycleNumber,
      activeMissionIds: this.db.rotation.activeMissionIds,
      lastRotatedAt: this.db.rotation.lastRotatedAt,
      nextRotationAt: this.db.rotation.nextRotationAt,
      poolTotal: this.db.missions.length
    };
  }

  getActiveMissions() {
    const activeIds = this.db.rotation.activeMissionIds || [];
    return activeIds
      .map((id) => this.db.missions.find((m) => m.id === id))
      .filter(Boolean);
  }

  listAllPoolMissions() {
    const activeSet = new Set(this.db.rotation.activeMissionIds || []);
    return this.db.missions.map((m) => Object.assign({}, m, { isActiveNow: activeSet.has(m.id) }));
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
    return this.db.missions.find((m) => m.id === id) || null;
  }

  // Game Master only: add or update a mission in the pool
  upsertMission(missionInput) {
    if (!missionInput || !missionInput.title) {
      throw new Error('Judul misi wajib diisi.');
    }
    const cleanId =
      missionInput.id && String(missionInput.id).trim()
        ? String(missionInput.id).trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-')
        : 'gm-' + Date.now();

    const existingIdx = this.db.missions.findIndex((m) => m.id === cleanId);

    const mission = {
      id: cleanId,
      version: existingIdx >= 0 ? (this.db.missions[existingIdx].version || 1) + 1 : 1,
      title: String(missionInput.title).slice(0, 80),
      subtitle: String(missionInput.subtitle || 'Misi baru dari Game Master Aetheris!').slice(0, 160),
      category: ['daily', 'weekly', 'event', 'permanent'].includes(missionInput.category)
        ? missionInput.category
        : 'daily',
      difficulty: ['Pemula', 'Menengah', 'Mahir'].includes(missionInput.difficulty)
        ? missionInput.difficulty
        : 'Menengah',
      isPublished: missionInput.isPublished !== false,
      reward: {
        coins: Math.max(25, Math.min(2000, Number((missionInput.reward && missionInput.reward.coins) || 200))),
        xp: Math.max(25, Math.min(2000, Number((missionInput.reward && missionInput.reward.xp) || 150))),
        costumeUnlock: (missionInput.reward && missionInput.reward.costumeUnlock) || null
      },
      objectives: Array.isArray(missionInput.objectives) && missionInput.objectives.length > 0
        ? missionInput.objectives
        : [
            { id: 'obj_collect', type: 'collect', label: 'Kumpulkan Kristal Aether', targetTag: 'aether_relic', requiredCount: 3 },
            { id: 'obj_goal', type: 'reach_zone', label: 'Masuki Gerbang Portal Puncak', targetId: 'finish_portal' }
          ],
      environment: missionInput.environment || SEED_MISSIONS[0].environment,
      spawn: Array.isArray(missionInput.spawn) ? missionInput.spawn : [0, 2.5, 2],
      pieces: Array.isArray(missionInput.pieces) && missionInput.pieces.length > 0
        ? missionInput.pieces
        : SEED_MISSIONS[0].pieces
    };

    if (existingIdx >= 0) {
      this.db.missions[existingIdx] = mission;
    } else {
      this.db.missions.unshift(mission);
    }

    // Optional: immediately feature the new mission in slot 1 if GM checked "featureNow"
    if (missionInput.featureNow) {
      const ids = (this.db.rotation.activeMissionIds || []).filter((id) => id !== mission.id);
      ids.unshift(mission.id);
      this.db.rotation.activeMissionIds = ids.slice(0, this.db.rotation.slots || 3);
    }

    this.save();
    return mission;
  }

  deleteMission(id) {
    const idx = this.db.missions.findIndex((m) => m.id === id);
    if (idx < 0) return false;
    this.db.missions.splice(idx, 1);
    this.db.rotation.activeMissionIds = (this.db.rotation.activeMissionIds || []).filter((mid) => mid !== id);
    if (this.db.rotation.activeMissionIds.length === 0 && this.db.missions.length > 0) {
      this.rotateMissionsRandomly();
    } else {
      this.save();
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
      if (item.outfitStyle && outfits.indexOf(item.outfitStyle) === -1) outfits.push(item.outfitStyle);
      if (item.capeStyle && capes.indexOf(item.capeStyle) === -1) capes.push(item.capeStyle);
      if (item.bottomStyle && bottoms.indexOf(item.bottomStyle) === -1) bottoms.push(item.bottomStyle);
      if (item.backGear && backGears.indexOf(item.backGear) === -1) backGears.push(item.backGear);
    }
    return { outfits, capes, bottoms, backGears };
  }

  _sanitizeCustomAvatar(raw, ownedShopItems) {
    if (!raw || typeof raw !== 'object') return null;
    const pick = (val, allowed, fallback) => (allowed.indexOf(val) !== -1 ? val : fallback);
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
      gender: gender,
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

  _hashPassword(password, salt) {
    return crypto.scryptSync(String(password), String(salt), 32).toString('hex');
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
    const token = crypto.randomBytes(24).toString('hex');
    this.db.sessions[token] = {
      playerId: player.id,
      username: player.username,
      createdAt: new Date().toISOString()
    };
    // Keep session table tidy (max 250 active tokens)
    const keys = Object.keys(this.db.sessions);
    if (keys.length > 250) {
      delete this.db.sessions[keys[0]];
    }
    this.save();
    return token;
  }

  registerAccount(usernameRaw, passwordRaw, customAvatar) {
    const username = this._sanitizeUsername(usernameRaw);
    const password = String(passwordRaw || '');
    if (password.length < 4) {
      throw new Error('Kata sandi minimal 4 karakter.');
    }
    const key = username.toLowerCase();
    if (this.db.accounts[key]) {
      throw new Error('Nama akun sudah terdaftar. Silakan masuk dengan kata sandimu.');
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = this._hashPassword(password, salt);
    const playerId = 'acct-' + crypto.randomBytes(6).toString('hex');

    const player = this.getOrCreatePlayer(playerId, username, 'kael_pathfinder', customAvatar);
    player.isRegistered = true;
    player.lastLoginAt = new Date().toISOString();

    this.db.accounts[key] = {
      usernameLower: key,
      username,
      playerId,
      salt,
      passwordHash,
      createdAt: new Date().toISOString()
    };
    const token = this._createSessionForPlayer(player);
    return { token, player };
  }

  loginAccount(usernameRaw, passwordRaw) {
    const username = this._sanitizeUsername(usernameRaw);
    const password = String(passwordRaw || '');
    const key = username.toLowerCase();
    const acct = this.db.accounts[key];
    if (!acct) {
      throw new Error('Akun tidak ditemukan. Silakan daftar baru terlebih dahulu.');
    }
    const computed = this._hashPassword(password, acct.salt);
    const aBuf = Buffer.from(computed, 'hex');
    const bBuf = Buffer.from(acct.passwordHash, 'hex');
    if (aBuf.length !== bBuf.length || !crypto.timingSafeEqual(aBuf, bBuf)) {
      throw new Error('Kata sandi salah.');
    }
    const player = this.getOrCreatePlayer(acct.playerId, acct.username);
    player.isRegistered = true;
    player.lastLoginAt = new Date().toISOString();
    const token = this._createSessionForPlayer(player);
    return { token, player };
  }

  getSessionPlayer(token) {
    if (!token || !this.db.sessions[token]) return null;
    const sess = this.db.sessions[token];
    const player = this.db.players[sess.playerId];
    if (!player) return null;
    if (!Array.isArray(player.history)) player.history = [];
    if (this._ensurePlayerShopFields(player)) this.save();
    return player;
  }

  logoutSession(token) {
    if (token && this.db.sessions[token]) {
      delete this.db.sessions[token];
      this.save();
    }
  }

  getPlayerHistory(playerId) {
    const player = this.db.players[playerId];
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
    for (let i = 0; i < compKeys.length; i++) {
      totalClears += (completed[compKeys[i]] && completed[compKeys[i]].clears) || 0;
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
    } else if (player.ownedShopItems.indexOf('wpn_sky_blade') === -1) {
      player.ownedShopItems.unshift('wpn_sky_blade');
      changed = true;
    }
    if (player.equippedWeapon === undefined || !player.equippedWeapon) {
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
    if (player.coins < 5000) player.coins = 5000;
    this._ensurePlayerShopFields(player);
    const token = this._createSessionForPlayer(player);
    return { token, player };
  }

  buyShopItem(playerId, itemId) {
    const player = this.getOrCreatePlayer(playerId);
    this._ensurePlayerShopFields(player);
    const item = SHOP_CATALOG.find((x) => x.id === itemId);
    if (!item) throw new Error('Item toko tidak ditemukan.');

    if (player.ownedShopItems.indexOf(item.id) === -1) {
      if (player.coins < item.price) {
        throw new Error(`Koin belum cukup (butuh ${item.price} Koin, kamu punya ${player.coins}).`);
      }
      player.coins -= item.price;
      player.ownedShopItems.push(item.id);
    }

    // Automatically equip newly bought item!
    this._applyShopEquip(player, item.category, item.id);
    this.save();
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
      this.save();
      return { player };
    }
    const item = SHOP_CATALOG.find((x) => x.id === itemId);
    if (!item) throw new Error('Item toko tidak ditemukan.');
    if (player.ownedShopItems.indexOf(item.id) === -1) {
      throw new Error('Item ini belum kamu miliki. Beli terlebih dahulu di Toko Guild.');
    }
    this._applyShopEquip(player, item.category, item.id);
    this.save();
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
    const mult = (this.db.serverConfig && this.db.serverConfig.rewardMultiplier) || 1;
    const coinsEarned = Math.max(5, Math.min(480, Math.round((Number(baseCoins) || 20) * mult)));
    const xpEarned = Math.max(5, Math.min(400, Math.round((Number(baseXp) || 15) * mult)));
    player.coins += coinsEarned;
    player.xp += xpEarned;
    player.level = 1 + Math.floor(player.xp / 250);
    player.monstersDefeated = (player.monstersDefeated || 0) + 1;
    this.save();
    return { player, coinsEarned, xpEarned };
  }

  getOrCreatePlayer(playerId, username, avatarId, customAvatar) {
    const id = String(playerId || 'guest-' + Math.random().toString(36).slice(2, 9));
    const validAvatar = AVATAR_CATALOG.find((a) => a.id === avatarId);
    const existing = this.db.players[id];
    const ownedForSanitize = existing && Array.isArray(existing.ownedShopItems) ? existing.ownedShopItems : ['wpn_sky_blade'];
    const cleanCustom = this._sanitizeCustomAvatar(customAvatar, ownedForSanitize);
    if (!existing) {
      this.db.players[id] = {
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
      this.save();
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
      if (changed) this.save();
    }
    return this.db.players[id];
  }

  equipOrBuyCostume(playerId, costumeId) {
    const player = this.getOrCreatePlayer(playerId);
    if (costumeId === 'default_avatar') {
      player.equippedCostume = 'default_avatar';
      this.save();
      return player;
    }
    const costume = COSTUME_CATALOG.find((c) => c.id === costumeId);
    if (!costume) throw new Error('Kostum tidak ditemukan.');

    if (!player.unlockedCostumes.includes(costumeId)) {
      if (player.coins < costume.price) {
        throw new Error('Koin belum cukup untuk membuka kostum ini.');
      }
      player.coins -= costume.price;
      player.unlockedCostumes.push(costumeId);
    }
    player.equippedCostume = costumeId;
    this.save();
    return player;
  }

  recordCompletion(playerId, missionId, timeMs) {
    const player = this.getOrCreatePlayer(playerId);
    const mission = this.getMission(missionId);
    if (!mission || mission.category === 'hub') {
      throw new Error('Misi tidak valid.');
    }

    const safeTime = Math.max(1500, Math.round(Number(timeMs) || 30000));
    const prev = player.completedMissions[missionId];
    const isFirstClear = !prev;
    const baseMult = isFirstClear ? 1 : 0.4;
    const eventMult = (this.db.serverConfig && this.db.serverConfig.rewardMultiplier) || 1;
    const coinsEarned = Math.round((mission.reward.coins || 100) * baseMult * eventMult);
    const xpEarned = Math.round((mission.reward.xp || 80) * baseMult * eventMult);

    player.coins += coinsEarned;
    player.xp += xpEarned;
    player.level = 1 + Math.floor(player.xp / 250);

    let unlockedCostume = null;
    if (mission.reward.costumeUnlock && !player.unlockedCostumes.includes(mission.reward.costumeUnlock)) {
      player.unlockedCostumes.push(mission.reward.costumeUnlock);
      unlockedCostume = mission.reward.costumeUnlock;
    }

    const nowIso = new Date().toISOString();
    const bestTimeMs = prev ? Math.min(prev.bestTimeMs, safeTime) : safeTime;
    player.completedMissions[missionId] = {
      missionTitle: mission.title,
      bestTimeMs,
      clears: (prev ? prev.clears : 0) + 1,
      lastClearedAt: nowIso
    };

    if (!Array.isArray(player.history)) player.history = [];
    player.history.unshift({
      missionId,
      missionTitle: mission.title,
      difficulty: mission.difficulty || 'Menengah',
      timeMs: safeTime,
      coinsEarned,
      xpEarned,
      isFirstClear,
      at: nowIso
    });
    if (player.history.length > 50) {
      player.history = player.history.slice(0, 50);
    }

    this.db.completions.push({
      playerId: player.id,
      username: player.username,
      missionId,
      missionTitle: mission.title,
      timeMs: safeTime,
      at: nowIso
    });
    if (this.db.completions.length > 200) {
      this.db.completions = this.db.completions.slice(-200);
    }

    this.save();
    return {
      player,
      coinsEarned,
      xpEarned,
      isFirstClear,
      bestTimeMs,
      unlockedCostume
    };
  }

  getLeaderboard(missionId) {
    const entries = [];
    for (const p of Object.values(this.db.players)) {
      if (missionId) {
        const rec = p.completedMissions[missionId];
        if (rec) {
          entries.push({
            username: p.username,
            level: p.level,
            bestTimeMs: rec.bestTimeMs,
            clears: rec.clears
          });
        }
      } else {
        entries.push({
          username: p.username,
          level: p.level,
          xp: p.xp,
          coins: p.coins,
          clearedCount: Object.keys(p.completedMissions).length
        });
      }
    }
    if (missionId) {
      entries.sort((a, b) => a.bestTimeMs - b.bestTimeMs);
    } else {
      entries.sort((a, b) => b.xp - a.xp || b.coins - a.coins);
    }
    return entries.slice(0, 10);
  }
}

module.exports = { GameStore, COSTUME_CATALOG, AVATAR_CATALOG, SHOP_CATALOG };

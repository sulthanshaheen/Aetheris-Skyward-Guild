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

export { AVATAR_CATALOG, COSTUME_CATALOG, SHOP_CATALOG };

import * as THREE from 'three';

/**
 * Aetheris: Skyward Guild — 3D Combat, Stylized Monsters & Power-Up Manager
 * Handles usable melee & ranged weapons, 3D monster AI/HP bars/knockback,
 * collectible in-world Power-Up buffs, slash/projectile VFX, and damage popups.
 */

const MONSTER_SPECS = {
  slime: {
    name: 'Slime Aether Korup',
    maxHp: 60,
    damage: 10,
    speed: 2.9,
    aggroRange: 9.0,
    attackRange: 1.55,
    attackCooldown: 1.45,
    radius: 0.78,
    rewardCoins: 20,
    rewardXp: 16,
    color: 0xa445ff
  },
  wraith: {
    name: 'Wraith Bayangan Langit',
    maxHp: 90,
    damage: 14,
    speed: 3.7,
    aggroRange: 11.0,
    attackRange: 1.85,
    attackCooldown: 1.35,
    radius: 0.85,
    rewardCoins: 35,
    rewardXp: 28,
    color: 0x4858ff
  },
  golem: {
    name: 'Golem Batu Kuno',
    maxHp: 130,
    damage: 18,
    speed: 2.2,
    aggroRange: 9.5,
    attackRange: 2.1,
    attackCooldown: 1.8,
    radius: 1.05,
    rewardCoins: 48,
    rewardXp: 40,
    color: 0xff4c5b
  },
  boss_titan: {
    name: 'Titan Aether Korup',
    title: 'Raja Golem Langit',
    isBoss: true,
    maxHp: 340,
    damage: 24,
    speed: 2.8,
    aggroRange: 18.0,
    attackRange: 3.1,
    attackCooldown: 1.75,
    specialCooldown: 4.4,
    radius: 1.9,
    rewardCoins: 170,
    rewardXp: 145,
    color: 0xff3b52
  },
  boss_eclipse: {
    name: 'Arch-Wraith Eclipse',
    title: 'Raja Bayangan Astral',
    isBoss: true,
    maxHp: 280,
    damage: 20,
    speed: 3.8,
    aggroRange: 20.0,
    attackRange: 2.6,
    attackCooldown: 1.5,
    specialCooldown: 3.6,
    radius: 1.65,
    rewardCoins: 185,
    rewardXp: 160,
    color: 0x9b5cff
  }
};

export const POWERUP_SPECS = {
  fury: {
    id: 'fury',
    label: 'Kristal Amarah',
    shortLabel: '2x Serangan',
    duration: 15,
    color: 0xff8a2b,
    hex: '#ff8a2b'
  },
  shield: {
    id: 'shield',
    label: 'Perisai Aether',
    shortLabel: 'Kebal & Pantul',
    duration: 12,
    color: 0x38f0ff,
    hex: '#38f0ff'
  },
  haste: {
    id: 'haste',
    label: 'Eliksir Angin',
    shortLabel: '+40 HP & Cepat',
    duration: 15,
    color: 0x52ff9b,
    hex: '#52ff9b'
  }
};

export class CombatManager {
  constructor(scene, textures, particles, audio) {
    this.scene = scene;
    this.textures = textures;
    this.particles = particles;
    this.audio = audio;

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.monsters = [];
    this.powerups = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.shockwaves = [];
    this.slashes = [];
    this.popups = [];
    this.isHubWorld = false;
  }

  clear() {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.monsters = [];
    this.powerups = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.shockwaves = [];
    this.slashes = [];
    this.popups = [];
  }

  getActiveBoss() {
    return this.monsters.find((m) => m.spec.isBoss && m.alive) || null;
  }

  hasBossInWorld() {
    return this.monsters.some((m) => m.spec.isBoss);
  }

  isBossDefeated() {
    const bosses = this.monsters.filter((m) => m.spec.isBoss);
    return bosses.length === 0 || bosses.every((b) => !b.alive);
  }

  spawnForWorld(world) {
    this.clear();
    if (!world || !Array.isArray(world.pieces)) return;

    this.isHubWorld = world.id === 'skyward-hub';

    if (this.isHubWorld) {
      // Friendly practice monsters on outer Hub islands + northeast lawn so players can test weapons & power-ups right away!
      this._spawnMonster('slime', [9.2, 1.6, -4.5], 3.2, true);
      this._spawnMonster('wraith', [-21.5, 4.05, -2.8], 3.0, true);
      this._spawnMonster('golem', [26.8, 4.6, -0.4], 2.8, true);

      // Accessible Power-Ups in Hub so players can grab & test buffs immediately!
      this._spawnPowerUp('fury', [6.4, 2.35, -3.5], true);
      this._spawnPowerUp('shield', [-6.4, 2.35, -3.5], true);
      this._spawnPowerUp('haste', [16.0, 2.3, 2.0], true);
      return;
    }

    // Mission Worlds: spawn monsters & power-ups across islands & checkpoints cleanly!
    const diff = world.difficulty || 'Menengah';
    const pieces = world.pieces;
    let mIdx = 0;
    const puCycle = ['fury', 'shield', 'haste'];
    let puIdx = 0;

    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i];
      if (!p || !Array.isArray(p.pos) || !Array.isArray(p.size)) continue;
      const topY = p.pos[1] + p.size[1] / 2;
      const minSpan = Math.min(p.size[0], p.size[2]);

      // Skip starting spawn island (index 0) for monsters, but place a helpful Power-Up on it!
      if (i === 0 && p.type === 'ancient_island') {
        this._spawnPowerUp('fury', [p.pos[0] + 2.4, topY + 0.85, p.pos[2] - 2.2], false);
        puIdx++;
        continue;
      }

      if (p.type === 'ancient_island' && minSpan >= 7) {
        // Boss Arena on Goal Island if mission defines a Boss Monster!
        if (world.boss && p.id === 'goal_isle') {
          const bossKind = world.boss === 'eclipse' ? 'boss_eclipse' : 'boss_titan';
          this._spawnMonster(bossKind, [p.pos[0], topY, p.pos[2] + 1.5], Math.min(7.5, minSpan * 0.34), false);
          // Place twin combat Power-Ups right at the Boss Arena entrance!
          this._spawnPowerUp('fury', [p.pos[0] - 5.2, topY + 0.85, p.pos[2] + minSpan * 0.36], true);
          this._spawnPowerUp('shield', [p.pos[0] + 5.2, topY + 0.85, p.pos[2] + minSpan * 0.36], true);
          continue;
        }

        const kind = diff === 'Pemula'
          ? (mIdx % 2 === 0 ? 'slime' : 'wraith')
          : (diff === 'Mahir' ? (mIdx % 2 === 0 ? 'golem' : 'wraith') : (mIdx % 3 === 0 ? 'golem' : mIdx % 2 === 0 ? 'wraith' : 'slime'));
        this._spawnMonster(kind, [p.pos[0], topY, p.pos[2] + 1.1], Math.min(3.4, minSpan * 0.34), false);
        mIdx++;

        if (mIdx % 2 === 1 && minSpan >= 9) {
          this._spawnPowerUp(puCycle[puIdx % puCycle.length], [p.pos[0] - 2.5, topY + 0.85, p.pos[2] + 2.5], false);
          puIdx++;
        }
      } else if (p.type === 'waystone_checkpoint' && minSpan >= 5.5) {
        this._spawnMonster(diff === 'Mahir' ? 'wraith' : 'slime', [p.pos[0] - 1.2, topY, p.pos[2] - 0.8], 2.2, false);
        mIdx++;
        this._spawnPowerUp(puCycle[puIdx % puCycle.length], [p.pos[0] + 1.8, topY + 0.85, p.pos[2] + 1.4], false);
        puIdx++;
      }
    }
  }

  _buildMonsterVisual(kind) {
    const root = new THREE.Group();
    const spec = MONSTER_SPECS[kind] || MONSTER_SPECS.slime;
    const hitMaterials = [];

    const addHitMat = (m) => {
      hitMaterials.push({ mat: m, baseEmissive: m.emissive ? m.emissive.clone() : new THREE.Color(0x000000), baseInt: m.emissiveIntensity || 0 });
      return m;
    };

    if (kind === 'slime') {
      const bodyMat = addHitMat(new THREE.MeshPhysicalMaterial({
        color: 0x9938f0,
        emissive: 0x4b1285,
        emissiveIntensity: 0.45,
        roughness: 0.16,
        metalness: 0.05,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.92
      }));
      const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.66, 2), bodyMat);
      body.scale.set(1.12, 0.86, 1.08);
      body.position.y = 0.56;
      body.castShadow = true;
      root.add(body);

      const coreMat = new THREE.MeshBasicMaterial({ color: 0xff6be6 });
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), coreMat);
      core.position.y = 0.54;
      root.add(core);

      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe96b });
      for (const sx of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.10, 10, 8), eyeMat);
        eye.position.set(sx * 0.24, 0.68, 0.58);
        root.add(eye);
      }
      root.userData.animBody = body;
      root.userData.animCore = core;
    } else if (kind === 'wraith') {
      const cloakMat = addHitMat(new THREE.MeshStandardMaterial({
        color: 0x262952,
        emissive: 0x2a2d7d,
        emissiveIntensity: 0.5,
        roughness: 0.55
      }));
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.65, 8), cloakMat);
      body.position.y = 1.15;
      body.castShadow = true;
      root.add(body);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), cloakMat);
      head.position.y = 1.85;
      root.add(head);

      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x6ef7ff });
      for (const sx of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), eyeMat);
        eye.position.set(sx * 0.14, 1.88, 0.30);
        root.add(eye);
      }

      const ringMat = new THREE.MeshStandardMaterial({ color: 0x7c8dff, emissive: 0x4558ff, emissiveIntensity: 0.9, roughness: 0.2 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.06, 8, 22), ringMat);
      ring.rotation.x = Math.PI / 2.4;
      ring.position.y = 1.28;
      root.add(ring);
      root.userData.animRing = ring;
    } else {
      // Golem Batu Kuno
      const stoneMat = addHitMat(new THREE.MeshStandardMaterial({
        color: 0x585e6b,
        emissive: 0x241016,
        emissiveIntensity: 0.25,
        roughness: 0.88,
        metalness: 0.12
      }));
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xff465c });

      const torso = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.15, 0.82), stoneMat);
      torso.position.y = 1.18;
      torso.castShadow = true;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.48, 0.56), stoneMat);
      head.position.y = 1.98;
      head.castShadow = true;
      const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), coreMat);
      chestCore.position.set(0, 1.24, 0.44);

      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.1, 0.42), stoneMat);
      armL.position.set(-0.82, 1.1, 0.08);
      armL.castShadow = true;
      const armR = armL.clone();
      armR.position.x = 0.82;

      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.62, 0.44), stoneMat);
      legL.position.set(-0.32, 0.31, 0);
      const legR = legL.clone();
      legR.position.x = 0.32;

      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.1), coreMat);
      visor.position.set(0, 2.02, 0.28);

      root.add(torso, head, chestCore, armL, armR, legL, legR, visor);
      root.userData.armL = armL;
      root.userData.armR = armR;

      // Colossal Boss Monster Armor, Crown & Orbiting Ring Upgrades!
      if (kind === 'boss_titan') {
        const goldArmor = new THREE.MeshStandardMaterial({ color: 0xf0be48, roughness: 0.25, metalness: 0.85, emissive: 0x5c2b05, emissiveIntensity: 0.35 });
        for (const sx of [-1, 1]) {
          const pauldron = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.85, 5), goldArmor);
          pauldron.position.set(sx * 0.88, 1.85, 0);
          pauldron.rotation.z = sx * -0.5;
          const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.55, 5), goldArmor);
          horn.position.set(sx * 0.28, 2.38, 0.05);
          horn.rotation.z = sx * -0.35;
          root.add(pauldron, horn);
        }
        const bossRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.08, 8, 28), new THREE.MeshBasicMaterial({ color: 0xff465c }));
        bossRing.rotation.x = Math.PI / 2;
        bossRing.position.y = 0.22;
        root.add(bossRing);
        root.userData.bossRing = bossRing;
        root.scale.setScalar(1.85);
      }
    }

    if (kind === 'boss_eclipse') {
      // Rebuild root cleanly as colossal Arch-Wraith Eclipse!
      while (root.children.length > 0) root.remove(root.children[0]);
      hitMaterials.length = 0;

      const royalMat = addHitMat(new THREE.MeshStandardMaterial({
        color: 0x1d1438,
        emissive: 0x4b1d8c,
        emissiveIntensity: 0.65,
        roughness: 0.38,
        metalness: 0.25
      }));
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xf5cc62, roughness: 0.2, metalness: 0.88, emissive: 0x6b4708, emissiveIntensity: 0.3 });
      const glowEye = new THREE.MeshBasicMaterial({ color: 0x52fff0 });

      const cloak = new THREE.Mesh(new THREE.ConeGeometry(1.25, 3.2, 10), royalMat);
      cloak.position.y = 2.05;
      cloak.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.68, 14, 12), royalMat);
      head.position.y = 3.55;
      const crown = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.09, 8, 20), goldMat);
      crown.rotation.x = Math.PI / 2;
      crown.position.y = 4.05;
      for (let h = 0; h < 6; h++) {
        const ang = (h / 6) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.55, 4), goldMat);
        spike.position.set(Math.cos(ang) * 0.58, 4.35, Math.sin(ang) * 0.58);
        root.add(spike);
      }
      for (const sx of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), glowEye);
        eye.position.set(sx * 0.26, 3.6, 0.56);
        root.add(eye);
      }
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.09, 8, 32), goldMat);
      ring1.position.y = 2.45;
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.07, 8, 32), new THREE.MeshBasicMaterial({ color: 0x9b5cff }));
      ring2.position.y = 2.45;
      ring2.rotation.x = Math.PI / 3;
      root.add(cloak, head, crown, ring1, ring2);
      root.userData.animRing = ring1;
      root.userData.animRing2 = ring2;
    }

    // Floating HP Bar & Name Sprite
    const hpCanvas = document.createElement('canvas');
    hpCanvas.width = 256;
    hpCanvas.height = 68;
    const hpTex = new THREE.CanvasTexture(hpCanvas);
    hpTex.colorSpace = THREE.SRGBColorSpace;
    const hpSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: hpTex, transparent: true, depthTest: false }));
    hpSprite.position.y = kind === 'boss_eclipse' ? 5.15 : (kind === 'boss_titan' ? 3.1 : (kind === 'golem' ? 2.8 : (kind === 'wraith' ? 2.6 : 1.75)));
    hpSprite.scale.set(kind.startsWith('boss_') ? 2.6 : 2.35, kind.startsWith('boss_') ? 0.68 : 0.62, 1);
    root.add(hpSprite);

    const drawHp = (hp, maxHp) => {
      const ctx = hpCanvas.getContext('2d');
      ctx.clearRect(0, 0, 256, 68);
      ctx.fillStyle = 'rgba(12, 18, 30, 0.78)';
      ctx.beginPath();
      ctx.roundRect(12, 6, 232, 54, 12);
      ctx.fill();
      ctx.font = '700 18px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#fff7e6';
      ctx.textAlign = 'center';
      ctx.fillText(spec.name, 128, 28);

      // Bar track
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.roundRect(26, 38, 204, 12, 6);
      ctx.fill();

      const frac = Math.max(0, Math.min(1, hp / maxHp));
      ctx.fillStyle = frac > 0.45 ? '#ff5468' : '#ffb84d';
      if (frac > 0) {
        ctx.beginPath();
        ctx.roundRect(26, 38, Math.max(8, 204 * frac), 12, 6);
        ctx.fill();
      }
      hpTex.needsUpdate = true;
    };
    drawHp(spec.maxHp, spec.maxHp);

    return { root, hitMaterials, drawHp };
  }

  _spawnMonster(kind, posArr, patrolRadius, canRespawn) {
    const spec = MONSTER_SPECS[kind] || MONSTER_SPECS.slime;
    const vis = this._buildMonsterVisual(kind);
    vis.root.position.set(posArr[0], posArr[1], posArr[2]);
    this.group.add(vis.root);

    this.monsters.push({
      kind,
      spec,
      obj: vis.root,
      hitMaterials: vis.hitMaterials,
      drawHp: vis.drawHp,
      homePos: new THREE.Vector3(posArr[0], posArr[1], posArr[2]),
      pos: new THREE.Vector3(posArr[0], posArr[1], posArr[2]),
      vel: new THREE.Vector3(),
      patrolRadius,
      patrolAngle: Math.random() * Math.PI * 2,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      alive: true,
      canRespawn,
      respawnTimer: 0,
      hitFlash: 0,
      attackCd: 0.6,
      specialCd: spec.specialCooldown || 4.0
    });
  }

  /**
   * Called by the Player's Monster Pet Companion to auto-fire a glowing bolt at the nearest enemy!
   */
  firePetBolt(petPos, range, damage, colorHex, onMonsterDefeated) {
    let nearest = null;
    let bestD = range;
    for (const m of this.monsters) {
      if (!m.alive) continue;
      const d = petPos.distanceTo(m.pos);
      if (d < bestD) {
        bestD = d;
        nearest = m;
      }
    }
    if (!nearest) return null;

    const targetCenter = new THREE.Vector3(nearest.pos.x, nearest.pos.y + (nearest.spec.isBoss ? 2.0 : 0.9), nearest.pos.z);
    const dir = new THREE.Vector3().subVectors(targetCenter, petPos).normalize();
    const col = new THREE.Color(colorHex || '#52ff9b');

    const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: col }));
    bolt.position.copy(petPos);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.glow,
        color: col,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending
      })
    );
    glow.scale.set(1.0, 1.0, 1);
    bolt.add(glow);
    this.group.add(bolt);

    this.projectiles.push({
      obj: bolt,
      dir,
      speed: 25,
      damage,
      splash: 0,
      color: col,
      colorHex: colorHex || '#52ff9b',
      traveled: 0,
      maxDist: range + 4,
      onMonsterDefeated
    });
    return nearest;
  }

  _spawnPowerUp(kind, posArr, canRespawn) {
    const spec = POWERUP_SPECS[kind] || POWERUP_SPECS.fury;
    const g = new THREE.Group();
    g.position.set(posArr[0], posArr[1], posArr[2]);

    const mat = new THREE.MeshPhysicalMaterial({
      color: spec.color,
      emissive: spec.color,
      emissiveIntensity: 0.72,
      roughness: 0.14,
      metalness: 0.2,
      clearcoat: 1.0
    });

    let core;
    if (kind === 'fury') {
      core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), mat);
      core.scale.set(0.9, 1.35, 0.9);
    } else if (kind === 'shield') {
      core = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.14, 6), mat);
      core.rotation.x = Math.PI / 2;
    } else {
      core = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), mat);
    }
    g.add(core);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.045, 8, 22),
      new THREE.MeshStandardMaterial({ color: 0xf5cf64, roughness: 0.25, metalness: 0.8 })
    );
    ring.rotation.x = Math.PI / 2;
    g.add(ring);

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.glow,
        color: spec.color,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending
      })
    );
    glow.scale.set(1.85, 1.85, 1);
    g.add(glow);

    // Floating crisp label
    const lc = document.createElement('canvas');
    lc.width = 256;
    lc.height = 56;
    const lctx = lc.getContext('2d');
    lctx.fillStyle = 'rgba(12, 18, 30, 0.76)';
    lctx.strokeStyle = spec.hex;
    lctx.lineWidth = 3;
    lctx.beginPath();
    lctx.roundRect(10, 8, 236, 40, 12);
    lctx.fill();
    lctx.stroke();
    lctx.font = '700 19px system-ui, -apple-system, sans-serif';
    lctx.fillStyle = '#fff9eb';
    lctx.textAlign = 'center';
    lctx.textBaseline = 'middle';
    lctx.fillText(spec.shortLabel, 128, 28);
    const ltex = new THREE.CanvasTexture(lc);
    ltex.colorSpace = THREE.SRGBColorSpace;
    const lspr = new THREE.Sprite(new THREE.SpriteMaterial({ map: ltex, transparent: true }));
    lspr.position.y = 0.85;
    lspr.scale.set(2.0, 0.44, 1);
    g.add(lspr);

    this.group.add(g);
    this.powerups.push({
      kind,
      spec,
      obj: g,
      core,
      ring,
      baseY: posArr[1],
      pos: new THREE.Vector3(posArr[0], posArr[1], posArr[2]),
      active: true,
      canRespawn,
      respawnTimer: 0
    });
  }

  _spawnDamagePopup(pos, text, colorHex = '#ffe384') {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.font = '900 34px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(10, 16, 28, 0.88)';
    ctx.strokeText(text, 80, 32);
    ctx.fillStyle = colorHex;
    ctx.fillText(text, 80, 32);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.position.set(pos.x + (Math.random() - 0.5) * 0.4, pos.y + 1.4, pos.z);
    sp.scale.set(1.5, 0.6, 1);
    this.group.add(sp);
    this.popups.push({ obj: sp, life: 0.78, maxLife: 0.78 });
  }

  /**
   * Executes a real weapon attack (melee energy slash OR ranged Aether projectile)!
   */
  performAttack(playerPos, facingYaw, weaponItem, bonusDamage, buffs, onMonsterDefeated) {
    const combat = (weaponItem && weaponItem.combat) || {
      kind: 'melee',
      damage: 24,
      range: 3.4,
      color: '#52fff0'
    };
    const isFury = !!(buffs && buffs.fury > 0);
    const totalDamage = Math.round((combat.damage + (bonusDamage || 0)) * (isFury ? 2.0 : 1.0));
    const accentHex = isFury ? '#ff8a2b' : (combat.color || '#52fff0');
    const accentColor = new THREE.Color(accentHex);

    const forward = new THREE.Vector3(Math.sin(facingYaw), 0, Math.cos(facingYaw)).normalize();
    const origin = new THREE.Vector3(playerPos.x, playerPos.y + 1.15, playerPos.z);

    if (combat.kind === 'ranged') {
      if (this.audio && this.audio.playMagicShoot) this.audio.playMagicShoot();
      const projGeo = combat.splash
        ? new THREE.OctahedronGeometry(0.26, 1)
        : new THREE.ConeGeometry(0.11, 0.72, 6);
      if (!combat.splash) projGeo.rotateX(Math.PI / 2);
      const projMat = new THREE.MeshBasicMaterial({ color: accentColor });
      const projMesh = new THREE.Mesh(projGeo, projMat);
      projMesh.position.copy(origin).addScaledVector(forward, 0.85);
      projMesh.rotation.y = facingYaw;

      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.glow,
          color: accentColor,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending
        })
      );
      glow.scale.set(1.3, 1.3, 1);
      projMesh.add(glow);

      this.group.add(projMesh);
      this.projectiles.push({
        obj: projMesh,
        dir: forward.clone(),
        speed: combat.speed || 26,
        damage: totalDamage,
        splash: combat.splash || 0,
        color: accentColor,
        colorHex: accentHex,
        traveled: 0,
        maxDist: combat.range || 15,
        onMonsterDefeated
      });
      return 'cast';
    }

    // Melee Crescent Energy Slash Wave (sweeps clearly forward in front of character!)
    if (this.audio && this.audio.playSwordSlash) this.audio.playSwordSlash();
    const outerR = Math.min(2.6, combat.range * 0.65);
    const slashGroup = new THREE.Group();
    const slashGeo = new THREE.RingGeometry(0.75, outerR, 20, 1, -Math.PI * 0.46, Math.PI * 0.92);
    // Align arc center from +X (XY plane) to +Z (horizontal XZ plane) so rotation.y = facingYaw points straight forward!
    slashGeo.rotateX(-Math.PI / 2);
    slashGeo.rotateY(-Math.PI / 2);
    const slashMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const slashMesh = new THREE.Mesh(slashGeo, slashMat);
    slashGroup.add(slashMesh);

    const edgeGeo = new THREE.RingGeometry(outerR * 0.76, outerR * 1.03, 20, 1, -Math.PI * 0.42, Math.PI * 0.84);
    edgeGeo.rotateX(-Math.PI / 2);
    edgeGeo.rotateY(-Math.PI / 2);
    const edgeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const edgeMesh = new THREE.Mesh(edgeGeo, edgeMat);
    edgeMesh.position.y = 0.02;
    slashGroup.add(edgeMesh);

    slashGroup.rotation.y = facingYaw;
    slashGroup.position.copy(origin).addScaledVector(forward, 0.45);
    this.group.add(slashGroup);
    this.slashes.push({ obj: slashGroup, mat: slashMat, edgeMat, dir: forward.clone(), life: 0.26, maxLife: 0.26 });

    // Hit detection in generous front arc
    const range = combat.range || 3.4;
    for (const m of this.monsters) {
      if (!m.alive) continue;
      const toM = new THREE.Vector3().subVectors(m.pos, playerPos);
      const dy = Math.abs(toM.y);
      toM.y = 0;
      const dist = toM.length();
      if (dist <= range + m.spec.radius && dy < 2.6) {
        const dot = dist > 0.01 ? toM.clone().normalize().dot(forward) : 1;
        if (dot > -0.15 || dist < 1.6) {
          this._damageMonster(m, totalDamage, forward, accentHex, onMonsterDefeated);
        }
      }
    }
    return 'attack';
  }

  _damageMonster(m, amount, knockDir, colorHex, onMonsterDefeated) {
    if (!m.alive) return;
    m.hp = Math.max(0, m.hp - amount);
    m.hitFlash = 0.22;
    m.drawHp(m.hp, m.maxHp);

    // Apply crisp knockback
    m.vel.x += knockDir.x * 8.5;
    m.vel.z += knockDir.z * 8.5;

    this._spawnDamagePopup(m.pos, `-${amount}`, colorHex);
    this.particles.burst(new THREE.Vector3(m.pos.x, m.pos.y + 0.9, m.pos.z), {
      count: 14,
      color: new THREE.Color(colorHex).getHex(),
      speed: 4.8,
      size: 0.36,
      upward: 2.2,
      life: 0.5
    });

    if (m.hp <= 0) {
      m.alive = false;
      m.obj.visible = false;
      m.respawnTimer = m.canRespawn ? 14.0 : -1;
      if (this.audio && this.audio.playMonsterDefeat) this.audio.playMonsterDefeat();
      this.particles.burst(new THREE.Vector3(m.pos.x, m.pos.y + 1.0, m.pos.z), {
        count: 32,
        color: m.spec.color,
        speed: 6.2,
        size: 0.48,
        upward: 3.8,
        life: 0.85
      });
      if (onMonsterDefeated) {
        onMonsterDefeated({
          monsterName: m.spec.name,
          rewardCoins: m.spec.rewardCoins,
          rewardXp: m.spec.rewardXp
        });
      }
    } else if (this.audio && this.audio.playMonsterHit) {
      this.audio.playMonsterHit();
    }
  }

  update(dt, time, playerPos, buffs, callbacks = {}) {
    const safeDt = Math.min(dt, 0.05);

    // 1. Update Power-Up pickups
    for (const pu of this.powerups) {
      if (!pu.active) {
        if (pu.canRespawn && pu.respawnTimer > 0) {
          pu.respawnTimer -= safeDt;
          if (pu.respawnTimer <= 0) {
            pu.active = true;
            pu.obj.visible = true;
          }
        }
        continue;
      }
      pu.obj.position.y = pu.baseY + Math.sin(time * 2.8 + pu.pos.x) * 0.18;
      pu.core.rotation.y += 2.1 * safeDt;
      pu.ring.rotation.z -= 1.8 * safeDt;

      if (playerPos && playerPos.distanceTo(pu.obj.position) < 1.75) {
        pu.active = false;
        pu.obj.visible = false;
        pu.respawnTimer = pu.canRespawn ? 16.0 : -1;
        if (this.audio && this.audio.playPowerUp) this.audio.playPowerUp();
        this.particles.burst(pu.obj.position, {
          count: 24,
          color: pu.spec.color,
          speed: 5.0,
          size: 0.42,
          upward: 3.2,
          life: 0.72
        });
        if (callbacks.onPowerUp) callbacks.onPowerUp(pu.spec);
      }
    }

    // 2. Update Monsters (patrol, chase, hit-flash, attack player)
    for (const m of this.monsters) {
      if (!m.alive) {
        if (m.canRespawn && m.respawnTimer > 0) {
          m.respawnTimer -= safeDt;
          if (m.respawnTimer <= 0) {
            m.alive = true;
            m.hp = m.maxHp;
            m.pos.copy(m.homePos);
            m.vel.set(0, 0, 0);
            m.obj.position.copy(m.pos);
            m.obj.visible = true;
            m.drawHp(m.hp, m.maxHp);
          }
        }
        continue;
      }

      if (m.attackCd > 0) m.attackCd -= safeDt;
      if (m.specialCd > 0) m.specialCd -= safeDt;
      if (m.hitFlash > 0) {
        m.hitFlash -= safeDt;
        for (const hm of m.hitMaterials) {
          if (hm.mat.emissive) {
            if (m.hitFlash > 0) {
              hm.mat.emissive.setHex(0xffffff);
              hm.mat.emissiveIntensity = 1.25;
            } else {
              hm.mat.emissive.copy(hm.baseEmissive);
              hm.mat.emissiveIntensity = hm.baseInt;
            }
          }
        }
      }

      // Smooth knockback decay
      m.vel.multiplyScalar(Math.exp(-8 * safeDt));

      let targetX = m.homePos.x;
      let targetZ = m.homePos.z;
      let moveSpd = m.spec.speed * 0.45;
      let chasing = false;

      if (playerPos) {
        const distPlayer = Math.hypot(playerPos.x - m.pos.x, playerPos.z - m.pos.z);
        const distHome = Math.hypot(playerPos.x - m.homePos.x, playerPos.z - m.homePos.z);
        const dyPlayer = Math.abs(playerPos.y - m.pos.y);

        if (distPlayer < m.spec.aggroRange && distHome < m.patrolRadius + 4.8 && dyPlayer < 2.8) {
          targetX = playerPos.x;
          targetZ = playerPos.z;
          moveSpd = m.spec.speed;
          chasing = true;

          // Melee attack player if close enough
          if (distPlayer < m.spec.attackRange && m.attackCd <= 0) {
            m.attackCd = m.spec.attackCooldown;
            if (buffs && buffs.shield > 0) {
              // Shield reflects damage right back at monster!
              const away = new THREE.Vector3(m.pos.x - playerPos.x, 0, m.pos.z - playerPos.z).normalize();
              this._damageMonster(m, 22, away, '#38f0ff', callbacks.onMonsterDefeated);
            } else if (callbacks.onPlayerHit) {
              callbacks.onPlayerHit(m.spec.damage, m.spec.name);
            }
          }

          // Boss Special Attacks!
          if (m.spec.isBoss && m.specialCd <= 0 && distPlayer < 17) {
            m.specialCd = m.spec.specialCooldown || 4.0;
            if (m.kind === 'boss_titan') {
              // Ground Slam Expanding Shockwave Ring (jump over to dodge!)
              const swMat = new THREE.MeshBasicMaterial({
                color: 0xff4057,
                transparent: true,
                opacity: 0.9,
                side: THREE.DoubleSide
              });
              const swMesh = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.15, 32), swMat);
              swMesh.rotation.x = -Math.PI / 2;
              swMesh.position.set(m.pos.x, m.pos.y + 0.14, m.pos.z);
              this.group.add(swMesh);
              this.shockwaves.push({
                obj: swMesh,
                mat: swMat,
                origin: m.pos.clone(),
                radius: 1.0,
                maxRadius: 8.8,
                speed: 7.4,
                hitPlayer: false,
                damage: 20,
                sourceName: m.spec.name
              });
              this.particles.burst(new THREE.Vector3(m.pos.x, m.pos.y + 0.5, m.pos.z), {
                count: 24,
                color: 0xff465c,
                speed: 6.0,
                size: 0.45,
                upward: 2.5,
                life: 0.6
              });
            } else if (m.kind === 'boss_eclipse') {
              // 3-Way Shadow Orb Fan Volley!
              const baseYaw = Math.atan2(playerPos.x - m.pos.x, playerPos.z - m.pos.z);
              for (const offset of [-0.26, 0, 0.26]) {
                const ang = baseYaw + offset;
                const orb = new THREE.Mesh(
                  new THREE.OctahedronGeometry(0.32, 1),
                  new THREE.MeshBasicMaterial({ color: 0xb066ff })
                );
                orb.position.set(m.pos.x, m.pos.y + 2.0, m.pos.z);
                this.group.add(orb);
                this.enemyProjectiles.push({
                  obj: orb,
                  dir: new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)),
                  speed: 13.5,
                  traveled: 0,
                  maxDist: 20,
                  damage: 16,
                  sourceName: m.spec.name
                });
              }
            }
          }
        }
      }

      if (!chasing) {
        m.patrolAngle += safeDt * 0.75;
        targetX = m.homePos.x + Math.cos(m.patrolAngle) * (m.patrolRadius * 0.65);
        targetZ = m.homePos.z + Math.sin(m.patrolAngle) * (m.patrolRadius * 0.65);
      }

      const dx = targetX - m.pos.x;
      const dz = targetZ - m.pos.z;
      const distT = Math.hypot(dx, dz);
      if (distT > 0.25) {
        const step = Math.min(distT, moveSpd * safeDt);
        m.pos.x += (dx / distT) * step;
        m.pos.z += (dz / distT) * step;
        m.obj.rotation.y = Math.atan2(dx, dz);
      }

      // Apply knockback while keeping monster clamped on its island!
      m.pos.x += m.vel.x * safeDt;
      m.pos.z += m.vel.z * safeDt;
      const offX = m.pos.x - m.homePos.x;
      const offZ = m.pos.z - m.homePos.z;
      const maxLeash = m.patrolRadius + 2.4;
      const leashD = Math.hypot(offX, offZ);
      if (leashD > maxLeash) {
        m.pos.x = m.homePos.x + (offX / leashD) * maxLeash;
        m.pos.z = m.homePos.z + (offZ / leashD) * maxLeash;
      }

      // Stylized lively animations per monster type
      if (m.kind === 'slime') {
        const hop = Math.abs(Math.sin(time * (chasing ? 6.5 : 3.8) + m.homePos.x));
        m.obj.position.set(m.pos.x, m.pos.y + hop * 0.36, m.pos.z);
        if (m.obj.userData.animBody) {
          m.obj.userData.animBody.scale.set(1.16 - hop * 0.14, 0.78 + hop * 0.24, 1.12 - hop * 0.12);
        }
        if (m.obj.userData.animCore) m.obj.userData.animCore.rotation.y += 2.5 * safeDt;
      } else if (m.kind === 'wraith' || m.kind === 'boss_eclipse') {
        m.obj.position.set(m.pos.x, m.pos.y + 0.35 + Math.sin(time * 3.0 + m.homePos.z) * 0.26, m.pos.z);
        if (m.obj.userData.animRing) m.obj.userData.animRing.rotation.z += 2.8 * safeDt;
        if (m.obj.userData.animRing2) m.obj.userData.animRing2.rotation.y -= 2.2 * safeDt;
      } else {
        m.obj.position.set(m.pos.x, m.pos.y, m.pos.z);
        const swing = Math.sin(time * (chasing ? 7.0 : 3.5)) * 0.42;
        if (m.obj.userData.armL) m.obj.userData.armL.rotation.x = swing;
        if (m.obj.userData.armR) m.obj.userData.armR.rotation.x = -swing;
        if (m.obj.userData.bossRing) m.obj.userData.bossRing.rotation.z += 1.8 * safeDt;
      }
    }

    // 2b. Update Boss Ground Shockwaves (jump over to dodge!)
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += sw.speed * safeDt;
      sw.obj.scale.setScalar(sw.radius);
      sw.mat.opacity = Math.max(0, 1 - sw.radius / sw.maxRadius) * 0.9;

      if (!sw.hitPlayer && playerPos) {
        const horiz = Math.hypot(playerPos.x - sw.origin.x, playerPos.z - sw.origin.z);
        const dy = playerPos.y - sw.origin.y;
        if (Math.abs(horiz - sw.radius) < 0.75 && dy < 0.85 && dy > -1.0) {
          sw.hitPlayer = true;
          if (!(buffs && buffs.shield > 0) && callbacks.onPlayerHit) {
            callbacks.onPlayerHit(sw.damage, sw.sourceName);
          }
        }
      }
      if (sw.radius >= sw.maxRadius) {
        this.group.remove(sw.obj);
        this.shockwaves.splice(i, 1);
      }
    }

    // 2c. Update Boss Shadow Orbs
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const ep = this.enemyProjectiles[i];
      const step = ep.speed * safeDt;
      ep.obj.position.addScaledVector(ep.dir, step);
      ep.obj.rotation.y += 5 * safeDt;
      ep.traveled += step;

      let hit = false;
      if (playerPos) {
        const pCenter = new THREE.Vector3(playerPos.x, playerPos.y + 1.0, playerPos.z);
        if (ep.obj.position.distanceTo(pCenter) < 0.95) {
          hit = true;
          if (!(buffs && buffs.shield > 0) && callbacks.onPlayerHit) {
            callbacks.onPlayerHit(ep.damage, ep.sourceName);
          }
        }
      }
      if (hit || ep.traveled >= ep.maxDist) {
        this.group.remove(ep.obj);
        this.enemyProjectiles.splice(i, 1);
      }
    }

    // 3. Update Ranged Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      const step = pr.speed * safeDt;
      pr.obj.position.addScaledVector(pr.dir, step);
      pr.traveled += step;

      let hitAny = false;
      for (const m of this.monsters) {
        if (!m.alive) continue;
        const dist = pr.obj.position.distanceTo(new THREE.Vector3(m.pos.x, m.pos.y + 1.0, m.pos.z));
        if (dist < m.spec.radius + 0.65) {
          hitAny = true;
          this._damageMonster(m, pr.damage, pr.dir, pr.colorHex, pr.onMonsterDefeated);
          // Splash damage for Astral Staff!
          if (pr.splash > 0) {
            for (const other of this.monsters) {
              if (other !== m && other.alive && other.pos.distanceTo(m.pos) <= pr.splash) {
                this._damageMonster(other, Math.round(pr.damage * 0.7), pr.dir, pr.colorHex, pr.onMonsterDefeated);
              }
            }
          }
          break;
        }
      }

      if (hitAny || pr.traveled >= pr.maxDist) {
        this.group.remove(pr.obj);
        this.projectiles.splice(i, 1);
      }
    }

    // 4. Update Melee Slash VFX
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const sl = this.slashes[i];
      sl.life -= safeDt;
      const t = 1 - Math.max(0, sl.life / sl.maxLife);
      if (sl.dir) sl.obj.position.addScaledVector(sl.dir, 3.6 * safeDt);
      sl.obj.scale.setScalar(1 + t * 0.42);
      sl.mat.opacity = (1 - t) * 0.9;
      if (sl.edgeMat) sl.edgeMat.opacity = (1 - t) * 0.92;
      if (sl.life <= 0) {
        this.group.remove(sl.obj);
        this.slashes.splice(i, 1);
      }
    }

    // 5. Update Floating Damage Popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pp = this.popups[i];
      pp.life -= safeDt;
      pp.obj.position.y += 1.45 * safeDt;
      pp.obj.material.opacity = Math.max(0, pp.life / pp.maxLife);
      if (pp.life <= 0) {
        this.group.remove(pp.obj);
        this.popups.splice(i, 1);
      }
    }
  }
}

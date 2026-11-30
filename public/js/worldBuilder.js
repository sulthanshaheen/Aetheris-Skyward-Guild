import * as THREE from 'three';

/**
 * High-Detail PBR Stylized-Realistic World Builder for Aetheris: Skyward Guild
 * Transforms server JSON mission pieces into sculpted floating islands with
 * normal-mapped meadow turf, 3D grass tufts & wildflowers, gnarled multi-branch trees,
 * multi-tiered craggy floating bedrock, fluted ruin columns, physical Aether crystals,
 * brass-mounted floating platforms, and monumental ancient portals.
 */
export class WorldBuilder {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;
    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    this.colliders = [];
    this.movingPlatforms = [];
    this.crumblingStones = [];
    this.geysers = [];
    this.hazards = [];
    this.checkpoints = [];
    this.relics = [];
    this.switches = [];
    this.bridges = new Map();
    this.portals = [];
    this.goalPortals = [];
    this.animatedSpinners = [];
    this.swayObjects = [];

    this._initSharedMaterials();
  }

  _initSharedMaterials() {
    const t = this.textures;

    this.matGrass = new THREE.MeshStandardMaterial({
      map: t.grass,
      normalMap: t.grassNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: t.grassRoughness,
      roughness: 0.92,
      metalness: 0.0
    });

    this.matGrassBlade = new THREE.MeshStandardMaterial({
      color: 0x62b846,
      roughness: 0.82,
      metalness: 0.0,
      side: THREE.DoubleSide
    });

    this.matFlowerGold = new THREE.MeshStandardMaterial({
      color: 0xffe478,
      emissive: 0x5c4208,
      emissiveIntensity: 0.18,
      roughness: 0.6
    });
    this.matFlowerCyan = new THREE.MeshStandardMaterial({
      color: 0x9ef7ff,
      emissive: 0x166875,
      emissiveIntensity: 0.25,
      roughness: 0.55
    });

    this.matCarvedStone = new THREE.MeshStandardMaterial({
      map: t.carvedStone,
      normalMap: t.carvedStoneNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: t.carvedStoneRoughness,
      roughness: 0.86,
      metalness: 0.04
    });

    this.matCliff = new THREE.MeshStandardMaterial({
      map: t.cliffRock,
      normalMap: t.cliffRockNormal,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughness: 0.94,
      metalness: 0.04
    });

    this.matMossRock = new THREE.MeshStandardMaterial({
      color: 0x6b8756,
      map: t.cliffRock,
      normalMap: t.cliffRockNormal,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.9,
      metalness: 0.02
    });

    this.matVine = new THREE.MeshStandardMaterial({
      color: 0x3b7a34,
      roughness: 0.85,
      metalness: 0.0
    });

    // Brushed ancient gold reflects PMREM sky environment!
    this.matGold = new THREE.MeshStandardMaterial({
      color: 0xeec258,
      roughness: 0.24,
      metalness: 0.86,
      emissive: 0x452c05,
      emissiveIntensity: 0.16
    });

    // Translucent clearcoat physical crystal!
    this.matCrystal = new THREE.MeshPhysicalMaterial({
      color: 0x52fff0,
      emissive: 0x14cfc0,
      emissiveIntensity: 0.95,
      roughness: 0.08,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      reflectivity: 0.95
    });

    this.matCrumble = new THREE.MeshStandardMaterial({
      color: 0xd99666,
      map: t.carvedStone,
      normalMap: t.carvedStoneNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughness: 0.86,
      emissive: 0x542006,
      emissiveIntensity: 0.25
    });

    this.matRift = new THREE.MeshStandardMaterial({
      map: t.rift,
      emissive: 0xd9215b,
      emissiveIntensity: 1.15,
      roughness: 0.28,
      metalness: 0.2
    });

    this.matTreeTrunk = new THREE.MeshStandardMaterial({
      map: t.bark,
      normalMap: t.barkNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.92,
      metalness: 0.0
    });

    this.matTreeLeaf = new THREE.MeshStandardMaterial({
      color: 0x54b542,
      map: t.foliage,
      normalMap: t.foliageNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.78,
      metalness: 0.0
    });

    this.matTreeLeafLight = new THREE.MeshStandardMaterial({
      color: 0x86d652,
      map: t.foliage,
      normalMap: t.foliageNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.72,
      metalness: 0.0
    });
  }

  clear() {
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.colliders = [];
    this.movingPlatforms = [];
    this.crumblingStones = [];
    this.geysers = [];
    this.hazards = [];
    this.checkpoints = [];
    this.relics = [];
    this.switches = [];
    this.bridges.clear();
    this.portals = [];
    this.goalPortals = [];
    this.animatedSpinners = [];
    this.swayObjects = [];
  }

  build(worldData) {
    this.clear();
    if (!worldData || !Array.isArray(worldData.pieces)) return;

    for (const p of worldData.pieces) {
      switch (p.type) {
        case 'ancient_island':
          this._buildAncientIsland(p);
          break;
        case 'stepping_stone':
          this._buildSteppingStone(p);
          break;
        case 'aether_platform':
          this._buildMovingPlatform(p);
          break;
        case 'crumbling_stone':
          this._buildCrumblingStone(p);
          break;
        case 'wind_geyser':
          this._buildWindGeyser(p);
          break;
        case 'corrupted_rift':
          this._buildCorruptedRift(p);
          break;
        case 'waystone_checkpoint':
          this._buildCheckpoint(p);
          break;
        case 'aether_relic':
          this._buildAetherRelic(p);
          break;
        case 'rune_switch':
          this._buildRuneSwitch(p);
          break;
        case 'light_bridge':
          this._buildLightBridge(p);
          break;
        case 'goal_portal':
          this._buildPortal(p, true);
          break;
        case 'mission_portal':
          this._buildPortal(p, false);
          break;
        default:
          this._buildSteppingStone(p);
      }
    }
  }

  _addCollider(pieceId, meshOrGroup, size, extra = {}) {
    const col = Object.assign(
      {
        id: pieceId,
        obj: meshOrGroup,
        halfW: size[0] / 2,
        halfH: size[1] / 2,
        halfD: size[2] / 2,
        solid: true,
        delta: new THREE.Vector3()
      },
      extra
    );
    this.colliders.push(col);
    return col;
  }

  /**
   * Sculpted multi-branch tree with textured gnarled bark, exposed roots, and layered leafy foliage
   */
  _createStylizedTree(scale = 1) {
    const tree = new THREE.Group();

    // Flared root base + slightly curved main trunk
    const rootFlare = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.52, 0.55, 8), this.matTreeTrunk);
    rootFlare.position.y = 0.25;
    rootFlare.castShadow = true;
    rootFlare.receiveShadow = true;
    tree.add(rootFlare);

    const lowerTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.30, 1.5, 9), this.matTreeTrunk);
    lowerTrunk.position.set(0.04, 1.15, 0);
    lowerTrunk.rotation.z = -0.06;
    lowerTrunk.castShadow = true;
    lowerTrunk.receiveShadow = true;
    tree.add(lowerTrunk);

    // Two organic upper boughs
    const branchL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 1.2, 8), this.matTreeTrunk);
    branchL.position.set(-0.38, 2.15, 0.12);
    branchL.rotation.z = 0.52;
    branchL.rotation.x = 0.15;
    branchL.castShadow = true;

    const branchR = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.16, 1.15, 8), this.matTreeTrunk);
    branchR.position.set(0.42, 2.08, -0.15);
    branchR.rotation.z = -0.48;
    branchR.rotation.x = -0.18;
    branchR.castShadow = true;
    tree.add(branchL, branchR);

    // Rich multi-cluster leafy canopy that gently sways in the sky wind!
    const canopy = new THREE.Group();
    canopy.position.y = 2.65;
    const puffs = [
      { pos: [0, 0.2, 0], r: 1.22, sx: 1.25, sy: 0.88, light: false },
      { pos: [-0.88, -0.15, 0.38], r: 0.92, sx: 1.15, sy: 0.85, light: true },
      { pos: [0.85, -0.1, -0.34], r: 0.95, sx: 1.15, sy: 0.82, light: false },
      { pos: [0.22, 0.72, 0.18], r: 0.88, sx: 1.18, sy: 0.85, light: true },
      { pos: [-0.36, 0.48, -0.58], r: 0.84, sx: 1.1, sy: 0.85, light: false },
      { pos: [0.46, 0.12, 0.65], r: 0.78, sx: 1.1, sy: 0.82, light: true }
    ];
    const leafGeo = new THREE.IcosahedronGeometry(1, 2);
    for (const pf of puffs) {
      const leaf = new THREE.Mesh(leafGeo, pf.light ? this.matTreeLeafLight : this.matTreeLeaf);
      leaf.position.set(...pf.pos);
      leaf.scale.set(pf.r * pf.sx, pf.r * pf.sy, pf.r * 1.1);
      leaf.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      canopy.add(leaf);
    }
    tree.add(canopy);
    this.swayObjects.push({ obj: canopy, phase: Math.random() * Math.PI * 2, amp: 0.032 });

    tree.scale.setScalar(scale);
    return tree;
  }

  /**
   * Fluted ancient marble/sandstone ruin pillar with stepped plinth & golden collar
   */
  _createRuinPillar(height = 3.2) {
    const g = new THREE.Group();
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 1.15), this.matCarvedStone);
    plinth.position.y = 0.12;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.28, 0.92), this.matCarvedStone);
    base.position.y = 0.36;
    const goldBand = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.43, 0.08, 14), this.matGold);
    goldBand.position.y = 0.54;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.37, height, 12), this.matCarvedStone);
    shaft.position.y = 0.58 + height / 2;
    const capital = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.34, 0.26, 10), this.matCarvedStone);
    capital.position.y = 0.58 + height + 0.13;
    const capSlab = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.22, 1.02), this.matCarvedStone);
    capSlab.position.y = 0.58 + height + 0.36;

    [plinth, base, goldBand, shaft, capital, capSlab].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    });
    return g;
  }

  _createCrystalCluster(scale = 1) {
    const g = new THREE.Group();
    const shards = [
      { pos: [0, 0.62, 0], rot: [0.08, 0.2, -0.05], r: 0.24, h: 1.25 },
      { pos: [0.26, 0.4, 0.14], rot: [0.25, 0.4, -0.38], r: 0.16, h: 0.82 },
      { pos: [-0.24, 0.35, -0.12], rot: [-0.22, 0.5, 0.34], r: 0.15, h: 0.74 },
      { pos: [0.06, 0.28, -0.22], rot: [-0.36, 0.1, -0.12], r: 0.12, h: 0.56 }
    ];
    for (const sh of shards) {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.02, sh.r, sh.h, 6), this.matCrystal);
      mesh.position.set(...sh.pos);
      mesh.rotation.set(...sh.rot);
      mesh.castShadow = true;
      g.add(mesh);
    }
    // Soft glowing sprite halo at base of crystals
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.glow,
        color: 0x62fff2,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending
      })
    );
    halo.position.y = 0.5;
    halo.scale.set(2.2, 2.2, 1);
    g.add(halo);

    g.scale.setScalar(scale);
    return g;
  }

  /**
   * Adds 3D grass tufts, wildflowers, and mossy boulders to give islands organic surface depth!
   */
  _decorateIslandSurface(g, w, d, topY, hasTrees) {
    const tuftCount = Math.min(26, Math.max(6, Math.floor((w * d) / 14)));
    const bladeGeo = new THREE.ConeGeometry(0.08, 0.36, 4);

    for (let i = 0; i < tuftCount; i++) {
      // Deterministic pseudo-random spread around outer meadow rim (leaves center path clean!)
      const angle = i * 2.39996;
      const radFrac = 0.36 + ((i * 37) % 52) / 100;
      const px = Math.cos(angle) * (w * 0.45) * radFrac;
      const pz = Math.sin(angle) * (d * 0.45) * radFrac;

      const tuft = new THREE.Group();
      tuft.position.set(px, topY, pz);
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(bladeGeo, this.matGrassBlade);
        blade.position.set((b - 1) * 0.08, 0.16, (b % 2 === 0 ? 0.05 : -0.05));
        blade.rotation.set((b - 1) * 0.22, b * 1.1, (b - 1) * 0.24);
        tuft.add(blade);
      }
      if (i % 3 === 0) {
        const flower = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.07, 0),
          i % 6 === 0 ? this.matFlowerGold : this.matFlowerCyan
        );
        flower.position.set(0, 0.34, 0);
        tuft.add(flower);
      }
      g.add(tuft);
    }

    // Scattered mossy rocks on edges
    if (hasTrees && w >= 8) {
      const rockGeo = new THREE.DodecahedronGeometry(0.55, 1);
      const spots = [
        [-w * 0.38, topY + 0.12, -d * 0.12, 1.1],
        [w * 0.35, topY + 0.08, d * 0.16, 0.85]
      ];
      for (const [rx, ry, rz, sc] of spots) {
        const rock = new THREE.Mesh(rockGeo, this.matMossRock);
        rock.position.set(rx, ry, rz);
        rock.scale.set(sc * 1.25, sc * 0.65, sc);
        rock.rotation.set(0.3, rx, 0.2);
        rock.castShadow = true;
        rock.receiveShadow = true;
        g.add(rock);
      }
    }
  }

  _buildAncientIsland(p) {
    const [w, h, d] = p.size;
    const g = new THREE.Group();
    g.position.set(...p.pos);

    // Overhanging beveled meadow grass cap
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, h * 0.36, d + 0.22), this.matGrass);
    topCap.position.y = h * 0.32;
    topCap.receiveShadow = true;
    topCap.castShadow = true;
    g.add(topCap);

    // Stratified cliff rim underneath grass
    const stoneRim = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, h * 0.64, d * 0.96), this.matCliff);
    stoneRim.position.y = -h * 0.18;
    stoneRim.receiveShadow = true;
    stoneRim.castShadow = true;
    g.add(stoneRim);

    // Multi-tiered craggy floating bedrock underside (far more realistic than a single cone!)
    const rockDepth = Math.min(10.5, Math.max(3.6, Math.min(w, d) * 0.56));
    const maxDim = Math.max(w, d);
    const mainSpire = new THREE.Mesh(new THREE.ConeGeometry(maxDim * 0.52, rockDepth, 9), this.matCliff);
    mainSpire.rotation.x = Math.PI;
    mainSpire.rotation.y = 0.35;
    mainSpire.scale.set(w / maxDim, 1, d / maxDim);
    mainSpire.position.y = -h * 0.5 - rockDepth * 0.44;
    mainSpire.castShadow = true;
    g.add(mainSpire);

    // Flanking secondary rock spires + hanging moss vines
    const subOffsets = [
      [-w * 0.28, -d * 0.24, 0.58],
      [w * 0.28, -d * 0.22, 0.52],
      [-w * 0.24, d * 0.26, 0.48],
      [w * 0.25, d * 0.24, 0.55]
    ];
    for (const [ox, oz, frac] of subOffsets) {
      const subH = rockDepth * frac;
      const sub = new THREE.Mesh(new THREE.ConeGeometry(Math.min(w, d) * 0.28, subH, 7), this.matCliff);
      sub.rotation.x = Math.PI + (ox > 0 ? 0.08 : -0.08);
      sub.rotation.y = ox + oz;
      sub.position.set(ox, -h * 0.45 - subH * 0.42, oz);
      sub.castShadow = true;
      g.add(sub);

      // Hanging vine from island rim
      const vineLen = 1.6 + (Math.abs(ox + oz) % 2.4);
      const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.015, vineLen, 5), this.matVine);
      vine.position.set(ox * 1.45, -vineLen * 0.5, oz * 1.45);
      g.add(vine);
    }

    const topY = h / 2;
    this._decorateIslandSurface(g, w, d, topY, Boolean(p.trees));

    if (p.trees) {
      const t1 = this._createStylizedTree(0.98);
      t1.position.set(-w * 0.36, topY, -d * 0.32);
      g.add(t1);

      if (w >= 10) {
        const t2 = this._createStylizedTree(0.82);
        t2.position.set(w * 0.36, topY, -d * 0.26);
        g.add(t2);
      }

      const c1 = this._createCrystalCluster(0.85);
      c1.position.set(w * 0.34, topY, d * 0.3);
      g.add(c1);
    }

    if (p.ruins) {
      const p1 = this._createRuinPillar(2.6);
      p1.position.set(-w * 0.38, topY, d * 0.32);
      const p2 = this._createRuinPillar(1.85);
      p2.position.set(w * 0.38, topY, d * 0.32);
      g.add(p1, p2);
    }

    this.worldGroup.add(g);
    this._addCollider(p.id, g, p.size);
  }

  _buildSteppingStone(p) {
    const [w, h, d] = p.size;
    const g = new THREE.Group();
    g.position.set(...p.pos);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.matCarvedStone);
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);

    // Tapered carved cliff under-base + small floating pebble underneath
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(w, d) * 0.44, Math.min(w, d) * 0.18, h * 1.35, 7),
      this.matCliff
    );
    base.position.y = -h * 1.02;
    base.castShadow = true;
    g.add(base);

    const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), this.matCliff);
    pebble.position.set(w * 0.22, -h * 1.85, -d * 0.15);
    g.add(pebble);
    this.animatedSpinners.push({ obj: pebble, speedY: 0.7, bobBase: -h * 1.85, bobAmp: 0.12 });

    this.worldGroup.add(g);
    this._addCollider(p.id, g, p.size);
  }

  _buildMovingPlatform(p) {
    const [w, h, d] = p.size;
    const g = new THREE.Group();
    g.position.set(...p.pos);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.matCarvedStone);
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);

    // Brushed golden rune rim + 4 corner brass caps
    const rim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, h * 0.42, d + 0.2), this.matGold);
    rim.position.y = 0.04;
    g.add(rim);

    const cornerGeo = new THREE.BoxGeometry(0.32, h + 0.12, 0.32);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cap = new THREE.Mesh(cornerGeo, this.matGold);
        cap.position.set(sx * (w / 2), 0.02, sz * (d / 2));
        g.add(cap);
      }
    }

    // Glowing levitation crystal + golden stabilizer ring underneath
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.44, 0), this.matCrystal);
    core.position.y = -h * 0.78;
    const stabRing = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.06, 8, 20), this.matGold);
    stabRing.rotation.x = Math.PI / 2;
    stabRing.position.y = -h * 0.72;
    g.add(core, stabRing);
    this.animatedSpinners.push({ obj: core, speedY: 2.2 });

    this.worldGroup.add(g);
    const col = this._addCollider(p.id, g, p.size);
    this.movingPlatforms.push({
      obj: g,
      collider: col,
      start: new THREE.Vector3(...p.pos),
      end: new THREE.Vector3(...(p.moveTo || p.pos)),
      speed: p.speed || 2,
      phase: Math.random() * Math.PI * 2
    });
  }

  _buildCrumblingStone(p) {
    const [w, h, d] = p.size;
    const g = new THREE.Group();
    g.position.set(...p.pos);

    const mat = this.matCrumble.clone();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);

    const under = new THREE.Mesh(new THREE.ConeGeometry(Math.min(w, d) * 0.42, h * 1.2, 6), this.matCliff);
    under.rotation.x = Math.PI;
    under.position.y = -h * 0.95;
    g.add(under);

    this.worldGroup.add(g);
    const col = this._addCollider(p.id, g, p.size, { isCrumbling: true });
    this.crumblingStones.push({
      id: p.id,
      obj: g,
      mesh: slab,
      mat,
      collider: col,
      basePos: new THREE.Vector3(...p.pos),
      state: 'solid',
      timer: 0
    });
  }

  _buildWindGeyser(p) {
    const [w] = p.size;
    const g = new THREE.Group();
    g.position.set(...p.pos);

    const baseStone = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.52, w * 0.58, 0.28, 12), this.matCarvedStone);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(w * 0.44, 0.14, 10, 24), this.matGold);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.14;
    g.add(baseStone, ring);

    const windMat = new THREE.MeshBasicMaterial({
      color: 0x9cfcff,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide
    });
    const vortex = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.38, w * 0.18, 3.4, 16, 1, true), windMat);
    vortex.position.y = 1.75;
    const innerVortex = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.22, w * 0.08, 2.8, 12, 1, true), windMat);
    innerVortex.position.y = 1.5;
    g.add(vortex, innerVortex);

    this.worldGroup.add(g);
    this.animatedSpinners.push({ obj: vortex, speedY: 4.5 });
    this.animatedSpinners.push({ obj: innerVortex, speedY: -6.2 });
    this.geysers.push({
      pos: new THREE.Vector3(...p.pos),
      radius: w * 0.52,
      power: p.power || 18.5
    });
  }

  _buildCorruptedRift(p) {
    const [w, h, d] = p.size;
    const g = new THREE.Group();
    g.position.set(...p.pos);

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.matRift);
    g.add(mesh);

    // Jagged dark crystal edges framing the hazard
    const shardGeo = new THREE.ConeGeometry(0.22, 0.65, 5);
    for (let i = -1; i <= 1; i += 2) {
      const s = new THREE.Mesh(shardGeo, this.matRift);
      s.position.set(i * (w * 0.44), 0.25, 0);
      s.rotation.z = i * -0.25;
      g.add(s);
    }

    this.worldGroup.add(g);
    this.hazards.push({
      pos: new THREE.Vector3(...p.pos),
      halfW: w / 2,
      halfH: h / 2 + 0.3,
      halfD: d / 2
    });
  }

  _buildCheckpoint(p) {
    const [w, h, d] = p.size;
    const g = new THREE.Group();
    g.position.set(...p.pos);

    const topCap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h * 0.35, d + 0.16), this.matGrass);
    topCap.position.y = h * 0.32;
    topCap.receiveShadow = true;
    const base = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, h * 0.65, d * 0.96), this.matCarvedStone);
    base.position.y = -h * 0.18;
    base.receiveShadow = true;
    base.castShadow = true;
    const under = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.48, 3.6, 8), this.matCliff);
    under.rotation.x = Math.PI;
    under.position.y = -h * 0.5 - 1.7;
    g.add(topCap, base, under);

    this._decorateIslandSurface(g, w, d, h / 2, false);

    // Ornate Waystone Pedestal + Physical Floating Obelisk Crystal
    const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 0.3, 8), this.matCarvedStone);
    pedBase.position.set(w * 0.3, h / 2 + 0.15, 0);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.52, 0.95, 8), this.matCarvedStone);
    ped.position.set(w * 0.3, h / 2 + 0.72, 0);
    ped.castShadow = true;
    const pedRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 8, 18), this.matGold);
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.set(w * 0.3, h / 2 + 1.18, 0);
    g.add(pedBase, ped, pedRing);

    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0x76b8ff,
      emissive: 0x2e64c4,
      emissiveIntensity: 0.75,
      roughness: 0.1,
      metalness: 0.15,
      clearcoat: 1.0
    });
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), crystalMat);
    crystal.scale.set(0.75, 1.55, 0.75);
    crystal.position.set(w * 0.3, h / 2 + 1.85, 0);
    g.add(crystal);

    this.worldGroup.add(g);
    this._addCollider(p.id, g, p.size);
    this.animatedSpinners.push({ obj: crystal, speedY: 1.6, bobBase: h / 2 + 1.85, bobAmp: 0.14 });

    this.checkpoints.push({
      id: p.id,
      pos: new THREE.Vector3(p.pos[0], p.pos[1] + h / 2 + 1.2, p.pos[2]),
      triggerPos: new THREE.Vector3(...p.pos),
      radius: Math.max(w, d) * 0.52,
      crystalMat,
      activated: false
    });
  }

  _buildAetherRelic(p) {
    const g = new THREE.Group();
    g.position.set(...p.pos);

    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.44, 0), this.matCrystal);
    crystal.scale.set(0.82, 1.42, 0.82);
    g.add(crystal);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.068, 12, 28), this.matGold);
    g.add(ring);

    const glowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.glow,
        color: 0x74fff2,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending
      })
    );
    glowSprite.scale.set(2.2, 2.2, 1);
    g.add(glowSprite);

    this.worldGroup.add(g);
    this.animatedSpinners.push({ obj: crystal, speedY: 2.2 });
    this.animatedSpinners.push({ obj: ring, speedY: -1.6, speedX: 1.1 });

    this.relics.push({
      id: p.id,
      tag: p.tag || 'aether_relic',
      obj: g,
      pos: new THREE.Vector3(...p.pos),
      baseY: p.pos[1],
      collected: false
    });
  }

  _buildRuneSwitch(p) {
    const [w, h] = p.size;
    const g = new THREE.Group();
    g.position.set(...p.pos);

    const frame = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.54, w * 0.62, h, 8), this.matCarvedStone);
    const goldBorder = new THREE.Mesh(new THREE.TorusGeometry(w * 0.45, 0.07, 8, 20), this.matGold);
    goldBorder.rotation.x = Math.PI / 2;
    goldBorder.position.y = h * 0.48;
    const padMat = new THREE.MeshPhysicalMaterial({
      color: 0xffa63d,
      emissive: 0xd96b16,
      emissiveIntensity: 0.95,
      roughness: 0.2,
      clearcoat: 0.8
    });
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.38, w * 0.38, h + 0.08, 8), padMat);
    g.add(frame, goldBorder, pad);

    this.worldGroup.add(g);
    this.switches.push({
      id: p.id,
      bridgeId: p.bridgeId,
      pos: new THREE.Vector3(...p.pos),
      radius: w * 0.65,
      padMat,
      activated: false
    });
  }

  _buildLightBridge(p) {
    const [w, h, d] = p.size;
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0x6bf7ff,
      emissive: 0x26e2ff,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.14,
      roughness: 0.1,
      clearcoat: 1.0
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(...p.pos);
    this.worldGroup.add(mesh);

    const col = this._addCollider(p.id, mesh, p.size, { solid: false });
    this.bridges.set(p.id, { mesh, mat, collider: col, active: false });
  }

  activateBridge(bridgeId) {
    const b = this.bridges.get(bridgeId);
    if (!b || b.active) return false;
    b.active = true;
    b.collider.solid = true;
    b.mat.opacity = 0.78;
    b.mat.emissiveIntensity = 1.4;
    for (const sw of this.switches) {
      if (sw.bridgeId === bridgeId) {
        sw.activated = true;
        sw.padMat.color.set('#38ffd6');
        sw.padMat.emissive.set('#14cfa8');
      }
    }
    return true;
  }

  _buildPortal(p, isGoal) {
    const [w, h] = p.size;
    const g = new THREE.Group();
    g.position.set(...p.pos);

    const accentHex = p.color || (isGoal ? '#38ffe6' : '#ffb84d');

    // Stepped ancient altar steps + fluted stone columns + golden capitals + arch lintel
    const stepLow = new THREE.Mesh(new THREE.BoxGeometry(w + 1.8, 0.28, 2.3), this.matCarvedStone);
    stepLow.position.set(0, -h / 2 + 0.14, 0);
    const stepTop = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.26, 1.7), this.matCarvedStone);
    stepTop.position.set(0, -h / 2 + 0.4, 0);

    const pillarL = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, h, 10), this.matCarvedStone);
    pillarL.position.set(-w / 2, 0.1, 0);
    const pillarR = pillarL.clone();
    pillarR.position.x = w / 2;

    const capL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.28, 0.95), this.matGold);
    capL.position.set(-w / 2, h / 2 - 0.05, 0);
    const capR = capL.clone();
    capR.position.x = w / 2;

    const topArch = new THREE.Mesh(new THREE.BoxGeometry(w + 1.5, 0.78, 1.1), this.matCarvedStone);
    topArch.position.set(0, h / 2 + 0.35, 0);

    const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 1.68, 0.2, 1.18), this.matGold);
    goldTrim.position.set(0, h / 2 + 0.8, 0);

    const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), this.matCrystal);
    keystone.position.set(0, h / 2 + 1.25, 0.08);
    this.animatedSpinners.push({ obj: keystone, speedY: 1.5 });

    // Ornate golden inner ring framing the portal vortex
    const frameRing = new THREE.Mesh(new THREE.TorusGeometry(w * 0.46, 0.09, 10, 28), this.matGold);
    frameRing.scale.set(1, h / w * 0.96, 1);

    [stepLow, stepTop, pillarL, pillarR, capL, capR, topArch, goldTrim, frameRing].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    });
    g.add(keystone);

    const vortexMat = new THREE.MeshBasicMaterial({
      map: this.textures.portal,
      color: new THREE.Color(accentHex),
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide
    });
    const vortex = new THREE.Mesh(new THREE.CircleGeometry(w * 0.46, 32), vortexMat);
    vortex.scale.set(1, h / w * 0.96, 1);
    g.add(vortex);

    this.animatedSpinners.push({ obj: vortex, speedZ: -1.8 });

    if (p.label) {
      const canvas = document.createElement('canvas');
      canvas.width = 420;
      canvas.height = 96;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'rgba(14, 24, 44, 0.82)';
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(12, 12, 396, 72, 24);
      ctx.fill();
      ctx.stroke();
      ctx.font = '700 28px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.label, 210, 48);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
      sprite.position.set(0, h / 2 + 1.25, 0.45);
      sprite.scale.set(3.2, 0.72, 1);
      g.add(sprite);
    }

    this.worldGroup.add(g);

    const record = {
      id: p.id,
      missionId: p.missionId,
      label: p.label,
      pos: new THREE.Vector3(...p.pos),
      radius: w * 0.56
    };
    if (isGoal) this.goalPortals.push(record);
    else this.portals.push(record);
  }

  triggerCrumble(colliderId) {
    const stone = this.crumblingStones.find((c) => c.id === colliderId);
    if (!stone || stone.state !== 'solid') return;
    stone.state = 'shaking';
    stone.timer = 1.05;
  }

  update(dt, time) {
    for (const mp of this.movingPlatforms) {
      const prev = mp.obj.position.clone();
      const t = (Math.sin(time * (mp.speed * 0.6) + mp.phase) + 1) * 0.5;
      mp.obj.position.lerpVectors(mp.start, mp.end, t);
      mp.collider.delta.copy(mp.obj.position).sub(prev);
    }

    for (const cs of this.crumblingStones) {
      if (cs.state === 'shaking') {
        cs.timer -= dt;
        cs.obj.position.set(
          cs.basePos.x + (Math.random() - 0.5) * 0.14,
          cs.basePos.y,
          cs.basePos.z + (Math.random() - 0.5) * 0.14
        );
        cs.mat.emissiveIntensity = 0.8 + Math.sin(time * 32) * 0.35;
        if (cs.timer <= 0) {
          cs.state = 'gone';
          cs.timer = 3.2;
          cs.obj.visible = false;
          cs.collider.solid = false;
        }
      } else if (cs.state === 'gone') {
        cs.timer -= dt;
        if (cs.timer <= 0) {
          cs.state = 'solid';
          cs.obj.position.copy(cs.basePos);
          cs.obj.visible = true;
          cs.collider.solid = true;
          cs.mat.emissiveIntensity = 0.25;
        }
      }
    }

    for (const r of this.relics) {
      if (!r.collected) {
        r.obj.position.y = r.baseY + Math.sin(time * 2.6 + r.pos.x) * 0.22;
      }
    }

    for (const sp of this.animatedSpinners) {
      if (sp.speedY) sp.obj.rotation.y += sp.speedY * dt;
      if (sp.speedX) sp.obj.rotation.x += sp.speedX * dt;
      if (sp.speedZ) sp.obj.rotation.z += sp.speedZ * dt;
      if (sp.bobBase !== undefined) {
        sp.obj.position.y = sp.bobBase + Math.sin(time * 2.4) * sp.bobAmp;
      }
    }

    // Gentle sky breeze swaying tree canopies!
    for (const sw of this.swayObjects) {
      sw.obj.rotation.z = Math.sin(time * 1.45 + sw.phase) * sw.amp;
      sw.obj.rotation.x = Math.cos(time * 1.1 + sw.phase) * (sw.amp * 0.65);
    }
  }
}

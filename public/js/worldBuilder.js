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
    this.windUniforms = { uTime: { value: 0 } };
    this.waterfallMaterials = [];
    this.flagMeshes = [];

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
      color: 0x6ac44b,
      roughness: 0.78,
      metalness: 0.0,
      side: THREE.DoubleSide
    });
    // Wind-rippling meadow vertex shader for InstancedMesh 3-blade grass clumps!
    this.matGrassBlade.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.windUniforms.uTime;
      shader.vertexShader = `uniform float uTime;\n` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float tipH = clamp(position.y / 0.38, 0.0, 1.0);
        #ifdef USE_INSTANCING
          vec3 wRef = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vec3 wRef = vec3(0.0);
        #endif
        float gust = sin(uTime * 2.4 + wRef.x * 0.42 + wRef.z * 0.35) * 0.11 + cos(uTime * 1.3 + wRef.z * 0.6) * 0.04;
        transformed.x += gust * tipH * tipH;
        transformed.z += gust * 0.55 * tipH * tipH;
        `
      );
    };
    this.grassClumpGeo = this._createGrassClumpGeometry();

    this.matFlowerGold = new THREE.MeshStandardMaterial({
      color: 0xffe478,
      emissive: 0x6e4f0a,
      emissiveIntensity: 0.24,
      roughness: 0.55
    });
    this.matFlowerCyan = new THREE.MeshStandardMaterial({
      color: 0x9ef7ff,
      emissive: 0x166875,
      emissiveIntensity: 0.30,
      roughness: 0.50
    });
    this.matFlowerPink = new THREE.MeshStandardMaterial({
      color: 0xffa6c4,
      emissive: 0x6b2240,
      emissiveIntensity: 0.20,
      roughness: 0.58
    });

    // Architectural & village storybook materials
    this.matPlaster = new THREE.MeshStandardMaterial({
      color: 0xf7efe0,
      roughness: 0.88,
      metalness: 0.02
    });
    this.matRoofBlue = new THREE.MeshStandardMaterial({
      color: 0x2b6fa8,
      roughness: 0.68,
      metalness: 0.08
    });
    this.matWood = new THREE.MeshStandardMaterial({
      color: 0x7a5133,
      map: t.bark,
      roughness: 0.88,
      metalness: 0.02
    });
    this.matIron = new THREE.MeshStandardMaterial({
      color: 0x2b3445,
      roughness: 0.42,
      metalness: 0.78
    });
    this.matLanternGlow = new THREE.MeshBasicMaterial({
      color: 0xffe69c
    });
    this.matBannerTeal = new THREE.MeshStandardMaterial({
      color: 0x22999c,
      roughness: 0.72,
      side: THREE.DoubleSide
    });
    this.matSailCloth = new THREE.MeshStandardMaterial({
      color: 0xfff4dd,
      roughness: 0.84,
      side: THREE.DoubleSide
    });
    this.matWaterPool = new THREE.MeshPhysicalMaterial({
      color: 0x3fd6f0,
      emissive: 0x126685,
      emissiveIntensity: 0.42,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.86,
      clearcoat: 1.0
    });
    // Painterly blossom & autumn dappled leaf textures (avoids green-tint muddiness on Sakura & Golden trees!)
    const makeCanopyTex = (baseHex, palette) => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = palette[i % palette.length];
        const lx = (i * 53) % 256;
        const ly = (i * 97) % 256;
        const rx = 6 + (i % 7);
        const ry = 4 + (i % 5);
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate((i * 0.7) % Math.PI);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      return tex;
    };
    const sakuraTex = makeCanopyTex('#e88ab0', ['#f6a6c8', '#ffc6de', '#d66e98', '#ffe4f0']);
    const sakuraLightTex = makeCanopyTex('#f7b5d0', ['#ffd1e4', '#ffebf3', '#f29bc0', '#ffffff']);
    const autumnTex = makeCanopyTex('#d98829', ['#f2a93b', '#f8cb56', '#c46c1d', '#ffd978']);
    const autumnLightTex = makeCanopyTex('#f0b13e', ['#ffd25e', '#ffe896', '#e0962a', '#fff0b3']);

    this.matTreeSakura = new THREE.MeshStandardMaterial({
      map: sakuraTex,
      normalMap: t.foliageNormal,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.76,
      metalness: 0.0
    });
    this.matTreeSakuraLight = new THREE.MeshStandardMaterial({
      map: sakuraLightTex,
      normalMap: t.foliageNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.72,
      metalness: 0.0
    });
    this.matTreeAutumn = new THREE.MeshStandardMaterial({
      map: autumnTex,
      normalMap: t.foliageNormal,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.76,
      metalness: 0.0
    });
    this.matTreeAutumnLight = new THREE.MeshStandardMaterial({
      map: autumnLightTex,
      normalMap: t.foliageNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.72,
      metalness: 0.0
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
    this.waterfallMaterials = [];
    this.flagMeshes = [];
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

    // Handcrafted Guild Sanctuary Architecture & Scenic Landmarks for Skyward Guild Hub!
    if (worldData.id === 'skyward-hub') {
      this._buildHubSanctuaryLandmarks();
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

  _addStaticBoxCollider(pieceId, posArr, sizeArr) {
    const worldPos = new THREE.Vector3(posArr[0], posArr[1], posArr[2]);
    const col = {
      id: pieceId,
      obj: { position: worldPos },
      worldPos,
      halfW: sizeArr[0] / 2,
      halfH: sizeArr[1] / 2,
      halfD: sizeArr[2] / 2,
      solid: true,
      delta: new THREE.Vector3()
    };
    this.colliders.push(col);
    return col;
  }

  /**
   * Sculpted multi-branch tree with textured gnarled bark, exposed roots, and layered leafy foliage.
   * Supports 'emerald', 'sakura', and 'golden' canopy variants!
   */
  _createStylizedTree(scale = 1, variant = 'emerald') {
    const tree = new THREE.Group();

    // Flared root base + slightly curved main trunk
    const rootFlare = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.56, 0.58, 8), this.matTreeTrunk);
    rootFlare.position.y = 0.26;
    rootFlare.castShadow = true;
    rootFlare.receiveShadow = true;
    tree.add(rootFlare);

    const lowerTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.30, 1.55, 9), this.matTreeTrunk);
    lowerTrunk.position.set(0.04, 1.18, 0);
    lowerTrunk.rotation.z = -0.06;
    lowerTrunk.castShadow = true;
    lowerTrunk.receiveShadow = true;
    tree.add(lowerTrunk);

    // Three organic upper boughs
    const branchL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 1.25, 8), this.matTreeTrunk);
    branchL.position.set(-0.38, 2.15, 0.12);
    branchL.rotation.z = 0.52;
    branchL.rotation.x = 0.15;
    branchL.castShadow = true;

    const branchR = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.16, 1.18, 8), this.matTreeTrunk);
    branchR.position.set(0.42, 2.08, -0.15);
    branchR.rotation.z = -0.48;
    branchR.rotation.x = -0.18;
    branchR.castShadow = true;
    tree.add(branchL, branchR);

    // Rich multi-cluster leafy canopy that gently sways in the sky wind!
    const canopy = new THREE.Group();
    canopy.position.y = 2.68;
    const primaryMat = variant === 'sakura' ? this.matTreeSakura : (variant === 'golden' ? this.matTreeAutumn : this.matTreeLeaf);
    const highlightMat = variant === 'sakura' ? this.matTreeSakuraLight : (variant === 'golden' ? this.matTreeAutumnLight : this.matTreeLeafLight);
    const puffs = [
      { pos: [0, 0.22, 0], r: 1.24, sx: 1.25, sy: 0.88, light: false },
      { pos: [-0.90, -0.14, 0.38], r: 0.94, sx: 1.15, sy: 0.85, light: true },
      { pos: [0.88, -0.10, -0.34], r: 0.96, sx: 1.15, sy: 0.82, light: false },
      { pos: [0.22, 0.74, 0.18], r: 0.90, sx: 1.18, sy: 0.85, light: true },
      { pos: [-0.38, 0.48, -0.58], r: 0.86, sx: 1.12, sy: 0.85, light: false },
      { pos: [0.46, 0.14, 0.65], r: 0.80, sx: 1.12, sy: 0.82, light: true }
    ];
    const leafGeo = new THREE.IcosahedronGeometry(1, 2);
    for (const pf of puffs) {
      const leaf = new THREE.Mesh(leafGeo, pf.light ? highlightMat : primaryMat);
      leaf.position.set(...pf.pos);
      leaf.scale.set(pf.r * pf.sx, pf.r * pf.sy, pf.r * 1.1);
      leaf.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      canopy.add(leaf);
    }
    tree.add(canopy);
    this.swayObjects.push({ obj: canopy, phase: Math.random() * Math.PI * 2, amp: 0.032 });

    // Low flowering bush nestled at tree root!
    const bush = this._createFloweringBush(0.78);
    bush.position.set(0.65, 0, 0.45);
    tree.add(bush);

    tree.scale.setScalar(scale);
    return tree;
  }

  _createFloweringBush(scale = 1) {
    const g = new THREE.Group();
    const bGeo = new THREE.IcosahedronGeometry(0.45, 1);
    const offsets = [
      [0, 0.30, 0, 1.15, 0.82, 1.05, false],
      [0.34, 0.22, 0.16, 0.82, 0.72, 0.85, true],
      [-0.32, 0.24, -0.14, 0.86, 0.74, 0.82, false]
    ];
    for (const [x, y, z, sx, sy, sz, lt] of offsets) {
      const m = new THREE.Mesh(bGeo, lt ? this.matTreeLeafLight : this.matTreeLeaf);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    }
    const flGeo = new THREE.DodecahedronGeometry(0.08, 0);
    for (let i = 0; i < 4; i++) {
      const fl = new THREE.Mesh(flGeo, i % 2 === 0 ? this.matFlowerGold : this.matFlowerPink);
      fl.position.set(Math.cos(i * 1.7) * 0.36, 0.50 + (i % 2) * 0.10, Math.sin(i * 1.7) * 0.32);
      g.add(fl);
    }
    g.scale.setScalar(scale);
    return g;
  }

  /**
   * Warm glowing wrought-iron & brass Skyward Guild Street Lantern with fluttering pennant!
   */
  _createGuildLantern(withBanner = false) {
    const g = new THREE.Group();

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.28, 0.26, 8), this.matCarvedStone);
    plinth.position.y = 0.13;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 2.75, 8), this.matIron);
    post.position.y = 1.55;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.028, 6, 12), this.matGold);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 2.68;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.06, 0.06), this.matIron);
    arm.position.set(0.24, 2.86, 0);
    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), this.matGold);
    finial.position.y = 3.02;

    // Hanging lantern housing + warm glowing glass core
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.16, 6), this.matIron);
    cap.position.set(0.48, 2.74, 0);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.28, 6), this.matLanternGlow);
    glass.position.set(0.48, 2.54, 0);
    const bot = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.10, 6), this.matGold);
    bot.rotation.x = Math.PI;
    bot.position.set(0.48, 2.36, 0);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.glow,
        color: 0xffd778,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending
      })
    );
    halo.position.set(0.48, 2.54, 0);
    halo.scale.set(1.55, 1.55, 1);

    [plinth, post, collar, arm, finial, cap, bot].forEach((m) => {
      m.castShadow = true;
      g.add(m);
    });
    g.add(glass, halo);

    if (withBanner) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.56, 6), this.matGold);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(-0.28, 2.28, 0);
      const flagGeo = new THREE.PlaneGeometry(0.46, 0.92, 3, 6);
      flagGeo.translate(0, -0.46, 0);
      const flag = new THREE.Mesh(flagGeo, this.matBannerTeal);
      flag.position.set(-0.28, 2.26, 0);
      flag.castShadow = true;
      g.add(bar, flag);
      this.flagMeshes.push({ mesh: flag, phase: Math.random() * Math.PI * 2 });
    }

    return g;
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
   * Builds a single merged 3-blade stylized grass clump geometry (base at y=0, tip at y=0.38)
   * so each InstancedMesh draw renders 3x softer, denser Breath-of-the-Wild style grass!
   */
  _createGrassClumpGeometry() {
    const blades = [
      { ox: -0.055, oz: 0.02, leanX: -0.075, leanZ: 0.03, h: 0.34, w: 0.052, rot: 0.2 },
      { ox: 0.055, oz: -0.02, leanX: 0.08, leanZ: -0.035, h: 0.38, w: 0.055, rot: 2.2 },
      { ox: 0.0, oz: 0.055, leanX: 0.015, leanZ: 0.085, h: 0.28, w: 0.048, rot: 4.3 }
    ];
    const positions = [];
    const normals = [];
    for (const b of blades) {
      const ca = Math.cos(b.rot);
      const sa = Math.sin(b.rot);
      const lx = b.w * ca;
      const lz = b.w * sa;
      const v0 = [b.ox - lx, 0, b.oz - lz];
      const v1 = [b.ox + lx, 0, b.oz + lz];
      const v2 = [b.ox + b.leanX, b.h, b.oz + b.leanZ];
      positions.push(...v0, ...v1, ...v2);
      // Upward-tilted soft stylized normal so grass blends smoothly with terrain lighting!
      normals.push(0, 0.92, 0.38, 0, 0.92, 0.38, 0, 1, 0);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    return geo;
  }

  /**
   * Adds high-density wind-rippling InstancedMesh 3-blade grass clumps, 3-color wildflowers,
   * flowering bushes, and mossy cliff boulders to give islands organic surface depth!
   */
  _decorateIslandSurface(g, w, d, topY, hasTrees, isHubMain = false) {
    const area = w * d;
    const bladeCount = Math.min(460, Math.max(64, Math.floor(area * (isHubMain ? 0.72 : 1.15))));
    const grassInst = new THREE.InstancedMesh(this.grassClumpGeo, this.matGrassBlade, bladeCount);
    grassInst.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const grassPalette = [0x6fd14b, 0x57ba3f, 0x8ae05a, 0x45a338];

    let placed = 0;
    let seed = Math.floor(w * 31 + d * 17 + topY * 13);
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const flowerGoldPos = [];
    const flowerCyanPos = [];
    const flowerPinkPos = [];

    for (let attempt = 0; attempt < bladeCount * 3 && placed < bladeCount; attempt++) {
      let px = (rand() - 0.5) * (w - 0.9);
      let pz = (rand() - 0.5) * (d - 0.9);

      if (isHubMain) {
        // Keep central cobblestone plaza, radiating stone paths, spawn promenade, and pond crisp & clear!
        const distPlaza = Math.hypot(px, pz - 3.2);
        const onNorthPath = Math.abs(px) < 2.6 && pz < 3.2 && pz > -10.5;
        const onSpawnPath = Math.abs(px) < 2.6 && pz > 3.2 && pz < 11.8;
        const onSidePath = Math.abs(pz - 2.3) < 2.2 && Math.abs(px) < 8.5;
        const onPond = Math.hypot(px + 10.0, pz + 5.6) < 3.4;
        if (distPlaza < 5.7 || onNorthPath || onSpawnPath || onSidePath || onPond) continue;
      } else {
        // Keep center parkour landing stripe slightly clearer on narrow mission islands
        const rNorm = Math.hypot(px / (w * 0.5), pz / (d * 0.5));
        if (w < 12 && rNorm < 0.28 && rand() < 0.72) continue;
      }

      const scY = 0.72 + rand() * 0.78;
      const scXZ = 0.85 + rand() * 0.65;
      dummy.position.set(px, topY - 0.01, pz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(scXZ, scY, scXZ);
      dummy.updateMatrix();
      grassInst.setMatrixAt(placed, dummy.matrix);

      color.setHex(grassPalette[placed % grassPalette.length]);
      grassInst.setColorAt(placed, color);

      if (placed % 7 === 0) {
        const fpos = [px, topY + 0.28 * scY + 0.05, pz, 0.75 + rand() * 0.55];
        if (placed % 21 === 0) flowerPinkPos.push(fpos);
        else if (placed % 14 === 0) flowerCyanPos.push(fpos);
        else flowerGoldPos.push(fpos);
      }
      placed++;
    }
    grassInst.count = placed;
    grassInst.instanceMatrix.needsUpdate = true;
    if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
    g.add(grassInst);

    // Instanced 3-color wildflowers
    const flowerGeo = new THREE.DodecahedronGeometry(0.085, 0);
    const buildFlowers = (list, mat) => {
      if (list.length === 0) return;
      const inst = new THREE.InstancedMesh(flowerGeo, mat, list.length);
      for (let i = 0; i < list.length; i++) {
        const [fx, fy, fz, fsc] = list[i];
        dummy.position.set(fx, fy, fz);
        dummy.rotation.set(i * 0.7, i * 1.1, 0);
        dummy.scale.setScalar(fsc);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      g.add(inst);
    };
    buildFlowers(flowerGoldPos, this.matFlowerGold);
    buildFlowers(flowerCyanPos, this.matFlowerCyan);
    buildFlowers(flowerPinkPos, this.matFlowerPink);

    // Flowering meadow bushes & mossy rim boulders softening rectangular island edges
    if (w >= 7 && d >= 7) {
      const rockGeo = new THREE.DodecahedronGeometry(0.55, 1);
      const rockSpots = isHubMain
        ? [
            [-w * 0.44, topY + 0.08, -d * 0.16, 1.05],
            [w * 0.44, topY + 0.10, -d * 0.22, 1.15],
            [-w * 0.42, topY + 0.06, d * 0.36, 0.92],
            [w * 0.42, topY + 0.08, d * 0.34, 0.98]
          ]
        : [
            [-w * 0.41, topY + 0.10, -d * 0.14, 1.05],
            [w * 0.39, topY + 0.08, d * 0.18, 0.88],
            [-w * 0.34, topY + 0.06, d * 0.38, 0.76]
          ];
      for (const [rx, ry, rz, sc] of rockSpots) {
        const rock = new THREE.Mesh(rockGeo, this.matMossRock);
        rock.position.set(rx, ry, rz);
        rock.scale.set(sc * 1.3, sc * 0.62, sc);
        rock.rotation.set(0.25, rx + rz, 0.18);
        rock.castShadow = true;
        rock.receiveShadow = true;
        g.add(rock);
      }

      if (hasTrees || isHubMain) {
        const bushSpots = isHubMain
          ? [
              [-w * 0.42, topY, -d * 0.02, 1.1],
              [w * 0.42, topY, -d * 0.04, 1.05],
              [-w * 0.38, topY, d * 0.41, 0.95],
              [w * 0.38, topY, d * 0.41, 0.95]
            ]
          : [
              [-w * 0.36, topY, d * 0.28, 0.88],
              [w * 0.36, topY, -d * 0.32, 0.82]
            ];
        for (const [bx, by, bz, bsc] of bushSpots) {
          const bush = this._createFloweringBush(bsc);
          bush.position.set(bx, by, bz);
          g.add(bush);
        }
      }
    }
  }

  _buildAncientIsland(p) {
    const [w, h, d] = p.size;
    const isHubMain = p.id === 'hub_main';
    const g = new THREE.Group();
    g.position.set(...p.pos);

    // Overhanging beveled meadow grass cap
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, h * 0.36, d + 0.24), this.matGrass);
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
    const rockDepth = Math.min(11.5, Math.max(3.8, Math.min(w, d) * 0.56));
    const maxDim = Math.max(w, d);
    const mainSpire = new THREE.Mesh(new THREE.ConeGeometry(maxDim * 0.52, rockDepth, 9), this.matCliff);
    mainSpire.rotation.x = Math.PI;
    mainSpire.rotation.y = 0.35;
    mainSpire.scale.set(w / maxDim, 1, d / maxDim);
    mainSpire.position.y = -h * 0.5 - rockDepth * 0.44;
    mainSpire.castShadow = true;
    g.add(mainSpire);

    // Flanking secondary rock spires + hanging moss vines + orbiting floating rock chunks
    const subOffsets = [
      [-w * 0.28, -d * 0.24, 0.58],
      [w * 0.28, -d * 0.22, 0.52],
      [-w * 0.24, d * 0.26, 0.48],
      [w * 0.25, d * 0.24, 0.55]
    ];
    for (let idx = 0; idx < subOffsets.length; idx++) {
      const [ox, oz, frac] = subOffsets[idx];
      const subH = rockDepth * frac;
      const sub = new THREE.Mesh(new THREE.ConeGeometry(Math.min(w, d) * 0.28, subH, 7), this.matCliff);
      sub.rotation.x = Math.PI + (ox > 0 ? 0.08 : -0.08);
      sub.rotation.y = ox + oz;
      sub.position.set(ox, -h * 0.45 - subH * 0.42, oz);
      sub.castShadow = true;
      g.add(sub);

      // Hanging vine from island rim
      const vineLen = 1.8 + (Math.abs(ox + oz) % 2.6);
      const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.015, vineLen, 5), this.matVine);
      vine.position.set(ox * 1.48, -vineLen * 0.5, oz * 1.48);
      g.add(vine);

      // Orbiting floating bedrock debris chunk beneath larger islands
      if (w >= 9 && idx % 2 === 0) {
        const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + idx * 0.08, 0), this.matCliff);
        const cy = -h * 0.5 - rockDepth * 0.55 - idx * 0.45;
        chunk.position.set(ox * 1.65, cy, oz * 1.65);
        chunk.scale.set(1.2, 0.78, 1.0);
        g.add(chunk);
        this.animatedSpinners.push({ obj: chunk, speedY: 0.45, bobBase: cy, bobAmp: 0.22 });
      }
    }

    const topY = h / 2;
    this._decorateIslandSurface(g, w, d, topY, Boolean(p.trees), isHubMain);

    if (p.trees) {
      const hash = Math.abs(Math.floor(p.pos[0] * 7 + p.pos[2] * 13));
      const v1 = isHubMain ? 'sakura' : (hash % 3 === 0 ? 'sakura' : 'emerald');
      const v2 = isHubMain ? 'golden' : (hash % 2 === 0 ? 'golden' : 'emerald');

      if (isHubMain) {
        // Lush perimeter grove framing the Hub Sanctuary (kept well clear of ruin pillars at [±9.88, 8.32] & pond at [-10, -5.6]!)
        const hubTrees = [
          [-10.6, -1.6, 1.08, 'sakura'],
          [10.6, -5.4, 1.08, 'emerald'],
          [10.6, 4.4, 0.98, 'golden'],
          [-10.6, 5.0, 1.02, 'emerald'],
          [10.2, -10.2, 0.94, 'sakura']
        ];
        for (const [tx, tz, tsc, tvar] of hubTrees) {
          const tr = this._createStylizedTree(tsc, tvar);
          tr.position.set(tx, topY, tz);
          g.add(tr);
        }
        const c1 = this._createCrystalCluster(0.95);
        c1.position.set(10.8, topY, -1.2);
        const c2 = this._createCrystalCluster(0.78);
        c2.position.set(-10.8, topY, 4.4);
        g.add(c1, c2);
      } else {
        const t1 = this._createStylizedTree(1.02, v1);
        t1.position.set(-w * 0.36, topY, -d * 0.32);
        g.add(t1);

        if (w >= 10) {
          const t2 = this._createStylizedTree(0.86, v2);
          t2.position.set(w * 0.36, topY, -d * 0.26);
          g.add(t2);
        }

        const c1 = this._createCrystalCluster(0.85);
        c1.position.set(w * 0.34, topY, d * 0.3);
        g.add(c1);

        // Warm guild lantern welcoming adventurers on larger mission islands
        if (w >= 11) {
          const lamp = this._createGuildLantern(true);
          lamp.position.set(-w * 0.34, topY, d * 0.32);
          lamp.rotation.y = 0.6;
          g.add(lamp);
        }
      }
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

    // Flanking glowing golden braziers framing every portal!
    for (const sx of [-1, 1]) {
      const bx = sx * (w * 0.5 + 0.85);
      const bPed = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.72, 8), this.matCarvedStone);
      bPed.position.set(bx, -h / 2 + 0.36, 0.35);
      const bBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.18, 0.24, 8), this.matGold);
      bBowl.position.set(bx, -h / 2 + 0.80, 0.35);
      const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(accentHex) });
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), flameMat);
      flame.scale.set(0.85, 1.45, 0.85);
      flame.position.set(bx, -h / 2 + 1.06, 0.35);
      const bGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.glow,
          color: new THREE.Color(accentHex),
          transparent: true,
          opacity: 0.62,
          blending: THREE.AdditiveBlending
        })
      );
      bGlow.position.set(bx, -h / 2 + 1.12, 0.35);
      bGlow.scale.set(1.45, 1.45, 1);
      bPed.castShadow = true;
      bBowl.castShadow = true;
      g.add(bPed, bBowl, flame, bGlow);
      this.animatedSpinners.push({ obj: flame, speedY: sx * 2.4 });
    }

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
      sprite.position.set(0, h / 2 + 1.55, 0.45);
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

  /**
   * Handcrafted Skyward Guild Hub Sanctuary Landmarks:
   * - Grand Cobblestone Courtyard & Golden Aether Compass Plaza
   * - Radiating Paver Promenades & Entry Screen Archway Planters
   * - Carved Stone Stairway to the Portal Terrace
   * - Warm Glowing Street Lanterns & Fluttering Guild Banners
   * - Stone Parapet Posts & Timber Fence Rails
   * - Cozy Storytelling NPC Alcoves (Master Eldrin & Kapten Velia)
   * - Sky Spring Pond & Animated Cascading Cliff Waterfall
   * - Left-Island Ghibli Windmill Cottage with Spinning Canvas Sails
   * - Right-Island Astral Observatory Gazebo with Rotating Golden Armillary Sphere
   */
  _buildHubSanctuaryLandmarks() {
    const hub = new THREE.Group();
    const y0 = 1.60; // hub_main top surface

    // 1. GRAND COBBLESTONE COURTYARD & GOLDEN AETHER COMPASS PLAZA
    const plazaCenter = new THREE.Vector3(0, y0 + 0.02, 3.2);
    const plazaBase = new THREE.Mesh(new THREE.CylinderGeometry(5.35, 5.55, 0.08, 32), this.matCarvedStone);
    plazaBase.position.copy(plazaCenter);
    plazaBase.receiveShadow = true;
    hub.add(plazaBase);

    const outerGoldRing = new THREE.Mesh(new THREE.TorusGeometry(5.15, 0.085, 8, 48), this.matGold);
    outerGoldRing.rotation.x = Math.PI / 2;
    outerGoldRing.position.set(0, y0 + 0.065, 3.2);
    const innerGoldRing = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.065, 8, 36), this.matGold);
    innerGoldRing.rotation.x = Math.PI / 2;
    innerGoldRing.position.set(0, y0 + 0.068, 3.2);
    hub.add(outerGoldRing, innerGoldRing);

    // 8-point golden compass star rays + glowing Aether medallion core
    for (let i = 0; i < 4; i++) {
      const ray = new THREE.Mesh(
        new THREE.BoxGeometry(i % 2 === 0 ? 4.4 : 3.2, 0.035, 0.14),
        this.matGold
      );
      ray.position.set(0, y0 + 0.062, 3.2);
      ray.rotation.y = (i * Math.PI) / 4;
      hub.add(ray);
    }
    const centerDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.76, 0.06, 16), this.matGold);
    centerDisc.position.set(0, y0 + 0.06, 3.2);
    const centerCrystal = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 12), this.matCrystal);
    centerCrystal.position.set(0, y0 + 0.068, 3.2);
    hub.add(centerDisc, centerCrystal);

    // Radiating stone paver paths (Entry Promenade, North Portal Path, NPC Alcoves, Side Jump Piers)
    const addPaverRun = (x1, z1, x2, z2, count, w = 2.1, d = 0.85) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const yaw = Math.atan2(dx, dz);
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0.5 : i / (count - 1);
        const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.065, d), this.matCarvedStone);
        slab.position.set(x1 + dx * t, y0 + 0.025, z1 + dz * t);
        slab.rotation.y = yaw + ((i % 2 === 0 ? 1 : -1) * 0.025);
        slab.receiveShadow = true;
        hub.add(slab);
      }
    };
    // Spawn Arrival Promenade (under the Entry Screen Hero!)
    const spawnPad = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.35, 0.075, 20), this.matCarvedStone);
    spawnPad.position.set(0, y0 + 0.02, 10.0);
    spawnPad.receiveShadow = true;
    const spawnRing = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.055, 8, 32), this.matGold);
    spawnRing.rotation.x = Math.PI / 2;
    spawnRing.position.set(0, y0 + 0.06, 10.0);
    hub.add(spawnPad, spawnRing);

    addPaverRun(0, 8.2, 0, 5.5, 3, 2.2, 0.78);
    addPaverRun(0, -1.9, 0, -5.8, 4, 2.8, 0.82);
    addPaverRun(-4.8, 2.3, -11.4, 2.3, 5, 1.5, 0.92);
    addPaverRun(4.8, 2.3, 11.4, 2.3, 5, 1.5, 0.92);

    // 2. GRAND CARVED STONE STAIRCASE TO PORTAL TERRACE (y=1.60 -> y=2.65, z=-6.05 -> -8.06)
    const stairCount = 5;
    for (let i = 0; i < stairCount; i++) {
      const frac = (i + 1) / stairCount;
      const stepH = 1.05 * frac;
      const stepZ = -6.05 - i * 0.44;
      const step = new THREE.Mesh(new THREE.BoxGeometry(4.6, stepH, 0.54), this.matCarvedStone);
      step.position.set(0, y0 + stepH / 2, stepZ);
      step.castShadow = true;
      step.receiveShadow = true;
      hub.add(step);
      // Solid walkable stair collider so the character climbs every step naturally!
      this._addStaticBoxCollider(`hub_stair_${i}`, [0, y0 + stepH / 2, stepZ], [4.6, stepH, 0.54]);
    }
    // Flanking carved stone balustrades with golden finials on the stairway (with solid colliders!)
    for (const sx of [-1, 1]) {
      const lowPost = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.92, 0.55), this.matCarvedStone);
      lowPost.position.set(sx * 2.55, y0 + 0.46, -5.85);
      const lowOrb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), this.matGold);
      lowOrb.position.set(sx * 2.55, y0 + 1.04, -5.85);
      const highPost = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.38, 0.62), this.matCarvedStone);
      highPost.position.set(sx * 2.55, y0 + 1.05 + 0.45, -8.2);
      const highOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), this.matCrystal);
      highOrb.position.set(sx * 2.55, y0 + 1.05 + 1.32, -8.2);
      [lowPost, lowOrb, highPost].forEach((m) => {
        m.castShadow = true;
        m.receiveShadow = true;
        hub.add(m);
      });
      hub.add(highOrb);
      this.animatedSpinners.push({ obj: highOrb, speedY: sx * 1.4 });
      this._addStaticBoxCollider(`hub_stair_lowpost_${sx}`, [sx * 2.55, y0 + 0.55, -5.85], [0.58, 1.1, 0.58]);
      this._addStaticBoxCollider(`hub_stair_highpost_${sx}`, [sx * 2.55, y0 + 1.5, -8.2], [0.64, 1.5, 0.64]);
    }

    // Portal Terrace golden floor inlay runner
    const terraceRunner = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.06, 2.4), this.matCarvedStone);
    terraceRunner.position.set(0, 2.68, -10.5);
    terraceRunner.receiveShadow = true;
    hub.add(terraceRunner);

    // 3. WARM GLOWING GUILD STREET LANTERNS & FLUTTERING BANNERS
    const lanternSpecs = [
      { pos: [-3.2, y0, 8.6], rotY: -0.45, banner: true },
      { pos: [3.2, y0, 8.6], rotY: Math.PI + 0.45, banner: true },
      { pos: [-5.7, y0, 5.6], rotY: -0.6, banner: false },
      { pos: [5.7, y0, 5.6], rotY: Math.PI + 0.6, banner: false },
      { pos: [-4.6, y0, -4.6], rotY: -0.35, banner: true },
      { pos: [4.6, y0, -4.6], rotY: Math.PI + 0.35, banner: true },
      { pos: [-8.2, 2.65, -9.0], rotY: -0.25, banner: true },
      { pos: [8.2, 2.65, -9.0], rotY: Math.PI + 0.25, banner: true }
    ];
    for (const ls of lanternSpecs) {
      const lamp = this._createGuildLantern(ls.banner);
      lamp.position.set(...ls.pos);
      lamp.rotation.y = ls.rotY;
      hub.add(lamp);
    }

    // 4. LOW STONE PARAPET POSTS & TIMBER FENCE RAILS ON FRONT/CORNER CLIFF EDGES
    const addFenceSegment = (x1, z1, x2, z2) => {
      const postGeo = new THREE.BoxGeometry(0.42, 0.88, 0.42);
      const capGeo = new THREE.BoxGeometry(0.52, 0.12, 0.52);
      const len = Math.hypot(x2 - x1, z2 - z1);
      const yaw = Math.atan2(x2 - x1, z2 - z1);

      for (const [px, pz] of [[x1, z1], [x2, z2]]) {
        const post = new THREE.Mesh(postGeo, this.matCarvedStone);
        post.position.set(px, y0 + 0.44, pz);
        post.castShadow = true;
        post.receiveShadow = true;
        const cap = new THREE.Mesh(capGeo, this.matGold);
        cap.position.set(px, y0 + 0.92, pz);
        hub.add(post, cap);
      }
      for (const ry of [0.36, 0.68]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, len), this.matWood);
        rail.position.set((x1 + x2) / 2, y0 + ry, (z1 + z2) / 2);
        rail.rotation.y = yaw;
        rail.castShadow = true;
        hub.add(rail);
      }
    };
    // Front edge framing Spawn
    addFenceSegment(-12.2, 12.2, -4.6, 12.2);
    addFenceSegment(4.6, 12.2, 12.2, 12.2);
    // Side outer corners (leaving middle jump edges open!)
    addFenceSegment(-12.2, 12.2, -12.2, 5.4);
    addFenceSegment(12.2, 12.2, 12.2, 5.4);
    // Solid colliders along perimeter fence rails
    this._addStaticBoxCollider('hub_fence_fl', [-8.4, y0 + 0.48, 12.2], [7.8, 0.96, 0.45]);
    this._addStaticBoxCollider('hub_fence_fr', [8.4, y0 + 0.48, 12.2], [7.8, 0.96, 0.45]);
    this._addStaticBoxCollider('hub_fence_sl', [-12.2, y0 + 0.48, 8.8], [0.45, 0.96, 7.0]);
    this._addStaticBoxCollider('hub_fence_sr', [12.2, y0 + 0.48, 8.8], [0.45, 0.96, 7.0]);

    // 5. COZY STORYTELLING NPC PROPS
    // Master Eldrin's Scholar Alcove (left of [-5.2, 1.6, 2.2])
    const scholarGroup = new THREE.Group();
    scholarGroup.position.set(-7.8, y0, 0.8);
    scholarGroup.rotation.y = 0.45;
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 0.88), this.matWood);
    deskTop.position.y = 0.82;
    deskTop.castShadow = true;
    deskTop.receiveShadow = true;
    scholarGroup.add(deskTop);
    for (const lx of [-0.72, 0.72]) {
      for (const lz of [-0.32, 0.32]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.82, 0.12), this.matWood);
        leg.position.set(lx, 0.41, lz);
        leg.castShadow = true;
        scholarGroup.add(leg);
      }
    }
    const scroll1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.48, 8), this.matSailCloth);
    scroll1.rotation.z = Math.PI / 2;
    scroll1.rotation.y = 0.3;
    scroll1.position.set(-0.38, 0.94, 0.1);
    const orbStand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.14, 8), this.matGold);
    orbStand.position.set(0.35, 0.95, -0.05);
    const scholarOrb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), this.matCrystal);
    scholarOrb.position.set(0.35, 1.18, -0.05);
    const crate1 = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.74, 0.74), this.matWood);
    crate1.position.set(-1.35, 0.37, -0.2);
    crate1.rotation.y = 0.22;
    crate1.castShadow = true;
    crate1.receiveShadow = true;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.30, 0.78, 10), this.matWood);
    barrel.position.set(-1.35, 0.39, 0.65);
    barrel.castShadow = true;
    scholarGroup.add(scroll1, orbStand, scholarOrb, crate1, barrel);
    this.animatedSpinners.push({ obj: scholarOrb, speedY: 1.5, bobBase: 1.18, bobAmp: 0.06 });
    hub.add(scholarGroup);
    this._addStaticBoxCollider('hub_prop_eldrin_desk', [-7.9, y0 + 0.45, 0.85], [2.4, 0.9, 1.35]);

    // Kapten Velia's Tactician Rest Bench & Guild Trophy Banner (right of [5.4, 1.6, 2.4])
    const veliaGroup = new THREE.Group();
    veliaGroup.position.set(8.0, y0, 1.1);
    veliaGroup.rotation.y = -0.5;
    const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.56), this.matWood);
    benchSeat.position.y = 0.48;
    const benchBack = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.42, 0.1), this.matWood);
    benchBack.position.set(0, 0.78, -0.24);
    benchBack.rotation.x = -0.14;
    for (const bx of [-0.76, 0.76]) {
      const bLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.48), this.matCarvedStone);
      bLeg.position.set(bx, 0.24, 0);
      bLeg.castShadow = true;
      veliaGroup.add(bLeg);
    }
    // Tall Guild Flagpole beside Kapten Velia
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 4.2, 8), this.matGold);
    pole.position.set(1.35, 2.1, -0.25);
    const poleFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), this.matCrystal);
    poleFinial.position.set(1.35, 4.35, -0.25);
    const bigFlagGeo = new THREE.PlaneGeometry(1.25, 0.78, 5, 3);
    bigFlagGeo.translate(0.625, 0, 0);
    const bigFlag = new THREE.Mesh(bigFlagGeo, this.matBannerTeal);
    bigFlag.position.set(1.35, 3.62, -0.25);
    bigFlag.castShadow = true;
    this.flagMeshes.push({ mesh: bigFlag, phase: 0.7, horizontal: true });
    [benchSeat, benchBack, pole].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
      veliaGroup.add(m);
    });
    veliaGroup.add(poleFinial, bigFlag);
    hub.add(veliaGroup);
    this._addStaticBoxCollider('hub_prop_velia_bench', [8.0, y0 + 0.42, 1.1], [1.75, 0.84, 0.95]);

    // 6. SKY SPRING POND & ANIMATED CASCADING CLIFF WATERFALL (West Meadow Edge, completely clear of hub_terrace!)
    const pondGroup = new THREE.Group();
    const pondX = -10.0;
    const pondZ = -5.6;
    const pondMesh = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.3, 0.14, 24), this.matWaterPool);
    pondMesh.position.set(pondX, y0 + 0.04, pondZ);
    pondMesh.scale.set(1.18, 1, 0.92);
    pondGroup.add(pondMesh);

    // Ring of mossy river rocks bordering the spring pond
    const riverRockGeo = new THREE.DodecahedronGeometry(0.48, 1);
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      // Leave west spillway open for waterfall!
      if (Math.cos(ang) < -0.65) continue;
      const rr = new THREE.Mesh(riverRockGeo, this.matMossRock);
      rr.position.set(pondX + Math.cos(ang) * 2.82, y0 + 0.16, pondZ + Math.sin(ang) * 2.25);
      rr.scale.set(1.08 + (i % 3) * 0.22, 0.52 + (i % 2) * 0.22, 0.95);
      rr.rotation.y = ang;
      rr.castShadow = true;
      rr.receiveShadow = true;
      pondGroup.add(rr);
    }
    const pondCrystals = this._createCrystalCluster(0.72);
    pondCrystals.position.set(pondX + 1.4, y0, pondZ - 1.8);
    pondGroup.add(pondCrystals);

    // Spillway & vertical cascading sky waterfall pouring off the west cliff edge into the clouds!
    const spillMat = this.matWaterPool.clone();
    const spillway = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 1.5), spillMat);
    spillway.position.set(-12.2, y0 + 0.03, pondZ);
    pondGroup.add(spillway);

    const wfMat = new THREE.MeshBasicMaterial({
      color: 0x74eeff,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide
    });
    const wfSheet = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 13.5, 2, 8), wfMat);
    wfSheet.position.set(-13.28, y0 - 6.65, pondZ);
    wfSheet.rotation.y = -Math.PI / 2;
    pondGroup.add(wfSheet);

    const wfFoamMat = new THREE.MeshBasicMaterial({
      color: 0xe6fbff,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide
    });
    const wfFoam = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 12.0, 2, 6), wfFoamMat);
    wfFoam.position.set(-13.34, y0 - 5.9, pondZ);
    wfFoam.rotation.y = -Math.PI / 2;
    pondGroup.add(wfFoam);
    this.waterfallMaterials.push({ mat: wfMat, baseOpacity: 0.72, phase: 0 });
    this.waterfallMaterials.push({ mat: wfFoamMat, baseOpacity: 0.82, phase: 1.8 });

    // Billowing mist puffs at lip & splash cloud below
    const mistMat = new THREE.MeshBasicMaterial({ color: 0xeaf9ff, transparent: true, opacity: 0.62 });
    const mistGeo = new THREE.IcosahedronGeometry(0.62, 1);
    for (let m = 0; m < 4; m++) {
      const puff = new THREE.Mesh(mistGeo, mistMat);
      puff.position.set(-13.35 - (m % 2) * 0.22, y0 - 0.18 - m * 0.12, pondZ + (m - 1.5) * 0.34);
      puff.scale.set(0.85, 0.65, 0.85);
      pondGroup.add(puff);
      this.animatedSpinners.push({ obj: puff, speedY: 0.6, bobBase: puff.position.y, bobAmp: 0.14 });
    }
    hub.add(pondGroup);

    // 7. SKYWARD GUILD WINDMILL COTTAGE ON LEFT OUTLOOK ISLAND (hub_left_isle: top y=4.05 at [-22, 2.8, -6])
    const mill = new THREE.Group();
    mill.position.set(-23.2, 4.05, -7.2);
    mill.rotation.y = 0.58; // Faces warmly toward the main Hub Plaza & Entry Camera!

    // Stone foundation + tapered plaster cottage body
    const mFound = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.75, 4.0), this.matCarvedStone);
    mFound.position.y = 0.375;
    const mBody = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.8, 3.6), this.matPlaster);
    mBody.position.y = 2.15;
    // Half-timber dark oak corner beams
    for (const tx of [-1.96, 1.96]) {
      for (const tz of [-1.76, 1.76]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.85, 0.22), this.matWood);
        beam.position.set(tx, 2.15, tz);
        mill.add(beam);
      }
    }
    const midBeam = new THREE.Mesh(new THREE.BoxGeometry(4.18, 0.2, 3.78), this.matWood);
    midBeam.position.y = 2.05;
    mill.add(midBeam);

    // Pitched blue storybook roof + golden ridge trim + chimney
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.45, 2.45, 4), this.matRoofBlue);
    roof.position.y = 4.72;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.06, 1, 0.98);
    const roofCap = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), this.matGold);
    roofCap.position.y = 6.08;
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.85, 0.68), this.matCarvedStone);
    chimney.position.set(-1.3, 4.65, -0.8);

    // Warm arched oak door + glowing golden windows
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.58, 0.14), this.matWood);
    door.position.set(0, 1.54, 1.82);
    for (const wx of [-1.25, 1.25]) {
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.78, 0.14), this.matWood);
      winFrame.position.set(wx, 2.55, 1.80);
      const winGlass = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.60, 0.16), this.matLanternGlow);
      winGlass.position.set(wx, 2.55, 1.81);
      mill.add(winFrame, winGlass);
    }

    // Spinning 4-blade Ghibli Sky Windmill Rotor mounted on the front gable!
    const rotorHub = new THREE.Group();
    rotorHub.position.set(0, 3.75, 2.02);
    const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.42, 10), this.matGold);
    hubCap.rotation.x = Math.PI / 2;
    rotorHub.add(hubCap);

    for (let b = 0; b < 4; b++) {
      const armPivot = new THREE.Group();
      armPivot.rotation.z = (b * Math.PI) / 2;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.1, 0.10), this.matWood);
      spar.position.y = 1.65;
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 2.35), this.matSailCloth);
      sail.position.set(0.46, 1.92, 0.04);
      sail.rotation.y = 0.16;
      sail.castShadow = true;
      armPivot.add(spar, sail);
      rotorHub.add(armPivot);
    }
    this.animatedSpinners.push({ obj: rotorHub, speedZ: -0.78 });

    [mFound, mBody, roof, roofCap, chimney, door].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
      mill.add(m);
    });
    mill.add(rotorHub);
    hub.add(mill);
    // Solid cottage collider on left outlook island
    this._addStaticBoxCollider('hub_prop_windmill', [-23.2, 4.05 + 2.1, -7.2], [4.2, 4.2, 4.0]);

    // 8. ANCIENT ASTRAL OBSERVATORY GAZEBO ON RIGHT OUTLOOK ISLAND (hub_outlook: top y=4.60 at [27, 3.5, -2])
    const gazebo = new THREE.Group();
    gazebo.position.set(27.5, 4.60, -3.6); // Well clear of hub_geyser_return at [27, 4.7, 1.5]!

    const gStep1 = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.95, 0.24, 18), this.matCarvedStone);
    gStep1.position.y = 0.12;
    const gStep2 = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.52, 0.22, 18), this.matCarvedStone);
    gStep2.position.y = 0.34;
    const gRing = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.08, 8, 28), this.matGold);
    gRing.rotation.x = Math.PI / 2;
    gRing.position.y = 3.55;
    gazebo.add(gStep1, gStep2, gRing);

    // 6 marble columns
    for (let c = 0; c < 6; c++) {
      const ang = (c / 6) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 3.1, 10), this.matCarvedStone);
      col.position.set(Math.cos(ang) * 2.1, 1.98, Math.sin(ang) * 2.1);
      col.castShadow = true;
      col.receiveShadow = true;
      gazebo.add(col);
    }

    // Golden-ribbed astral dome
    const domeRing = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.12, 8, 24), this.matCarvedStone);
    domeRing.rotation.x = Math.PI / 2;
    domeRing.position.y = 3.65;
    gazebo.add(domeRing);
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.08, 8, 24, Math.PI), this.matGold);
      rib.position.y = 3.65;
      rib.rotation.y = (r * Math.PI) / 3;
      rib.castShadow = true;
      gazebo.add(rib);
    }
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.15, 6), this.matGold);
    spire.position.y = 6.25;
    gazebo.add(spire);

    // Floating rotating 3-ring Golden Armillary Sphere + Aether Star Core inside Gazebo!
    const armOuter = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.055, 8, 28), this.matGold);
    armOuter.position.y = 2.25;
    const armMid = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.045, 8, 24), this.matGold);
    armMid.position.y = 2.25;
    const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), this.matCrystal);
    starCore.position.y = 2.25;
    gazebo.add(armOuter, armMid, starCore);
    this.animatedSpinners.push({ obj: armOuter, speedY: 0.75, speedX: 0.35 });
    this.animatedSpinners.push({ obj: armMid, speedY: -1.1, speedZ: 0.55 });
    this.animatedSpinners.push({ obj: starCore, speedY: 2.0, bobBase: 2.25, bobAmp: 0.12 });

    [gStep1, gStep2, domeRing, spire].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });
    hub.add(gazebo);
    // Walkable stepped dais colliders on Right Observatory Gazebo!
    this._addStaticBoxCollider('hub_gazebo_step1', [27.5, 4.60 + 0.12, -3.6], [5.4, 0.24, 5.4]);
    this._addStaticBoxCollider('hub_gazebo_step2', [27.5, 4.60 + 0.34, -3.6], [4.6, 0.22, 4.6]);

    this.worldGroup.add(hub);
  }

  triggerCrumble(colliderId) {
    const stone = this.crumblingStones.find((c) => c.id === colliderId);
    if (!stone || stone.state !== 'solid') return;
    stone.state = 'shaking';
    stone.timer = 1.05;
  }

  update(dt, time) {
    // Advance wind-rippling shader uniform for all InstancedMesh meadow grass!
    this.windUniforms.uTime.value = time;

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

    // Fluttering guild banners & flagpole flags
    for (const fl of this.flagMeshes) {
      if (fl.horizontal) {
        fl.mesh.rotation.y = Math.sin(time * 3.1 + fl.phase) * 0.16;
      } else {
        fl.mesh.rotation.x = Math.sin(time * 2.8 + fl.phase) * 0.14;
      }
    }

    // Shimmering cascading cliff waterfall pulse
    for (const wf of this.waterfallMaterials) {
      wf.mat.opacity = wf.baseOpacity + Math.sin(time * 5.2 + wf.phase) * 0.10;
    }
  }
}

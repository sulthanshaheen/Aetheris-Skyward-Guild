import * as THREE from 'three';

/**
 * Physically-Based Sky Environment & Image-Based Lighting (IBL)
 * - Generates a dynamic PMREM environment reflection map matching each sky theme so
 *   brushed gold, knight armor, crystals, mossy stones, and leather reflect real sky light!
 * - Calibrated 3-point sunlight + fitted soft shadow camera + normalBias (zero shadow acne!)
 * - Multi-layered volumetric-style clouds & warm sun rays.
 */
export class SkyEnvironment {
  constructor(scene, textures, renderer = null) {
    this.scene = scene;
    this.textures = textures;
    this.renderer = renderer;
    this.pmremGenerator = renderer ? new THREE.PMREMGenerator(renderer) : null;
    this.envRT = null;

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.clouds = [];
    this.motes = null;
    this.birds = [];
    this.distantIslands = [];
    this.skyHalo = null;
    this.sunLight = null;
    this.hemiLight = null;
    this.rimLight = null;
    this.skyMat = null;

    this._initLights();
    this._initSkyDome();
    this._initClouds();
    this._initDistantArchipelago();
    this._initSkyBirds();
    this._initLightMotes();
  }

  _initLights() {
    // Physically calibrated lighting rig (key 2.6 + hemisphere sky/grass bounce + rim)
    this.hemiLight = new THREE.HemisphereLight(0xbbe0ff, 0x5c8546, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff0cc, 2.55);
    this.sunLight.position.set(35, 65, 28);
    this.sunLight.castShadow = true;
    const shadowRes = window.innerWidth <= 900 ? 1024 : 2048;
    this.sunLight.shadow.mapSize.width = shadowRes;
    this.sunLight.shadow.mapSize.height = shadowRes;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 160;
    const d = 38;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.032; // Prevents shadow acne on normal-mapped terrain!
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Cool atmospheric rim light to separate character silhouettes cleanly
    this.rimLight = new THREE.DirectionalLight(0x88e6ff, 0.72);
    this.rimLight.position.set(-28, 24, -36);
    this.scene.add(this.rimLight);
  }

  /**
   * Builds a lightweight synthetic sky+sun+ground studio scene and bakes it into a PMREM
   * environment reflection map for physically accurate metallic & glossy reflections!
   */
  _rebuildEnvironmentIBL(env) {
    if (!this.pmremGenerator) return;

    const iblScene = new THREE.Scene();
    const domeGeo = new THREE.SphereGeometry(20, 24, 16);
    const domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        topColor: { value: new THREE.Color(env.skyTop || '#1c77d6') },
        midColor: { value: new THREE.Color(env.skyMid || '#68b9f8') },
        horizonColor: { value: new THREE.Color(env.skyHorizon || '#ffe4b5') },
        groundColor: { value: new THREE.Color('#3b5932') },
        sunDir: { value: new THREE.Vector3(0.45, 0.58, 0.42).normalize() }
      },
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 groundColor;
        uniform vec3 sunDir;
        varying vec3 vPos;
        void main() {
          vec3 d = normalize(vPos);
          vec3 col = d.y >= 0.0
            ? mix(mix(horizonColor, midColor, smoothstep(0.0, 0.3, d.y)), topColor, smoothstep(0.25, 0.85, d.y))
            : mix(horizonColor, groundColor, smoothstep(0.0, -0.5, d.y));
          float s = max(dot(d, normalize(sunDir)), 0.0);
          col += vec3(2.4, 2.1, 1.6) * pow(s, 42.0);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    iblScene.add(new THREE.Mesh(domeGeo, domeMat));

    if (this.envRT) this.envRT.dispose();
    this.envRT = this.pmremGenerator.fromScene(iblScene, 0.03);
    this.scene.environment = this.envRT.texture;
    domeGeo.dispose();
    domeMat.dispose();
  }

  _initSkyDome() {
    const skyGeo = new THREE.SphereGeometry(310, 36, 24);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color('#1c77d6') },
        midColor: { value: new THREE.Color('#68b9f8') },
        horizonColor: { value: new THREE.Color('#ffe4b5') },
        sunDir: { value: new THREE.Vector3(0.45, 0.55, -0.68).normalize() },
        starStrength: { value: 0.0 }
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        uniform float starStrength;
        varying vec3 vWorldPos;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, -0.35, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(-0.22, 0.06, h));
          col = mix(col, topColor, smoothstep(0.05, 0.48, h));

          // Soft atmospheric Mie sun scatter + crisp solar disc
          float sunDot = max(dot(dir, normalize(sunDir)), 0.0);
          col += vec3(1.0, 0.91, 0.72) * pow(sunDot, 12.0) * 0.28;
          col += vec3(1.0, 0.96, 0.84) * pow(sunDot, 64.0) * 0.45;
          col += vec3(1.0, 0.99, 0.94) * pow(sunDot, 360.0) * 1.1;

          // Subtle twinkling stars in Twilight Astral skies
          if (starStrength > 0.01 && dir.y > 0.05) {
            float st = hash(floor(dir * 165.0));
            if (st > 0.994) {
              col += vec3(0.85, 0.92, 1.0) * starStrength * smoothstep(0.05, 0.35, dir.y);
            }
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const dome = new THREE.Mesh(skyGeo, this.skyMat);
    this.group.add(dome);
  }

  _initClouds() {
    // Soft sunlit top + cool atmospheric shadow underside clouds
    this.cloudMatTop = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0.0,
      emissive: 0xffe4c4,
      emissiveIntensity: 0.16
    });
    this.cloudMatBase = new THREE.MeshStandardMaterial({
      color: 0xd8e8fa,
      roughness: 0.98,
      metalness: 0.0,
      emissive: 0x8eaad4,
      emissiveIntensity: 0.12
    });

    const puffGeo = new THREE.IcosahedronGeometry(1, 2);

    for (let i = 0; i < 36; i++) {
      const cluster = new THREE.Group();
      const puffs = 5 + Math.floor(Math.random() * 4);
      for (let p = 0; p < puffs; p++) {
        const isBase = p < 2;
        const m = new THREE.Mesh(puffGeo, isBase ? this.cloudMatBase : this.cloudMatTop);
        const r = 3.2 + Math.random() * 4.8;
        m.scale.set(r * 1.45, r * (isBase ? 0.48 : 0.72), r * 1.18);
        m.position.set(
          (Math.random() - 0.5) * 13,
          isBase ? -0.9 : (Math.random() - 0.2) * 2.4,
          (Math.random() - 0.5) * 8
        );
        cluster.add(m);
      }
      const angle = (i / 36) * Math.PI * 2 + Math.random() * 0.2;
      const dist = 36 + Math.random() * 125;
      const y = i < 18 ? -14 - Math.random() * 16 : 15 + Math.random() * 34;
      cluster.position.set(Math.cos(angle) * dist, y, Math.sin(angle) * dist - 30);
      cluster.userData = {
        speed: 0.4 + Math.random() * 0.85,
        baseY: y,
        phase: Math.random() * Math.PI * 2
      };
      this.group.add(cluster);
      this.clouds.push(cluster);
    }
  }

  /**
   * Distant Floating Sky Archipelago + Waterfalls + Ancient Horizon Sky-Ring!
   * Gives every 360-degree view vast Breath of the Wild / Studio Ghibli world depth.
   */
  _initDistantArchipelago() {
    // Atmospheric sky-haze tinted distant materials for painterly depth!
    this.distGrassMat = new THREE.MeshStandardMaterial({ color: 0x6ea878, roughness: 0.94, metalness: 0.0 });
    this.distGrassLightMat = new THREE.MeshStandardMaterial({ color: 0x8cc284, roughness: 0.92, metalness: 0.0 });
    this.distRockMat = new THREE.MeshStandardMaterial({ color: 0x7a8ca3, roughness: 0.96, metalness: 0.0 });
    this.distTowerMat = new THREE.MeshStandardMaterial({ color: 0xe6e0cf, roughness: 0.85, metalness: 0.05 });
    this.distWaterMat = new THREE.MeshBasicMaterial({ color: 0xa8f6ff, transparent: true, opacity: 0.48 });
    this.distGoldMat = new THREE.MeshStandardMaterial({ color: 0xf0c966, roughness: 0.35, metalness: 0.72, emissive: 0x5c3d08, emissiveIntensity: 0.25 });

    const configs = [
      { ang: -2.4, dist: 122, y: 12, s: 1.35, tower: true, waterfall: true },
      { ang: -1.72, dist: 142, y: 20, s: 1.85, tower: true, waterfall: true },
      { ang: -0.95, dist: 128, y: 9, s: 1.3, tower: false, waterfall: true },
      { ang: -0.35, dist: 152, y: 24, s: 2.1, tower: true, waterfall: false },
      { ang: 0.42, dist: 136, y: 14, s: 1.45, tower: true, waterfall: true },
      { ang: 1.18, dist: 126, y: 8, s: 1.25, tower: false, waterfall: false },
      { ang: 1.95, dist: 146, y: 18, s: 1.75, tower: true, waterfall: true },
      { ang: 2.68, dist: 132, y: 11, s: 1.35, tower: false, waterfall: false },
      { ang: -2.95, dist: 158, y: 26, s: 2.0, tower: true, waterfall: false },
      { ang: 0.0, dist: 168, y: 30, s: 2.35, tower: true, waterfall: true }
    ];

    const rockGeo = new THREE.ConeGeometry(8.5, 16, 7);
    const subRockGeo = new THREE.ConeGeometry(4.4, 10, 6);
    const capGeo = new THREE.CylinderGeometry(8.6, 7.2, 1.9, 8);
    const treeTopGeo = new THREE.IcosahedronGeometry(2.2, 1);

    configs.forEach((cfg, idx) => {
      const isle = new THREE.Group();

      // Multi-spired craggy silhouette underside
      const rock = new THREE.Mesh(rockGeo, this.distRockMat);
      rock.rotation.x = Math.PI;
      rock.position.y = -8.5;
      isle.add(rock);

      for (let sr = 0; sr < 3; sr++) {
        const sa = sr * 2.1 + idx * 0.7;
        const sub = new THREE.Mesh(subRockGeo, this.distRockMat);
        sub.rotation.x = Math.PI + 0.08;
        sub.position.set(Math.cos(sa) * 4.4, -5.8 - (sr % 2) * 1.4, Math.sin(sa) * 4.4);
        isle.add(sub);
      }

      const cap = new THREE.Mesh(capGeo, this.distGrassMat);
      cap.position.y = 0.5;
      isle.add(cap);

      // Layered silhouette grove on distant island
      for (let t = 0; t < 4; t++) {
        const ta = t * 1.55 + idx;
        const rDist = 3.2 + (t % 2) * 1.8;
        const crown = new THREE.Mesh(treeTopGeo, t % 2 === 0 ? this.distGrassLightMat : this.distGrassMat);
        crown.position.set(Math.cos(ta) * rDist, 2.3 + (t % 2) * 0.9, Math.sin(ta) * rDist);
        crown.scale.set(1.15, 0.72, 1.15);
        isle.add(crown);
      }

      if (cfg.tower) {
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.55, 9.8, 8), this.distTowerMat);
        spire.position.set(0, 6.2, 0);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 3.8, 8), this.distGoldMat);
        roof.position.set(0, 12.8, 0);
        isle.add(spire, roof);
      }

      if (cfg.waterfall) {
        const wf = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.05, 22, 8, 1, true), this.distWaterMat);
        wf.position.set(4.5, -10.5, 3.5);
        isle.add(wf);
      }

      isle.scale.setScalar(cfg.s);
      isle.position.set(Math.cos(cfg.ang) * cfg.dist, cfg.y, Math.sin(cfg.ang) * cfg.dist - 22);
      isle.userData = { baseY: cfg.y, phase: idx * 0.9 };
      this.group.add(isle);
      this.distantIslands.push(isle);
    });

    // Majestic rotating ancient golden Sky-Ring halo high above the distant horizon!
    const haloGrp = new THREE.Group();
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(28, 0.65, 10, 48), this.distGoldMat);
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(22.5, 0.35, 8, 42), this.distTowerMat);
    innerRing.rotation.x = 0.25;
    haloGrp.add(outerRing, innerRing);
    haloGrp.position.set(0, 46, -135);
    haloGrp.rotation.x = 0.42;
    this.group.add(haloGrp);
    this.skyHalo = haloGrp;
  }

  /**
   * Graceful Stylized Sky Birds gliding in warm sunlit thermals above the islands!
   */
  _initSkyBirds() {
    const birdMat = new THREE.MeshStandardMaterial({
      color: 0xfffaf0,
      emissive: 0xffe8b8,
      emissiveIntensity: 0.28,
      roughness: 0.6,
      side: THREE.DoubleSide
    });
    const wingGeo = new THREE.PlaneGeometry(0.62, 0.24);
    wingGeo.translate(0.31, 0, 0);

    for (let i = 0; i < 9; i++) {
      const bird = new THREE.Group();
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.45, 5), birdMat);
      body.rotation.x = Math.PI / 2;
      const wingL = new THREE.Mesh(wingGeo, birdMat);
      const wingR = new THREE.Mesh(wingGeo, birdMat);
      wingR.scale.x = -1;
      bird.add(body, wingL, wingR);

      const radius = 16 + (i % 4) * 9;
      const height = 11 + (i % 3) * 4.5;
      const speed = 0.22 + (i % 3) * 0.07;
      bird.userData = {
        wingL,
        wingR,
        radius,
        height,
        speed: i % 2 === 0 ? speed : -speed,
        angle: (i / 9) * Math.PI * 2,
        flapPhase: i * 1.4,
        centerZ: -8 - (i % 3) * 14
      };
      this.group.add(bird);
      this.birds.push(bird);
    }
  }

  _initLightMotes() {
    const count = 240;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 95;
      positions[i * 3 + 1] = -2 + Math.random() * 36;
      positions[i * 3 + 2] = 18 - Math.random() * 118;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.72,
      map: this.textures.glow,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xfff3c4
    });

    this.motes = new THREE.Points(geo, mat);
    this.group.add(this.motes);
  }

  applyTheme(env) {
    if (!env) return;
    this.skyMat.uniforms.topColor.value.set(env.skyTop || '#1c77d6');
    this.skyMat.uniforms.midColor.value.set(env.skyMid || '#68b9f8');
    this.skyMat.uniforms.horizonColor.value.set(env.skyHorizon || '#ffe4b5');
    this.skyMat.uniforms.starStrength.value = env.theme === 'twilight_astral' ? 0.95 : 0.0;

    const fogColor = new THREE.Color(env.fogColor || '#cce6ff');
    this.scene.fog = new THREE.FogExp2(fogColor, env.theme === 'twilight_astral' ? 0.0058 : 0.0046);
    this.sunLight.color.set(env.sunColor || '#fff0cc');
    this.hemiLight.color.set(env.ambientColor || '#9eceff');
    if (this.cloudMatTop && this.cloudMatBase) {
      if (env.theme === 'sunset_citadel' || env.theme === 'crimson_dusk') {
        this.cloudMatTop.color.set('#ffe4c8');
        this.cloudMatBase.color.set('#b88ba8');
      } else if (env.theme === 'twilight_astral') {
        this.cloudMatTop.color.set('#a8b8f0');
        this.cloudMatBase.color.set('#46427a');
      } else {
        this.cloudMatTop.color.set('#ffffff');
        this.cloudMatBase.color.set('#d2e4fa');
      }
    }
    if (this.motes) {
      this.motes.material.color.set(env.theme === 'twilight_astral' ? '#8bf4ff' : '#fff3c4');
    }

    this._rebuildEnvironmentIBL(env);
  }

  update(dt, time, focusPos) {
    if (focusPos && this.sunLight) {
      this.sunLight.position.set(focusPos.x + 30, focusPos.y + 48, focusPos.z + 24);
      this.sunLight.target.position.copy(focusPos);
      this.sunLight.target.updateMatrixWorld();
    }

    for (const c of this.clouds) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 140) c.position.x = -140;
      c.position.y = c.userData.baseY + Math.sin(time * 0.35 + c.userData.phase) * 0.7;
    }

    if (this.motes) {
      const posAttr = this.motes.geometry.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) + dt * 0.42;
        if (y > 34) y = -2;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
    }

    // Subtle floating bob on distant sky archipelago & slow celestial sky-halo spin
    for (const di of this.distantIslands) {
      di.position.y = di.userData.baseY + Math.sin(time * 0.28 + di.userData.phase) * 0.85;
    }
    if (this.skyHalo) {
      this.skyHalo.rotation.z = time * 0.04;
      this.skyHalo.children[1].rotation.y = time * 0.08;
    }

    // Animate gliding & wing-flapping sky birds!
    for (const b of this.birds) {
      const u = b.userData;
      u.angle += u.speed * dt;
      const nx = Math.cos(u.angle) * u.radius;
      const nz = u.centerZ + Math.sin(u.angle) * u.radius;
      const ny = u.height + Math.sin(time * 0.9 + u.flapPhase) * 0.8;
      b.position.set(nx, ny, nz);
      const dir = u.speed >= 0 ? 1 : -1;
      b.rotation.y = -u.angle + (dir > 0 ? 0 : Math.PI);
      const flap = Math.sin(time * 6.5 + u.flapPhase) * 0.55;
      u.wingL.rotation.z = flap;
      u.wingR.rotation.z = -flap;
    }
  }
}

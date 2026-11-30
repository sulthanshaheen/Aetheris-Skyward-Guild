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
    this.sunLight = null;
    this.hemiLight = null;
    this.rimLight = null;
    this.skyMat = null;

    this._initLights();
    this._initSkyDome();
    this._initClouds();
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
  }
}

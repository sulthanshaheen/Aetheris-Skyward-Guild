import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('/vendor/three/examples/jsm/libs/draco/gltf/');

const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

let manifestCache = null;
let manifestPromise = null;
const templateCache = new Map(); // url -> Promise<gltf>

export async function fetchModelsManifest(forceRefresh = false) {
  if (!forceRefresh && manifestCache) return manifestCache;
  if (!forceRefresh && manifestPromise) return manifestPromise;

  manifestPromise = fetch('/api/models/manifest')
    .then((r) => (r.ok ? r.json() : { models: {}, concepts: {} }))
    .then((data) => {
      manifestCache = data || { models: {}, concepts: {} };
      return manifestCache;
    })
    .catch(() => {
      manifestCache = { models: {}, concepts: {} };
      return manifestCache;
    })
    .finally(() => {
      manifestPromise = null;
    });

  return manifestPromise;
}

export function loadGltfTemplate(url) {
  if (templateCache.has(url)) return templateCache.get(url);
  const p = new Promise((resolve, reject) => {
    gltfLoader.load(
      url,
      (gltf) => resolve(gltf),
      undefined,
      (err) => {
        templateCache.delete(url);
        reject(err);
      }
    );
  });
  templateCache.set(url, p);
  return p;
}

export function parseGltfArrayBuffer(arrayBuffer) {
  return new Promise((resolve, reject) => {
    gltfLoader.parse(arrayBuffer, '', resolve, reject);
  });
}

function applyBotwRimBoost(material) {
  if (!material || material.userData._botwRimApplied) return;
  material.userData._botwRimApplied = true;
  if (typeof material.roughness === 'number') {
    material.roughness = Math.max(0.35, material.roughness);
  }
  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    if (shader.fragmentShader.includes('#include <opaque_fragment>') && shader.fragmentShader.includes('vViewPosition')) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 glbRimV = normalize( vViewPosition );
        float glbRimDot = clamp( dot( normal, glbRimV ), 0.0, 1.0 );
        float glbRim = pow( 1.0 - glbRimDot, 2.8 ) * smoothstep( -0.2, 0.75, normal.y );
        outgoingLight += vec3( 1.0, 0.95, 0.84 ) * glbRim * 0.22;
        #include <opaque_fragment>
        `
      );
    }
  };
  material.needsUpdate = true;
}

/**
 * Matches standard Mixamo / Tripo / Meshy / Blender / VRoid animation clip names
 * to Aetheris anim states (idle, run, jump, fall, emote_wave, emote_cheer, emote_dance, emote_salute).
 */
function buildClipMap(animations = []) {
  const map = {};
  const list = Array.isArray(animations) ? animations : [];

  const findClip = (patterns) => {
    for (const pat of patterns) {
      const found = list.find((c) => pat.test(c.name || ''));
      if (found) return found;
    }
    return null;
  };

  map.idle = findClip([/idle/i, /stand/i, /breath/i, /wait/i]);
  map.run = findClip([/run/i, /sprint/i, /jog/i, /walk/i, /locomotion/i]);
  map.jump = findClip([/jump/i, /leap/i, /hop/i]);
  map.fall = findClip([/fall/i, /air/i, /glide/i]) || map.jump;
  map.emote_wave = findClip([/wave/i, /greet/i, /hello/i]) || map.idle;
  map.emote_cheer = findClip([/cheer/i, /victory/i, /happy/i, /celebrat/i]) || map.idle;
  map.emote_dance = findClip([/dance/i, /groove/i]) || map.idle;
  map.emote_salute = findClip([/salute/i, /bow/i]) || map.idle;

  // Fallback if there's only 1 generic clip (e.g. "Armature|mixamo.com|Layer0")
  if (!map.idle && list.length > 0) {
    map.idle = list[0];
  }
  return map;
}

/**
 * Wraps a cloned GLTF character scene into a normalized, grounded, animated controller
 * with SkeletonUtils.clone() safety & smooth AnimationMixer cross-fading!
 */
export function instantiateGlbCharacter(gltf, config = {}) {
  const targetHeight = typeof config.targetHeight === 'number' ? config.targetHeight : 1.82;
  const yaw = typeof config.yaw === 'number' ? config.yaw : 0;
  const celBoost = !!config.celBoost;

  const wrapper = new THREE.Group();
  const model = SkeletonUtils.clone(gltf.scene);

  // Enable shadows & optional BotW rim lighting boost across every mesh
  model.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.frustumCulled = false; // Prevent SkinnedMesh bounding-box pop-out during run/jump!
      if (celBoost) {
        if (Array.isArray(obj.material)) {
          obj.material = obj.material.map((m) => {
            const c = m.clone();
            applyBotwRimBoost(c);
            return c;
          });
        } else if (obj.material) {
          obj.material = obj.material.clone();
          applyBotwRimBoost(obj.material);
        }
      }
    }
  });

  // Auto-normalize height & ground feet cleanly at y = 0
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const rawHeight = size.y > 0.01 ? size.y : 1.82;
  const scale = targetHeight / rawHeight;
  model.scale.setScalar(scale);

  model.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(model);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);

  model.position.x -= scaledCenter.x;
  model.position.z -= scaledCenter.z;
  model.position.y -= scaledBox.min.y;

  const pivot = new THREE.Group();
  pivot.rotation.y = yaw;
  pivot.add(model);
  wrapper.add(pivot);

  const animations = gltf.animations || [];
  const clipMap = buildClipMap(animations);
  const mixer = animations.length > 0 ? new THREE.AnimationMixer(model) : null;
  const actions = {};
  if (mixer) {
    for (const [key, clip] of Object.entries(clipMap)) {
      if (clip) {
        actions[key] = mixer.clipAction(clip);
      }
    }
  }

  let currentKey = null;
  let animTime = 0;

  const playState = (stateKey) => {
    if (!mixer) return;
    const nextKey = actions[stateKey] ? stateKey : (actions.idle ? 'idle' : null);
    if (!nextKey || nextKey === currentKey) return;
    const nextAction = actions[nextKey];
    const prevAction = currentKey ? actions[currentKey] : null;

    nextAction.reset();
    nextAction.setEffectiveTimeScale(1);
    nextAction.setEffectiveWeight(1);
    nextAction.play();
    if (prevAction && prevAction !== nextAction) {
      prevAction.crossFadeTo(nextAction, 0.18, true);
    }
    currentKey = nextKey;
  };

  if (mixer && actions.idle) {
    playState('idle');
  }

  return {
    root: wrapper,
    pivot,
    model,
    mixer,
    clipNames: animations.map((c) => c.name || 'Unnamed'),
    hasClips: animations.length > 0,
    setConfig(nextCfg = {}) {
      if (typeof nextCfg.yaw === 'number') {
        pivot.rotation.y = nextCfg.yaw;
      }
      if (typeof nextCfg.targetHeight === 'number' && nextCfg.targetHeight > 0.5) {
        const ratio = nextCfg.targetHeight / targetHeight;
        pivot.scale.setScalar(ratio);
      }
    },
    update(dt, animState = 'idle', horizontalSpeed = 0) {
      animTime += dt;
      if (mixer) {
        playState(animState);
        if (currentKey === 'run' && actions.run) {
          actions.run.timeScale = Math.max(0.75, Math.min(1.65, horizontalSpeed / 7.5));
        }
        mixer.update(dt);
      } else {
        // Clean expressive procedural motion fallback for static/un-animated .glb models!
        const lerp = (cur, tgt, r) => cur + (tgt - cur) * Math.min(1, r * dt);
        let targetY = 0;
        let targetPitch = 0;
        let targetRoll = 0;
        let targetYawOffset = 0;

        if (animState === 'run') {
          const freq = 10 + horizontalSpeed * 0.4;
          targetY = Math.abs(Math.sin(animTime * freq)) * 0.095;
          targetPitch = 0.14;
          targetRoll = Math.sin(animTime * freq) * 0.055;
        } else if (animState === 'jump') {
          targetY = 0.08;
          targetPitch = 0.10;
        } else if (animState === 'fall') {
          targetPitch = -0.08;
        } else if (animState === 'emote_cheer') {
          targetY = Math.abs(Math.sin(animTime * 7.5)) * 0.22;
        } else if (animState === 'emote_dance') {
          targetY = Math.abs(Math.sin(animTime * 12)) * 0.08;
          targetYawOffset = Math.sin(animTime * 6) * 0.35;
          targetRoll = Math.sin(animTime * 6) * 0.12;
        } else {
          // Gentle alive breathing
          targetY = Math.sin(animTime * 2.2) * 0.012;
        }

        wrapper.position.y = lerp(wrapper.position.y, targetY, 14);
        wrapper.rotation.x = lerp(wrapper.rotation.x, targetPitch, 12);
        wrapper.rotation.z = lerp(wrapper.rotation.z, targetRoll, 12);
        wrapper.rotation.y = lerp(wrapper.rotation.y, targetYawOffset, 12);
      }
    }
  };
}

/**
 * Loads the configured .glb model for an avatarId if one exists in /api/models/manifest.
 */
export async function tryLoadAvatarGlb(avatarId) {
  if (!avatarId) return null;
  const manifest = await fetchModelsManifest();
  const entry = manifest && manifest.models && manifest.models[avatarId];
  if (!entry || !entry.url) return null;

  try {
    const gltf = await loadGltfTemplate(entry.url);
    return instantiateGlbCharacter(gltf, entry);
  } catch (err) {
    console.warn(`[GLB] Failed loading ${entry.url}:`, err);
    return null;
  }
}

import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { loadGltfTemplate, tryLoadAvatarGlb } from './glbCharacterLoader.js';

export const DEFAULT_CUSTOM_AVATAR = {
  id: 'custom_hero',
  name: 'Petualang',
  role: 'Skyward Hero',
  gender: 'male',              // 'male' | 'female'
  bodyType: 'standard',        // 'slim' | 'standard' | 'chubby'
  hairStyle: 'male_kael',      // gender-specific hair IDs!
  facialHair: 'none',          // 'none' | 'mustache' | 'goatee' | 'full_beard'
  outfitStyle: 'champion',     // 'champion' | 'paladin' | 'mage' | 'sheikah' | 'ranger'
  bottomStyle: 'long_pants',   // 'long_pants' | 'shorts' | 'pleated_skirt' | 'long_skirt' | 'armored_greaves'
  capeStyle: 'none',           // 'none' | 'scarf' | 'long'
  backGear: 'hero_arsenal',    // 'hero_arsenal' | 'master_sword' | 'wind_bow' | 'paladin_sword' | 'astral_staff' | 'twin_blades' | 'ranger_pack' | 'none'
  colors: {
    tunic: '#1c85d0',
    tunicTrim: '#f2e8c9',
    shirt: '#efe7d2',
    cape: '#1969a8',
    capeTrim: '#f2c95c',
    pants: '#5c3c24',
    boots: '#5e3c24',
    gloves: '#4a3120',
    hair: '#c9973e',
    skin: '#f3caa7',
    eyeIris: '#1ea0e6'
  }
};

export const CUSTOMIZATION_CATALOG = {
  genders: [
    { id: 'male', label: 'Pria', icon: '♂️' },
    { id: 'female', label: 'Wanita', icon: '♀️' }
  ],
  bodyTypes: [
    { id: 'slim', label: 'Kurus', desc: 'Ramping & lincah' },
    { id: 'standard', label: 'Sedang', desc: 'Proporsi ideal' },
    { id: 'chubby', label: 'Gemuk', desc: 'Berisi & kokoh' }
  ],
  skinTones: [
    { id: 'porcelain', label: 'Cerah', hex: '#fae0cb' },
    { id: 'warm_fair', label: 'Putih Hangat', hex: '#f3caa7' },
    { id: 'honey', label: 'Kuning Langsat', hex: '#e2b289' },
    { id: 'tan', label: 'Sawo Matang', hex: '#c88e62' },
    { id: 'bronze', label: 'Perunggu', hex: '#9e6843' },
    { id: 'deep', label: 'Cokelat Tua', hex: '#6f462c' }
  ],
  eyeColors: [
    { id: 'cerulean', label: 'Biru Langit', hex: '#1ea0e6' },
    { id: 'emerald', label: 'Zamrud', hex: '#24b37e' },
    { id: 'amber', label: 'Emas Amber', hex: '#d98a1c' },
    { id: 'astral', label: 'Ungu Astral', hex: '#7c5cff' },
    { id: 'cyan', label: 'Cyan Aether', hex: '#2ef0ce' },
    { id: 'crimson', label: 'Rubi Merah', hex: '#d93848' },
    { id: 'obsidian', label: 'Cokelat Gelap', hex: '#4a3022' }
  ],
  maleHairStyles: [
    { id: 'male_kael', label: 'Petualang Klasik', desc: 'Rambut rapi & bersih' },
    { id: 'male_beach', label: 'Gaya Angin', desc: 'Berombak santai + anting emas' },
    { id: 'male_short', label: 'Pendek Rapi', desc: 'Potongan ksatria rapi' },
    { id: 'male_spiky', label: 'Spiky Hero', desc: 'Gaya runcing penuh energi' },
    { id: 'male_parted', label: 'Belah Tengah', desc: 'Potongan klasik petualang' }
  ],
  femaleHairStyles: [
    { id: 'female_long', label: 'Panjang Terurai', desc: 'Rambut panjang halus feminim' },
    { id: 'female_wavy', label: 'Anggun Berombak', desc: 'Gaya formal elegan' },
    { id: 'female_ponytail', label: 'Kuncir Lincah', desc: 'Rambut terikat rapi & detail' },
    { id: 'female_bob', label: 'Panjang Putri', desc: 'Rambut panjang tergerai indah' },
    { id: 'female_punk', label: 'Gaya Punk', desc: 'Rambut stylish penuh karakter' }
  ],
  hairStyles: [
    { id: 'male_kael', label: 'Petualang Klasik' },
    { id: 'male_beach', label: 'Gaya Angin' },
    { id: 'male_short', label: 'Pendek Rapi' },
    { id: 'male_spiky', label: 'Spiky Hero' },
    { id: 'male_parted', label: 'Belah Tengah' },
    { id: 'female_long', label: 'Panjang Terurai' },
    { id: 'female_wavy', label: 'Anggun Berombak' },
    { id: 'female_ponytail', label: 'Kuncir Lincah' },
    { id: 'female_bob', label: 'Panjang Putri' },
    { id: 'female_punk', label: 'Gaya Punk' }
  ],
  hairColors: [
    { id: 'blonde', label: 'Pirang Emas', hex: '#c9973e' },
    { id: 'chestnut', label: 'Kastanye', hex: '#6e3f23' },
    { id: 'obsidian', label: 'Hitam Arang', hex: '#222633' },
    { id: 'silver', label: 'Perak Bulan', hex: '#d4e2f7' },
    { id: 'copper', label: 'Merah Tembaga', hex: '#b84b2c' },
    { id: 'midnight', label: 'Biru Malam', hex: '#253b6e' },
    { id: 'forest', label: 'Hijau Rimba', hex: '#26694a' }
  ],
  facialHairs: [
    { id: 'none', label: 'Bersih', desc: 'Tanpa kumis & janggut' },
    { id: 'mustache', label: 'Kumis', desc: 'Kumis klasik rapi' },
    { id: 'goatee', label: 'Kumis & Dagu', desc: 'Gaya petualang tajam' },
    { id: 'full_beard', label: 'Janggut Penuh', desc: 'Janggut gagah bijaksana' }
  ],
  outfitStyles: [
    { id: 'champion', label: 'Tunik Petualang', desc: 'Tunik pahlawan klasik' },
    { id: 'paladin', label: 'Zirah Ksatria', desc: 'Baju zirah & pelat logam' },
    { id: 'mage', label: 'Jubah Penyihir', desc: 'Jubah elegan & emas' },
    { id: 'sheikah', label: 'Zirah Taktis', desc: 'Rompi tempur stealth' },
    { id: 'ranger', label: 'Jaket Penjelajah', desc: 'Jaket kulit petualang' }
  ],
  femaleBottomStyles: [
    { id: 'pleated_skirt', label: 'Rok Anggun', desc: 'Rok pendek feminim & sepatu' },
    { id: 'long_skirt', label: 'Rok Fantasi', desc: 'Rok penyihir lis emas & bot' },
    { id: 'shorts', label: 'Celana Pendek', desc: 'Celana pendek petualang & bot' },
    { id: 'long_pants', label: 'Celana Panjang', desc: 'Celana panjang santai' },
    { id: 'armored_greaves', label: 'Zirah Prajurit', desc: 'Celana pelindung & bot tempur' }
  ],
  maleBottomStyles: [
    { id: 'long_pants', label: 'Celana Petualang', desc: 'Celana panjang & bot kulit' },
    { id: 'shorts', label: 'Celana Pendek', desc: 'Celana pendek santai' },
    { id: 'pleated_skirt', label: 'Celana Lincah', desc: 'Celana pendek & sneakers' },
    { id: 'long_skirt', label: 'Celana Formal', desc: 'Celana panjang rapi & pantofel' },
    { id: 'armored_greaves', label: 'Zirah Ksatria', desc: 'Pelindung kaki baja & bot besi' }
  ],
  bottomStyles: [
    { id: 'long_pants', label: 'Celana Panjang', desc: 'Celana panjang penuh' },
    { id: 'shorts', label: 'Celana Pendek', desc: 'Celana pendek lincah' },
    { id: 'pleated_skirt', label: 'Rok Anggun', desc: 'Rok pendek / celana santai' },
    { id: 'long_skirt', label: 'Rok Fantasi', desc: 'Rok berlapis / formal' },
    { id: 'armored_greaves', label: 'Zirah Ksatria', desc: 'Pelindung kaki baja' }
  ],
  tunicColors: [
    { id: 'champion_blue', label: 'Biru Champion', tunic: '#1c85d0', trim: '#f2e8c9', cape: '#1969a8', pants: '#5c3c24' },
    { id: 'hyrule_green', label: 'Hijau Hyrule', tunic: '#1f8a5b', trim: '#f4d36a', cape: '#186b49', pants: '#4d3a26' },
    { id: 'royal_white', label: 'Putih Royal', tunic: '#e6edf7', trim: '#f0bc3c', cape: '#1b5ec2', pants: '#28344f' },
    { id: 'astral_purple', label: 'Ungu Astral', tunic: '#4a2c7a', trim: '#ffd86b', cape: '#6434b0', pants: '#261b42' },
    { id: 'shadow_navy', label: 'Hitam Sheikah', tunic: '#232c45', trim: '#34f0c8', cape: '#177d78', pants: '#1a2033' },
    { id: 'ember_red', label: 'Merah Bara', tunic: '#a62e3c', trim: '#f5be4e', cape: '#d96e2b', pants: '#3a2a33' },
    { id: 'sun_gold', label: 'Emas Matahari', tunic: '#c98824', trim: '#fff1c2', cape: '#9c2d38', pants: '#3b322c' }
  ],
  capeStyles: [
    { id: 'none', label: 'Tanpa Jubah' },
    { id: 'scarf', label: 'Syal Berkibar' },
    { id: 'long', label: 'Jubah Panjang' }
  ],
  backGears: [
    { id: 'hero_arsenal', label: 'Arsenal Lengkap', desc: 'Busur + Pedang + Perisai' },
    { id: 'master_sword', label: 'Pedang & Perisai', desc: 'Master Blade + Hylian Shield' },
    { id: 'wind_bow', label: 'Ancient Bow', desc: 'Busur Kuno Aether' },
    { id: 'paladin_sword', label: 'Royal Claymore', desc: 'Pedang Besar Ksatria' },
    { id: 'astral_staff', label: 'Tongkat Aether', desc: 'Tongkat Kristal Melayang' },
    { id: 'twin_blades', label: 'Bilah Kembar', desc: '2 Katana Sheikah Silang' },
    { id: 'ranger_pack', label: 'Busur & Ransel', desc: 'Ancient Bow + Ransel' },
    { id: 'none', label: 'Tanpa Senjata', desc: 'Punggung kosong' }
  ]
};

let SHARED_CHAR_TEXTURES = null;
let ACTIVE_CAMERA = null;
let SHARED_STORYBOOK_RAMP = null;

/**
 * Messenger.abeto.co-inspired Soft Storybook Cel-Shading Ramp!
 * Smooth soft-edged bands (warm plush vinyl/clay/Ghibli look, zero harsh black shadows).
 */
function getStorybookRamp() {
  if (SHARED_STORYBOOK_RAMP) return SHARED_STORYBOOK_RAMP;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 1;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0.00, '#9696a4');
  g.addColorStop(0.32, '#9c9ca8');
  g.addColorStop(0.42, '#cfd0d6');
  g.addColorStop(0.72, '#d8d8de');
  g.addColorStop(0.82, '#ffffff');
  g.addColorStop(1.00, '#ffffff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 1);

  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  SHARED_STORYBOOK_RAMP = tex;
  return tex;
}

/**
 * Creates a Messenger.abeto.co / BotW soft storybook cel-shaded material with warm sunlit rim!
 */
function makeStorybookToonMat(hex, extra = {}) {
  const rim = extra.rimStrength !== undefined ? extra.rimStrength : 0.24;
  const clean = Object.assign({}, extra);
  delete clean.rimStrength;
  const opts = Object.assign(
    {
      color: new THREE.Color(hex),
      gradientMap: getStorybookRamp()
    },
    clean
  );
  const mat = new THREE.MeshToonMaterial(opts);
  if (rim > 0) {
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 abetoV = normalize( vViewPosition );
        float abetoRim = pow( 1.0 - clamp( dot( normal, abetoV ), 0.0, 1.0 ), 2.8 ) * smoothstep( -0.2, 0.78, normal.y );
        outgoingLight += vec3( 1.0, 0.95, 0.84 ) * abetoRim * ${rim.toFixed(3)};
        #include <opaque_fragment>
        `
      );
    };
    mat.customProgramCacheKey = () => 'abeto-storybook-toon-' + rim.toFixed(2);
  }
  return mat;
}

function makeMetalMat(hex, roughness = 0.26, metalness = 0.82) {
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness, metalness });
}

// Strict top-down parent-before-child UAL Rigify -> Quaternius Adventurer bone mapping!
const UAL_BODY_MAP = [
  ['defhips', 'hips'],
  ['defspine001', 'abdomen'],
  ['defspine002', 'torso'],
  ['defspine003', 'chest'],
  ['defneck', 'neck'],
  ['defhead', 'head'],
  ['defshoulderl', 'shoulderl'],
  ['defupperarml', 'upperarml'],
  ['defforearml', 'lowerarml'],
  ['defhandl', 'handl'],
  ['defshoulderr', 'shoulderr'],
  ['defupperarmr', 'upperarmr'],
  ['defforearmr', 'lowerarmr'],
  ['defhandr', 'handr'],
  ['defthighl', 'upperlegl'],
  ['defshinl', 'lowerlegl'],
  ['deffootl', 'footl'],
  ['defthighr', 'upperlegr'],
  ['defshinr', 'lowerlegr'],
  ['deffootr', 'footr']
];

function buildFullBonePairs(dstBones) {
  const pairs = UAL_BODY_MAP.slice();
  // Auto-detect finger numbering (female uses 1/2/3, male uses 2/3/4) so ALL 16 fingers curl naturally!
  const hasIdx1 = dstBones.has('index1l');
  const fingerOffset = hasIdx1 ? 0 : 1;
  const fingers = ['index', 'middle', 'ring', 'pinky'];
  for (const side of ['l', 'r']) {
    for (const f of fingers) {
      for (let seg = 1; seg <= 3; seg++) {
        pairs.push([`deff${f}0${seg}${side}`, `${f}${seg + fingerOffset}${side}`]);
      }
    }
    if (dstBones.has(`thumb1${side}`)) {
      pairs.push([`defthumb01${side}`, `thumb1${side}`]);
      pairs.push([`defthumb02${side}`, `thumb2${side}`]);
      pairs.push([`defthumb03${side}`, `thumb3${side}`]);
    } else {
      pairs.push([`defthumb01${side}`, `thumb2${side}`]);
      pairs.push([`defthumb02${side}`, `thumb3${side}`]);
    }
  }
  return pairs;
}

const _qSrcModel = new THREE.Quaternion();
const _qDstModel = new THREE.Quaternion();
const _qParentModel = new THREE.Quaternion();
const _qFemMod = new THREE.Quaternion();
const _eFemMod = new THREE.Euler(0, 0, 0, 'YXZ');
const _vSrcHips = new THREE.Vector3();

function canonBoneName(name) {
  return String(name || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
}

function collectNodesByCanonName(root) {
  const map = new Map();
  root.traverse((obj) => {
    if (obj.name) {
      const key = canonBoneName(obj.name);
      if (!map.has(key)) map.set(key, obj);
    }
  });
  return map;
}

function collectBonesByCanonName(root) {
  const map = new Map();
  root.traverse((obj) => {
    if (obj.isBone || obj.type === 'Bone') {
      const key = canonBoneName(obj.name);
      if (!map.has(key)) map.set(key, obj);
    }
  });
  return map;
}

/**
 * Pure quaternion chain relative to `ancestor` — 100% immune to world root yaw,
 * banking lean, non-uniform bodyType scale, and Armature 100x scale!
 */
function getQuatRelativeTo(obj, ancestor, out = new THREE.Quaternion()) {
  out.identity();
  let cur = obj;
  while (cur && cur !== ancestor) {
    out.premultiply(cur.quaternion);
    cur = cur.parent;
  }
  return out.normalize();
}

/**
 * AAA Universal Animation Library (Quaternius CC0 Rigify) Skeletal Retargeter!
 * Drives ALL body + limb + 16 finger bones of adventurer_male.glb & adventurer_female.glb
 * from 14 real Blender/mocap-grade animations in /models/ual_anims.glb:
 * Idle_Loop, Walk_Loop, Jog_Fwd_Loop, Sprint_Loop, Jump_Start, Jump_Loop,
 * Dance_Loop, Idle_Talking_Loop, Interact, Roll, Spell_Simple_Shoot!
 */
class SkeletalRetargetDriver {
  constructor(dstModel, modelAnchor, ualGltf, isFemale = false) {
    this.dstModel = dstModel;
    this.modelAnchor = modelAnchor;
    this.isFemale = !!isFemale;
    this.poseClock = 0;
    this.dstBones = collectBonesByCanonName(dstModel);

    // Clone lightweight UAL skeleton hierarchy (starts in exact T-pose!)
    this.srcRoot = ualGltf.scene.clone(true);
    this.srcRoot.position.set(0, 0, 0);
    this.srcRoot.quaternion.identity();
    this.srcRoot.scale.set(1, 1, 1);
    this.srcNodes = collectNodesByCanonName(this.srcRoot);

    // Calibrate exact T-pose bind offsets BEFORE any animation plays!
    // Both ual_anims.glb and adventurer_male/female.glb start in exact matching T-pose facing +Z!
    const pairs = buildFullBonePairs(this.dstBones);
    this.mappings = [];
    for (const [srcKey, dstKey] of pairs) {
      const srcNode = this.srcNodes.get(srcKey);
      const dstBone = this.dstBones.get(dstKey);
      if (!srcNode || !dstBone || !dstBone.parent) continue;

      const qSrcBind = getQuatRelativeTo(srcNode, this.srcRoot, new THREE.Quaternion());
      const qDstBind = getQuatRelativeTo(dstBone, this.dstModel, new THREE.Quaternion());
      const qOffset = qSrcBind.clone().invert().multiply(qDstBind).normalize();
      this.mappings.push({ dstKey, srcNode, dstBone, qOffset });
    }

    // Single unified AnimationMixer with buttery native cross-fades across all states!
    this.mixer = new THREE.AnimationMixer(this.srcRoot);
    this.actions = {};
    this._bindActions(this.mixer, ualGltf.animations || [], this.actions, {
      idle: [/^Idle_Loop$/i, /Idle_Loop/i],
      walk: [/^Walk_Loop$/i, /Walk/i],
      jog: [/^Jog_Fwd_Loop$/i, /Jog/i],
      sprint: [/^Sprint_Loop$/i, /Jog_Fwd_Loop/i],
      jump: [/^Jump_Start$/i, /Jump_Loop/i],
      fall: [/^Jump_Loop$/i, /Jump_Start/i],
      wave: [/^Idle_Talking_Loop$/i, /Interact/i],
      cheer: [/^Spell_Simple_Shoot$/i, /Dance_Loop/i],
      dance: [/^Dance_Loop$/i, /Roll/i],
      salute: [/^Interact$/i, /Idle_Talking_Loop/i],
      attack: [/^Sword_Attack$/i, /Interact/i],
      cast: [/^Spell_Simple_Shoot$/i, /Sword_Attack/i]
    });

    this.currentKey = null;

    // Sample Idle_Loop baseline hip height cleanly in meters
    this._play('idle', 0);
    this.mixer.update(0.01);
    this.srcRoot.updateMatrixWorld(true);
    this.srcHips = this.srcNodes.get('defhips');
    this.restHipsY = this.srcHips ? this.srcHips.getWorldPosition(new THREE.Vector3()).y : 0;

    // Apply initial Idle pose immediately so there is never a single T-pose frame!
    this.update(0.001, 'idle', 0);
  }

  _bindActions(mixer, clips, outMap, patternsMap) {
    for (const [key, patterns] of Object.entries(patternsMap)) {
      for (const pat of patterns) {
        const found = clips.find((c) => pat.test(c.name || ''));
        if (found) {
          outMap[key] = mixer.clipAction(found);
          break;
        }
      }
    }
  }

  _play(key, fadeSecs = 0.22) {
    const next = this.actions[key] || this.actions.idle;
    if (!next || this.currentKey === key) return;
    const prev = this.currentKey ? this.actions[this.currentKey] : null;
    next.reset();
    next.setEffectiveWeight(1);
    next.play();
    if (prev && prev !== next && fadeSecs > 0) {
      prev.crossFadeTo(next, fadeSecs, true);
    }
    this.currentKey = key;
  }

  update(dt, animState = 'idle', horizontalSpeed = 0) {
    let isAirborne = false;

    if (animState === 'run') {
      if (horizontalSpeed > 0.35 && horizontalSpeed < 4.0 && this.actions.walk) {
        this._play('walk', 0.24);
        this.actions.walk.timeScale = THREE.MathUtils.clamp(horizontalSpeed / 2.6, 0.78, 1.35);
      } else if (horizontalSpeed < 7.8 && this.actions.jog) {
        this._play('jog', 0.20);
        this.actions.jog.timeScale = THREE.MathUtils.clamp(horizontalSpeed / 5.8, 0.85, 1.32);
      } else {
        this._play('sprint', 0.18);
        if (this.actions.sprint) {
          this.actions.sprint.timeScale = THREE.MathUtils.clamp(horizontalSpeed / 9.2, 0.90, 1.38);
        }
      }
    } else if (animState === 'jump') {
      isAirborne = true;
      this._play('jump', 0.10);
      if (this.actions.jump) this.actions.jump.timeScale = 1.25;
    } else if (animState === 'fall') {
      isAirborne = true;
      this._play('fall', 0.16);
    } else if (animState === 'emote_wave') {
      this._play('wave', 0.22);
    } else if (animState === 'emote_cheer') {
      this._play('cheer', 0.18);
    } else if (animState === 'emote_dance') {
      this._play('dance', 0.20);
    } else if (animState === 'emote_salute') {
      this._play('salute', 0.20);
    } else if (animState === 'attack') {
      this._play('attack', 0.08);
      if (this.actions.attack) this.actions.attack.timeScale = 1.65;
    } else if (animState === 'cast') {
      this._play('cast', 0.08);
      if (this.actions.cast) this.actions.cast.timeScale = 1.55;
    } else {
      this._play('idle', 0.28);
    }

    this.poseClock += dt;
    this.mixer.update(dt);

    // Graceful Feminine Contrapposto & Posture Layer (clearly distinguishes Wanita vs Pria!)
    const femIdleW = this.isFemale && animState === 'idle' ? 1.0 : 0.0;
    const femRunW = this.isFemale && animState === 'run' ? 1.0 : 0.0;
    const sway = Math.sin(this.poseClock * 1.9);
    const runSway = Math.sin(this.poseClock * 8.2);

    // Pure model-space top-down quaternion transfer across body, limbs, and all 16 fingers!
    for (const entry of this.mappings) {
      getQuatRelativeTo(entry.srcNode, this.srcRoot, _qSrcModel);
      _qDstModel.copy(_qSrcModel).multiply(entry.qOffset);

      if (this.isFemale && (femIdleW > 0 || femRunW > 0)) {
        let rx = 0, ry = 0, rz = 0;
        const k = entry.dstKey;
        if (femIdleW > 0) {
          if (k === 'hips') { ry = 0.14; rz = 0.075 + sway * 0.015; }
          else if (k === 'abdomen') { rx = -0.04; rz = -0.035; }
          else if (k === 'torso') { rx = -0.03; rz = -0.04; }
          else if (k === 'chest') { rx = -0.04; ry = -0.10; rz = -0.025; }
          else if (k === 'head') { rx = 0.02; ry = 0.08; rz = -0.085 + sway * 0.02; }
          else if (k === 'upperarml') { rx = -0.04; rz = -0.14; }
          else if (k === 'upperarmr') { rx = -0.06; rz = 0.15; }
          else if (k === 'lowerarml') { rx = -0.22; ry = -0.12; rz = 0.16; }
          else if (k === 'lowerarmr') { rx = -0.26; ry = 0.14; rz = -0.18; }
          else if (k === 'handl') { rx = 0.14; rz = 0.18; }
          else if (k === 'handr') { rx = 0.16; rz = -0.20; }
          else if (k === 'upperlegl') { rx = -0.07; ry = 0.06; rz = -0.06; }
          else if (k === 'lowerlegl') { rx = 0.14; rz = -0.02; }
          else if (k === 'upperlegr') { rx = 0.03; ry = -0.05; rz = 0.06; }
          else if (k === 'lowerlegr') { rx = 0.02; }
        } else if (femRunW > 0) {
          if (k === 'hips') { ry = runSway * 0.11; rz = runSway * 0.055; }
          else if (k === 'chest') { ry = -runSway * 0.08; rx = -0.04; }
          else if (k === 'upperarml') { rz = -0.10; }
          else if (k === 'upperarmr') { rz = 0.10; }
          else if (k === 'lowerarml') { rx = -0.14; rz = 0.10; }
          else if (k === 'lowerarmr') { rx = -0.14; rz = -0.10; }
          else if (k === 'upperlegl') { rz = -0.05; }
          else if (k === 'upperlegr') { rz = 0.05; }
        }
        if (rx !== 0 || ry !== 0 || rz !== 0) {
          _eFemMod.set(rx, ry, rz, 'YXZ');
          _qFemMod.setFromEuler(_eFemMod);
          _qDstModel.premultiply(_qFemMod).normalize();
        }
      }

      getQuatRelativeTo(entry.dstBone.parent, this.dstModel, _qParentModel);
      entry.dstBone.quaternion.copy(_qParentModel).invert().multiply(_qDstModel).normalize();
    }

    // Subtle grounded vertical stride bounce cleanly in 1:1 world meters on modelAnchor!
    if (this.modelAnchor && this.srcHips) {
      this.srcRoot.updateMatrixWorld(true);
      this.srcHips.getWorldPosition(_vSrcHips);
      const dyMeters = isAirborne ? 0 : (_vSrcHips.y - this.restHipsY) * 0.72;
      this.modelAnchor.position.y = THREE.MathUtils.clamp(dyMeters, -0.06, 0.12);
    }
  }
}

export function normalizeAvatarConfig(input) {
  const src = input || {};
  let outfitStyle = src.outfitStyle;
  if (!outfitStyle) {
    const acc = src.accessory;
    if (acc === 'knight_pauldrons') outfitStyle = 'paladin';
    else if (acc === 'mage_hat') outfitStyle = 'mage';
    else if (acc === 'hood_visor') outfitStyle = 'sheikah';
    else if (acc === 'goggles') outfitStyle = 'ranger';
    else outfitStyle = 'champion';
  }
  const gender = src.gender || (['lyra_scout', 'sora_mage', 'maya_ranger', 'npc_velia'].includes(src.id) ? 'female' : 'male');

  // Map legacy 'athletic' -> 'chubby' and ensure valid slim/standard/chubby
  let bodyType = src.bodyType || DEFAULT_CUSTOM_AVATAR.bodyType;
  if (bodyType === 'athletic') bodyType = 'chubby';
  if (!['slim', 'standard', 'chubby'].includes(bodyType)) bodyType = 'standard';

  // Ensure gender-specific hairStyle ID (gracefully migrate legacy IDs!)
  const maleHairs = CUSTOMIZATION_CATALOG.maleHairStyles.map((h) => h.id);
  const femaleHairs = CUSTOMIZATION_CATALOG.femaleHairStyles.map((h) => h.id);
  const validHairs = gender === 'female' ? femaleHairs : maleHairs;
  let hairStyle = src.hairStyle;
  if (!validHairs.includes(hairStyle)) {
    if (gender === 'female') {
      if (hairStyle === 'ponytail' || hairStyle === 'female_ponytail') hairStyle = 'female_ponytail';
      else if (hairStyle === 'long_bob' || hairStyle === 'female_bob') hairStyle = 'female_bob';
      else if (hairStyle === 'female_princess_braid') hairStyle = 'female_wavy';
      else if (hairStyle === 'twin_buns' || hairStyle === 'female_twin_tails') hairStyle = 'female_punk';
      else hairStyle = 'female_long';
    } else {
      if (hairStyle === 'swept_short' || hairStyle === 'male_short') hairStyle = 'male_short';
      else if (hairStyle === 'male_spiky' || hairStyle === 'spiky') hairStyle = 'male_spiky';
      else if (hairStyle === 'male_samurai' || hairStyle === 'ponytail') hairStyle = 'male_beach';
      else if (hairStyle === 'male_wavy' || hairStyle === 'long_bob') hairStyle = 'male_parted';
      else hairStyle = 'male_kael';
    }
  }

  const validBottoms = CUSTOMIZATION_CATALOG.bottomStyles.map((b) => b.id);
  const defaultBottom = gender === 'female' ? 'pleated_skirt' : 'long_pants';
  const bottomStyle = validBottoms.includes(src.bottomStyle) ? src.bottomStyle : defaultBottom;

  return {
    id: src.id || DEFAULT_CUSTOM_AVATAR.id,
    name: src.name || DEFAULT_CUSTOM_AVATAR.name,
    role: src.role || DEFAULT_CUSTOM_AVATAR.role,
    gender,
    bodyType,
    hairStyle,
    facialHair: gender === 'female' ? 'none' : (src.facialHair || 'none'),
    outfitStyle,
    bottomStyle,
    capeStyle: src.capeStyle !== undefined ? src.capeStyle : DEFAULT_CUSTOM_AVATAR.capeStyle,
    backGear: src.backGear !== undefined ? src.backGear : DEFAULT_CUSTOM_AVATAR.backGear,
    isElder: !!src.isElder,
    modelId: src.modelId || null,
    colors: Object.assign({}, DEFAULT_CUSTOM_AVATAR.colors, src.colors || {})
  };
}

/**
 * Messenger.abeto.co-Inspired Real 3D Blender Rigged Character Engine!
 * - Loads real CC0 Quaternius Blender 3D skeletal .glb characters (adventurer_male.glb / adventurer_female.glb)
 * - Drives 100% smooth 60–120 FPS Blender keyframed skeletal animations via Three.js AnimationMixer
 *   + exact World-Space Quaternion Retargeting (Idle, Walk, Run, Jump, Fall, Wave, Cheer, Dance, Salute!)
 * - Soft Storybook Cel-Shading + Warm Sunlit Fresnel Rim (messenger.abeto.co & BotW aesthetic!)
 * - Real-time material customization (Tunic, Trim, Skin, Eyes, Hair, Pants, Boots)
 * - Bone-mounted 3D Zelda attachments (Pointed Hylian Ears, Facial Hair, Headgear, Pauldrons,
 *   Blender Sword/Katana .glb, Ancient Bow, Hylian Shield, Astral Staff, Wave-Simulated 3D Cloth Cape!)
 */
export class HumanCharacter {
  static setSharedTextures(textures) {
    SHARED_CHAR_TEXTURES = textures;
  }

  static setActiveCamera(camera) {
    ACTIVE_CAMERA = camera;
  }

  constructor(options = {}) {
    this.root = new THREE.Group();
    this.modelAnchor = new THREE.Group();
    this.root.add(this.modelAnchor);

    this.glbContainer = new THREE.Group();
    this.root.add(this.glbContainer);
    this.glbInstance = null;
    this._glbReqId = 0;

    this.avatar = normalizeAvatarConfig(options.avatar);
    this.colors = Object.assign({}, this.avatar.colors, options.colors || {});

    this.driver = null;
    this.characterModel = null;
    this.bones = new Map();
    this.materialSlots = {};
    this.capeMesh = null;
    this.capeBasePos = null;
    this.capeMeta = null;
    this.staffOrb = null;

    this.animTime = Math.random() * 10;
    this.nametagSprite = null;
    this.emoteBubbleSprite = null;
    this.emoteBubbleTimer = 0;
    this._loadSeq = 0;

    this._loadRiggedCharacter();
    this._tryAttachGlbModel();

    if (options.username) {
      this.setNametag(options.username, this.avatar.name, this.avatar.role);
    }
  }

  _tryAttachGlbModel() {
    const modelKey = this.avatar && this.avatar.modelId ? this.avatar.modelId : null;
    if (!modelKey) { this._clearGlbModel(); return; }
    const reqId = ++this._glbReqId;
    tryLoadAvatarGlb(modelKey).then((inst) => {
      if (reqId !== this._glbReqId) return;
      if (!inst) { this._clearGlbModel(); return; }
      this._clearGlbModel();
      this.glbInstance = inst;
      this.glbContainer.add(inst.root);
      this.modelAnchor.visible = false;
    });
  }

  _clearGlbModel() {
    while (this.glbContainer.children.length > 0) {
      this.glbContainer.remove(this.glbContainer.children[0]);
    }
    this.glbInstance = null;
    this.modelAnchor.visible = true;
  }

  /**
   * Resolves which real CC0 Quaternius Blender-sculpted modular .glb supplies each swappable part!
   * All 8 female GLBs share the exact 51-bone skeleton; all 9 male GLBs share the exact 49-bone skeleton.
   */
  _resolveModularPartUrls() {
    const isFemale = this.avatar.gender === 'female';
    const hair = this.avatar.hairStyle;
    const outfit = this.avatar.outfitStyle || 'champion';
    const bottom = this.avatar.bottomStyle || (isFemale ? 'pleated_skirt' : 'long_pants');
    const fh = !isFemale ? (this.avatar.facialHair || 'none') : 'none';

    if (isFemale) {
      const headMap = {
        female_long: '/models/modular/f_casual.glb',
        female_wavy: '/models/modular/f_formal.glb',
        female_ponytail: '/models/modular/f_soldier.glb',
        female_bob: '/models/modular/f_witch.glb',
        female_punk: '/models/modular/f_punk.glb'
      };
      const bodyMap = {
        champion: '/models/modular/f_adventurer.glb',
        paladin: '/models/modular/f_medieval.glb',
        mage: '/models/modular/f_witch.glb',
        sheikah: '/models/modular/f_soldier.glb',
        ranger: '/models/modular/f_punk.glb'
      };
      const legsMap = {
        pleated_skirt: '/models/modular/f_formal.glb',
        long_skirt: '/models/modular/f_witch.glb',
        shorts: '/models/modular/f_adventurer.glb',
        long_pants: '/models/modular/f_casual.glb',
        armored_greaves: '/models/modular/f_soldier.glb'
      };
      return {
        baseUrl: '/models/modular/f_adventurer.glb',
        headUrl: headMap[hair] || '/models/modular/f_casual.glb',
        bodyUrl: bodyMap[outfit] || '/models/modular/f_adventurer.glb',
        legsUrl: legsMap[bottom] || '/models/modular/f_formal.glb'
      };
    }

    // Male: ALL 5 hairstyle heads are 100% clean-shaven Blender sculpts!
    // Only if user explicitly chooses 'full_beard' (or Elder NPC), use real Blender-sculpted bearded head!
    const headMap = {
      male_kael: '/models/modular/m_casual.glb',
      male_beach: '/models/modular/m_beach.glb',
      male_short: '/models/modular/m_suit.glb',
      male_spiky: '/models/modular/m_punk.glb',
      male_parted: '/models/modular/m_casual2.glb'
    };
    const bodyMap = {
      champion: '/models/modular/m_adventurer.glb',
      paladin: '/models/modular/m_king.glb',
      mage: '/models/modular/m_suit.glb',
      sheikah: '/models/modular/m_swat.glb',
      ranger: '/models/modular/m_punk.glb'
    };
    const legsMap = {
      long_pants: '/models/modular/m_adventurer.glb',
      shorts: '/models/modular/m_beach.glb',
      pleated_skirt: '/models/modular/m_casual.glb',
      long_skirt: '/models/modular/m_suit.glb',
      armored_greaves: '/models/modular/m_king.glb'
    };
    let headUrl = headMap[hair] || '/models/modular/m_casual.glb';
    if (this.avatar.isElder) {
      headUrl = '/models/modular/m_king.glb';
    } else if (fh === 'full_beard') {
      headUrl = '/models/modular/m_adventurer.glb';
    }
    return {
      baseUrl: '/models/modular/m_adventurer.glb',
      headUrl,
      bodyUrl: bodyMap[outfit] || '/models/modular/m_adventurer.glb',
      legsUrl: legsMap[bottom] || '/models/modular/m_adventurer.glb'
    };
  }

  /**
   * Smart per-part material remapper turning every Quaternius modular GLB material
   * into Messenger.abeto.co Soft Storybook Cel-Shading bound to live color slots!
   */
  _remapModularMaterial(srcMat, slotTag, isFemale) {
    const c = this.colors;
    const mName = (srcMat && srcMat.name) || '';
    const origHex = srcMat && srcMat.color ? '#' + srcMat.color.getHexString() : '#cccccc';
    let targetHex = origHex;
    let slot = null;
    let isMetal = false;
    let metalRough = 0.24;
    let metalVal = 0.85;

    if (/^Skin/i.test(mName)) {
      targetHex = c.skin;
      slot = 'skin';
    } else if (/^Gold$/i.test(mName) || /^Earrings$/i.test(mName)) {
      targetHex = '#efc048';
      isMetal = true;
      slot = 'gold';
    } else if (/^Metal_Dark$/i.test(mName)) {
      targetHex = '#566275';
      isMetal = true;
      metalRough = 0.32;
      metalVal = 0.78;
    } else if (/^Metal$/i.test(mName)) {
      targetHex = '#d5dfed';
      isMetal = true;
      metalRough = 0.22;
      metalVal = 0.88;
    } else if (slotTag === 'head') {
      if (/^Eye$/i.test(mName) || (isFemale && /^Brown$/i.test(mName))) {
        targetHex = c.eyeIris;
        slot = 'eyeIris';
      } else if (/^Black$/i.test(mName)) {
        targetHex = '#2a2f3d';
      } else if (/^Purple$/i.test(mName)) {
        targetHex = c.tunic;
        slot = 'tunic';
      } else {
        // Hair, Hair_Brown, Hair_Blond, Hair_Black, Hair_White, Eyebrows, Red, Red_Dark, Pink
        targetHex = c.hair;
        slot = 'hair';
      }
    } else if (slotTag === 'body') {
      if (/^(Green|LimeGreen|Purple|Blue|Swat|Suit|LightBrown|Pink)$/i.test(mName)) {
        targetHex = c.tunic;
        slot = 'tunic';
      } else if (/^(LightGreen|Beige|Tie)$/i.test(mName)) {
        targetHex = c.tunicTrim;
        slot = 'tunicTrim';
      } else if (/^White$/i.test(mName)) {
        targetHex = c.shirt;
        slot = 'shirt';
      } else if (/^(DarkBrown|Swat_Black|Brown2|Black)$/i.test(mName)) {
        // On Punk/Medieval/Suit where Black is the primary jacket/tunic, tint toward tunic/cape!
        if (/^Black$/i.test(mName) && (this.avatar.outfitStyle === 'ranger' || this.avatar.outfitStyle === 'paladin')) {
          targetHex = c.tunic;
          slot = 'tunic';
        } else {
          targetHex = c.boots;
          slot = 'boots';
        }
      } else {
        targetHex = c.tunic;
        slot = 'tunic';
      }
    } else if (slotTag === 'legs') {
      // Skirts (Formal LimeGreen, Witch Purple) coordinate cleanly with tunic color!
      if (/^(LimeGreen|Purple)$/i.test(mName)) {
        targetHex = c.tunic;
        slot = 'tunic';
      } else if (/^(LightGreen|White|Pink)$/i.test(mName)) {
        targetHex = c.tunicTrim;
        slot = 'tunicTrim';
      } else {
        targetHex = c.pants;
        slot = 'pants';
      }
    } else if (slotTag === 'feet') {
      if (/^Red$/i.test(mName) && isFemale) {
        targetHex = c.tunic;
        slot = 'tunic';
      } else if (/^White$/i.test(mName)) {
        targetHex = c.shirt;
        slot = 'shirt';
      } else {
        targetHex = c.boots;
        slot = 'boots';
      }
    }

    const newMat = isMetal
      ? makeMetalMat(targetHex, metalRough, metalVal)
      : makeStorybookToonMat(targetHex, {
          rimStrength: slot === 'hair' ? 0.30 : (slot === 'tunic' ? 0.25 : 0.18),
          map: srcMat && srcMat.map ? srcMat.map : null
        });
    newMat.name = mName;
    if (slot) {
      if (!this.materialSlots[slot]) this.materialSlots[slot] = [];
      this.materialSlots[slot].push(newMat);
    }
    return newMat;
  }

  /**
   * Attaches a real Blender-sculpted modular SkinnedMesh part (Head, Body, Legs, or Feet)
   * from a donor GLB directly onto the character's live CharacterArmature skeleton!
   */
  _attachModularPart(baseModel, dstBones, donorGltf, partRegex, slotTag, isFemale) {
    const donorClone = SkeletonUtils.clone(donorGltf.scene);
    donorClone.position.set(0, 0, 0);
    donorClone.quaternion.identity();
    donorClone.scale.set(1, 1, 1);
    donorClone.updateMatrixWorld(true);

    const toMove = [];
    donorClone.traverse((obj) => {
      if (!obj.isMesh) return;
      const chain = `${obj.name || ''} ${(obj.parent && obj.parent.name) || ''}`;
      if (partRegex.test(chain) && !/backpack|sword|armature/i.test(chain)) {
        toMove.push(obj);
      }
    });

    const donorInvRoot = new THREE.Matrix4().copy(donorClone.matrixWorld).invert();
    const targetParent = baseModel;

    for (const mesh of toMove) {
      // When using f_witch.glb's extra-long princess hair for female_bob, hide the Witch Hat primitives cleanly!
      if (slotTag === 'head' && isFemale && this.avatar.hairStyle === 'female_bob' && mesh.material && !Array.isArray(mesh.material)) {
        if (/^(Purple|Gold)$/i.test(mesh.material.name || '')) {
          continue;
        }
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;

      const relMat = new THREE.Matrix4().multiplyMatrices(donorInvRoot, mesh.matrixWorld);
      mesh.matrixAutoUpdate = true;
      relMat.decompose(mesh.position, mesh.quaternion, mesh.scale);

      // Rebind SkinnedMesh seamlessly to the unified live CharacterArmature bones!
      if (mesh.isSkinnedMesh && mesh.skeleton) {
        const oldSk = mesh.skeleton;
        const newBones = oldSk.bones.map((b) => dstBones.get(canonBoneName(b.name)) || b);
        const newInverses = oldSk.boneInverses.map((inv) => inv.clone());
        const newSk = new THREE.Skeleton(newBones, newInverses);
        mesh.bind(newSk, mesh.bindMatrix.clone());
      }

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => this._remapModularMaterial(m, slotTag, isFemale));
      } else if (mesh.material) {
        mesh.material = this._remapModularMaterial(mesh.material, slotTag, isFemale);
      }

      targetParent.add(mesh);
    }
  }

  async _loadRiggedCharacter() {
    const seq = ++this._loadSeq;
    const isFemale = this.avatar.gender === 'female';
    const parts = this._resolveModularPartUrls();

    try {
      const uniqueUrls = Array.from(new Set([parts.baseUrl, parts.headUrl, parts.bodyUrl, parts.legsUrl]));
      const [loadedParts, ualGltf, swordGltf, katanaGltf] = await Promise.all([
        Promise.all(uniqueUrls.map((u) => loadGltfTemplate(u))),
        loadGltfTemplate('/models/ual_anims.glb'),
        loadGltfTemplate('/models/weapon_sword.glb').catch(() => null),
        loadGltfTemplate('/models/weapon_katana.glb').catch(() => null)
      ]);
      if (seq !== this._loadSeq) return;

      const gltfByUrl = new Map();
      uniqueUrls.forEach((u, i) => gltfByUrl.set(u, loadedParts[i]));

      while (this.modelAnchor.children.length > 0) {
        this.modelAnchor.remove(this.modelAnchor.children[0]);
      }
      this.capeMesh = null;
      this.capeBasePos = null;
      this.staffOrb = null;
      this.materialSlots = {};

      // Clone base skeleton armature & strip default base meshes so every modular part attaches cleanly!
      const model = SkeletonUtils.clone(gltfByUrl.get(parts.baseUrl).scene);
      model.position.set(0, 0, 0);
      model.quaternion.identity();
      model.scale.set(1, 1, 1);

      const stripMeshes = [];
      model.traverse((obj) => {
        if (obj.isMesh) stripMeshes.push(obj);
      });
      for (const m of stripMeshes) {
        if (m.parent) m.parent.remove(m);
      }

      this.bones = collectBonesByCanonName(model);

      // Attach 100% REAL Blender-sculpted & skinned modular Head, Body, Legs, and Feet!
      this._attachModularPart(model, this.bones, gltfByUrl.get(parts.headUrl), /head/i, 'head', isFemale);
      this._attachModularPart(model, this.bones, gltfByUrl.get(parts.bodyUrl), /body/i, 'body', isFemale);
      this._attachModularPart(model, this.bones, gltfByUrl.get(parts.legsUrl), /legs|pants/i, 'legs', isFemale);
      this._attachModularPart(model, this.bones, gltfByUrl.get(parts.legsUrl), /feet/i, 'feet', isFemale);

      // Quaternius adventurer_male is 1.827m & adventurer_female is 1.754m with feet at y = 0
      model.scale.setScalar(isFemale ? 1.01 : 1.0);

      this.modelAnchor.add(model);
      this.characterModel = model;

      // Apply gender-aware Kurus / Sedang / Gemuk proportions cleanly!
      this._applyBodyProportions();

      // Update matrices before mounting bone attachments!
      model.updateMatrixWorld(true);

      // Mount clean bone accessories (Pointed Hylian Ears, Optional Mustache/Goatee, Blender Weapons, Shield, Bow, Cape!)
      this._attachBoneGear(model, swordGltf, katanaGltf);

      // Initialize our AAA Universal Animation Library Skeletal Retargeter with distinct Male vs Female poses!
      this.driver = new SkeletalRetargetDriver(model, this.modelAnchor, ualGltf, isFemale);
    } catch (err) {
      console.warn('[3D Rigged Character] Failed loading Modular GLB:', err);
    }
  }

  /**
   * Gender-aware body proportions (Kurus / Sedang / Gemuk) with proportional head compensation
   * so slim/chubby bodies look natural like The Sims (no squashed heads!).
   */
  _applyBodyProportions() {
    const isFemale = this.avatar.gender === 'female';
    const bt = this.avatar.bodyType || 'standard';

    let sx = 1.0, sy = 1.0, sz = 1.0;
    if (isFemale) {
      // Feminine slender / hourglass / curvy warm proportions
      if (bt === 'slim') { sx = 0.84; sy = 0.99; sz = 0.86; }
      else if (bt === 'chubby') { sx = 1.22; sy = 0.99; sz = 1.20; }
      else { sx = 0.96; sy = 0.99; sz = 0.97; }
    } else {
      // Masculine lean / balanced / broad sturdy proportions
      if (bt === 'slim') { sx = 0.86; sy = 1.00; sz = 0.87; }
      else if (bt === 'chubby') { sx = 1.26; sy = 1.01; sz = 1.25; }
      else { sx = 1.00; sy = 1.00; sz = 1.00; }
    }

    this.modelAnchor.scale.set(sx, sy, sz);
    this.modelAnchor.position.set(0, 0, 0);

    // Subtle feminine waist/shoulder sculpting + keep head natural & round across slim/chubby!
    const headBone = this.bones.get('head');
    if (headBone) {
      const compX = 1 / Math.pow(sx, 0.58);
      const compZ = 1 / Math.pow(sz, 0.58);
      headBone.scale.set(compX, 1.0, compZ);
    }
    const chestBone = this.bones.get('chest');
    const hipsBone = this.bones.get('hips');
    if (isFemale) {
      if (chestBone) {
        const cw = bt === 'slim' ? 0.92 : (bt === 'chubby' ? 1.04 : 0.94);
        chestBone.scale.set(cw, 1.0, 1.02);
      }
      if (hipsBone) {
        const hw = bt === 'slim' ? 1.04 : (bt === 'chubby' ? 1.08 : 1.07);
        hipsBone.scale.set(hw, 1.0, hw);
      }
    } else {
      if (chestBone) chestBone.scale.set(1.0, 1.0, 1.0);
      if (hipsBone) hipsBone.scale.set(1.0, 1.0, 1.0);
    }
  }

  _attachBoneGear(model, swordGltf, katanaGltf) {
    const c = this.colors;
    const headBone = this.bones.get('head');
    const chestBone = this.bones.get('chest') || this.bones.get('torso');
    const shL = this.bones.get('shoulderl');
    const shR = this.bones.get('shoulderr');

    const skinMat = makeStorybookToonMat(c.skin, { rimStrength: 0.20 });
    const hairMat = makeStorybookToonMat(c.hair, { rimStrength: 0.28 });
    const tunicMat = makeStorybookToonMat(c.tunic, { rimStrength: 0.25 });
    const capeMat = makeStorybookToonMat(c.cape, { side: THREE.DoubleSide, rimStrength: 0.26 });
    const registerSlotMat = (slot, mat) => {
      if (!this.materialSlots[slot]) this.materialSlots[slot] = [];
      this.materialSlots[slot].push(mat);
    };
    registerSlotMat('skin', skinMat);
    registerSlotMat('hair', hairMat);
    registerSlotMat('tunic', tunicMat);
    registerSlotMat('cape', capeMat);
    const goldMat = makeMetalMat('#efc048', 0.22, 0.86);
    const silverMat = makeMetalMat('#dce4f0', 0.20, 0.88);
    const leatherMat = makeStorybookToonMat('#5c3c22', { rimStrength: 0.16 });
    const shieldBlue = makeMetalMat('#1a529c', 0.34, 0.35);
    const aetherGlow = new THREE.MeshPhysicalMaterial({
      color: 0x52f7ff,
      emissive: 0x1ee6ff,
      emissiveIntensity: 1.5,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0
    });

    // Helper: creates a 1:1 meter mount group attached to `bone` aligned upright in model space (+Y up, +Z forward)!
    const createAlignedMount = (bone, offsetMeters) => {
      // Determine exact cumulative scale from model -> bone (Quaternius CharacterArmature = 100!)
      let boneScale = 1;
      let cur = bone;
      while (cur && cur !== model) {
        boneScale *= cur.scale.y || 1;
        cur = cur.parent;
      }
      const invS = boneScale > 0.0001 ? 1 / boneScale : 1;
      const qBoneModel = getQuatRelativeTo(bone, model, new THREE.Quaternion());
      const qInv = qBoneModel.clone().invert();

      const mount = new THREE.Group();
      mount.scale.setScalar(invS);
      mount.quaternion.copy(qInv);
      // Offset specified in clean model-upright meters (+X left, +Y up, +Z forward), rotated into bone local space!
      const localOff = offsetMeters.clone().applyQuaternion(qInv).multiplyScalar(invS);
      mount.position.copy(localOff);
      bone.add(mount);
      return mount;
    };

    // 1. HEAD ATTACHMENTS (Subtle Zelda Pointed Ears & Clean Male Mustache/Goatee — NO clunky procedural hair!)
    const isFemale = this.avatar.gender === 'female';

    if (headBone) {
      const headOffset = isFemale ? new THREE.Vector3(0, 0.092, 0.064) : new THREE.Vector3(0, 0.114, 0.056);
      const headMount = createAlignedMount(headBone, headOffset);

      // Subtle Zelda Pointed Hylian Ears!
      for (const side of [-1, 1]) {
        const earGeo = new THREE.ConeGeometry(0.019, 0.074, 8);
        earGeo.translate(0, 0.036, 0);
        earGeo.scale(0.82, 1, 0.40);
        earGeo.rotateZ(side * -1.14);
        earGeo.rotateY(side * 0.34);
        const ear = new THREE.Mesh(earGeo, skinMat);
        ear.position.set(side * 0.100, isFemale ? -0.004 : -0.008, -0.008);
        ear.castShadow = true;
        headMount.add(ear);
      }

      // Editable Male Mustache / Goatee (Full Beard uses real Blender-sculpted m_adventurer head!)
      const fh = !isFemale ? (this.avatar.facialHair || 'none') : 'none';
      if (fh === 'mustache' || fh === 'goatee') {
        const stache = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.0075, 7, 14, Math.PI), hairMat);
        stache.position.set(0, -0.068, 0.112);
        stache.rotation.z = Math.PI;
        stache.scale.set(1.26, 0.62, 0.78);
        headMount.add(stache);
      }
      if (fh === 'goatee') {
        const goatee = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.048, 8), hairMat);
        goatee.rotation.x = Math.PI;
        goatee.position.set(0, -0.104, 0.102);
        goatee.scale.set(1.0, 1.0, 0.65);
        headMount.add(goatee);
      }

      // 3D Shop Head Accessories (Crown, Halo, Cloud Goggles!)
      const shopAcc = this.shopAccessory || this.avatar.shopAccessory || null;
      this.shopHaloMesh = null;
      if (shopAcc === 'acc_aether_crown') {
        const crown = new THREE.Group();
        crown.position.set(0, 0.145, 0.01);
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.014, 8, 20), goldMat);
        band.rotation.x = Math.PI / 2;
        crown.add(band);
        for (let p = 0; p < 5; p++) {
          const ang = (p / 5) * Math.PI * 2;
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.055, 4), goldMat);
          sp.position.set(Math.sin(ang) * 0.092, 0.028, Math.cos(ang) * 0.092);
          crown.add(sp);
        }
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), aetherGlow);
        gem.position.set(0, 0.032, 0.102);
        crown.add(gem);
        headMount.add(crown);
      } else if (shopAcc === 'acc_star_halo') {
        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.012, 8, 28), goldMat);
        halo.rotation.x = Math.PI / 2 - 0.14;
        halo.position.set(0, 0.25, -0.01);
        headMount.add(halo);
        this.shopHaloMesh = halo;
      } else if (shopAcc === 'acc_cloud_goggles') {
        const gog = new THREE.Group();
        gog.position.set(0, 0.065, 0.106);
        const strap = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.012, 6, 18), leatherMat);
        strap.rotation.x = Math.PI / 2;
        strap.position.set(0, 0.0, -0.095);
        gog.add(strap);
        for (const sx of [-1, 1]) {
          const rim = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.008, 8, 16), goldMat);
          rim.position.set(sx * 0.044, 0, 0);
          const lens = new THREE.Mesh(new THREE.CircleGeometry(0.028, 14), aetherGlow);
          lens.position.set(sx * 0.044, 0, 0.003);
          gog.add(rim, lens);
        }
        headMount.add(gog);
      }
    }

    // 3D Shop Back Accessory: Sayap Kristal Langit (Animated Crystal Wings!)
    this.shopWings = [];
    if (chestBone && (this.shopAccessory || this.avatar.shopAccessory) === 'acc_sky_wings') {
      const wingMount = createAlignedMount(chestBone, new THREE.Vector3(0, 0.04, -0.14));
      const wingMat = new THREE.MeshPhysicalMaterial({
        color: 0x72f7ff,
        emissive: 0x20d6ff,
        emissiveIntensity: 0.95,
        transparent: true,
        opacity: 0.82,
        roughness: 0.1,
        clearcoat: 1.0,
        side: THREE.DoubleSide
      });
      for (const side of [-1, 1]) {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.08, 0.06, -0.02);
        const upper = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.72, 4), wingMat);
        upper.scale.set(0.35, 1.0, 1.15);
        upper.rotation.z = side * -1.08;
        upper.rotation.y = side * -0.25;
        upper.position.set(side * 0.34, 0.18, -0.08);
        const lower = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.48, 4), goldMat);
        lower.scale.set(0.3, 1.0, 0.95);
        lower.rotation.z = side * -1.65;
        lower.position.set(side * 0.25, -0.08, -0.06);
        pivot.add(upper, lower);
        wingMount.add(pivot);
        this.shopWings.push({ pivot, side });
      }
    }

    // 3. CHEST BONE ATTACHMENTS (Normalized 3D Blender Weapons + Hylian Shield + Ancient Bow + Cloth Cape!)
    if (chestBone) {
      const backMount = createAlignedMount(chestBone, new THREE.Vector3(0, 0.02, -0.145));

      const gear = this.avatar.backGear || 'none';

      const makeHylianShield = () => {
        const sh = new THREE.Group();
        const shape = new THREE.Shape();
        shape.moveTo(0, 0.25);
        shape.lineTo(0.18, 0.19);
        shape.lineTo(0.16, -0.05);
        shape.lineTo(0, -0.26);
        shape.lineTo(-0.16, -0.05);
        shape.lineTo(-0.18, 0.19);
        shape.closePath();
        const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.007, bevelSegments: 2 }), shieldBlue);
        body.position.z = -0.011;
        const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.014, bevelSegments: 2 }), silverMat);
        rim.scale.set(1.06, 1.05, 1);
        rim.position.z = -0.018;
        const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), goldMat);
        crest.scale.set(0.85, 1.35, 0.35);
        crest.position.set(0, 0.025, 0.020);
        sh.add(rim, body, crest);
        sh.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        return sh;
      };

      const makeAncientBow = () => {
        const bow = new THREE.Group();
        const limb = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.016, 8, 22, Math.PI * 0.78), leatherMat);
        limb.rotation.z = -Math.PI * 0.39;
        limb.position.x = -0.25;
        const str = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.71, 6), aetherGlow);
        str.position.x = -0.125;
        const topTip = new THREE.Mesh(new THREE.ConeGeometry(0.020, 0.07, 6), aetherGlow);
        topTip.position.set(-0.125, 0.37, 0);
        const botTip = topTip.clone();
        botTip.position.y = -0.37;
        botTip.rotation.x = Math.PI;
        bow.add(limb, str, topTip, botTip);
        bow.traverse((o) => { if (o.isMesh) o.castShadow = true; });
        return bow;
      };

      // Normalize any Blender weapon GLB by exact Box3 height so it's always proportional!
      const addBlenderWeapon = (gltf, targetLengthMeters, pos, rot) => {
        if (!gltf) return;
        const holder = new THREE.Group();
        const w = gltf.scene.clone(true);
        w.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(w);
        const sz = new THREE.Vector3();
        const ctr = new THREE.Vector3();
        box.getSize(sz);
        box.getCenter(ctr);
        const maxDim = Math.max(0.01, sz.x, sz.y, sz.z);
        const normScale = targetLengthMeters / maxDim;
        w.scale.setScalar(normScale);
        w.position.set(-ctr.x * normScale, -ctr.y * normScale, -ctr.z * normScale);
        w.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        holder.add(w);
        holder.position.set(pos[0], pos[1], pos[2]);
        holder.rotation.set(rot[0], rot[1], rot[2]);
        backMount.add(holder);
      };

      if (gear === 'hero_arsenal' || gear === 'master_sword') {
        addBlenderWeapon(swordGltf, 1.02, [0.02, 0.02, -0.02], [0, 0, 2.48]);
        if (gear === 'hero_arsenal') {
          const bow = makeAncientBow();
          bow.position.set(-0.04, 0.02, -0.04);
          bow.rotation.z = 0.45;
          backMount.add(bow);
        }
        const sh = makeHylianShield();
        sh.scale.setScalar(0.84);
        sh.position.set(-0.02, -0.04, gear === 'hero_arsenal' ? -0.075 : -0.045);
        sh.rotation.y = Math.PI;
        backMount.add(sh);
      } else if (gear === 'wind_bow') {
        const bow = makeAncientBow();
        bow.position.set(0, 0.04, -0.04);
        bow.rotation.z = 0.42;
        backMount.add(bow);
      } else if (gear === 'paladin_sword') {
        addBlenderWeapon(swordGltf, 1.24, [0.02, 0.04, -0.03], [0, 0, 2.52]);
      } else if (gear === 'twin_blades') {
        addBlenderWeapon(katanaGltf, 0.96, [0.05, 0.02, -0.02], [0, 0, 2.48]);
        addBlenderWeapon(katanaGltf, 0.96, [-0.05, 0.02, -0.04], [0, 0, -2.48]);
      } else if (gear === 'astral_staff' || gear === 'elder_staff') {
        const staff = new THREE.Group();
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.012, 1.18, 10), leatherMat);
        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.013, 8, 20), goldMat);
        halo.position.y = 0.62;
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.046, 0), aetherGlow);
        orb.position.y = 0.62;
        this.staffOrb = orb;
        staff.add(shaft, halo, orb);
        staff.position.set(0.02, 0.04, -0.05);
        staff.rotation.z = -0.45;
        backMount.add(staff);
      } else if (gear === 'ranger_pack') {
        const bow = makeAncientBow();
        bow.position.set(-0.02, 0.04, -0.14);
        bow.rotation.z = 0.45;
        backMount.add(bow);
      }

      // Optional Real-Time Wave-Simulated 3D Cloth Cape / Scarf attached to Chest bone!
      if (this.avatar.capeStyle === 'scarf' || this.avatar.capeStyle === 'long') {
        const isScarf = this.avatar.capeStyle === 'scarf';
        const topW = isScarf ? 0.15 : 0.36;
        const botW = isScarf ? 0.11 : 0.54;
        const len = isScarf ? 0.62 : 0.86;
        const geo = new THREE.PlaneGeometry(1, len, 7, 12);
        const pos = geo.attributes.position;
        const basePos = new Float32Array(pos.count * 3);
        for (let i = 0; i < pos.count; i++) {
          const ux = pos.getX(i);
          const uy = pos.getY(i);
          const fracDown = Math.max(0, Math.min(1, (len / 2 - uy) / len));
          const x = ux * (topW + (botW - topW) * Math.pow(fracDown, 0.85));
          const y = -fracDown * len;
          const z = -0.02 - fracDown * 0.08;
          pos.setXYZ(i, x, y, z);
          basePos[i * 3] = x; basePos[i * 3 + 1] = y; basePos[i * 3 + 2] = z;
        }
        geo.computeVertexNormals();
        this.capeMesh = new THREE.Mesh(geo, capeMat);
        this.capeMesh.position.set(0, 0.13, 0.02);
        this.capeMesh.castShadow = true;
        this.capeMesh.receiveShadow = true;
        backMount.add(this.capeMesh);
        this.capeBasePos = basePos;
        this.capeMeta = { len, isScarf };
      }
    }
  }

  /**
   * Sculpted Cel-Shaded 3D Hairstyles (5 distinct Male + 5 distinct Feminine Female styles!)
   * Fitted cleanly onto the measured cranium so every style looks polished & bug-free.
   */
  _buildSculptedHair(headMount, style, isFemale, hairMat, goldMat, aetherGlow) {
    const hairGrp = new THREE.Group();
    const rx = isFemale ? 0.116 : 0.118;
    const ry = isFemale ? 0.108 : 0.120;
    const rz = isFemale ? 0.114 : 0.124;

    const addLock = (rTop, rBot, len, pos, rot, sx = 1, sz = 0.65) => {
      const geo = new THREE.CylinderGeometry(rTop, rBot, len, 8);
      geo.translate(0, -len * 0.45, 0);
      geo.scale(sx, 1, sz);
      const m = new THREE.Mesh(geo, hairMat);
      m.position.set(pos[0], pos[1], pos[2]);
      m.rotation.set(rot[0], rot[1], rot[2]);
      m.castShadow = true;
      hairGrp.add(m);
      return m;
    };

    // Smooth fitted upper hair crown cap — tilted cleanly BACK above eyebrows so eyes ALWAYS shine!
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(1, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.48),
      hairMat
    );
    cap.scale.set(rx * 1.04, ry * 0.96, rz * 1.04);
    cap.position.set(0, isFemale ? 0.044 : 0.032, -0.012);
    cap.rotation.x = isFemale ? -0.34 : -0.26;
    cap.castShadow = true;
    hairGrp.add(cap);

    // Back skull hair volume covering nape smoothly (never reaches eyes in front!)
    const backCap = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat
    );
    backCap.scale.set(rx * 1.03, ry * 1.02, rz * 1.03);
    backCap.position.set(0, isFemale ? 0.012 : 0.002, -0.028);
    backCap.rotation.x = -1.42;
    backCap.castShadow = true;
    hairGrp.add(backCap);

    // === 5 MALE HAIRSTYLES ===
    if (style === 'male_kael') {
      // Classic BotW Kael swept side-part bangs (parted cleanly above eyes!) + sideburns + low back tail!
      addLock(0.028, 0.006, 0.082, [-0.056, 0.098, 0.088], [0.18, -0.22, 0.48], 1.25, 0.50);
      addLock(0.030, 0.006, 0.086, [0.046, 0.100, 0.090], [0.18, 0.22, -0.44], 1.30, 0.50);
      addLock(0.024, 0.005, 0.078, [0.082, 0.084, 0.072], [0.14, 0.34, -0.38], 1.05, 0.50);
      // Iconic BotW ear-framing sideburns
      for (const s of [-1, 1]) {
        addLock(0.022, 0.005, 0.125, [s * 0.106, 0.045, 0.036], [0.08, 0, s * -0.10], 0.9, 0.65);
      }
      // Low tied adventurer ponytail in back
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.008, 6, 12), goldMat);
      tie.position.set(0, -0.050, -0.125);
      tie.rotation.x = 0.5;
      hairGrp.add(tie);
      addLock(0.034, 0.008, 0.175, [0, -0.055, -0.135], [-0.34, 0, 0], 1.15, 0.85);
    } else if (style === 'male_short') {
      // Clean modern short adventurer crop — neat swept fringe, crisp crown!
      const quiff = new THREE.Mesh(new THREE.SphereGeometry(0.074, 14, 10), hairMat);
      quiff.scale.set(1.22, 0.52, 0.90);
      quiff.position.set(0.015, 0.114, 0.038);
      quiff.rotation.set(0.16, 0.12, -0.14);
      hairGrp.add(quiff);
      addLock(0.024, 0.007, 0.055, [-0.046, 0.098, 0.090], [0.12, 0, 0.52], 1.25, 0.45);
      addLock(0.024, 0.007, 0.055, [0.044, 0.098, 0.090], [0.12, 0, -0.44], 1.25, 0.45);
    } else if (style === 'male_spiky') {
      // Heroic anime/RPG layered upward spikes!
      const spikes = [
        [0, 0.126, 0.014, -0.25, 0, 0, 0.042, 0.13],
        [-0.058, 0.112, 0.028, -0.15, 0, 0.48, 0.036, 0.12],
        [0.058, 0.112, 0.028, -0.15, 0, -0.48, 0.036, 0.12],
        [0, 0.102, -0.055, -0.68, 0, 0, 0.040, 0.13],
        [-0.072, 0.082, -0.042, -0.52, 0, 0.65, 0.034, 0.115],
        [0.072, 0.082, -0.042, -0.52, 0, -0.65, 0.034, 0.115],
        [-0.048, 0.102, 0.084, 0.25, 0, 0.42, 0.026, 0.08],
        [0.048, 0.102, 0.084, 0.25, 0, -0.42, 0.026, 0.08]
      ];
      for (const [x, y, z, rx0, ry0, rz0, rad, h] of spikes) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 7), hairMat);
        cone.position.set(x, y, z);
        cone.rotation.set(rx0, ry0, rz0);
        cone.castShadow = true;
        hairGrp.add(cone);
      }
    } else if (style === 'male_samurai') {
      // Sleek swept-back samurai crown + golden-tied high topknot + flowing tail!
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.054, 14, 12), hairMat);
      knot.position.set(0, 0.154, -0.055);
      knot.scale.set(0.95, 1.05, 1.15);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.011, 8, 16), goldMat);
      band.position.set(0, 0.130, -0.045);
      band.rotation.x = Math.PI / 2 - 0.35;
      hairGrp.add(knot, band);
      addLock(0.032, 0.008, 0.22, [0, 0.148, -0.088], [-0.52, 0, 0], 1.15, 0.85);
      for (const s of [-1, 1]) {
        addLock(0.018, 0.004, 0.095, [s * 0.100, 0.044, 0.040], [0.06, 0, s * -0.08], 0.8, 0.6);
      }
    } else if (style === 'male_wavy') {
      // Shoulder-length wavy knight hair!
      addLock(0.028, 0.006, 0.082, [-0.054, 0.098, 0.088], [0.18, 0, 0.44], 1.2, 0.50);
      addLock(0.028, 0.006, 0.082, [0.054, 0.098, 0.088], [0.18, 0, -0.44], 1.2, 0.50);
      for (let i = -3; i <= 3; i++) {
        const ang = (i / 3) * 1.35;
        const bx = Math.sin(ang) * 0.118;
        const bz = -Math.cos(ang) * 0.108 - 0.01;
        addLock(0.036, 0.014, 0.24, [bx, 0.032, bz], [-0.18, ang, 0], 1.15, 0.72);
      }
    }

    // === 5 FEMININE FEMALE HAIRSTYLES (All keep eyes 100% visible & bright!) ===
    else if (style === 'female_long_flow') {
      // Soft arched side-parted curtain bangs ABOVE eyes + long flowing silky hair!
      addLock(0.026, 0.006, 0.072, [-0.056, 0.096, 0.082], [0.16, -0.22, 0.58], 1.25, 0.45);
      addLock(0.026, 0.006, 0.072, [0.056, 0.096, 0.082], [0.16, 0.22, -0.58], 1.25, 0.45);
      // Long graceful cheek & collarbone framing locks
      for (const s of [-1, 1]) {
        addLock(0.026, 0.009, 0.26, [s * 0.108, 0.056, 0.032], [0.08, 0, s * -0.10], 1.0, 0.65);
        addLock(0.034, 0.012, 0.34, [s * 0.112, 0.044, -0.020], [-0.08, 0, s * -0.12], 1.10, 0.75);
      }
      // Silky flowing back curtain cascade!
      for (let i = -2; i <= 2; i++) {
        const ang = (i / 2) * 0.85;
        const bx = Math.sin(ang) * 0.108;
        const bz = -Math.cos(ang) * 0.104 - 0.014;
        addLock(0.046, 0.022, 0.42 - Math.abs(i) * 0.02, [bx, 0.042, bz], [-0.20, ang * 0.5, 0], 1.25, 0.72);
      }
    } else if (style === 'female_ponytail') {
      // High bouncy feminine ponytail + golden ribbon bow + soft side-swept bangs above eyes!
      addLock(0.025, 0.006, 0.068, [-0.054, 0.096, 0.082], [0.16, -0.20, 0.56], 1.22, 0.45);
      addLock(0.025, 0.006, 0.068, [0.054, 0.096, 0.082], [0.16, 0.20, -0.56], 1.22, 0.45);
      for (const s of [-1, 1]) {
        addLock(0.018, 0.005, 0.145, [s * 0.106, 0.052, 0.036], [0.10, 0, s * -0.08], 0.85, 0.58);
      }
      // Golden bow & tie high at back crown
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.011, 8, 16), goldMat);
      tie.position.set(0, 0.098, -0.114);
      tie.rotation.x = 0.55;
      hairGrp.add(tie);
      for (const s of [-1, 1]) {
        const bow = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.068, 6), goldMat);
        bow.position.set(s * 0.036, 0.102, -0.122);
        bow.rotation.z = s * 1.25;
        hairGrp.add(bow);
      }
      // Voluminous arching long ponytail
      const tailTop = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), hairMat);
      tailTop.position.set(0, 0.106, -0.144);
      tailTop.scale.set(0.95, 1.0, 1.15);
      hairGrp.add(tailTop);
      addLock(0.052, 0.014, 0.39, [0, 0.098, -0.162], [-0.30, 0, 0], 1.15, 0.90);
      addLock(0.036, 0.009, 0.34, [-0.028, 0.088, -0.154], [-0.26, -0.15, 0.12], 1.0, 0.80);
      addLock(0.036, 0.009, 0.34, [0.028, 0.088, -0.154], [-0.26, 0.15, -0.12], 1.0, 0.80);
    } else if (style === 'female_bob') {
      // Cute rounded chin-length feminine bob + airy side bangs above eyes + golden hairpin!
      addLock(0.026, 0.006, 0.066, [-0.052, 0.096, 0.084], [0.14, -0.18, 0.52], 1.25, 0.45);
      addLock(0.026, 0.006, 0.066, [0.050, 0.096, 0.084], [0.14, 0.18, -0.54], 1.25, 0.45);
      // Curved rounded bob volume hugging cheeks & nape
      for (let i = -3; i <= 3; i++) {
        const ang = (i / 3) * 1.48;
        const bx = Math.sin(ang) * 0.116;
        const bz = -Math.cos(ang) * 0.106 - 0.010;
        addLock(0.042, 0.026, 0.165, [bx, 0.046, bz], [0.05, ang, 0], 1.15, 0.80);
      }
      // Delicate golden hairpin accent on left temple
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.012, 0.010), goldMat);
      pin.position.set(0.092, 0.074, 0.068);
      pin.rotation.set(0, 0.65, -0.22);
      hairGrp.add(pin);
    } else if (style === 'female_twin_tails') {
      // Symmetrical long twin-tails with golden hair ribbons + airy bangs above eyes!
      addLock(0.024, 0.006, 0.066, [-0.052, 0.096, 0.084], [0.16, -0.18, 0.52], 1.20, 0.45);
      addLock(0.024, 0.006, 0.066, [0.052, 0.096, 0.084], [0.16, 0.18, -0.52], 1.20, 0.45);
      for (const s of [-1, 1]) {
        const tie = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.010, 8, 16), goldMat);
        tie.position.set(s * 0.118, 0.084, -0.026);
        tie.rotation.y = s * 0.85;
        hairGrp.add(tie);
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), hairMat);
        puff.position.set(s * 0.138, 0.084, -0.034);
        hairGrp.add(puff);
        addLock(0.044, 0.012, 0.36, [s * 0.152, 0.078, -0.042], [-0.14, 0, s * -0.24], 1.05, 0.85);
      }
    } else if (style === 'female_princess_braid') {
      // Royal Zelda braided crown + long flowing locks + shimmering Aether crystal hairpin!
      const braidBand = new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.017, 8, 22), hairMat);
      braidBand.rotation.x = Math.PI / 2 - 0.24;
      braidBand.position.set(0, 0.084, -0.008);
      hairGrp.add(braidBand);
      const goldBand = new THREE.Mesh(new THREE.TorusGeometry(0.120, 0.007, 6, 22), goldMat);
      goldBand.rotation.x = Math.PI / 2 - 0.24;
      goldBand.position.set(0, 0.088, -0.008);
      hairGrp.add(goldBand);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.020, 0), aetherGlow);
      gem.position.set(0.075, 0.084, 0.088);
      hairGrp.add(gem);
      // Soft princess framing locks + long flowing back hair
      addLock(0.025, 0.006, 0.068, [-0.056, 0.094, 0.082], [0.16, -0.20, 0.56], 1.22, 0.45);
      addLock(0.025, 0.006, 0.068, [0.056, 0.094, 0.082], [0.16, 0.20, -0.56], 1.22, 0.45);
      for (const s of [-1, 1]) {
        addLock(0.024, 0.008, 0.26, [s * 0.106, 0.052, 0.032], [0.08, 0, s * -0.10], 1.0, 0.65);
      }
      for (let i = -2; i <= 2; i++) {
        const ang = (i / 2) * 0.82;
        const bx = Math.sin(ang) * 0.108;
        const bz = -Math.cos(ang) * 0.104 - 0.014;
        addLock(0.046, 0.020, 0.44, [bx, 0.042, bz], [-0.22, ang * 0.45, 0], 1.25, 0.72);
      }
    }

    headMount.add(hairGrp);
  }

  /**
   * Customizable Bottoms (Celana Panjang, Celana Pendek, Rok Lipit, Rok Panjang, Pelindung Ksatria!)
   */
  _buildBottomGear(hipsMount, bottomStyle, isFemale, tunicMat, capeMat, pantsMat, skinMat, goldMat, leatherMat, createAlignedMount) {
    if (bottomStyle === 'pleated_skirt') {
      // Stylized Zelda / Messenger A-line pleated adventure skirt cleanly anchored at natural waist (zero clipping!)
      const skirtGrp = new THREE.Group();
      skirtGrp.position.set(0, isFemale ? 0.11 : 0.05, 0);

      const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.172, 0.060, 20), leatherMat);
      belt.scale.set(1.06, 1, 0.90);
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.046, 0.022), goldMat);
      buckle.position.set(0, 0, 0.154);
      skirtGrp.add(belt, buckle);

      const skirtGeo = new THREE.CylinderGeometry(0.172, 0.335, 0.42, 24, 2, false);
      const pos = skirtGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const ang = Math.atan2(z, x);
        const fDown = Math.max(0, (0.21 - y) / 0.42);
        const pleat = 1 + Math.sin(ang * 14) * 0.045 * fDown;
        pos.setXYZ(i, x * pleat * 1.06, y, z * pleat * 0.96);
      }
      skirtGeo.computeVertexNormals();
      const skirt = new THREE.Mesh(skirtGeo, tunicMat);
      skirt.position.y = -0.22;
      skirt.castShadow = true;
      skirt.receiveShadow = true;
      skirtGrp.add(skirt);

      const hem = new THREE.Mesh(new THREE.TorusGeometry(0.332, 0.011, 8, 32), goldMat);
      hem.rotation.x = Math.PI / 2;
      hem.scale.set(1.06, 0.96, 1);
      hem.position.y = -0.425;
      skirtGrp.add(hem);

      hipsMount.add(skirtGrp);
    } else if (bottomStyle === 'long_skirt') {
      // Elegant full-coverage royal A-line long skirt with golden waist sash & hem (zero hip/leg clipping!)
      const gownGrp = new THREE.Group();
      gownGrp.position.set(0, isFemale ? 0.11 : 0.05, 0);

      const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.164, 0.178, 0.068, 22), goldMat);
      belt.scale.set(1.06, 1, 0.92);
      gownGrp.add(belt);

      const gownGeo = new THREE.CylinderGeometry(0.178, 0.365, 0.76, 26, 4, false);
      const pos = gownGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const ang = Math.atan2(z, x);
        const fDown = Math.max(0, (0.38 - y) / 0.76);
        const drape = 1 + Math.sin(ang * 10) * 0.035 * fDown;
        pos.setXYZ(i, x * drape * 1.06, y, z * drape * 0.98);
      }
      gownGeo.computeVertexNormals();
      const gown = new THREE.Mesh(gownGeo, capeMat);
      gown.position.y = -0.39;
      gown.castShadow = true;
      gown.receiveShadow = true;
      gownGrp.add(gown);

      const hem = new THREE.Mesh(new THREE.TorusGeometry(0.362, 0.012, 8, 34), goldMat);
      hem.rotation.x = Math.PI / 2;
      hem.scale.set(1.06, 0.98, 1);
      hem.position.y = -0.765;
      gownGrp.add(hem);

      hipsMount.add(gownGrp);
    } else if (bottomStyle === 'armored_greaves') {
      // Knight golden waist belt + dual sculpted hip armor tassets!
      const armGrp = new THREE.Group();
      armGrp.position.set(0, isFemale ? -0.02 : -0.03, 0);

      const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.164, 0.168, 0.065, 18), leatherMat);
      belt.scale.set(1.08, 1, 0.86);
      const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), goldMat);
      buckle.scale.set(1.1, 1.0, 0.45);
      buckle.position.set(0, 0, 0.150);
      armGrp.add(belt, buckle);

      // Front & side golden-trimmed knight tassets
      for (const side of [-1, 1]) {
        const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.24, 0.165), tunicMat);
        tasset.position.set(side * 0.162, -0.14, 0.0);
        tasset.rotation.z = side * -0.18;
        tasset.castShadow = true;
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.030, 0.174), goldMat);
        trim.position.set(side * 0.178, -0.25, 0.0);
        trim.rotation.z = side * -0.18;
        armGrp.add(tasset, trim);
      }
      const frontTabard = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, 0.024), tunicMat);
      frontTabard.position.set(0, -0.16, 0.145);
      frontTabard.rotation.x = -0.12;
      const frontGold = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.028, 0.028), goldMat);
      frontGold.position.set(0, -0.29, 0.162);
      armGrp.add(frontTabard, frontGold);

      hipsMount.add(armGrp);
    } else if (bottomStyle === 'shorts' && !isFemale) {
      // Male adventure knee-shorts: crisp cuffed shorts on upper legs + bare lower calves above boots!
      for (const side of ['l', 'r']) {
        const uLeg = this.bones.get(`upperleg${side}`);
        const lLeg = this.bones.get(`lowerleg${side}`);
        if (uLeg) {
          const uMount = createAlignedMount(uLeg, new THREE.Vector3(0, -0.22, 0));
          const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.095, 0.08, 12), pantsMat);
          cuff.castShadow = true;
          uMount.add(cuff);
        }
        if (lLeg) {
          const lMount = createAlignedMount(lLeg, new THREE.Vector3(0, -0.15, 0));
          const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.28, 12), skinMat);
          calf.castShadow = true;
          lMount.add(calf);
        }
      }
    }
  }

  _updateClothCape(t, horizontalSpeed, verticalVel) {
    if (!this.capeMesh || !this.capeBasePos) return;
    const pos = this.capeMesh.geometry.attributes.position;
    const base = this.capeBasePos;
    const len = this.capeMeta.len;
    const speedFactor = Math.min(1.0, horizontalSpeed / 10.5);
    const fallFactor = verticalVel < -0.5 ? Math.min(1.0, -verticalVel / 14) : 0;
    const billowBack = 0.06 + speedFactor * 0.54 + fallFactor * 0.40;
    const liftUp = speedFactor * 0.22 + fallFactor * 0.48;
    const waveFreq = 4.6 + speedFactor * 5.2;
    const waveAmp = 0.024 + speedFactor * 0.056 + fallFactor * 0.036;

    for (let i = 0; i < pos.count; i++) {
      const bx = base[i * 3];
      const by = base[i * 3 + 1];
      const bz = base[i * 3 + 2];
      const f = Math.max(0, Math.min(1, -by / len));
      const f2 = f * f;
      const waveZ = Math.sin(t * waveFreq - f * 4.8 + bx * 4.2) * waveAmp * f;
      const waveX = Math.cos(t * (waveFreq * 0.72) - f * 3.4) * (waveAmp * 0.42) * f2;
      pos.setXYZ(i, bx + waveX, by + f2 * liftUp, bz - f2 * billowBack + waveZ);
    }
    pos.needsUpdate = true;
    this.capeMesh.geometry.computeVertexNormals();
  }

  setAvatar(avatarConfig, overrideCostumeColors = null) {
    if (!avatarConfig) return;
    const prev = this.avatar;
    const next = normalizeAvatarConfig(avatarConfig);
    const nextColors = Object.assign({}, next.colors, overrideCostumeColors || {});

    const structuralChanged =
      !this.characterModel ||
      !prev ||
      prev.gender !== next.gender ||
      prev.hairStyle !== next.hairStyle ||
      prev.facialHair !== next.facialHair ||
      prev.outfitStyle !== next.outfitStyle ||
      prev.bottomStyle !== next.bottomStyle ||
      prev.capeStyle !== next.capeStyle ||
      prev.backGear !== next.backGear ||
      prev.modelId !== next.modelId;

    this.avatar = next;
    this.colors = nextColors;

    if (!structuralChanged) {
      // Zero-flicker instant live update for gender-aware bodyType & all color swaps (The Sims CAS feel!)
      this._applyBodyProportions();
      this.applyCostume(this.colors);
      return;
    }

    this._loadRiggedCharacter();
    this._tryAttachGlbModel();
  }

  applyCostume(colors) {
    if (!colors) return;
    Object.assign(this.colors, colors);
    const setSlot = (slot, hex) => {
      if (!hex || !this.materialSlots[slot]) return;
      for (const m of this.materialSlots[slot]) m.color.set(hex);
    };
    setSlot('tunic', this.colors.tunic);
    setSlot('tunicTrim', this.colors.tunicTrim);
    setSlot('skin', this.colors.skin);
    setSlot('hair', this.colors.hair);
    setSlot('eyeIris', this.colors.eyeIris);
    setSlot('pants', this.colors.pants);
    setSlot('boots', this.colors.boots);
    setSlot('shirt', this.colors.shirt);
    setSlot('cape', this.colors.cape);
    if (this.capeMesh && this.capeMesh.material && this.colors.cape) {
      this.capeMesh.material.color.set(this.colors.cape);
    }
  }

  setNametag(name, avatarName = null, avatarRole = null) {
    if (this.nametagSprite) {
      this.root.remove(this.nametagSprite);
      this.nametagSprite.material.map.dispose();
      this.nametagSprite.material.dispose();
      this.nametagSprite = null;
    }
    if (!name) return;

    const avName = avatarName || (this.avatar && this.avatar.name) || '';
    const avRole = avatarRole || (this.avatar && this.avatar.role) || '';
    const subLabel = avRole ? `✦ ${avRole}` : (avName ? `✦ ${avName}` : '');

    const canvas = document.createElement('canvas');
    canvas.width = 420;
    canvas.height = subLabel ? 104 : 72;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = 'rgba(13, 24, 44, 0.78)';
    ctx.strokeStyle = 'rgba(240, 196, 92, 0.88)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(12, 8, canvas.width - 24, canvas.height - 16, 22);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (subLabel) {
      ctx.font = '700 29px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#fff9e6';
      ctx.fillText(String(name).slice(0, 20), canvas.width / 2, 37);
      ctx.font = '600 20px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#5cf5e0';
      ctx.fillText(subLabel.slice(0, 30), canvas.width / 2, 71);
    } else {
      ctx.font = '700 28px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#fff9e6';
      ctx.fillText(String(name).slice(0, 20), canvas.width / 2, canvas.height / 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    this.nametagSprite = new THREE.Sprite(mat);
    const hasTallHat = this.avatar && this.avatar.outfitStyle === 'mage';
    this.nametagSprite.position.set(0, hasTallHat ? 2.58 : 2.32, 0);
    this.nametagSprite.scale.set(2.15, subLabel ? 0.54 : 0.38, 1);
    this.root.add(this.nametagSprite);
  }

  showEmoteBubble(emoji, duration = 3.2) {
    if (this.emoteBubbleSprite) {
      this.root.remove(this.emoteBubbleSprite);
      this.emoteBubbleSprite.material.map.dispose();
      this.emoteBubbleSprite.material.dispose();
      this.emoteBubbleSprite = null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = 'rgba(13, 24, 44, 0.85)';
    ctx.strokeStyle = '#f0c45c';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(64, 60, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = '56px system-ui, Apple Color Emoji, Segoe UI Emoji, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 64, 62);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    this.emoteBubbleSprite = new THREE.Sprite(mat);
    this.emoteBubbleSprite.position.set(0.68, 2.52, 0);
    this.emoteBubbleSprite.scale.set(0.68, 0.68, 1);
    this.root.add(this.emoteBubbleSprite);
    this.emoteBubbleTimer = duration;
  }

  setShopAccessory(accId) {
    const next = accId || null;
    if (this.shopAccessory === next) return;
    this.shopAccessory = next;
    this._loadRiggedCharacter();
  }

  setBuffVisuals(buffs) {
    const hasShield = !!(buffs && buffs.shield > 0);
    const hasFury = !!(buffs && buffs.fury > 0);

    if (hasShield && !this.shieldDome) {
      this.shieldDome = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.12, 2),
        new THREE.MeshBasicMaterial({
          color: 0x38f0ff,
          transparent: true,
          opacity: 0.22,
          wireframe: true
        })
      );
      this.shieldDome.position.y = 1.05;
      this.root.add(this.shieldDome);
    }
    if (this.shieldDome) this.shieldDome.visible = hasShield;

    if (hasFury && !this.furyRing) {
      this.furyRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.75, 0.055, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xff8a2b, transparent: true, opacity: 0.85 })
      );
      this.furyRing.rotation.x = Math.PI / 2;
      this.furyRing.position.y = 0.18;
      this.root.add(this.furyRing);
    }
    if (this.furyRing) this.furyRing.visible = hasFury;
  }

  update(dt, animState = 'idle', horizontalSpeed = 0, verticalVel = 0) {
    this.animTime += dt;
    const t = this.animTime;

    if (this.emoteBubbleSprite) {
      this.emoteBubbleTimer -= dt;
      const pulse = 1 + Math.sin(t * 7) * 0.08;
      this.emoteBubbleSprite.scale.setScalar(0.68 * pulse);
      if (this.emoteBubbleTimer <= 0) {
        this.root.remove(this.emoteBubbleSprite);
        this.emoteBubbleSprite.material.map.dispose();
        this.emoteBubbleSprite.material.dispose();
        this.emoteBubbleSprite = null;
      }
    }

    if (this.shieldDome && this.shieldDome.visible) {
      this.shieldDome.rotation.y += dt * 1.4;
      this.shieldDome.rotation.x = Math.sin(t * 2) * 0.18;
    }
    if (this.furyRing && this.furyRing.visible) {
      this.furyRing.rotation.z -= dt * 3.5;
      this.furyRing.position.y = 0.18 + Math.sin(t * 6) * 0.08;
    }
    if (this.shopHaloMesh) {
      this.shopHaloMesh.rotation.z += dt * 1.6;
      this.shopHaloMesh.position.y = 0.25 + Math.sin(t * 3.0) * 0.016;
    }
    if (this.shopWings && this.shopWings.length) {
      for (const w of this.shopWings) {
        w.pivot.rotation.y = w.side * (0.18 + Math.sin(t * 4.2) * 0.22);
      }
    }

    if (this.glbInstance) {
      this.glbInstance.update(dt, animState, horizontalSpeed);
      return;
    }

    if (this.driver) {
      this.driver.update(dt, animState, horizontalSpeed);
    }

    if (this.staffOrb) {
      this.staffOrb.rotation.y = t * 2.4;
      this.staffOrb.rotation.x = Math.sin(t * 1.8) * 0.3;
    }

    this._updateClothCape(t, horizontalSpeed, verticalVel);
  }
}

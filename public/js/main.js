import * as THREE from 'three';
import { createProceduralTextures } from './textures.js';
import { SkyEnvironment } from './skyEnvironment.js';
import { HumanCharacter, DEFAULT_CUSTOM_AVATAR, CUSTOMIZATION_CATALOG, normalizeAvatarConfig } from './humanCharacter.js';
import { WorldBuilder } from './worldBuilder.js';
import { ParticleSystem } from './particles.js';
import { PlayerController } from './playerController.js';
import { NpcManager } from './npcManager.js';
import { AudioManager } from './audioManager.js';
import { GmMapEditor } from './gmMapEditor.js';
import { MobileControls, isMobileDevice, isPortraitPhone, requestLandscapeMode } from './mobileControls.js';
import { CombatManager, POWERUP_SPECS } from './combatManager.js';
import { PetCompanion } from './petCompanion.js';

// ======================== STATE ========================

function loadSavedCustomAvatar() {
  try {
    const raw = localStorage.getItem('aetheris_custom_avatar');
    if (raw) return normalizeAvatarConfig(JSON.parse(raw));
  } catch (e) {}
  return normalizeAvatarConfig(DEFAULT_CUSTOM_AVATAR);
}

const state = {
  authToken: localStorage.getItem('aetheris_auth_token') || null,
  isAuthenticated: false,
  isGm: false,
  authMode: 'login',
  playerId: localStorage.getItem('aetheris_player_id') || 'pf-' + Math.random().toString(36).slice(2, 10),
  username: localStorage.getItem('aetheris_username') || '',
  selectedAvatarId: localStorage.getItem('aetheris_avatar_id') || 'kael_pathfinder',
  customAvatar: loadSavedCustomAvatar(),
  creatorTab: 'base',
  shopCategory: 'uniform',
  focusedTraitKey: 'gender',
  showcaseAnim: 'idle',
  showcaseCamMode: 'full',
  hasEnteredGame: false,
  showcaseYaw: 0.18,
  showcaseTargetYaw: 0.18,
  showcaseCamPos: new THREE.Vector3(0.68, 2.72, 12.95),
  showcaseCamLook: new THREE.Vector3(0.68, 2.52, 10),
  gmToken: sessionStorage.getItem('aetheris_gm_token') || null,
  player: null,
  avatars: [],
  costumes: [],
  shopCatalog: [],
  missions: [],
  gmPool: [],
  gmStats: null,
  gmOnlinePlayers: [],
  serverConfig: { rewardMultiplier: 1, eventBanner: '' },
  rotation: null,
  hub: null,
  currentWorld: null,
  runStartMs: 0,
  collectedRelics: 0,
  totalRelics: 0,
  missionClearedThisRun: false,
  portalCooldown: 0,
  nearbyNpc: null,
  dialogOpen: false,
  playerHp: 100,
  playerMaxHp: 100,
  bonusDamage: 0,
  speedBonus: 0,
  attackCooldown: 0,
  activeBuffs: { fury: 0, shield: 0, haste: 0 }
};
localStorage.setItem('aetheris_player_id', state.playerId);

function authHeaders(extra = {}) {
  const h = Object.assign({}, extra);
  if (state.authToken) h['X-Auth-Token'] = state.authToken;
  return h;
}

const remotePlayers = new Map(); // socketId -> { character, targetPos, targetRotY, anim, speed, costumeId }

// ======================== THREE.JS CORE ========================

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobileDevice(), powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileDevice() ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 450);

const textures = createProceduralTextures();
HumanCharacter.setSharedTextures(textures);
HumanCharacter.setActiveCamera(camera);
const audio = new AudioManager();
const skyEnv = new SkyEnvironment(scene, textures, renderer);
const particles = new ParticleSystem(scene, textures.glow);
const worldBuilder = new WorldBuilder(scene, textures);
const combatManager = new CombatManager(scene, textures, particles, audio);
const petCompanion = new PetCompanion(scene, particles);
const npcManager = new NpcManager(scene);
const localCharacter = new HumanCharacter();
const controller = new PlayerController(localCharacter, camera, canvas, textures.shadow, particles, audio);
controller.attachToScene(scene);
const mobileControls = new MobileControls(controller);

// Expose renderer & scene for lighting/PBR verification probes
Object.assign(window, { renderer, scene });

function syncMobileOrientation() {
  const overlay = document.getElementById('rotate-overlay');
  if (!overlay) return;
  // Never cover the Splash Screen logo while loading!
  const splash = document.getElementById('splash-screen');
  const splashVisible = splash && !splash.classList.contains('hidden') && !splash.classList.contains('fade-out');
  const shouldPrompt = !splashVisible && isPortraitPhone();
  overlay.classList.toggle('hidden', !shouldPrompt);
  if (state.hasEnteredGame) {
    controller.inputEnabled = !shouldPrompt;
  }
}

function handleViewportResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  syncMobileOrientation();
}

window.addEventListener('resize', handleViewportResize);
window.addEventListener('orientationchange', () => {
  setTimeout(handleViewportResize, 120);
});
if (window.screen && window.screen.orientation && window.screen.orientation.addEventListener) {
  window.screen.orientation.addEventListener('change', () => {
    setTimeout(handleViewportResize, 120);
  });
}

// ======================== SOCKET.IO MULTIPLAYER ========================

const socket = window.io();

function getAvatarPreset(avatarId) {
  return state.avatars.find((a) => a.id === avatarId) || state.avatars[0] || null;
}

function getCostumeColors(costumeId) {
  if (!costumeId || costumeId === 'default_avatar') return null;
  const found = state.costumes.find((c) => c.id === costumeId);
  return found ? found.colors : null;
}

function clearRemotePlayers() {
  for (const rp of remotePlayers.values()) {
    scene.remove(rp.character.root);
  }
  remotePlayers.clear();
}

function addOrUpdateRemotePlayer(p) {
  if (!p || p.socketId === socket.id) return;
  let rp = remotePlayers.get(p.socketId);
  const avatarConfig = p.customAvatar ? normalizeAvatarConfig(p.customAvatar) : getAvatarPreset(p.avatarId);
  const avatarSig = JSON.stringify(avatarConfig || {});
  const overrideColors = getCostumeColors(p.costumeId);

  if (!rp) {
    const ch = new HumanCharacter({
      username: p.username || 'Pathfinder',
      avatar: avatarConfig,
      colors: overrideColors
    });
    ch.root.position.set(...(p.pos || [0, 3, 0]));
    scene.add(ch.root);
    rp = {
      character: ch,
      targetPos: new THREE.Vector3(...(p.pos || [0, 3, 0])),
      targetRotY: p.rotY || 0,
      anim: p.anim || 'idle',
      speed: p.speed || 0,
      username: p.username || 'Pathfinder',
      avatarId: p.avatarId || 'kael_custom',
      avatarSig,
      costumeId: p.costumeId
    };
    remotePlayers.set(p.socketId, rp);
  } else {
    if (Array.isArray(p.pos)) rp.targetPos.set(p.pos[0], p.pos[1], p.pos[2]);
    if (typeof p.rotY === 'number') rp.targetRotY = p.rotY;
    if (p.anim) rp.anim = p.anim;
    if (typeof p.speed === 'number') rp.speed = p.speed;
    let tagNeedsUpdate = false;
    if (p.username && p.username !== rp.username) {
      rp.username = p.username;
      tagNeedsUpdate = true;
    }
    if (avatarSig !== rp.avatarSig) {
      rp.avatarSig = avatarSig;
      rp.avatarId = p.avatarId || 'kael_custom';
      rp.costumeId = p.costumeId;
      rp.character.setAvatar(avatarConfig, overrideColors);
      tagNeedsUpdate = true;
    } else if (p.costumeId !== undefined && p.costumeId !== rp.costumeId) {
      rp.costumeId = p.costumeId;
      if (p.costumeId === 'default_avatar') {
        rp.character.setAvatar(avatarConfig, null);
      } else {
        rp.character.applyCostume(overrideColors);
      }
    }
    if (tagNeedsUpdate) {
      rp.character.setNametag(rp.username, avatarConfig && avatarConfig.name, avatarConfig && avatarConfig.role);
    }
  }
}

socket.on('room_joined', (data) => {
  clearRemotePlayers();
  loadWorldIntoScene(data.world);
  if (Array.isArray(data.activeBridges)) {
    data.activeBridges.forEach((bId) => worldBuilder.activateBridge(bId));
  }
  if (Array.isArray(data.players)) {
    data.players.forEach(addOrUpdateRemotePlayer);
  }
  updateOnlineCounter(data.onlineCount || 1);
});

socket.on('player_joined', (p) => {
  addOrUpdateRemotePlayer(p);
  addChatLine({ system: true, text: `${p.username} bergabung ke area ini.` });
});

socket.on('player_moved', (p) => {
  addOrUpdateRemotePlayer(p);
});

socket.on('player_left', ({ socketId, username }) => {
  const rp = remotePlayers.get(socketId);
  if (rp) {
    scene.remove(rp.character.root);
    remotePlayers.delete(socketId);
    if (username) {
      addChatLine({ system: true, text: `${username} keluar dari area.` });
    }
  }
});

// Immediately disconnect cleanly when closing/refreshing tab so no ghost player lingers!
window.addEventListener('pagehide', () => {
  if (socket && socket.connected) socket.disconnect();
});
window.addEventListener('beforeunload', () => {
  if (socket && socket.connected) socket.disconnect();
});

// Re-sync cleanly if player returns to a tab that was idle in the background
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && state.hasEnteredGame && state.currentWorld) {
    if (!socket.connected) socket.connect();
    socket.emit('join_room', {
      roomId: state.currentWorld.id,
      playerId: state.playerId,
      username: state.username,
      avatarId: state.selectedAvatarId,
      customAvatar: state.customAvatar
    });
  }
});

socket.on('online_count', ({ count }) => {
  updateOnlineCounter(count);
});

socket.on('bridge_activated', ({ bridgeId, by }) => {
  if (worldBuilder.activateBridge(bridgeId)) {
    showToast(`Jembatan Cahaya diaktifkan oleh ${by}!`, 'info');
  }
});

socket.on('chat_broadcast', (msg) => {
  addChatLine(msg);
});

socket.on('player_emote_broadcast', ({ socketId, emote, emoji }) => {
  if (socketId === socket.id) return;
  const rp = remotePlayers.get(socketId);
  if (rp) {
    rp.anim = emote;
    rp.character.showEmoteBubble(emoji || '✨', 3.4);
    particles.burst(new THREE.Vector3(rp.character.root.position.x, rp.character.root.position.y + 1.3, rp.character.root.position.z), {
      count: 14,
      color: emote === 'emote_dance' ? 0x52fff0 : 0xffdf70,
      speed: 3.4,
      size: 0.34,
      upward: 2.2,
      life: 0.65
    });
  }
});

socket.on('missions_updated', ({ reason, missionTitle, missions, rotation, hub }) => {
  state.missions = missions || state.missions;
  if (rotation) state.rotation = rotation;
  if (hub) state.hub = hub;
  renderMissionBoard();
  updateRotationBanner();

  // If player is currently standing in the Skyward Hub, live-update the 3 physical Mission Portals!
  if (state.currentWorld && state.currentWorld.id === 'skyward-hub' && hub) {
    state.currentWorld = hub;
    worldBuilder.build(hub);
  }

  let text = 'Jadwal misi Guild diperbarui.';
  if (reason === 'auto_rotated' || reason === 'gm_rotated') {
    text = `Siklus #${rotation ? rotation.cycleNumber : ''}: misi baru telah dibuka di Teras Portal.`;
  } else if (reason === 'gm_added' && missionTitle) {
    text = `Misi baru "${missionTitle}" telah ditambahkan ke Guild.`;
  } else if (reason === 'schedule_updated') {
    text = 'Jadwal rotasi misi telah diperbarui.';
  }
  showToast(text, 'gold');
});

socket.on('mission_completed_ack', (res) => {
  state.player = res.player;
  audio.playVictory();
  updateProfileHUD();
  syncLobbyAuthUI();
  showVictoryModal(res);
});

socket.on('monster_reward_ack', (res) => {
  if (res && res.player) {
    state.player = res.player;
    updateProfileHUD();
    syncLobbyAuthUI();
    showToast(`${res.monsterName || 'Monster'} dikalahkan · +${res.coinsEarned} Koin, +${res.xpEarned} XP`, 'gold');
  }
});

let gmAnnTimer = null;
socket.on('gm_announcement', ({ text }) => {
  const banner = document.getElementById('gm-announcement-banner');
  document.getElementById('gm-announcement-text').textContent = text;
  banner.classList.remove('hidden');
  audio.playCheckpoint();
  clearTimeout(gmAnnTimer);
  gmAnnTimer = setTimeout(() => banner.classList.add('hidden'), 7000);
});

socket.on('server_config_updated', ({ serverConfig }) => {
  state.serverConfig = serverConfig || { rewardMultiplier: 1, eventBanner: '' };
  updateEventBadge();
});

socket.on('gm_gift_received', ({ amount, player }) => {
  state.player = player;
  audio.playVictory();
  updateProfileHUD();
  showToast(`🎁 Game Master menghadiahimu +${amount} Koin!`, 'gold');
});

socket.on('gm_force_hub', ({ reason }) => {
  showToast(reason || 'Kamu dipanggil ke Hub oleh Game Master.', 'gold');
  joinRoom('skyward-hub');
});

// ======================== WORLD & MISSION FLOW ========================

function joinRoom(roomId) {
  closeAllModals();
  state.portalCooldown = 1.6;
  socket.emit('join_room', {
    roomId,
    playerId: state.playerId,
    username: state.username,
    avatarId: state.selectedAvatarId,
    customAvatar: state.customAvatar
  });
}

function loadWorldIntoScene(world) {
  state.currentWorld = world;
  state.collectedRelics = 0;
  state.missionClearedThisRun = false;
  state.runStartMs = performance.now();

  skyEnv.applyTheme(world.environment);
  audio.setWorldTheme(world.environment && world.environment.theme);
  worldBuilder.build(world);
  combatManager.spawnForWorld(world);
  npcManager.spawnForWorld(world.id);
  closeNpcDialog();
  controller.setSpawn(world.spawn || [0, 3, 0], world.environment && world.environment.gravity);
  recalcPlayerStats(true);

  // Determine required relic count from mission objectives
  const collectObj = (world.objectives || []).find((o) => o.type === 'collect');
  state.totalRelics = collectObj ? collectObj.requiredCount : worldBuilder.relics.length;

  document.getElementById('hud-world-title').textContent = world.title;
  document.getElementById('hud-world-sub').textContent = world.subtitle || '';
  const isMission = world.category !== 'hub';
  document.getElementById('btn-return-hub').classList.toggle('hidden', !isMission);
  document.getElementById('mission-tracker').classList.toggle('hidden', !isMission);
  updateObjectiveTracker();
  showToast(isMission ? `Memulai Misi: ${world.title}` : 'Selamat datang di Skyward Guild Hub!', 'info');
}

function updateObjectiveTracker() {
  const world = state.currentWorld;
  if (!world || world.category === 'hub') return;

  const list = document.getElementById('objective-list');
  list.innerHTML = '';

  const relicsDone = state.collectedRelics >= state.totalRelics;
  const hasBoss = combatManager.hasBossInWorld();
  const bossDone = combatManager.isBossDefeated();

  if (state.totalRelics > 0) {
    const li = document.createElement('li');
    li.className = relicsDone ? 'done' : '';
    li.innerHTML = `<span class="obj-check">${relicsDone ? '✓' : '◆'}</span> Kumpulkan Kristal/Relik Aether <strong>${state.collectedRelics}/${state.totalRelics}</strong>`;
    list.appendChild(li);
  }

  if (hasBoss) {
    const bossObj = (world.objectives || []).find((o) => o.type === 'defeat_boss');
    const bLi = document.createElement('li');
    bLi.className = bossDone ? 'done' : 'ready';
    bLi.innerHTML = `<span class="obj-check">${bossDone ? '✓' : '★'}</span> ${escapeHtml((bossObj && bossObj.label) || 'Kalahkan Raja Monster')}`;
    list.appendChild(bLi);
  }

  const goalLi = document.createElement('li');
  goalLi.className = state.missionClearedThisRun ? 'done' : (relicsDone && bossDone ? 'ready' : '');
  goalLi.innerHTML = `<span class="obj-check">${state.missionClearedThisRun ? '✓' : '◎'}</span> Masuki Gerbang Portal Puncak`;
  list.appendChild(goalLi);
}

function checkWorldInteractions() {
  const p = controller.pos;

  // 1. Collect Aether Relics
  for (const r of worldBuilder.relics) {
    if (r.collected) continue;
    if (p.distanceTo(r.obj.position) < 1.85) {
      r.collected = true;
      r.obj.visible = false;
      state.collectedRelics += 1;
      audio.playRelic();
      particles.burst(r.obj.position, { count: 22, color: 0x52fff0, speed: 5.2, size: 0.45, upward: 3.0, life: 0.75 });
      updateObjectiveTracker();
      if (state.collectedRelics >= state.totalRelics) {
        showToast('Semua Relik terkumpul! Menuju Gerbang Portal Puncak!', 'gold');
      } else {
        showToast(`Relik Aether ditemukan (${state.collectedRelics}/${state.totalRelics})`, 'info');
      }
    }
  }

  // 2. Waystone Checkpoints
  for (const cp of worldBuilder.checkpoints) {
    if (cp.activated) continue;
    if (p.distanceTo(cp.triggerPos) < cp.radius) {
      cp.activated = true;
      cp.crystalMat.color.set('#ffe46b');
      cp.crystalMat.emissive.set('#ffae19');
      cp.crystalMat.emissiveIntensity = 1.45;
      controller.setCheckpoint(cp.pos);
      audio.playCheckpoint();
      particles.burst(cp.pos, { count: 24, color: 0xffe46b, speed: 4.8, size: 0.48, upward: 3.5, life: 0.8 });
      showToast('Waystone Checkpoint diaktifkan!', 'gold');
    }
  }

  // 3. Rune Switches (synced co-op via Socket.IO!)
  for (const sw of worldBuilder.switches) {
    if (sw.activated) continue;
    if (p.distanceTo(sw.pos) < sw.radius + 0.6) {
      worldBuilder.activateBridge(sw.bridgeId);
      socket.emit('activate_switch', { bridgeId: sw.bridgeId });
      audio.playSwitch();
      particles.burst(sw.pos, { count: 24, color: 0x38ffd6, speed: 5.0, size: 0.45, upward: 3.2, life: 0.8 });
      showToast('Rune diaktifkan! Jembatan Cahaya telah terbuka!', 'gold');
    }
  }

  // 4. Hub Mission Portals
  if (state.portalCooldown <= 0) {
    for (const portal of worldBuilder.portals) {
      if (p.distanceTo(portal.pos) < portal.radius) {
        audio.playPortal();
        joinRoom(portal.missionId);
        return;
      }
    }
  }

  // 5. Mission Goal Portal
  if (!state.missionClearedThisRun && state.currentWorld && state.currentWorld.category !== 'hub') {
    for (const gp of worldBuilder.goalPortals) {
      if (p.distanceTo(gp.pos) < gp.radius + 0.6) {
        if (state.collectedRelics < state.totalRelics) {
          if (state.portalCooldown <= 0) {
            state.portalCooldown = 2.0;
            showToast(`Kumpulkan ${state.totalRelics - state.collectedRelics} Relik Aether lagi sebelum masuk portal!`, 'warn');
          }
        } else if (!combatManager.isBossDefeated()) {
          if (state.portalCooldown <= 0) {
            state.portalCooldown = 2.0;
            showToast('Kalahkan Raja Monster terlebih dahulu untuk membuka Gerbang Portal Puncak!', 'warn');
          }
        } else {
          state.missionClearedThisRun = true;
          updateObjectiveTracker();
          particles.burst(gp.pos, { count: 36, color: 0xffdf70, speed: 6.5, size: 0.55, upward: 4.5, life: 1.0 });
          const elapsedMs = Math.round(performance.now() - state.runStartMs);
          socket.emit('complete_mission', { timeMs: elapsedMs });
        }
      }
    }
  }
}

// ======================== UI RENDERERS ========================

function updateOnlineCounter(count) {
  const onlineEl = document.getElementById('hud-online');
  if (onlineEl) {
    const span = onlineEl.querySelector('span');
    if (span) span.textContent = String(count);
    else onlineEl.textContent = `${count}`;
  }
  const statOnline = document.getElementById('gm-stat-online');
  if (statOnline) statOnline.textContent = String(count);
}

function updateEventBadge() {
  const pill = document.getElementById('hud-event-pill');
  if (!pill) return;
  const mult = (state.serverConfig && state.serverConfig.rewardMultiplier) || 1;
  if (mult > 1 && state.hasEnteredGame) {
    const label = state.serverConfig.eventBanner ? `${mult}x ${state.serverConfig.eventBanner}` : `${mult}x Bonus`;
    pill.textContent = label;
    pill.classList.remove('hidden');
  } else {
    pill.classList.add('hidden');
  }
  const statMult = document.getElementById('gm-stat-mult');
  if (statMult) statMult.textContent = `${mult}x`;
}

function showScreen(screenName) {
  const authEl = document.getElementById('auth-screen');
  const lobbyEl = document.getElementById('entry-screen');
  const hudEl = document.getElementById('hud-top');
  const chatEl = document.getElementById('chat-panel');
  const emoteEl = document.getElementById('emote-bar');
  const hintEl = document.getElementById('controls-hint');
  const atkEl = document.getElementById('btn-combat-attack');

  if (authEl) authEl.classList.toggle('hidden', screenName !== 'auth');
  if (lobbyEl) lobbyEl.classList.toggle('hidden', screenName !== 'lobby');

  const inGame = screenName === 'game';
  if (hudEl) hudEl.classList.toggle('hidden', !inGame);
  if (chatEl) chatEl.classList.toggle('hidden', !inGame);
  if (emoteEl) emoteEl.classList.toggle('hidden', !inGame);
  if (hintEl) hintEl.classList.toggle('hidden', !inGame);
  if (atkEl) atkEl.classList.toggle('hidden', !inGame);
  if (!inGame) {
    document.getElementById('mission-tracker').classList.add('hidden');
    document.getElementById('npc-prompt').classList.add('hidden');
    mobileControls.hide();
  } else {
    if (isMobileDevice() && chatEl) chatEl.classList.add('mobile-collapsed');
    mobileControls.show();
  }
}

function getEquippedWeaponItem() {
  const wId = (state.player && state.player.equippedWeapon) || 'wpn_sky_blade';
  return state.shopCatalog.find((x) => x.id === wId)
    || state.shopCatalog.find((x) => x.category === 'weapon')
    || { id: 'wpn_sky_blade', name: 'Pedang Langit', combat: { kind: 'melee', damage: 24, range: 3.4, cooldown: 0.42, color: '#52fff0' } };
}

function recalcPlayerStats(resetHp = false) {
  let maxHp = 100;
  let dmgBonus = 0;
  let spdBonus = 0;

  if (state.player) {
    const uni = state.shopCatalog.find((x) => x.id === state.player.equippedUniform);
    const acc = state.shopCatalog.find((x) => x.id === state.player.equippedAccessory);
    if (uni && uni.stats) {
      maxHp += uni.stats.maxHpBonus || 0;
      dmgBonus += uni.stats.damageBonus || 0;
      spdBonus += uni.stats.speedBonus || 0;
    }
    if (acc && acc.stats) {
      maxHp += acc.stats.maxHpBonus || 0;
      dmgBonus += acc.stats.damageBonus || 0;
      spdBonus += acc.stats.speedBonus || 0;
    }
    localCharacter.setShopAccessory(state.player.equippedAccessory || null);
    const petObj = state.shopCatalog.find((x) => x.id === state.player.equippedPet) || null;
    petCompanion.setPet(petObj);
  } else {
    petCompanion.setPet(null);
  }

  state.playerMaxHp = maxHp;
  state.bonusDamage = dmgBonus;
  state.speedBonus = spdBonus;
  if (resetHp || state.playerHp > maxHp || state.playerHp <= 0) {
    state.playerHp = maxHp;
  }

  const wpn = getEquippedWeaponItem();
  const wNameEl = document.getElementById('hud-weapon-name');
  if (wNameEl && wpn) wNameEl.textContent = wpn.name;
  updateCombatHUD();
}

function updateCombatHUD() {
  const fill = document.getElementById('hud-hp-fill');
  const txt = document.getElementById('hud-hp-text');
  const frac = Math.max(0, Math.min(1, state.playerHp / Math.max(1, state.playerMaxHp)));
  if (fill) {
    fill.style.width = `${Math.round(frac * 100)}%`;
    fill.classList.toggle('low', frac < 0.35);
  }
  if (txt) {
    txt.textContent = `${Math.ceil(state.playerHp)} / ${state.playerMaxHp} HP`;
  }

  const buffsRow = document.getElementById('hud-buffs-row');
  if (buffsRow) {
    let html = '';
    for (const key of ['fury', 'shield', 'haste']) {
      const rem = state.activeBuffs[key] || 0;
      if (rem > 0) {
        const sp = POWERUP_SPECS[key];
        html += `<span class="buff-chip" style="border-color:${sp.hex};color:${sp.hex}">${sp.shortLabel} · ${Math.ceil(rem)}d</span>`;
      }
    }
    buffsRow.innerHTML = html;
  }
}

function performPlayerAttack() {
  if (!state.hasEnteredGame || state.dialogOpen) return;
  if (state.attackCooldown > 0) return;

  const wpn = getEquippedWeaponItem();
  const baseCd = (wpn && wpn.combat && wpn.combat.cooldown) || 0.44;
  const cdMult = state.activeBuffs.haste > 0 ? 0.72 : 1.0;
  state.attackCooldown = baseCd * cdMult;

  const btn = document.getElementById('btn-combat-attack');
  if (btn) {
    btn.classList.add('cooldown');
    setTimeout(() => btn.classList.remove('cooldown'), Math.round(state.attackCooldown * 1000));
  }

  const animType = combatManager.performAttack(
    controller.pos,
    controller.facingYaw,
    wpn,
    state.bonusDamage,
    state.activeBuffs,
    (info) => {
      socket.emit('monster_defeated', info);
    }
  );
  controller.playAttackAnim(animType, 0.36);
}

function updateProfileHUD() {
  if (!state.player) return;
  document.getElementById('hud-username').textContent = state.player.username;
  document.getElementById('hud-level').textContent = `Lv.${state.player.level}`;
  document.getElementById('hud-coins').textContent = state.player.coins;
  if (state.player.customAvatar) {
    state.customAvatar = normalizeAvatarConfig(state.player.customAvatar);
    localStorage.setItem('aetheris_custom_avatar', JSON.stringify(state.customAvatar));
  }
  const override = getCostumeColors(state.player.equippedCostume);
  localCharacter.setAvatar(state.customAvatar, override);
  recalcPlayerStats(false);
  if (state.hasEnteredGame) {
    const outfitLabel = (CUSTOMIZATION_CATALOG.outfitStyles.find((o) => o.id === state.customAvatar.outfitStyle) || {}).label || 'Petualang';
    localCharacter.setNametag(state.player.username, 'Petualang', outfitLabel);
  }
}

function syncLobbyAuthUI() {
  const hintEl = document.getElementById('auth-mode-hint');
  const authBtn = document.getElementById('btn-auth-submit');
  const nameEl = document.getElementById('spotlight-name');
  const btnLobbyGm = document.getElementById('btn-lobby-gm');
  const btnHudGm = document.getElementById('btn-hud-gm');

  const isReg = state.authMode === 'register';
  if (hintEl) {
    hintEl.textContent = isReg
      ? 'Buat akun baru agar karakter, perlengkapan, dan riwayat misimu tersimpan di server.'
      : 'Masuk untuk memuat karakter, koin, perlengkapan, dan riwayat misimu dari server.';
  }
  if (authBtn) authBtn.textContent = isReg ? 'Daftar & Lanjut ke Karakter' : 'Masuk ke Lobi';
  document.querySelectorAll('.auth-mode-tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.authmode === state.authMode);
  });

  if (btnLobbyGm) btnLobbyGm.classList.toggle('hidden', !state.isGm);
  if (btnHudGm) btnHudGm.classList.toggle('hidden', !state.isGm);

  if (state.isAuthenticated && state.player) {
    const clears = Object.keys(state.player.completedMissions || {}).length;
    const acctNameEl = document.getElementById('lobby-acct-name');
    const acctLvlEl = document.getElementById('lobby-acct-level');
    const acctMetaEl = document.getElementById('lobby-acct-meta');
    if (acctNameEl) acctNameEl.textContent = state.player.username;
    if (acctLvlEl) acctLvlEl.textContent = state.isGm ? `GM · Lv.${state.player.level || 1}` : `Lv.${state.player.level || 1}`;
    if (acctMetaEl) acctMetaEl.textContent = `${clears} Misi · ${state.player.coins || 0} Koin`;
    if (nameEl) nameEl.textContent = state.player.username;
  }
}

async function performAuthFormSubmit() {
  const userIn = document.getElementById('auth-username');
  const passIn = document.getElementById('auth-password');
  const errEl = document.getElementById('auth-error');
  if (errEl) errEl.classList.add('hidden');

  const username = (userIn && userIn.value.trim()) || '';
  const password = (passIn && passIn.value) || '';
  if (username.length < 2) {
    if (errEl) { errEl.textContent = 'Nama akun minimal 2 karakter.'; errEl.classList.remove('hidden'); }
    return false;
  }
  if (password.length < 4) {
    if (errEl) { errEl.textContent = 'Kata sandi minimal 4 karakter.'; errEl.classList.remove('hidden'); }
    return false;
  }

  const endpoint = state.authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
  const payload = state.authMode === 'register'
    ? { username, password, customAvatar: state.customAvatar }
    : { username, password };

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await resp.json();
  if (!resp.ok) {
    if (errEl) { errEl.textContent = data.error || 'Gagal memproses akun.'; errEl.classList.remove('hidden'); }
    return false;
  }

  state.authToken = data.token;
  state.isAuthenticated = true;
  state.isGm = !!data.isGm;
  state.player = data.player;
  state.playerId = data.player.id;
  state.username = data.player.username;
  localStorage.setItem('aetheris_auth_token', data.token);
  localStorage.setItem('aetheris_player_id', data.player.id);
  localStorage.setItem('aetheris_username', data.player.username);

  if (data.gmToken) {
    state.gmToken = data.gmToken;
    sessionStorage.setItem('aetheris_gm_token', data.gmToken);
  } else {
    state.gmToken = null;
    sessionStorage.removeItem('aetheris_gm_token');
  }

  if (data.player.customAvatar) {
    state.customAvatar = normalizeAvatarConfig(data.player.customAvatar);
    localStorage.setItem('aetheris_custom_avatar', JSON.stringify(state.customAvatar));
  }
  if (passIn) passIn.value = '';

  recalcPlayerStats(true);
  applyCustomAvatarPreview(true);
  syncLobbyAuthUI();
  showScreen('lobby');

  if (state.isGm && state.gmToken) {
    if (data.gmData) {
      state.gmPool = data.gmData.pool || [];
      state.rotation = data.gmData.rotation || state.rotation;
      state.serverConfig = data.gmData.serverConfig || state.serverConfig;
      state.gmStats = data.gmData.stats || null;
      state.gmOnlinePlayers = data.gmData.onlinePlayers || [];
    }
    showToast('Selamat datang, Game Master.', 'gold');
    openGmPanel();
  } else {
    showToast(state.authMode === 'register' ? `Akun ${state.username} terdaftar. Silakan atur karaktermu.` : `Selamat datang kembali, ${state.username}.`, 'gold');
  }
  return true;
}

function openShopModal(category = null) {
  window.closeAllModals();
  closeNpcDialog();
  if (category) state.shopCategory = category;
  const modal = document.getElementById('modal-shop');
  if (!modal) return;
  renderShopModal();
  modal.classList.remove('hidden');
}

function renderShopModal() {
  const grid = document.getElementById('shop-items-grid');
  const balEl = document.getElementById('shop-coins-balance');
  if (!grid) return;

  const coins = (state.player && state.player.coins) || 0;
  if (balEl) balEl.textContent = String(coins);

  document.querySelectorAll('#shop-tabs .shop-tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.scat === state.shopCategory);
  });

  const owned = new Set((state.player && state.player.ownedShopItems) || ['wpn_sky_blade']);
  const items = state.shopCatalog.filter((x) => x.category === state.shopCategory);
  grid.innerHTML = '';

  for (const item of items) {
    const isOwned = owned.has(item.id) || item.price === 0;
    const isEquipped =
      (item.category === 'uniform' && state.player && state.player.equippedUniform === item.id) ||
      (item.category === 'accessory' && state.player && state.player.equippedAccessory === item.id) ||
      (item.category === 'pet' && state.player && state.player.equippedPet === item.id) ||
      (item.category === 'weapon' && state.player && (state.player.equippedWeapon || 'wpn_sky_blade') === item.id);

    let statsLine = '';
    if (item.combat) {
      const modeTxt = item.combat.kind === 'ranged' ? 'Jarak Jauh' : 'Jarak Dekat';
      statsLine = `${item.combat.damage} DMG · ${modeTxt} · Jangkauan ${item.combat.range}m`;
    } else if (item.pet) {
      const healTxt = item.pet.healPer5s > 0 ? ` · +${item.pet.healPer5s} HP/5d` : '';
      statsLine = `${item.pet.damage} DMG Auto · Magnet Relik ${item.pet.magnetRadius}m${healTxt}`;
    } else if (item.stats) {
      const parts = [];
      if (item.stats.maxHpBonus) parts.push(`+${item.stats.maxHpBonus} Max HP`);
      if (item.stats.damageBonus) parts.push(`+${item.stats.damageBonus} DMG`);
      if (item.stats.speedBonus) parts.push(`+${Math.round(item.stats.speedBonus * 100)}% Lari`);
      statsLine = parts.join(' · ') || 'Aksesoris Eksklusif 3D';
    }

    const swatchHtml = item.colors
      ? `<div class="shop-swatches"><span style="background:${item.colors.tunic}"></span><span style="background:${item.colors.tunicTrim}"></span><span style="background:${item.colors.cape}"></span></div>`
      : (item.pet ? `<div class="shop-swatches"><span style="background:${item.pet.color}"></span></div>` : '');

    const tagLabel = item.category === 'uniform' ? 'Seragam'
      : (item.category === 'accessory' ? 'Aksesoris 3D'
      : (item.category === 'pet' ? 'Monster Pet' : 'Senjata'));

    const card = document.createElement('div');
    card.className = `shop-card ${isEquipped ? 'equipped' : ''}`;
    card.innerHTML = `
      <div class="shop-card-top">
        <span class="shop-card-tag">${tagLabel}</span>
        <span class="shop-card-price">${isOwned ? 'Dimiliki' : `${item.price} Koin`}</span>
      </div>
      ${swatchHtml}
      <h4>${escapeHtml(item.name)}</h4>
      <p>${escapeHtml(item.description)}</p>
      <div class="shop-card-stats">${escapeHtml(statsLine)}</div>
      <button type="button" class="${isEquipped ? 'btn-equipped' : 'btn-primary'}">
        ${isEquipped ? (item.category === 'weapon' ? 'Sedang Dipakai' : 'Lepas') : (isOwned ? 'Pakai' : `Tukar ${item.price} Koin`)}
      </button>
    `;

    card.querySelector('button').addEventListener('click', async () => {
      if (isEquipped && item.category === 'weapon') return;
      const url = isOwned ? '/api/shop/equip' : '/api/shop/buy';
      const body = isOwned
        ? { category: item.category, itemId: isEquipped ? null : item.id }
        : { itemId: item.id };

      const resp = await fetch(url, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(body)
      });
      const data = await resp.json();
      if (!resp.ok) {
        showToast(data.error || 'Gagal memproses transaksi Toko.', 'warn');
        return;
      }

      state.player = data.player;
      if (data.player.customAvatar) {
        state.customAvatar = normalizeAvatarConfig(data.player.customAvatar);
        localStorage.setItem('aetheris_custom_avatar', JSON.stringify(state.customAvatar));
      }
      if (!isOwned) audio.playShopBuy();
      else audio.playUiClick();

      recalcPlayerStats(false);
      applyCustomAvatarPreview(true);
      updateProfileHUD();
      syncLobbyAuthUI();
      renderShopModal();
      showToast(isOwned ? (isEquipped ? `${item.name} dilepas.` : `${item.name} dipakai.`) : `${item.name} berhasil dibeli & dipakai.`, 'gold');
    });
    grid.appendChild(card);
  }
}

function returnToLobby() {
  window.closeAllModals();
  closeNpcDialog();
  state.hasEnteredGame = false;
  controller.inputEnabled = false;
  state.activeBuffs = { fury: 0, shield: 0, haste: 0 };
  localCharacter.setBuffVisuals(state.activeBuffs);
  clearRemotePlayers();
  combatManager.clear();
  if (socket && socket.connected) {
    socket.disconnect();
  }
  showScreen('lobby');

  // Restore Skyward Hub showcase scene behind Lobby!
  if (state.hub) {
    skyEnv.applyTheme(state.hub.environment);
    worldBuilder.build(state.hub);
    npcManager.spawnForWorld('');
  }
  localCharacter.setNametag('', '', '');
  state.showcaseAnim = 'idle';
  setShowcaseCamMode('full');
  applyCustomAvatarPreview(false);
  syncLobbyAuthUI();
}

async function openHistoryModal() {
  window.closeAllModals();
  closeNpcDialog();
  const modal = document.getElementById('modal-history');
  const statsRow = document.getElementById('history-stats-row');
  const list = document.getElementById('history-list');
  if (!modal || !statsRow || !list) return;

  statsRow.innerHTML = '';
  list.innerHTML = '<p class="muted">Memuat riwayat dari server...</p>';
  modal.classList.remove('hidden');

  try {
    const resp = await fetch(`/api/player/${encodeURIComponent(state.playerId)}/history`, {
      headers: authHeaders()
    });
    const data = await resp.json();
    const st = data.stats || { level: 1, xp: 0, coins: 0, totalClears: 0, uniqueMissions: 0 };
    statsRow.innerHTML = `
      <div class="hist-stat-card"><strong>Lv.${st.level}</strong><span>Level</span></div>
      <div class="hist-stat-card"><strong>${st.xp}</strong><span>Total XP</span></div>
      <div class="hist-stat-card"><strong>${st.coins}</strong><span>Koin</span></div>
      <div class="hist-stat-card"><strong>${st.totalClears}</strong><span>Misi Selesai</span></div>
    `;

    const hist = Array.isArray(data.history) ? data.history : [];
    list.innerHTML = '';
    if (hist.length === 0) {
      list.innerHTML = '<p class="muted">Belum ada catatan penyelesaian misi. Masuki salah satu Gerbang Portal di Hub untuk memulai petualanganmu.</p>';
      return;
    }
    for (const item of hist) {
      const dtStr = item.at ? new Date(item.at).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
      const row = document.createElement('div');
      row.className = 'history-row';
      row.innerHTML = `
        <div class="history-row-main">
          <strong>${escapeHtml(item.missionTitle || item.missionId)}</strong>
          <span>${escapeHtml(item.difficulty || 'Menengah')} · ${dtStr}</span>
        </div>
        <div class="history-row-right">
          <strong>${((item.timeMs || 0) / 1000).toFixed(1)} dtk</strong>
          <span>+${item.coinsEarned || 0} Koin · +${item.xpEarned || 0} XP</span>
        </div>
      `;
      list.appendChild(row);
    }
  } catch (err) {
    list.innerHTML = '<p class="muted">Gagal memuat riwayat dari server.</p>';
  }
}

function getCustomAvatarSummary(cfg) {
  const g = cfg.gender === 'female' ? 'Wanita' : 'Pria';
  const b = (CUSTOMIZATION_CATALOG.bodyTypes.find((x) => x.id === cfg.bodyType) || {}).label || 'Sedang';
  const o = (CUSTOMIZATION_CATALOG.outfitStyles.find((x) => x.id === cfg.outfitStyle) || {}).label || 'Tunik Petualang';
  const w = (CUSTOMIZATION_CATALOG.backGears.find((x) => x.id === cfg.backGear) || {}).label || 'Arsenal Lengkap';
  return `${g} • ${b} • ${o} • ${w}`;
}

function applyCustomAvatarPreview(sparkle = true) {
  state.customAvatar = normalizeAvatarConfig(state.customAvatar);
  localStorage.setItem('aetheris_custom_avatar', JSON.stringify(state.customAvatar));
  if (audio.unlocked) audio.playUiClick();

  const override = state.hasEnteredGame && state.player ? getCostumeColors(state.player.equippedCostume) : null;
  localCharacter.setAvatar(state.customAvatar, override);

  if (sparkle && !state.hasEnteredGame) {
    particles.burst(new THREE.Vector3(controller.pos.x, controller.pos.y + 1.05, controller.pos.z), {
      count: 14,
      color: 0xffdf70,
      speed: 3.2,
      size: 0.34,
      upward: 2.0,
      life: 0.55
    });
  }

  const nameEl = document.getElementById('spotlight-name');
  const roleEl = document.getElementById('spotlight-role');
  if (nameEl) {
    const activeName = state.isAuthenticated && state.player
      ? state.player.username
      : ((document.getElementById('entry-username') && document.getElementById('entry-username').value.trim()) || '');
    nameEl.textContent = activeName || 'Petualang';
  }
  if (roleEl) {
    roleEl.textContent = getCustomAvatarSummary(state.customAvatar);
  }

  updateStageActivePill();
  renderCharacterCustomizer('entry-customizer-body', state.creatorTab);
}

function getUnlockedLobbySets() {
  const owned = new Set((state.player && state.player.ownedShopItems) || ['wpn_sky_blade']);
  owned.add('wpn_sky_blade');
  const outfitIds = new Set(['champion']);
  const capeIds = new Set(['none']);
  const bottomIds = new Set(['long_pants', 'shorts', 'pleated_skirt']);
  const backGearIds = new Set(['master_sword', 'none']);
  let ownedUniformCount = 0;
  let ownedWeaponCount = 0;

  for (const item of state.shopCatalog || []) {
    if (!owned.has(item.id)) continue;
    if (item.category === 'uniform') ownedUniformCount++;
    if (item.category === 'weapon' && item.price > 0) ownedWeaponCount++;
    if (item.outfitStyle) outfitIds.add(item.outfitStyle);
    if (item.capeStyle) capeIds.add(item.capeStyle);
    if (item.bottomStyle) bottomIds.add(item.bottomStyle);
    if (item.backGear) backGearIds.add(item.backGear);
  }

  const starterTunicIds = new Set(['champion_blue', 'hyrule_green']);
  const totalUniforms = (state.shopCatalog || []).filter((x) => x.category === 'uniform').length;
  const totalPaidWeapons = (state.shopCatalog || []).filter((x) => x.category === 'weapon' && x.price > 0).length;

  return {
    outfitIds,
    capeIds,
    bottomIds,
    backGearIds,
    allColorsUnlocked: ownedUniformCount > 0,
    starterTunicIds,
    hasLockedUniforms: ownedUniformCount < totalUniforms,
    hasLockedWeapons: ownedWeaponCount < totalPaidWeapons
  };
}

function randomizeCustomAvatar() {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const ul = getUnlockedLobbySets();
  const gender = pick(CUSTOMIZATION_CATALOG.genders).id;
  const hairPool = gender === 'female' ? CUSTOMIZATION_CATALOG.femaleHairStyles : CUSTOMIZATION_CATALOG.maleHairStyles;
  const allowedOutfits = CUSTOMIZATION_CATALOG.outfitStyles.filter((o) => ul.outfitIds.has(o.id));
  const rawBottoms = gender === 'female' ? CUSTOMIZATION_CATALOG.femaleBottomStyles : CUSTOMIZATION_CATALOG.maleBottomStyles;
  const allowedBottoms = rawBottoms.filter((b) => ul.bottomIds.has(b.id));
  const allowedCapes = CUSTOMIZATION_CATALOG.capeStyles.filter((c) => ul.capeIds.has(c.id));
  const allowedGears = CUSTOMIZATION_CATALOG.backGears.filter((g) => ul.backGearIds.has(g.id));
  const allowedColors = ul.allColorsUnlocked
    ? CUSTOMIZATION_CATALOG.tunicColors
    : CUSTOMIZATION_CATALOG.tunicColors.filter((c) => ul.starterTunicIds.has(c.id));
  const tunicPalette = pick(allowedColors);

  state.customAvatar = normalizeAvatarConfig({
    gender,
    bodyType: pick(CUSTOMIZATION_CATALOG.bodyTypes).id,
    hairStyle: pick(hairPool).id,
    facialHair: gender === 'female' ? 'none' : pick(CUSTOMIZATION_CATALOG.facialHairs).id,
    outfitStyle: pick(allowedOutfits).id,
    bottomStyle: pick(allowedBottoms).id,
    capeStyle: pick(allowedCapes).id,
    backGear: pick(allowedGears).id,
    colors: Object.assign({}, DEFAULT_CUSTOM_AVATAR.colors, {
      skin: pick(CUSTOMIZATION_CATALOG.skinTones).hex,
      eyeIris: pick(CUSTOMIZATION_CATALOG.eyeColors).hex,
      hair: pick(CUSTOMIZATION_CATALOG.hairColors).hex,
      tunic: tunicPalette.tunic,
      tunicTrim: tunicPalette.trim,
      cape: tunicPalette.cape,
      pants: tunicPalette.pants
    })
  });
  applyCustomAvatarPreview(true);
}

function resetCustomAvatar() {
  state.customAvatar = normalizeAvatarConfig(DEFAULT_CUSTOM_AVATAR);
  applyCustomAvatarPreview(true);
}

/**
 * The Sims Create-A-Sim Trait Definitions — every trait supports live ◀ / ▶ arrow cycling!
 * Starter accounts see basic Tunic & Sky Blade; extra armors, capes & weapons unlock via Shop!
 */
function getSimsTraitSpecs(cfg) {
  const cat = CUSTOMIZATION_CATALOG;
  const ul = getUnlockedLobbySets();
  const isFemale = cfg.gender === 'female';
  const activeHairs = isFemale ? cat.femaleHairStyles : cat.maleHairStyles;
  const activeBottoms = (isFemale ? cat.femaleBottomStyles : cat.maleBottomStyles).filter((b) => ul.bottomIds.has(b.id));
  const activeOutfits = cat.outfitStyles.filter((o) => ul.outfitIds.has(o.id));
  const activeCapes = cat.capeStyles.filter((c) => ul.capeIds.has(c.id));
  const activeGears = cat.backGears.filter((g) => ul.backGearIds.has(g.id));
  const activeColors = ul.allColorsUnlocked
    ? cat.tunicColors
    : cat.tunicColors.filter((c) => ul.starterTunicIds.has(c.id));

  const matchHex = (items, curHex) => {
    const idx = items.findIndex((x) => (x.hex || x.tunic).toLowerCase() === (curHex || '').toLowerCase());
    return idx >= 0 ? idx : 0;
  };
  const matchId = (items, curId) => {
    const idx = items.findIndex((x) => x.id === curId);
    return idx >= 0 ? idx : 0;
  };

  return {
    gender: {
      key: 'gender', tab: 'base', label: 'Jenis Kelamin', items: cat.genders, sparkle: true,
      getIndex: () => matchId(cat.genders, cfg.gender),
      apply: (item) => {
        cfg.gender = item.id;
        if (cfg.gender === 'female') {
          cfg.facialHair = 'none';
          if (!cat.femaleHairStyles.some((h) => h.id === cfg.hairStyle)) cfg.hairStyle = 'female_long';
          if (cfg.bottomStyle === 'long_pants') cfg.bottomStyle = 'pleated_skirt';
        } else {
          if (!cat.maleHairStyles.some((h) => h.id === cfg.hairStyle)) cfg.hairStyle = 'male_kael';
          if (cfg.bottomStyle === 'pleated_skirt' || cfg.bottomStyle === 'long_skirt') cfg.bottomStyle = 'long_pants';
        }
      }
    },
    bodyType: {
      key: 'bodyType', tab: 'base', label: isFemale ? 'Bentuk Tubuh (Wanita)' : 'Bentuk Tubuh (Pria)', items: cat.bodyTypes, sparkle: false,
      getIndex: () => matchId(cat.bodyTypes, cfg.bodyType),
      apply: (item) => { cfg.bodyType = item.id; }
    },
    skin: {
      key: 'skin', tab: 'base', label: 'Warna Kulit', items: cat.skinTones, isColor: true, sparkle: false,
      getIndex: () => matchHex(cat.skinTones, cfg.colors.skin),
      apply: (item) => { cfg.colors.skin = item.hex; }
    },
    eyeIris: {
      key: 'eyeIris', tab: 'base', label: 'Warna Mata', items: cat.eyeColors, isColor: true, sparkle: false,
      getIndex: () => matchHex(cat.eyeColors, cfg.colors.eyeIris),
      apply: (item) => { cfg.colors.eyeIris = item.hex; }
    },
    hairStyle: {
      key: 'hairStyle', tab: 'face', label: isFemale ? 'Model Rambut Wanita' : 'Model Rambut Pria', items: activeHairs, sparkle: false,
      getIndex: () => matchId(activeHairs, cfg.hairStyle),
      apply: (item) => { cfg.hairStyle = item.id; }
    },
    hair: {
      key: 'hair', tab: 'face', label: 'Warna Rambut & Alis', items: cat.hairColors, isColor: true, sparkle: false,
      getIndex: () => matchHex(cat.hairColors, cfg.colors.hair),
      apply: (item) => { cfg.colors.hair = item.hex; }
    },
    facialHair: {
      key: 'facialHair', tab: 'face', label: 'Kumis & Janggut', items: cat.facialHairs, sparkle: false,
      hidden: isFemale,
      getIndex: () => matchId(cat.facialHairs, cfg.facialHair),
      apply: (item) => { cfg.facialHair = item.id; }
    },
    outfitStyle: {
      key: 'outfitStyle', tab: 'outfit', label: 'Seragam & Zirah', items: activeOutfits, sparkle: true,
      getIndex: () => matchId(activeOutfits, cfg.outfitStyle),
      apply: (item) => { cfg.outfitStyle = item.id; }
    },
    bottomStyle: {
      key: 'bottomStyle', tab: 'outfit', label: isFemale ? 'Bawahan' : 'Celana / Zirah', items: activeBottoms, sparkle: true,
      getIndex: () => matchId(activeBottoms, cfg.bottomStyle),
      apply: (item) => {
        cfg.bottomStyle = item.id;
        if (!state.hasEnteredGame) setShowcaseCamMode('full');
      }
    },
    tunic: {
      key: 'tunic', tab: 'outfit', label: 'Warna Pakaian', items: activeColors, isColor: true, sparkle: false,
      getIndex: () => matchHex(activeColors, cfg.colors.tunic),
      apply: (item) => {
        cfg.colors.tunic = item.tunic;
        cfg.colors.tunicTrim = item.trim;
        cfg.colors.cape = item.cape;
        cfg.colors.pants = item.pants;
      }
    },
    capeStyle: {
      key: 'capeStyle', tab: 'outfit', label: 'Jubah / Syal', items: activeCapes, sparkle: false,
      hidden: activeCapes.length <= 1,
      getIndex: () => matchId(activeCapes, cfg.capeStyle),
      apply: (item) => {
        cfg.capeStyle = item.id;
        if (!state.hasEnteredGame && item.id !== 'none') setShowcaseCamMode('back');
      }
    },
    backGear: {
      key: 'backGear', tab: 'gear', label: 'Senjata di Punggung', items: activeGears, sparkle: true,
      getIndex: () => matchId(activeGears, cfg.backGear),
      apply: (item) => {
        cfg.backGear = item.id;
        if (!state.hasEnteredGame) setShowcaseCamMode('back');
      }
    }
  };
}

function setShowcaseCamMode(mode) {
  state.showcaseCamMode = mode || 'full';
  const camCtrl = document.getElementById('stage-cam-controls');
  if (camCtrl) {
    camCtrl.querySelectorAll('button[data-cam]').forEach((b) => {
      b.classList.toggle('active', b.dataset.cam === state.showcaseCamMode);
    });
  }
  state.showcaseUserDragged = true;
  if (mode === 'back') {
    state.showcaseTargetYaw = 2.62;
  } else if (mode === 'face') {
    state.showcaseTargetYaw = 0.08;
  } else {
    state.showcaseTargetYaw = 0.18;
  }
}

function updateStageActivePill() {
  const lbl = document.getElementById('stage-active-label');
  if (!lbl) return;
  const specs = getSimsTraitSpecs(state.customAvatar);
  let spec = specs[state.focusedTraitKey];
  if (!spec || spec.hidden) {
    spec = specs.gender;
    state.focusedTraitKey = 'gender';
  }
  const idx = spec.getIndex();
  const item = spec.items[idx] || spec.items[0];
  const icon = item.icon ? `${item.icon} ` : '';
  lbl.textContent = `${spec.label}: ${icon}${item.label} (${idx + 1}/${spec.items.length})`;
}

function stepTrait(traitKey, delta) {
  const specs = getSimsTraitSpecs(state.customAvatar);
  const spec = specs[traitKey];
  if (!spec || spec.hidden) return;
  state.focusedTraitKey = traitKey;
  const len = spec.items.length;
  const nextIdx = (spec.getIndex() + delta + len) % len;
  spec.apply(spec.items[nextIdx]);
  applyCustomAvatarPreview(!!spec.sparkle);
}

function renderCharacterCustomizer(containerId, activeTab) {
  const box = document.getElementById(containerId);
  if (!box) return;
  box.innerHTML = '';

  const cfg = state.customAvatar;
  const specs = getSimsTraitSpecs(cfg);
  const tabKeys = Object.values(specs).filter((s) => s.tab === activeTab && !s.hidden);

  if (tabKeys.length === 0) return;

  for (const spec of tabKeys) {
    const idx = spec.getIndex();
    const item = spec.items[idx] || spec.items[0];
    const isFocused = state.focusedTraitKey === spec.key;

    const row = document.createElement('div');
    row.className = `sims-row ${isFocused ? 'focused' : ''}`;
    row.addEventListener('click', () => {
      if (state.focusedTraitKey !== spec.key) {
        state.focusedTraitKey = spec.key;
        updateStageActivePill();
        renderCharacterCustomizer(containerId, activeTab);
      }
    });

    const head = document.createElement('div');
    head.className = 'sims-row-head';
    head.innerHTML = `<span>${spec.label}</span><span class="sims-row-count">${idx + 1} / ${spec.items.length}</span>`;
    row.appendChild(head);

    const stepper = document.createElement('div');
    stepper.className = 'sims-stepper';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'sims-arrow-btn';
    prevBtn.textContent = '◀';
    prevBtn.title = `${spec.label} sebelumnya`;
    prevBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      stepTrait(spec.key, -1);
    });

    const valBox = document.createElement('div');
    valBox.className = 'sims-value-box';
    if (spec.isColor) {
      const swatch = document.createElement('span');
      swatch.className = 'sims-swatch-chip';
      swatch.style.background = item.trim
        ? `linear-gradient(135deg, ${item.tunic} 58%, ${item.trim} 58%)`
        : (item.hex || item.tunic);
      valBox.appendChild(swatch);
    }
    const textWrap = document.createElement('div');
    textWrap.className = 'sims-val-text';
    textWrap.innerHTML = `
      <span class="sims-val-main">${item.icon ? item.icon + ' ' : ''}${item.label}</span>
      ${item.desc ? `<span class="sims-val-sub">${item.desc}</span>` : ''}
    `;
    valBox.appendChild(textWrap);

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'sims-arrow-btn';
    nextBtn.textContent = '▶';
    nextBtn.title = `${spec.label} berikutnya`;
    nextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      stepTrait(spec.key, 1);
    });

    stepper.append(prevBtn, valBox, nextBtn);
    row.appendChild(stepper);

    // Quick-jump mini color dots underneath color steppers so user can use EITHER arrows OR direct color click!
    if (spec.isColor) {
      const dots = document.createElement('div');
      dots.className = 'sims-mini-dots';
      spec.items.forEach((cItem, cIdx) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = `sims-mini-dot ${cIdx === idx ? 'active' : ''}`;
        dot.style.background = cItem.trim
          ? `linear-gradient(135deg, ${cItem.tunic} 58%, ${cItem.trim} 58%)`
          : (cItem.hex || cItem.tunic);
        dot.title = cItem.label;
        dot.addEventListener('click', (e) => {
          e.stopPropagation();
          state.focusedTraitKey = spec.key;
          spec.apply(cItem);
          applyCustomAvatarPreview(false);
        });
        dots.appendChild(dot);
      });
      row.appendChild(dots);
    }

    box.appendChild(row);
  }

  const ul = getUnlockedLobbySets();
  if (activeTab === 'outfit' && ul.hasLockedUniforms) {
    const callout = document.createElement('div');
    callout.className = 'lobby-shop-callout';
    callout.innerHTML = `<span>Zirah, jubah &amp; seragam tambahan dibuka lewat Toko.</span><button type="button" class="mini-btn accent-btn">Buka Toko</button>`;
    callout.querySelector('button').addEventListener('click', () => openShopModal('uniform'));
    box.appendChild(callout);
  } else if (activeTab === 'gear' && ul.hasLockedWeapons) {
    const callout = document.createElement('div');
    callout.className = 'lobby-shop-callout';
    callout.innerHTML = `<span>Busur, Pedang Suci, Tongkat &amp; Bilah Kembar tersedia di Toko.</span><button type="button" class="mini-btn accent-btn">Buka Toko</button>`;
    callout.querySelector('button').addEventListener('click', () => openShopModal('weapon'));
    box.appendChild(callout);
  }

  if (activeTab === 'face' && cfg.gender === 'female') {
    const note = document.createElement('div');
    note.className = 'creator-group-hint';
    note.textContent = 'Tip: Ganti Jenis Kelamin ke Pria di tab Tubuh untuk opsi Kumis & Janggut.';
    box.appendChild(note);
  }
}

function renderMissionBoard() {
  const container = document.getElementById('mission-cards');
  if (!container) return;
  container.innerHTML = '';

  const categoryLabels = {
    daily: { text: 'MISI HARIAN', cls: 'tag-daily' },
    weekly: { text: 'MISI MINGGUAN', cls: 'tag-weekly' },
    event: { text: 'EVENT SPESIAL', cls: 'tag-event' },
    permanent: { text: 'PERMANEN', cls: 'tag-perm' }
  };

  for (const m of state.missions) {
    const tag = categoryLabels[m.category] || categoryLabels.daily;
    const cleared = state.player && state.player.completedMissions && state.player.completedMissions[m.id];

    const card = document.createElement('div');
    card.className = 'mission-card';
    card.innerHTML = `
      <div class="mission-card-top">
        <span class="mission-tag ${tag.cls}">${tag.text}</span>
        <span class="mission-diff">${m.difficulty || 'Menengah'}</span>
      </div>
      <h3>${escapeHtml(m.title)}</h3>
      <p>${escapeHtml(m.subtitle || '')}</p>
      <div class="mission-reward">
        <span>+${m.reward.coins} Koin</span>
        <span>+${m.reward.xp} XP</span>
        ${cleared ? `<span class="cleared-pill">Rekor ${(cleared.bestTimeMs / 1000).toFixed(1)} dtk</span>` : ''}
      </div>
      <button class="btn-primary btn-play-mission">Masuki Portal</button>
    `;
    card.querySelector('.btn-play-mission').addEventListener('click', () => joinRoom(m.id));
    container.appendChild(card);
  }
}

async function renderLeaderboard() {
  const resp = await fetch('/api/leaderboard');
  const data = await resp.json();
  const list = document.getElementById('leaderboard-list');
  if (!list) return;
  list.innerHTML = '';
  if (!data.leaderboard || data.leaderboard.length === 0) {
    list.innerHTML = '<p class="muted">Belum ada catatan penjelajah. Selesaikan misi pertamamu.</p>';
    return;
  }
  data.leaderboard.forEach((row, idx) => {
    const el = document.createElement('div');
    el.className = 'lb-row';
    el.innerHTML = `
      <span class="lb-rank">#${idx + 1}</span>
      <span class="lb-name">${escapeHtml(row.username)} <small>Lv.${row.level}</small></span>
      <span class="lb-stat">${row.xp} XP · ${row.clearedCount} Misi</span>
    `;
    list.appendChild(el);
  });
}

function showVictoryModal(res) {
  const modal = document.getElementById('modal-victory');
  document.getElementById('victory-title').textContent = `Misi Selesai: ${res.missionTitle}`;
  document.getElementById('victory-details').innerHTML = `
    <div class="victory-stats">
      <div><strong>+${res.coinsEarned}</strong><span>Koin</span></div>
      <div><strong>+${res.xpEarned}</strong><span>XP</span></div>
      <div><strong>${(res.bestTimeMs / 1000).toFixed(1)} dtk</strong><span>Rekor Terbaik</span></div>
    </div>
    ${res.unlockedCostume ? `<div class="unlock-banner">Penghargaan baru terbuka: <strong>${escapeHtml(res.unlockedCostume.replace('_', ' '))}</strong></div>` : ''}
  `;
  modal.classList.remove('hidden');
}

function addChatLine(msg) {
  const box = document.getElementById('chat-messages');
  const div = document.createElement('div');
  div.className = msg.system ? 'chat-line system' : 'chat-line';
  div.innerHTML = msg.system
    ? `<span>${escapeHtml(msg.text)}</span>`
    : `<strong>${escapeHtml(msg.username)}:</strong> ${escapeHtml(msg.text)}`;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
  while (box.children.length > 35) box.removeChild(box.firstChild);
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

let toastTimer = null;
function showToast(text, kind = 'info') {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.className = `toast show toast-${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3600);
}

// ======================== LIVE-OPS MISSION STUDIO (ADD NEW MISSION LIVE!) ========================

function buildProceduralMissionPieces(theme, difficulty, relicCount) {
  const pieces = [
    { id: 'start', type: 'ancient_island', pos: [0, 0, 0], size: [10, 2.4, 10], trees: true, ruins: true }
  ];
  let z = -8;
  let y = 0.8;
  let x = 0;
  const steps = difficulty === 'Pemula' ? 6 : (difficulty === 'Menengah' ? 8 : 10);

  for (let i = 0; i < steps; i++) {
    const isMoving = i % 3 === 1;
    const isCrumble = difficulty !== 'Pemula' && i % 3 === 2;
    const shiftX = (i % 2 === 0 ? 1 : -1) * (difficulty === 'Pemula' ? 1.8 : 3.2);
    x = shiftX;
    y += 0.75;

    if (isMoving) {
      pieces.push({
        id: `mp_${i}`,
        type: 'aether_platform',
        pos: [x - 3, y, z],
        size: [3.8, 0.8, 3.8],
        moveTo: [x + 3, y, z],
        speed: 2.3
      });
    } else if (isCrumble) {
      pieces.push({ id: `cr_${i}`, type: 'crumbling_stone', pos: [x, y, z], size: [3.4, 0.8, 3.4] });
    } else {
      pieces.push({ id: `st_${i}`, type: 'stepping_stone', pos: [x, y, z], size: [3.6, 0.8, 3.6] });
    }

    if (i < relicCount) {
      pieces.push({ id: `rel_${i}`, type: 'aether_relic', tag: 'aether_relic', pos: [x, y + 1.8, z] });
    }

    if (i === Math.floor(steps / 2)) {
      z -= 7.5;
      pieces.push({ id: 'cp_mid', type: 'waystone_checkpoint', pos: [0, y + 0.4, z], size: [7, 1.8, 7] });
      if (difficulty === 'Mahir') {
        pieces.push({ id: 'gey_mid', type: 'wind_geyser', pos: [0, y + 1.5, z - 2], size: [2.8, 0.6, 2.8], power: 19 });
        y += 4.2;
      }
    }
    z -= 6.5;
  }

  pieces.push({ id: 'goal_isle', type: 'ancient_island', pos: [0, y + 0.5, z - 4], size: [12, 2.8, 12], trees: true, ruins: true });
  pieces.push({ id: 'finish_portal', type: 'goal_portal', pos: [0, y + 3.9, z - 7], size: [4.2, 5.2, 1.4] });
  return pieces;
}

function updateRotationBanner() {
  const rot = state.rotation;
  if (!rot) return;
  const cycleEl = document.getElementById('rotation-cycle');
  const cdEl = document.getElementById('rotation-countdown');
  if (cycleEl) {
    cycleEl.textContent = `Siklus #${rot.cycleNumber} · ${state.missions.length} dari ${rot.poolTotal} misi aktif`;
  }
  if (cdEl) {
    const diffSec = Math.max(0, Math.floor((rot.nextRotationAt - Date.now()) / 1000));
    const hrs = Math.floor(diffSec / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    const secs = diffSec % 60;
    const pad = (n) => String(n).padStart(2, '0');
    cdEl.textContent = hrs > 0
      ? `Rotasi ${pad(hrs)}:${pad(mins)}:${pad(secs)}`
      : `Rotasi ${pad(mins)}:${pad(secs)}`;
  }
}

setInterval(updateRotationBanner, 1000);

let gmMapEditor = null;

function initGmMapEditor() {
  if (gmMapEditor) return;
  const mapCanvas = document.getElementById('gm-map-canvas');
  if (!mapCanvas) return;

  const updateInspector = () => {
    if (!gmMapEditor) return;
    const sel = gmMapEditor.getSelected();
    const infoEl = document.getElementById('map-sel-info');
    document.getElementById('map-relic-count').textContent = String(gmMapEditor.getRelicCount());
    if (sel) {
      const meta = GmMapEditor.getPieceTypes()[sel.type] || { label: sel.type };
      infoEl.textContent = `Terpilih: ${meta.label} (X:${sel.pos[0]}, Y:${sel.pos[1]}, Z:${sel.pos[2]}) — Seret untuk pindah`;
    } else {
      infoEl.textContent = `Total ${gmMapEditor.pieces.length} objek. Klik kanvas untuk menaruh, atau klik objek untuk menggeser.`;
    }
  };

  gmMapEditor = new GmMapEditor(mapCanvas, updateInspector);

  const palEl = document.getElementById('map-palette');
  palEl.innerHTML = '';
  for (const [key, meta] of Object.entries(GmMapEditor.getPieceTypes())) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `palette-btn ${key === 'stepping_stone' ? 'active' : ''}`;
    b.textContent = `${meta.icon} ${meta.label}`;
    b.addEventListener('click', () => {
      gmMapEditor.setTool(key);
      palEl.querySelectorAll('.palette-btn').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
    });
    palEl.appendChild(b);
  }

  document.getElementById('btn-map-y-up').addEventListener('click', () => gmMapEditor.updateSelectedY(1));
  document.getElementById('btn-map-y-down').addEventListener('click', () => gmMapEditor.updateSelectedY(-1));
  document.getElementById('btn-map-del').addEventListener('click', () => gmMapEditor.deleteSelected());
  document.getElementById('btn-map-template').addEventListener('click', () => gmMapEditor.loadDefaultTemplate());
  updateInspector();
}

function loadMissionIntoEditor(m) {
  initGmMapEditor();
  document.getElementById('st-edit-id').value = m.id;
  document.getElementById('st-mode-badge').textContent = `Edit v${m.version || 1}`;
  document.getElementById('st-title').value = m.title || '';
  document.getElementById('st-subtitle').value = m.subtitle || '';
  document.getElementById('st-category').value = m.category || 'daily';
  document.getElementById('st-difficulty').value = m.difficulty || 'Menengah';
  document.getElementById('st-theme').value = (m.environment && m.environment.theme) || 'golden_sky';
  document.getElementById('st-coins').value = (m.reward && m.reward.coins) || 200;
  gmMapEditor.loadPieces(m.pieces || []);
  document.querySelector('.gm-tab[data-tab="create"]').click();
}

function renderGmDashboardData() {
  // Stats Bar
  if (state.gmStats) {
    document.getElementById('gm-stat-pool').textContent = String(state.gmStats.poolTotal);
    document.getElementById('gm-stat-cycle').textContent = `#${state.gmStats.cycleNumber}`;
    document.getElementById('gm-stat-clears').textContent = String(state.gmStats.totalCompletions);
  }
  document.getElementById('gm-stat-online').textContent = String((state.gmOnlinePlayers || []).length);
  updateEventBadge();

  if (state.serverConfig) {
    document.getElementById('gm-event-mult').value = String(state.serverConfig.rewardMultiplier || 1);
    document.getElementById('gm-event-label').value = state.serverConfig.eventBanner || '';
  }

  renderGmPool();
  renderGmOnlinePlayers();
}

function renderGmOnlinePlayers() {
  const box = document.getElementById('gm-online-players');
  if (!box) return;
  box.innerHTML = '';
  const list = state.gmOnlinePlayers || [];
  if (list.length === 0) {
    box.innerHTML = '<p class="muted" style="font-size:12.5px">Belum ada pemain aktif di dalam ruangan.</p>';
    return;
  }
  for (const p of list) {
    const row = document.createElement('div');
    row.className = 'gm-pool-item active-now';
    row.innerHTML = `
      <div class="gm-pool-info">
        <strong>${escapeHtml(p.username)} <small style="color:var(--teal)">Lv.${p.level}</small></strong>
        <span>Di: ${escapeHtml(p.roomTitle)} • 🪙 ${p.coins} Koin</span>
      </div>
      <div class="gm-pool-badges">
        <button class="hud-btn gold btn-gift" title="Hadiahkan +100 Koin">🎁 +100</button>
        <button class="hud-btn btn-pull" title="Tarik kembali ke Skyward Hub">🌀 Hub</button>
      </div>
    `;
    row.querySelector('.btn-gift').addEventListener('click', async () => {
      const resp = await fetch(`/api/gm/players/${encodeURIComponent(p.playerId)}/gift`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-GM-Token': state.gmToken || '' },
        body: JSON.stringify({ amount: 100 })
      });
      const data = await resp.json();
      if (resp.ok) {
        state.gmOnlinePlayers = data.onlinePlayers;
        renderGmOnlinePlayers();
        showToast(`🎁 +100 Koin dikirim ke ${p.username}!`, 'gold');
      }
    });
    row.querySelector('.btn-pull').addEventListener('click', async () => {
      const resp = await fetch(`/api/gm/players/${encodeURIComponent(p.socketId)}/teleport-hub`, {
        method: 'POST',
        headers: { 'X-GM-Token': state.gmToken || '' }
      });
      if (resp.ok) showToast(`🌀 ${p.username} ditarik ke Skyward Hub!`, 'info');
    });
    box.appendChild(row);
  }
}

function renderGmPool() {
  const list = document.getElementById('gm-pool-list');
  const countEl = document.getElementById('gm-pool-count');
  if (!list) return;
  countEl.textContent = state.gmPool.length;
  list.innerHTML = '';

  if (state.rotation) {
    document.getElementById('gm-slots').value = String(state.rotation.slots || 3);
    document.getElementById('gm-interval').value = String(state.rotation.intervalMinutes || 30);
  }

  for (const m of state.gmPool) {
    const paused = m.isPublished === false;
    const badgeHtml = m.isActiveNow
      ? '<span class="badge-active">AKTIF</span>'
      : (paused ? '<span class="badge-paused">NONAKTIF</span>' : '<span class="badge-vault">POOL</span>');

    const row = document.createElement('div');
    row.className = `gm-pool-item ${m.isActiveNow ? 'active-now' : ''}`;
    row.innerHTML = `
      <div class="gm-pool-info">
        <strong>${escapeHtml(m.title)}</strong>
        <span>${m.difficulty} • 🪙 ${m.reward.coins} • ${(m.pieces || []).length} objek</span>
      </div>
      <div class="gm-pool-badges">
        ${badgeHtml}
        ${!m.isActiveNow ? '<button class="hud-btn gold btn-gm-pin" title="Aktifkan sekarang di Portal Hub">⭐</button>' : ''}
        <button class="hud-btn btn-gm-edit" title="Edit Map Visual">✏️</button>
        <button class="hud-btn btn-gm-toggle" title="${paused ? 'Aktifkan kembali di Pool' : 'Nonaktifkan sementara dari Pool'}">${paused ? '▶' : '⏸'}</button>
        <button class="hud-btn accent btn-gm-test" title="Uji mainkan misi">🚀</button>
        <button class="hud-btn danger btn-gm-del" title="Hapus dari pool">✕</button>
      </div>
    `;
    const pinBtn = row.querySelector('.btn-gm-pin');
    if (pinBtn) {
      pinBtn.addEventListener('click', async () => {
        const resp = await fetch(`/api/gm/missions/${encodeURIComponent(m.id)}/activate`, {
          method: 'POST',
          headers: { 'X-GM-Token': state.gmToken || '' }
        });
        const data = await resp.json();
        if (resp.ok) {
          state.missions = data.missions;
          state.gmPool = data.pool;
          state.rotation = data.rotation;
          state.gmStats = data.stats;
          renderGmDashboardData();
          renderMissionBoard();
          showToast(`⭐ "${m.title}" langsung aktif di Portal Hub!`, 'gold');
        }
      });
    }
    row.querySelector('.btn-gm-edit').addEventListener('click', () => loadMissionIntoEditor(m));
    row.querySelector('.btn-gm-toggle').addEventListener('click', async () => {
      const resp = await fetch(`/api/gm/missions/${encodeURIComponent(m.id)}/toggle`, {
        method: 'POST',
        headers: { 'X-GM-Token': state.gmToken || '' }
      });
      const data = await resp.json();
      if (resp.ok) {
        state.missions = data.missions;
        state.gmPool = data.pool;
        state.rotation = data.rotation;
        state.gmStats = data.stats;
        renderGmDashboardData();
        renderMissionBoard();
      }
    });
    row.querySelector('.btn-gm-test').addEventListener('click', () => joinRoom(m.id));
    row.querySelector('.btn-gm-del').addEventListener('click', async () => {
      if (!window.confirm(`Hapus misi "${m.title}" dari pool?`)) return;
      const resp = await fetch(`/api/missions/${encodeURIComponent(m.id)}`, {
        method: 'DELETE',
        headers: { 'X-GM-Token': state.gmToken || '' }
      });
      const data = await resp.json();
      if (!resp.ok) {
        showToast(data.error || 'Gagal menghapus misi.', 'warn');
        return;
      }
      state.missions = data.missions;
      state.gmPool = data.pool;
      state.rotation = data.rotation;
      renderGmDashboardData();
      renderMissionBoard();
    });
    list.appendChild(row);
  }
}

async function openGmPanel() {
  window.closeAllModals();
  document.getElementById('modal-gm').classList.remove('hidden');
  document.getElementById('gm-login-error').classList.add('hidden');

  if (state.gmToken) {
    const resp = await fetch('/api/gm/pool', { headers: { 'X-GM-Token': state.gmToken } });
    if (resp.ok) {
      const data = await resp.json();
      state.gmPool = data.pool;
      state.rotation = data.rotation;
      state.serverConfig = data.serverConfig || state.serverConfig;
      state.gmStats = data.stats;
      state.gmOnlinePlayers = data.onlinePlayers || [];
      document.getElementById('gm-login-form').classList.add('hidden');
      document.getElementById('gm-dashboard').classList.remove('hidden');
      initGmMapEditor();
      renderGmDashboardData();
      return;
    }
    state.gmToken = null;
    sessionStorage.removeItem('aetheris_gm_token');
  }

  document.getElementById('gm-login-form').classList.remove('hidden');
  document.getElementById('gm-dashboard').classList.add('hidden');
  document.getElementById('gm-secret-input').focus();
}

const THEME_PRESETS = {
  golden_sky: { theme: 'golden_sky', skyTop: '#1c77d6', skyMid: '#68b9f8', skyHorizon: '#ffe4b5', fogColor: '#cce6ff', sunColor: '#fff2cc', ambientColor: '#9eceff', gravity: -28 },
  emerald_dawn: { theme: 'emerald_dawn', skyTop: '#14849e', skyMid: '#63d2d9', skyHorizon: '#fff2c2', fogColor: '#c9f3ec', sunColor: '#fff6d4', ambientColor: '#a6f0e8', gravity: -28 },
  sunset_citadel: { theme: 'sunset_citadel', skyTop: '#2c3e8c', skyMid: '#c46c7e', skyHorizon: '#ffd28e', fogColor: '#f2c1a0', sunColor: '#ffcb88', ambientColor: '#cfa5c8', gravity: -28 },
  crimson_dusk: { theme: 'crimson_dusk', skyTop: '#231942', skyMid: '#9f4a68', skyHorizon: '#ff9e6d', fogColor: '#d98a7c', sunColor: '#ffb578', ambientColor: '#d490a6', gravity: -28 },
  twilight_astral: { theme: 'twilight_astral', skyTop: '#0d1538', skyMid: '#2f296e', skyHorizon: '#7e5ba6', fogColor: '#362e6e', sunColor: '#c2d8ff', ambientColor: '#7a75c9', gravity: -27 }
};

const EMOTE_META = {
  emote_wave: { emoji: '👋', duration: 3.6, color: 0xffe48f },
  emote_cheer: { emoji: '🎉', duration: 4.0, color: 0xffd24d },
  emote_dance: { emoji: '💃', duration: 8.5, color: 0x52fff0 },
  emote_salute: { emoji: '🫡', duration: 3.6, color: 0x8fd6ff }
};

function triggerLocalEmote(emoteName) {
  if (!state.hasEnteredGame) return;
  const meta = EMOTE_META[emoteName];
  if (!meta) return;
  if (!controller.playEmote(emoteName, meta.duration)) {
    showToast('Mendaratlah dulu untuk melakukan emote!', 'warn');
    return;
  }
  audio.playEmote(emoteName);
  localCharacter.showEmoteBubble(meta.emoji, Math.min(4.0, meta.duration));
  particles.burst(new THREE.Vector3(controller.pos.x, controller.pos.y + 1.35, controller.pos.z), {
    count: 16,
    color: meta.color,
    speed: 3.6,
    size: 0.36,
    upward: 2.6,
    life: 0.7
  });
  socket.emit('player_emote', { emote: emoteName });
  document.querySelectorAll('.emote-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.emote === emoteName);
  });
}

function closeNpcDialog() {
  state.dialogOpen = false;
  const el = document.getElementById('npc-dialog');
  if (el) el.classList.add('hidden');
}

function openNpcDialog(npc) {
  if (!npc) return;
  window.closeAllModals();
  audio.playNpcTalk();
  state.dialogOpen = true;
  document.getElementById('npc-prompt').classList.add('hidden');

  const cfg = npc.cfg;
  document.getElementById('npc-dialog-icon').textContent = (cfg.name || 'N').charAt(0).toUpperCase();
  document.getElementById('npc-dialog-name').textContent = cfg.name;
  document.getElementById('npc-dialog-role').textContent = cfg.role;

  const speechEl = document.getElementById('npc-dialog-speech');
  const choicesEl = document.getElementById('npc-dialog-choices');
  choicesEl.innerHTML = '';

  if (cfg.kind === 'questgiver') {
    const cycle = state.rotation ? state.rotation.cycleNumber : 1;
    speechEl.textContent = `Selamat datang, ${state.username}. Pada Siklus #${cycle} ini, ${state.missions.length} gerbang misi telah dibuka di Teras Utara. Kamu dapat langsung masuk lewat gerbang portal atau memilih tujuanmu di sini.`;

    for (const m of state.missions) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'npc-choice-btn';
      btn.innerHTML = `
        <strong>${escapeHtml(m.title)}</strong>
        <span>${m.difficulty} · +${m.reward.coins} Koin · +${m.reward.xp} XP</span>
      `;
      btn.addEventListener('click', () => {
        closeNpcDialog();
        joinRoom(m.id);
      });
      choicesEl.appendChild(btn);
    }

    const boardBtn = document.createElement('button');
    boardBtn.type = 'button';
    boardBtn.className = 'npc-choice-btn';
    boardBtn.innerHTML = `<strong>Lihat Jadwal Rotasi Misi</strong><span>Periksa daftar misi &amp; hitung mundur siklus berikutnya</span>`;
    boardBtn.addEventListener('click', () => {
      closeNpcDialog();
      renderMissionBoard();
      updateRotationBanner();
      document.getElementById('modal-missions').classList.remove('hidden');
    });
    choicesEl.appendChild(boardBtn);
  } else {
    speechEl.textContent = `Halo ${state.username}. Catatan perjalanan dan peringkatmu tersimpan aman di arsip Guild. Gunakan Space dua kali untuk Double Jump saat melintasi pulau langit.`;

    const shopBtn = document.createElement('button');
    shopBtn.type = 'button';
    shopBtn.className = 'npc-choice-btn';
    shopBtn.innerHTML = `<strong>Toko Skyward Guild</strong><span>Tukar koin dengan seragam baru, aksesoris 3D, dan senjata tempur</span>`;
    shopBtn.addEventListener('click', () => {
      closeNpcDialog();
      openShopModal();
    });
    choicesEl.appendChild(shopBtn);

    const histBtn = document.createElement('button');
    histBtn.type = 'button';
    histBtn.className = 'npc-choice-btn';
    histBtn.innerHTML = `<strong>Riwayat Petualanganku</strong><span>Lihat catatan misi &amp; rekor waktu tersimpan di server</span>`;
    histBtn.addEventListener('click', () => {
      closeNpcDialog();
      openHistoryModal();
    });
    choicesEl.appendChild(histBtn);

    const lbBtn = document.createElement('button');
    lbBtn.type = 'button';
    lbBtn.className = 'npc-choice-btn';
    lbBtn.innerHTML = `<strong>Papan Kehormatan Guild</strong><span>Lihat peringkat para penjelajah terbaik</span>`;
    lbBtn.addEventListener('click', () => {
      closeNpcDialog();
      renderLeaderboard();
      document.getElementById('modal-leaderboard').classList.remove('hidden');
    });
    choicesEl.appendChild(lbBtn);
  }

  document.getElementById('npc-dialog').classList.remove('hidden');
}

function bindUI() {
  const modals = ['modal-missions', 'modal-history', 'modal-shop', 'modal-gm', 'modal-leaderboard', 'modal-victory'];
  window.closeAllModals = () => {
    modals.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    });
  };
  window.openGmPanel = openGmPanel;

  // Mobile chat toggle button
  const chatToggleBtn = document.getElementById('btn-chat-toggle');
  if (chatToggleBtn) {
    chatToggleBtn.addEventListener('click', () => {
      document.getElementById('chat-panel').classList.toggle('mobile-collapsed');
    });
  }

  // Audio SVG toggle
  const audioBtn = document.getElementById('btn-audio');
  const SVG_SOUND_ON = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8 H6.5 L11 4.5 V15.5 L6.5 12 H3 Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M14 7 C15.4 8.3 15.4 11.7 14 13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const SVG_SOUND_OFF = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8 H6.5 L11 4.5 V15.5 L6.5 12 H3 Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M13.5 7.5 L17.5 12.5 M17.5 7.5 L13.5 12.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const syncAudioBtn = () => {
    if (!audioBtn) return;
    audioBtn.innerHTML = audio.muted ? SVG_SOUND_OFF : SVG_SOUND_ON;
    audioBtn.title = audio.muted ? 'Suara Mati (klik untuk aktifkan)' : 'Suara Aktif (klik untuk matikan)';
  };
  syncAudioBtn();
  if (audioBtn) {
    audioBtn.addEventListener('click', () => {
      const muted = audio.toggleMute();
      syncAudioBtn();
      if (!muted) audio.playUiClick();
      showToast(muted ? 'Suara dimatikan.' : 'Suara diaktifkan.', 'info');
    });
  }

  document.getElementById('btn-return-hub').addEventListener('click', () => joinRoom('skyward-hub'));
  const btnReturnLobby = document.getElementById('btn-return-lobby');
  if (btnReturnLobby) {
    btnReturnLobby.addEventListener('click', returnToLobby);
  }
  const btnLobbyGm = document.getElementById('btn-lobby-gm');
  if (btnLobbyGm) btnLobbyGm.addEventListener('click', openGmPanel);
  const btnHudGm = document.getElementById('btn-hud-gm');
  if (btnHudGm) btnHudGm.addEventListener('click', openGmPanel);

  document.getElementById('btn-victory-hub').addEventListener('click', () => joinRoom('skyward-hub'));
  document.getElementById('btn-victory-replay').addEventListener('click', () => {
    if (state.currentWorld) joinRoom(state.currentWorld.id);
  });

  // Combat Attack Buttons (Desktop + Mobile)
  const btnCombatAttack = document.getElementById('btn-combat-attack');
  if (btnCombatAttack) btnCombatAttack.addEventListener('click', performPlayerAttack);
  const btnMobileAttack = document.getElementById('btn-mobile-attack');
  if (btnMobileAttack) {
    btnMobileAttack.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      performPlayerAttack();
    });
  }

  const btnForceLandscape = document.getElementById('btn-force-landscape');
  if (btnForceLandscape) {
    btnForceLandscape.addEventListener('click', async () => {
      const locked = await requestLandscapeMode();
      setTimeout(handleViewportResize, 180);
      if (!locked && isPortraitPhone()) {
        showToast('Miringkan ponselmu ke posisi mendatar (lanskap) untuk mulai bermain.', 'info');
      }
    });
  }

  // Dedicated Screen 2 Auth Form (Login / Register / GameMaster)
  document.querySelectorAll('.auth-mode-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      state.authMode = tab.dataset.authmode === 'register' ? 'register' : 'login';
      const errEl = document.getElementById('auth-error');
      if (errEl) errEl.classList.add('hidden');
      syncLobbyAuthUI();
    });
  });

  const authForm = document.getElementById('auth-form');
  if (authForm) {
    authForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      await performAuthFormSubmit();
    });
  }

  // Guild Shop Tabs & Lobby Buttons
  const btnLobbyShop = document.getElementById('btn-lobby-shop');
  if (btnLobbyShop) btnLobbyShop.addEventListener('click', () => openShopModal());

  document.querySelectorAll('#shop-tabs .shop-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      state.shopCategory = tab.dataset.scat || 'uniform';
      renderShopModal();
    });
  });

  const btnLobbyHistory = document.getElementById('btn-lobby-history');
  if (btnLobbyHistory) {
    btnLobbyHistory.addEventListener('click', openHistoryModal);
  }

  const btnLobbyLogout = document.getElementById('btn-lobby-logout');
  if (btnLobbyLogout) {
    btnLobbyLogout.addEventListener('click', async () => {
      if (state.authToken) {
        try {
          await fetch('/api/auth/logout', { method: 'POST', headers: authHeaders() });
        } catch (e) {}
      }
      state.authToken = null;
      state.isAuthenticated = false;
      state.isGm = false;
      state.gmToken = null;
      state.player = null;
      state.customAvatar = normalizeAvatarConfig(DEFAULT_CUSTOM_AVATAR);
      localStorage.removeItem('aetheris_auth_token');
      localStorage.removeItem('aetheris_custom_avatar');
      sessionStorage.removeItem('aetheris_gm_token');
      localCharacter.setShopAccessory(null);
      petCompanion.setPet(null);
      syncLobbyAuthUI();
      showScreen('auth');
      showToast('Berhasil keluar dari akun.', 'info');
    });
  }

  document.querySelectorAll('.modal-close').forEach((btn) => {
    btn.addEventListener('click', () => {
      window.closeAllModals();
      closeNpcDialog();
    });
  });

  // Emote Bar Clicks
  document.querySelectorAll('.emote-btn').forEach((btn) => {
    btn.addEventListener('click', () => triggerLocalEmote(btn.dataset.emote));
  });

  // NPC Interaction Prompt Click + Keyboard Hotkeys (F for NPC, J for Attack, 1-4 for Emotes, Escape to close)
  document.getElementById('npc-prompt').addEventListener('click', () => {
    if (state.nearbyNpc) openNpcDialog(state.nearbyNpc);
  });

  window.addEventListener('keydown', (e) => {
    if (!state.hasEnteredGame) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
    if (e.code === 'KeyJ') {
      e.preventDefault();
      performPlayerAttack();
    } else if (e.code === 'KeyF' && state.nearbyNpc && !state.dialogOpen) {
      e.preventDefault();
      openNpcDialog(state.nearbyNpc);
    } else if (e.code === 'Escape') {
      closeNpcDialog();
      window.closeAllModals();
    } else if (e.code === 'Digit1') {
      triggerLocalEmote('emote_wave');
    } else if (e.code === 'Digit2') {
      triggerLocalEmote('emote_cheer');
    } else if (e.code === 'Digit3') {
      triggerLocalEmote('emote_dance');
    } else if (e.code === 'Digit4') {
      triggerLocalEmote('emote_salute');
    }
  });

  // Drag on 3D canvas during Lobby Showcase to spin avatar 360°, or quick-click in-game to swing weapon!
  let entryDragging = false;
  let entryLastX = 0;
  let gameClickStart = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (!state.hasEnteredGame) {
      entryDragging = true;
      state.showcaseUserDragged = true;
      entryLastX = e.clientX;
    } else if (e.button === 0 && e.pointerType !== 'touch') {
      gameClickStart = { x: e.clientX, y: e.clientY, t: performance.now() };
    }
  });
  window.addEventListener('pointerup', (e) => {
    entryDragging = false;
    if (state.hasEnteredGame && gameClickStart && e.button === 0) {
      const dist = Math.hypot(e.clientX - gameClickStart.x, e.clientY - gameClickStart.y);
      const dtClick = performance.now() - gameClickStart.t;
      if (dist < 6 && dtClick < 260 && e.target === canvas) {
        performPlayerAttack();
      }
    }
    gameClickStart = null;
  });
  window.addEventListener('pointermove', (e) => {
    if (!state.hasEnteredGame && entryDragging) {
      const dx = e.clientX - entryLastX;
      entryLastX = e.clientX;
      state.showcaseTargetYaw += dx * 0.012;
      state.showcaseYaw = state.showcaseTargetYaw;
    }
  });

  // Big Floating Left/Right Stage Arrows beside the 3D Character (The Sims CAS!)
  const btnStagePrev = document.getElementById('btn-stage-prev');
  const btnStageNext = document.getElementById('btn-stage-next');
  if (btnStagePrev) btnStagePrev.addEventListener('click', () => stepTrait(state.focusedTraitKey, -1));
  if (btnStageNext) btnStageNext.addEventListener('click', () => stepTrait(state.focusedTraitKey, 1));

  // Rotate Left / Right & Smooth Sims Camera Zoom Modes (Full / Face / Back)
  const btnRotL = document.getElementById('btn-rot-left');
  const btnRotR = document.getElementById('btn-rot-right');
  if (btnRotL) {
    btnRotL.addEventListener('click', () => {
      state.showcaseUserDragged = true;
      state.showcaseTargetYaw -= Math.PI / 4;
    });
  }
  if (btnRotR) {
    btnRotR.addEventListener('click', () => {
      state.showcaseUserDragged = true;
      state.showcaseTargetYaw += Math.PI / 4;
    });
  }
  const camControls = document.getElementById('stage-cam-controls');
  if (camControls) {
    camControls.querySelectorAll('button[data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => setShowcaseCamMode(btn.dataset.cam || 'full'));
    });
  }

  // Keyboard ArrowLeft / ArrowRight quick-cycle on Entry Screen (when not typing in input)
  window.addEventListener('keydown', (e) => {
    if (state.hasEnteredGame) return;
    if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepTrait(state.focusedTraitKey, -1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepTrait(state.focusedTraitKey, 1);
    }
  });

  // Creator Tabs, Randomize, Reset Kael & In-Game Save
  const TAB_DEFAULT_TRAIT = { base: 'gender', face: 'hairStyle', outfit: 'outfitStyle', gear: 'backGear' };
  const bindCreatorTabs = (containerId, tabStateKey, bodyId) => {
    const tabsEl = document.getElementById(containerId);
    if (!tabsEl) return;
    tabsEl.querySelectorAll('.creator-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        tabsEl.querySelectorAll('.creator-tab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const nextTab = btn.dataset.ctab || 'base';
        state[tabStateKey] = nextTab;
        if (containerId === 'entry-creator-tabs') {
          state.focusedTraitKey = TAB_DEFAULT_TRAIT[nextTab] || 'gender';
          updateStageActivePill();
          // Smooth Sims-style automatic camera framing per category!
          if (nextTab === 'face') setShowcaseCamMode('face');
          else if (nextTab === 'gear') setShowcaseCamMode('back');
          else setShowcaseCamMode('full');
        }
        renderCharacterCustomizer(bodyId, state[tabStateKey]);
      });
    });
  };
  bindCreatorTabs('entry-creator-tabs', 'creatorTab', 'entry-customizer-body');

  const btnRand = document.getElementById('btn-char-random');
  if (btnRand) btnRand.addEventListener('click', randomizeCustomAvatar);
  const btnReset = document.getElementById('btn-char-reset');
  if (btnReset) btnReset.addEventListener('click', resetCustomAvatar);

  // Compact single-button Pose Preview cycler (Idle -> Run -> Attack -> Wave)
  const poseBtn = document.getElementById('btn-pose-cycle');
  const POSE_SEQ = ['idle', 'run', 'attack', 'emote_wave'];
  if (poseBtn) {
    poseBtn.addEventListener('click', () => {
      const curIdx = POSE_SEQ.indexOf(state.showcaseAnim || 'idle');
      const nextPose = POSE_SEQ[(curIdx + 1) % POSE_SEQ.length];
      state.showcaseAnim = nextPose;
      poseBtn.classList.toggle('active', nextPose !== 'idle');
      if (nextPose === 'run') {
        state.showcaseUserDragged = true;
        setShowcaseCamMode('full');
        state.showcaseTargetYaw = 1.05;
      } else if (nextPose === 'idle' && state.showcaseCamMode === 'full') {
        state.showcaseTargetYaw = 0.18;
      }
    });
  }

  // Live update spotlight name when typing username
  const entryUserInput = document.getElementById('entry-username');
  if (entryUserInput) {
    entryUserInput.addEventListener('input', () => {
      const nameEl = document.getElementById('spotlight-name');
      if (nameEl) nameEl.textContent = entryUserInput.value.trim() || 'Petualang';
    });
  }

  // Lobby Entry Form Submit (Save Character to Server Account + Enter Hub)
  document.getElementById('entry-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('entry-error');
    if (errEl) errEl.classList.add('hidden');

    if (!state.isAuthenticated) {
      showScreen('auth');
      return;
    }

    localStorage.setItem('aetheris_username', state.username);
    localStorage.setItem('aetheris_custom_avatar', JSON.stringify(state.customAvatar));

    const resp = await fetch(`/api/player/${encodeURIComponent(state.playerId)}/profile`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        username: state.username,
        avatarId: 'kael_pathfinder',
        customAvatar: state.customAvatar
      })
    });
    const data = await resp.json();
    if (!resp.ok) {
      if (errEl) {
        errEl.textContent = data.error || 'Gagal menyimpan profil karakter.';
        errEl.classList.remove('hidden');
      }
      return;
    }

    state.player = data.player;
    state.hasEnteredGame = true;
    audio.ensureReady();
    audio.playPortal();
    if (isMobileDevice()) {
      requestLandscapeMode();
    }
    if (!socket.connected) socket.connect();

    showScreen('game');
    syncMobileOrientation();
    controller.inputEnabled = true;
    controller.facingYaw = Math.PI;
    controller.camYaw = Math.PI;
    updateProfileHUD();
    updateEventBadge();
    renderMissionBoard();
    updateRotationBanner();
    joinRoom('skyward-hub');
  });

  // GM Login
  document.getElementById('gm-login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const secret = document.getElementById('gm-secret-input').value.trim();
    const errEl = document.getElementById('gm-login-error');
    errEl.classList.add('hidden');

    const resp = await fetch('/api/gm/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret })
    });
    const data = await resp.json();
    if (!resp.ok) {
      errEl.textContent = data.error || 'Kata sandi salah.';
      errEl.classList.remove('hidden');
      return;
    }
    state.gmToken = data.token;
    sessionStorage.setItem('aetheris_gm_token', data.token);
    state.gmPool = data.pool;
    state.rotation = data.rotation;
    state.serverConfig = data.serverConfig || state.serverConfig;
    state.gmStats = data.stats;
    state.gmOnlinePlayers = data.onlinePlayers || [];
    document.getElementById('gm-secret-input').value = '';
    document.getElementById('gm-login-form').classList.add('hidden');
    document.getElementById('gm-dashboard').classList.remove('hidden');
    initGmMapEditor();
    renderGmDashboardData();
    showToast('🛡️ Login Game Master berhasil!', 'gold');
  });

  document.getElementById('btn-gm-logout').addEventListener('click', () => {
    state.gmToken = null;
    sessionStorage.removeItem('aetheris_gm_token');
    window.closeAllModals();
    showToast('Keluar dari mode Game Master.', 'info');
  });

  // GM Dashboard Tabs (Pool, Visual Map Editor, World & Players)
  document.querySelectorAll('.gm-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.gm-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      const target = tab.dataset.tab;
      document.getElementById('gm-tab-pool').classList.toggle('hidden', target !== 'pool');
      document.getElementById('gm-tab-create').classList.toggle('hidden', target !== 'create');
      document.getElementById('gm-tab-world').classList.toggle('hidden', target !== 'world');
      if (target === 'create') {
        initGmMapEditor();
        gmMapEditor.render();
      }
    });
  });

  // Reset Studio Form to "New Mission"
  document.getElementById('btn-studio-reset').addEventListener('click', () => {
    document.getElementById('studio-form').reset();
    document.getElementById('st-edit-id').value = '';
    document.getElementById('st-mode-badge').textContent = 'Misi Baru';
    if (gmMapEditor) gmMapEditor.loadDefaultTemplate();
  });

  // GM Global Announcement Broadcast
  document.getElementById('gm-announce-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('gm-announce-input');
    const text = input.value.trim();
    if (!text) return;
    const resp = await fetch('/api/gm/announce', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-GM-Token': state.gmToken || '' },
      body: JSON.stringify({ text })
    });
    if (resp.ok) {
      input.value = '';
      showToast('📢 Pengumuman global disiarkan!', 'gold');
    }
  });

  // GM Event Multiplier Config
  document.getElementById('btn-gm-save-event').addEventListener('click', async () => {
    const rewardMultiplier = Number(document.getElementById('gm-event-mult').value) || 1;
    const eventBanner = document.getElementById('gm-event-label').value.trim();
    const resp = await fetch('/api/gm/event-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-GM-Token': state.gmToken || '' },
      body: JSON.stringify({ rewardMultiplier, eventBanner })
    });
    const data = await resp.json();
    if (resp.ok) {
      state.serverConfig = data.serverConfig;
      updateEventBadge();
      showToast(`⚡ Event server diperbarui (${rewardMultiplier}x Hadiah)!`, 'gold');
    }
  });

  // GM Refresh Online Players List
  document.getElementById('btn-gm-refresh-players').addEventListener('click', async () => {
    const resp = await fetch('/api/gm/pool', { headers: { 'X-GM-Token': state.gmToken || '' } });
    if (resp.ok) {
      const data = await resp.json();
      state.gmOnlinePlayers = data.onlinePlayers || [];
      state.gmStats = data.stats;
      renderGmDashboardData();
    }
  });

  // GM Save Rotation Config
  document.getElementById('btn-gm-save-schedule').addEventListener('click', async () => {
    const slots = Number(document.getElementById('gm-slots').value);
    const intervalMinutes = Number(document.getElementById('gm-interval').value);
    const resp = await fetch('/api/gm/rotation-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-GM-Token': state.gmToken || '' },
      body: JSON.stringify({ slots, intervalMinutes })
    });
    const data = await resp.json();
    if (!resp.ok) {
      showToast(data.error || 'Gagal menyimpan jadwal.', 'warn');
      return;
    }
    state.rotation = data.rotation;
    state.gmPool = data.pool;
    updateRotationBanner();
    showToast(`Jadwal disimpan: ${slots} slot, rotasi acak tiap ${intervalMinutes} menit.`, 'gold');
  });

  // GM Force Random Rotation Now
  document.getElementById('btn-gm-rotate-now').addEventListener('click', async () => {
    const resp = await fetch('/api/gm/rotate', {
      method: 'POST',
      headers: { 'X-GM-Token': state.gmToken || '' }
    });
    const data = await resp.json();
    if (!resp.ok) {
      showToast(data.error || 'Gagal merotasi misi.', 'warn');
      return;
    }
    state.missions = data.missions;
    state.rotation = data.rotation;
    state.gmPool = data.pool;
    renderGmPool();
    renderMissionBoard();
    updateRotationBanner();
  });

  // Chat submit
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;
    socket.emit('chat_message', { text });
    chatInput.value = '';
    chatInput.blur();
  });

  // GM-Only Visual Map & Mission Save Form
  document.getElementById('studio-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    initGmMapEditor();
    const editId = document.getElementById('st-edit-id').value.trim();
    const title = document.getElementById('st-title').value.trim();
    const subtitle = document.getElementById('st-subtitle').value.trim();
    const category = document.getElementById('st-category').value;
    const difficulty = document.getElementById('st-difficulty').value;
    const theme = document.getElementById('st-theme').value;
    const coins = Number(document.getElementById('st-coins').value) || 200;
    const featureNow = document.getElementById('st-feature-now').checked;
    const pieces = gmMapEditor.getPieces();
    const relicCount = gmMapEditor.getRelicCount();

    const payload = {
      id: editId || undefined,
      title,
      subtitle: subtitle || `Tantangan ${difficulty} buatan Game Master!`,
      category,
      difficulty,
      featureNow,
      reward: { coins, xp: Math.round(coins * 0.8) },
      objectives: [
        ...(relicCount > 0 ? [{ id: 'obj_rel', type: 'collect', label: 'Kumpulkan Kristal Aether', targetTag: 'aether_relic', requiredCount: relicCount }] : []),
        { id: 'obj_goal', type: 'reach_zone', label: 'Masuki Gerbang Portal Puncak', targetId: 'finish_portal' }
      ],
      environment: THEME_PRESETS[theme] || THEME_PRESETS.golden_sky,
      spawn: [0, 2.5, 2],
      pieces
    };

    const url = editId ? `/api/missions/${encodeURIComponent(editId)}` : '/api/missions';
    const resp = await fetch(url, {
      method: editId ? 'PUT' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-GM-Token': state.gmToken || ''
      },
      body: JSON.stringify(payload)
    });
    const data = await resp.json();
    if (!resp.ok) {
      showToast(data.error || 'Gagal menyimpan misi (butuh akses GM).', 'warn');
      return;
    }
    state.missions = data.missions;
    state.gmPool = data.pool;
    state.rotation = data.rotation;
    renderGmDashboardData();
    renderMissionBoard();
    document.getElementById('studio-form').reset();
    document.getElementById('st-edit-id').value = '';
    document.getElementById('st-mode-badge').textContent = 'Misi Baru';
    gmMapEditor.loadDefaultTemplate();
    document.querySelector('.gm-tab[data-tab="pool"]').click();
    showToast(`🛡️ Map Misi "${data.mission.title}" berhasil disimpan!`, 'gold');
  });
}

// ======================== MAIN GAME LOOP ========================

const clock = new THREE.Clock();
let netSyncTimer = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  if (state.portalCooldown > 0) state.portalCooldown -= dt;

  worldBuilder.update(dt, elapsed);

  if (!state.hasEnteredGame) {
    // Live 3D Create-A-Sim Showcase Mode — smooth damped rotation & Sims Face/Full/Back camera glide!
    if (!state.showcaseUserDragged) {
      state.showcaseTargetYaw = Math.sin(elapsed * 0.42) * 0.34;
    }
    const rotAlpha = 1 - Math.exp(-8.5 * dt);
    state.showcaseYaw += (state.showcaseTargetYaw - state.showcaseYaw) * rotAlpha;

    const sAnim = state.showcaseAnim || 'idle';
    const jumpArc = sAnim === 'jump' ? Math.max(0, Math.sin(elapsed * 4.5)) * 0.34 : 0;
    const effectiveAnim = sAnim === 'jump' ? (Math.cos(elapsed * 4.5) >= 0 ? 'jump' : 'fall') : sAnim;
    localCharacter.root.position.set(0, 1.6 + jumpArc, 10);
    localCharacter.root.rotation.y = state.showcaseYaw;
    localCharacter.update(dt, effectiveAnim, sAnim === 'run' ? 8.8 : 0, sAnim === 'jump' ? Math.cos(elapsed * 4.5) * 9 : 0);
    controller.pos.set(0, 1.6 + jumpArc, 10);
    controller.shadowMesh.visible = true;
    controller.shadowMesh.position.set(0, 1.63, 10);
    controller.shadowMesh.scale.setScalar(Math.max(0.65, 1.0 - jumpArc * 0.35));
    controller.shadowMesh.material.opacity = Math.max(0.4, 0.8 - jumpArc * 0.35);

    // Smooth camera framing (Full Body / Face Close-Up / Back Gear) for Desktop & Mobile Landscape!
    const isLandscapePhone = window.innerWidth > window.innerHeight && window.innerHeight <= 520;
    const isPortraitLayout = !isLandscapePhone && window.innerWidth <= 900;
    const camMode = state.showcaseCamMode || 'full';
    const xOff = isPortraitLayout
      ? 0
      : (isLandscapePhone
          ? (camMode === 'face' ? 0.56 : 0.96)
          : (camMode === 'face' ? 0.34 : 0.66));
    const goalPos = camMode === 'face'
      ? new THREE.Vector3(xOff, 3.16, isLandscapePhone ? 11.7 : 11.42)
      : (isPortraitLayout
          ? new THREE.Vector3(0, 2.66, 13.15)
          : new THREE.Vector3(xOff, isLandscapePhone ? 2.68 : 2.74, isLandscapePhone ? 13.45 : 12.95));
    const goalLook = camMode === 'face'
      ? new THREE.Vector3(xOff, 3.10, 10)
      : (isPortraitLayout
          ? new THREE.Vector3(0, 2.02, 10)
          : new THREE.Vector3(xOff, isLandscapePhone ? 2.45 : 2.48, 10));

    const camAlpha = 1 - Math.exp(-7.5 * dt);
    state.showcaseCamPos.lerp(goalPos, camAlpha);
    state.showcaseCamLook.lerp(goalLook, camAlpha);
    camera.position.copy(state.showcaseCamPos);
    camera.lookAt(state.showcaseCamLook);

    skyEnv.update(dt, elapsed, localCharacter.root.position);
    petCompanion.update(dt, localCharacter.root.position, state.showcaseYaw, false, null, null);
    particles.update(dt);
    renderer.render(scene, camera);
    return;
  }

  // Tick combat cooldowns, power-up buff timers, and passive speed boost
  if (state.attackCooldown > 0) state.attackCooldown = Math.max(0, state.attackCooldown - dt);
  let buffsChanged = false;
  for (const bk of ['fury', 'shield', 'haste']) {
    if (state.activeBuffs[bk] > 0) {
      state.activeBuffs[bk] = Math.max(0, state.activeBuffs[bk] - dt);
      buffsChanged = true;
    }
  }
  controller.speedMultiplier = 1 + (state.speedBonus || 0) + (state.activeBuffs.haste > 0 ? 0.22 : 0);
  localCharacter.setBuffVisuals(state.activeBuffs);
  if (buffsChanged) updateCombatHUD();

  const hSpeed = controller.update(dt, worldBuilder, {
    onFall: () => {
      audio.playFall();
      showToast('Jatuh ke lautan awan! Kembali ke Checkpoint...', 'warn');
    }
  });
  skyEnv.update(dt, elapsed, controller.pos);
  particles.update(dt);
  checkWorldInteractions();

  // Update 3D Monsters, Power-Up Pickups, & Weapon Projectiles!
  combatManager.update(dt, elapsed, controller.pos, state.activeBuffs, {
    onPowerUp: (spec) => {
      state.activeBuffs[spec.id] = spec.duration;
      if (spec.id === 'haste') {
        state.playerHp = Math.min(state.playerMaxHp, state.playerHp + 40);
      }
      localCharacter.setBuffVisuals(state.activeBuffs);
      updateCombatHUD();
      showToast(`Power-Up Aktif: ${spec.label} (${spec.shortLabel} · ${spec.duration} dtk)`, 'gold');
    },
    onPlayerHit: (dmg, monsterName) => {
      state.playerHp = Math.max(0, state.playerHp - dmg);
      audio.playPlayerHurt();
      particles.burst(new THREE.Vector3(controller.pos.x, controller.pos.y + 1.1, controller.pos.z), {
        count: 14,
        color: 0xff4c65,
        speed: 4.5,
        size: 0.34,
        upward: 2.0,
        life: 0.5
      });
      if (state.playerHp <= 0) {
        state.playerHp = state.playerMaxHp;
        controller.respawn();
        showToast(`Terjatuh oleh ${monsterName}. Kembali ke Checkpoint.`, 'warn');
      }
      updateCombatHUD();
    },
    onMonsterDefeated: (info) => {
      socket.emit('monster_defeated', info);
      updateObjectiveTracker();
    }
  });

  // Update Monster Pet Companion (auto-attacks monsters, magnets Aether Relics, & heals!)
  petCompanion.update(dt, controller.pos, controller.facingYaw, true, worldBuilder, combatManager, {
    onMonsterDefeated: (info) => {
      socket.emit('monster_defeated', info);
      updateObjectiveTracker();
    },
    onPetHeal: (amount) => {
      if (state.playerHp < state.playerMaxHp) {
        state.playerHp = Math.min(state.playerMaxHp, state.playerHp + amount);
        particles.burst(new THREE.Vector3(controller.pos.x, controller.pos.y + 1.3, controller.pos.z), {
          count: 8,
          color: 0x52ff9b,
          speed: 2.2,
          size: 0.28,
          upward: 1.8,
          life: 0.5
        });
        updateCombatHUD();
      }
    }
  });

  // Update Dramatic Boss Monster HP Bar HUD when a Boss is alive & nearby
  const bossHud = document.getElementById('boss-hud');
  if (bossHud) {
    const activeBoss = combatManager.getActiveBoss();
    if (activeBoss && controller.pos.distanceTo(activeBoss.pos) < 34) {
      bossHud.classList.remove('hidden');
      document.getElementById('boss-hud-name').textContent = activeBoss.spec.name;
      document.getElementById('boss-hud-title').textContent = activeBoss.spec.title || 'Raja Monster';
      document.getElementById('boss-hud-hp').textContent = `${Math.ceil(activeBoss.hp)} / ${activeBoss.maxHp}`;
      const fill = document.getElementById('boss-hp-fill');
      if (fill) fill.style.width = `${Math.max(0, Math.round((activeBoss.hp / activeBoss.maxHp) * 100))}%`;
    } else {
      bossHud.classList.add('hidden');
    }
  }

  // Update Hub NPCs & Floating Interaction Prompt
  const nearestNpc = npcManager.update(dt, elapsed, controller.pos);
  state.nearbyNpc = nearestNpc;
  const promptEl = document.getElementById('npc-prompt');
  if (nearestNpc && !state.dialogOpen) {
    document.getElementById('npc-prompt-text').textContent = `Bicara dengan ${nearestNpc.cfg.name} (${nearestNpc.cfg.role})`;
    promptEl.classList.remove('hidden');
  } else {
    promptEl.classList.add('hidden');
  }

  // Sync active emote highlight on bottom emote bar
  if (!controller.activeEmote) {
    document.querySelectorAll('.emote-btn.active').forEach((b) => b.classList.remove('active'));
  }

  // Update mission timer HUD
  if (state.currentWorld && state.currentWorld.category !== 'hub' && !state.missionClearedThisRun) {
    const secs = ((performance.now() - state.runStartMs) / 1000).toFixed(1);
    document.getElementById('mission-timer').textContent = `${secs} dtk`;
  }

  // Smoothly interpolate remote multiplayer characters
  for (const rp of remotePlayers.values()) {
    rp.character.root.position.lerp(rp.targetPos, Math.min(1, 12 * dt));
    let diff = rp.targetRotY - rp.character.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    rp.character.root.rotation.y += diff * Math.min(1, 12 * dt);
    rp.character.update(dt, rp.anim, rp.speed, rp.anim === 'fall' ? -8 : 0);
  }

  // Send local player state at ~18 Hz only while tab is active/visible
  netSyncTimer += dt;
  if (netSyncTimer >= 0.055 && state.currentWorld && !document.hidden) {
    netSyncTimer = 0;
    socket.emit('player_state', {
      pos: [
        Number(controller.pos.x.toFixed(2)),
        Number(controller.pos.y.toFixed(2)),
        Number(controller.pos.z.toFixed(2))
      ],
      rotY: Number(controller.facingYaw.toFixed(2)),
      anim: controller.animState,
      speed: Number(hSpeed.toFixed(2)),
      avatarId: state.selectedAvatarId,
      customAvatar: state.customAvatar,
      costumeId: state.player ? state.player.equippedCostume : 'default_avatar',
      username: state.username
    });
  }

  renderer.render(scene, camera);
}

// ======================== BOOTSTRAP & SPLASH SCREEN ========================

function setSplashProgress(pct, statusText) {
  const fill = document.getElementById('splash-bar-fill');
  const st = document.getElementById('splash-status');
  if (fill) fill.style.width = `${pct}%`;
  if (st && statusText) st.textContent = statusText;
}

async function boot() {
  bindUI();
  controller.inputEnabled = false;
  syncMobileOrientation();
  const bootStart = performance.now();

  setSplashProgress(22, 'Menghubungkan ke Skyward Guild...');
  const resp = await fetch('/api/bootstrap', { headers: authHeaders() });
  const data = await resp.json();

  setSplashProgress(58, 'Memuat pulau langit & gerbang misi...');
  state.isAuthenticated = !!data.authenticated && !!data.player;
  state.isGm = !!data.isGm;
  state.player = data.player || null;
  state.avatars = data.avatars || [];
  state.costumes = data.costumes || [];
  state.shopCatalog = data.shop || [];
  state.missions = data.missions || [];
  state.rotation = data.rotation;
  state.serverConfig = data.serverConfig || { rewardMultiplier: 1, eventBanner: '' };
  state.hub = data.hub;
  updateEventBadge();

  if (data.gmToken) {
    state.gmToken = data.gmToken;
    sessionStorage.setItem('aetheris_gm_token', data.gmToken);
  }

  if (state.isAuthenticated && state.player) {
    state.playerId = state.player.id;
    state.username = state.player.username;
    localStorage.setItem('aetheris_player_id', state.player.id);
    localStorage.setItem('aetheris_username', state.player.username);
    if (state.player.customAvatar) {
      state.customAvatar = normalizeAvatarConfig(state.player.customAvatar);
      localStorage.setItem('aetheris_custom_avatar', JSON.stringify(state.customAvatar));
    }
  } else if (state.authToken) {
    state.authToken = null;
    localStorage.removeItem('aetheris_auth_token');
  }

  // Build Skyward Hub backdrop immediately behind Auth & Lobby screens!
  skyEnv.applyTheme(state.hub.environment);
  worldBuilder.build(state.hub);

  setSplashProgress(86, 'Menyiapkan karakter & perlengkapan...');
  recalcPlayerStats(true);
  applyCustomAvatarPreview(false);
  syncLobbyAuthUI();

  if (!state.isAuthenticated) {
    const savedName = localStorage.getItem('aetheris_username') || '';
    if (savedName && !savedName.startsWith('Pathfinder-')) {
      const uIn = document.getElementById('auth-username');
      if (uIn) uIn.value = savedName;
    }
  }

  animate();

  // Keep splash visible briefly (~1.1s total) so logo, "by SulthanShaheen", and loading bar animate gracefully
  const elapsed = performance.now() - bootStart;
  const remain = Math.max(250, 1150 - elapsed);
  setTimeout(() => {
    setSplashProgress(100, 'Siap berpetualang!');
    setTimeout(() => {
      const splash = document.getElementById('splash-screen');
      if (splash) {
        splash.classList.add('fade-out');
        setTimeout(() => splash.classList.add('hidden'), 600);
      }
      showScreen(state.isAuthenticated ? 'lobby' : 'auth');
      syncMobileOrientation();
      if (new URLSearchParams(window.location.search).get('gm') === '1') {
        openGmPanel();
      }
    }, 280);
  }, remain);
}

// ======================== PWA SERVICE WORKER & INSTALL ========================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

let deferredPwaPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPwaPrompt = e;
  const installBtn = document.getElementById('btn-install-pwa');
  if (installBtn) installBtn.classList.remove('hidden');
});

const installPwaBtn = document.getElementById('btn-install-pwa');
if (installPwaBtn) {
  installPwaBtn.addEventListener('click', async () => {
    if (!deferredPwaPrompt) return;
    deferredPwaPrompt.prompt();
    const { outcome } = await deferredPwaPrompt.userChoice;
    deferredPwaPrompt = null;
    if (outcome === 'accepted') {
      installPwaBtn.classList.add('hidden');
      showToast('📲 Aetheris berhasil dipasang di Layar Utama!', 'gold');
    }
  });
}

boot();

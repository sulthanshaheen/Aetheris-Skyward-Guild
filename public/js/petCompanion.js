import * as THREE from 'three';

/**
 * Aetheris: Skyward Guild — 3D Monster Pet Companion System
 * Cute floating companions that follow the player smoothly in Lobby, Hub, and Missions,
 * auto-attack nearby Monsters & Bosses, magnet nearby Aether Relics, and heal periodically!
 */
export class PetCompanion {
  constructor(scene, particles) {
    this.scene = scene;
    this.particles = particles;

    this.root = new THREE.Group();
    this.root.visible = false;
    this.scene.add(this.root);

    this.petItem = null;
    this.pos = new THREE.Vector3(1.2, 2.5, 10);
    this.attackTimer = 1.0;
    this.healTimer = 5.0;
    this.animTime = 0;
    this.wingPivots = [];
    this.tailMesh = null;
    this.bodyMesh = null;
  }

  setPet(petShopItem) {
    const nextId = petShopItem ? petShopItem.id : null;
    const prevId = this.petItem ? this.petItem.id : null;
    if (nextId === prevId) return;

    this.petItem = petShopItem || null;
    while (this.root.children.length > 0) {
      this.root.remove(this.root.children[0]);
    }
    this.wingPivots = [];
    this.tailMesh = null;
    this.bodyMesh = null;

    if (!this.petItem || !this.petItem.pet) {
      this.root.visible = false;
      return;
    }

    this._buildPetVisual(this.petItem.pet.kind, this.petItem.pet.color);
    this.root.visible = true;
  }

  _buildPetVisual(kind, colorHex) {
    const col = new THREE.Color(colorHex || '#52ff9b');
    const mainMat = new THREE.MeshPhysicalMaterial({
      color: col,
      emissive: col.clone().multiplyScalar(0.32),
      emissiveIntensity: 0.55,
      roughness: 0.22,
      metalness: 0.08,
      clearcoat: 0.9
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf4cf6a,
      roughness: 0.25,
      metalness: 0.82
    });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.5 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x161b29 });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const g = new THREE.Group();

    const addEyes = (y, z, spread = 0.12) => {
      for (const sx of [-1, 1]) {
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
        e.position.set(sx * spread, y, z);
        const gl = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), glintMat);
        gl.position.set(sx * spread + 0.018, y + 0.018, z + 0.044);
        g.add(e, gl);
      }
    };

    if (kind === 'slime') {
      const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 2), mainMat);
      body.scale.set(1.12, 0.88, 1.08);
      body.castShadow = true;
      const sproutStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.16, 6), goldMat);
      sproutStem.position.y = 0.34;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 5), new THREE.MeshStandardMaterial({ color: 0x7eff7a, roughness: 0.4 }));
      leaf.position.set(0.06, 0.42, 0);
      leaf.rotation.z = -0.6;
      g.add(body, sproutStem, leaf);
      addEyes(0.05, 0.31, 0.12);
      this.bodyMesh = body;
    } else if (kind === 'fox') {
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), mainMat);
      body.scale.set(0.95, 0.9, 1.25);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), mainMat);
      head.position.set(0, 0.16, 0.24);
      const snout = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 6), whiteMat);
      snout.rotation.x = Math.PI / 2;
      snout.position.set(0, 0.11, 0.46);
      for (const sx of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.26, 4), mainMat);
        ear.position.set(sx * 0.15, 0.38, 0.20);
        ear.rotation.z = sx * -0.25;
        g.add(ear);
      }
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.46, 7), whiteMat);
      tail.rotation.x = -Math.PI / 2.4;
      tail.position.set(0, 0.12, -0.40);
      g.add(body, head, snout, tail);
      addEyes(0.18, 0.44, 0.10);
      this.tailMesh = tail;
    } else if (kind === 'dragon') {
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), mainMat);
      body.scale.set(0.92, 0.95, 1.28);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.26, 0.34), mainMat);
      head.position.set(0, 0.22, 0.28);
      for (const sx of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.20, 5), goldMat);
        horn.position.set(sx * 0.11, 0.40, 0.20);
        horn.rotation.x = -0.35;
        g.add(horn);

        const wp = new THREE.Group();
        wp.position.set(sx * 0.22, 0.12, -0.02);
        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.56, 4), goldMat);
        wing.scale.set(0.22, 1.0, 1.0);
        wing.rotation.z = sx * -1.35;
        wing.position.set(sx * 0.26, 0.08, -0.04);
        wp.add(wing);
        g.add(wp);
        this.wingPivots.push({ pivot: wp, side: sx });
      }
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.50, 6), mainMat);
      tail.rotation.x = -Math.PI / 2;
      tail.position.set(0, 0.02, -0.45);
      g.add(body, head, tail);
      addEyes(0.24, 0.45, 0.09);
      this.tailMesh = tail;
    } else {
      // Astral Owl
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.30, 12, 10), mainMat);
      body.scale.set(1.0, 1.15, 0.95);
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), whiteMat);
      belly.position.set(0, -0.05, 0.14);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), goldMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 0.08, 0.32);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 8, 22), goldMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 0.44;
      for (const sx of [-1, 1]) {
        const wp = new THREE.Group();
        wp.position.set(sx * 0.24, 0.06, 0);
        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.48, 4), mainMat);
        wing.scale.set(0.25, 1.0, 1.0);
        wing.rotation.z = sx * -1.4;
        wing.position.set(sx * 0.22, 0.04, 0);
        wp.add(wing);
        g.add(wp);
        this.wingPivots.push({ pivot: wp, side: sx });
      }
      g.add(body, belly, beak, halo);
      addEyes(0.14, 0.27, 0.11);
    }

    this.root.add(g);
  }

  update(dt, playerPos, playerYaw, inGame, worldBuilder, combatManager, callbacks = {}) {
    if (!this.petItem || !this.petItem.pet || !this.root.visible) return;
    const safeDt = Math.min(dt, 0.05);
    this.animTime += safeDt;
    const t = this.animTime;
    const cfg = this.petItem.pet;

    // Follow smoothly beside the player's shoulder (tucked closer in Lobby showcase so it never clips frame edges)
    const rightX = -Math.cos(playerYaw);
    const rightZ = Math.sin(playerYaw);
    const backX = -Math.sin(playerYaw);
    const backZ = -Math.cos(playerYaw);
    const sideDist = inGame ? 1.15 : 0.72;
    const backDist = inGame ? 0.55 : -0.18;
    const yOff = inGame ? 1.48 : 1.58;
    const targetPos = new THREE.Vector3(
      playerPos.x + rightX * sideDist + backX * backDist,
      playerPos.y + yOff + Math.sin(t * 3.4) * 0.14,
      playerPos.z + rightZ * sideDist + backZ * backDist
    );

    if (this.pos.distanceToSquared(targetPos) > 144) {
      this.pos.copy(targetPos);
    } else {
      this.pos.lerp(targetPos, 1 - Math.exp(-6.5 * safeDt));
    }
    this.root.position.copy(this.pos);

    // Gentle wing flapping / tail wag / squash-stretch
    for (const w of this.wingPivots) {
      w.pivot.rotation.z = w.side * Math.sin(t * 11.5) * 0.48;
    }
    if (this.tailMesh) {
      this.tailMesh.rotation.y = Math.sin(t * 6.0) * 0.35;
    }
    if (this.bodyMesh) {
      const b = Math.sin(t * 4.5);
      this.bodyMesh.scale.set(1.12 - b * 0.06, 0.88 + b * 0.08, 1.08 - b * 0.06);
    }

    let lookYaw = playerYaw;

    // Active Mission Assistance only during live gameplay!
    if (inGame) {
      // 1. Auto-Attack nearby Monsters & Bosses
      if (this.attackTimer > 0) this.attackTimer -= safeDt;
      if (this.attackTimer <= 0 && combatManager) {
        const target = combatManager.firePetBolt(
          this.pos,
          cfg.range || 12,
          cfg.damage || 12,
          cfg.color,
          callbacks.onMonsterDefeated
        );
        if (target) {
          this.attackTimer = cfg.fireRate || 2.0;
          lookYaw = Math.atan2(target.pos.x - this.pos.x, target.pos.z - this.pos.z);
        }
      }

      // 2. Magnet nearby Aether Relics straight toward the player to help clear missions!
      if (worldBuilder && Array.isArray(worldBuilder.relics) && cfg.magnetRadius > 0) {
        for (const r of worldBuilder.relics) {
          if (r.collected) continue;
          const dist = playerPos.distanceTo(r.obj.position);
          if (dist < cfg.magnetRadius && dist > 0.3) {
            const pullTarget = new THREE.Vector3(playerPos.x, playerPos.y + 1.1, playerPos.z);
            r.obj.position.lerp(pullTarget, 1 - Math.exp(-7.5 * safeDt));
            r.baseY = r.obj.position.y;
          }
        }
      }

      // 3. Periodic Healing (Astral Owl)
      if (cfg.healPer5s > 0 && callbacks.onPetHeal) {
        this.healTimer -= safeDt;
        if (this.healTimer <= 0) {
          this.healTimer = 5.0;
          callbacks.onPetHeal(cfg.healPer5s);
        }
      }
    }

    let diff = lookYaw - this.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.root.rotation.y += diff * (1 - Math.exp(-8 * safeDt));
  }
}

import * as THREE from 'three';

/**
 * High-Craft Procedural PBR Texture Generator (512x512)
 * Produces full PBR texture sets:
 *  - map (sRGB color)
 *  - normalMap (linear tangent-space normal derived from heightfield!)
 *  - roughnessMap (linear roughness variation)
 * Follows threejs-materials-lighting rules: color maps = SRGBColorSpace, data maps = NoColorSpace (linear).
 */

function makeCanvas(size = 512) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return { canvas: c, ctx: c.getContext('2d') };
}

function toColorTex(canvas, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function toDataTex(canvas, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  // Data maps (normal, roughness, bump) MUST remain linear!
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a grayscale height canvas into a crisp tangent-space Normal Map canvas (Sobel filter).
 */
function heightCanvasToNormalCanvas(heightCanvas, strength = 2.6) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcData = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const { canvas: out, ctx: outCtx } = makeCanvas(w);
  const dst = outCtx.createImageData(w, h);
  const d = dst.data;

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return srcData[(wy * w + wx) * 4] / 255.0;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);

      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * w + x) * 4;
      d[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  outCtx.putImageData(dst, 0, 0);
  return out;
}

// Helper for seamless wrapped radial splats
function drawWrappedCircle(ctx, size, x, y, r, colorStart, colorEnd) {
  for (const ox of [-size, 0, size]) {
    for (const oy of [-size, 0, size]) {
      const g = ctx.createRadialGradient(x + ox, y + oy, 1, x + ox, y + oy, r);
      g.addColorStop(0, colorStart);
      g.addColorStop(1, colorEnd);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function createProceduralTextures() {
  const S = 512;

  // ================= 1. REALISTIC MEADOW GRASS PBR SET =================
  const grassC = makeCanvas(S);
  const grassH = makeCanvas(S);
  const grassR = makeCanvas(S);
  {
    const { ctx } = grassC;
    const hCtx = grassH.ctx;
    const rCtx = grassR.ctx;

    ctx.fillStyle = '#4f9c3d';
    ctx.fillRect(0, 0, S, S);
    hCtx.fillStyle = '#707070';
    hCtx.fillRect(0, 0, S, S);
    rCtx.fillStyle = '#d4d4d4'; // Mostly natural matte grass (~0.83)
    rCtx.fillRect(0, 0, S, S);

    // Organic soil/sunlit meadow variation patches (seamless)
    for (let i = 0; i < 64; i++) {
      const x = Math.random() * S;
      const y = Math.random() * S;
      const r = 34 + Math.random() * 58;
      const kind = i % 4;
      if (kind === 0) {
        drawWrappedCircle(ctx, S, x, y, r, 'rgba(116,184,68,0.28)', 'rgba(79,156,61,0)');
        drawWrappedCircle(hCtx, S, x, y, r, 'rgba(180,180,180,0.22)', 'rgba(112,112,112,0)');
      } else if (kind === 1) {
        drawWrappedCircle(ctx, S, x, y, r, 'rgba(54,112,42,0.26)', 'rgba(79,156,61,0)');
        drawWrappedCircle(hCtx, S, x, y, r, 'rgba(70,70,70,0.25)', 'rgba(112,112,112,0)');
      } else if (kind === 2) {
        // Subtle earthy soil patch peeking through grass
        drawWrappedCircle(ctx, S, x, y, r * 0.65, 'rgba(108,88,58,0.22)', 'rgba(108,88,58,0)');
        drawWrappedCircle(rCtx, S, x, y, r * 0.65, 'rgba(240,240,240,0.35)', 'rgba(212,212,212,0)');
      } else {
        // Slight morning dew sheen variation
        drawWrappedCircle(rCtx, S, x, y, r * 0.7, 'rgba(165,165,165,0.28)', 'rgba(212,212,212,0)');
      }
    }

    // Fine directional grass blades (color + height relief!)
    for (let i = 0; i < 2200; i++) {
      const x = Math.random() * S;
      const y = Math.random() * S;
      const len = 8 + Math.random() * 16;
      const tilt = (Math.random() - 0.5) * 6;
      const bright = i % 3 === 0;

      ctx.strokeStyle = bright ? 'rgba(154,212,86,0.48)' : (i % 3 === 1 ? 'rgba(42,96,34,0.42)' : 'rgba(88,158,58,0.38)');
      ctx.lineWidth = 1.4 + Math.random() * 1.1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + tilt, y - len);
      ctx.stroke();

      hCtx.strokeStyle = bright ? 'rgba(235,235,235,0.45)' : 'rgba(55,55,55,0.38)';
      hCtx.lineWidth = 1.6;
      hCtx.beginPath();
      hCtx.moveTo(x, y);
      hCtx.lineTo(x + tilt, y - len);
      hCtx.stroke();
    }

    // Tiny wildflower specks
    for (let i = 0; i < 42; i++) {
      const x = Math.random() * S;
      const y = Math.random() * S;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,244,168,0.85)' : (i % 3 === 1 ? 'rgba(255,255,255,0.8)' : 'rgba(170,235,255,0.75)');
      ctx.beginPath();
      ctx.arc(x, y, 1.8 + Math.random() * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const grassNormalC = heightCanvasToNormalCanvas(grassH.canvas, 2.2);

  // ================= 2. WEATHERED CARVED ANCIENT STONE PBR SET =================
  const stoneC = makeCanvas(S);
  const stoneH = makeCanvas(S);
  const stoneR = makeCanvas(S);
  {
    const { ctx } = stoneC;
    const hCtx = stoneH.ctx;
    const rCtx = stoneR.ctx;

    ctx.fillStyle = '#c2baa6';
    ctx.fillRect(0, 0, S, S);
    hCtx.fillStyle = '#9c9c9c';
    hCtx.fillRect(0, 0, S, S);
    rCtx.fillStyle = '#c8c8c8'; // ~0.78 roughness
    rCtx.fillRect(0, 0, S, S);

    // Realistic sandstone/limestone mineral grain & pitting
    for (let i = 0; i < 2400; i++) {
      const x = Math.random() * S;
      const y = Math.random() * S;
      const sz = 2 + Math.random() * 9;
      const v = 148 + Math.floor(Math.random() * 68);
      ctx.fillStyle = `rgba(${v},${v - 7},${v - 18},0.28)`;
      ctx.fillRect(x, y, sz, sz);

      const hv = 110 + Math.floor(Math.random() * 80);
      hCtx.fillStyle = `rgba(${hv},${hv},${hv},0.26)`;
      hCtx.fillRect(x, y, sz, sz);
    }

    // Subtle weather fractures / micro-cracks
    for (let i = 0; i < 28; i++) {
      let cx = Math.random() * S;
      let cy = Math.random() * S;
      ctx.strokeStyle = 'rgba(66,60,50,0.34)';
      ctx.lineWidth = 1.4;
      hCtx.strokeStyle = 'rgba(30,30,30,0.65)';
      hCtx.lineWidth = 2.0;
      ctx.beginPath();
      hCtx.beginPath();
      ctx.moveTo(cx, cy);
      hCtx.moveTo(cx, cy);
      for (let seg = 0; seg < 4; seg++) {
        cx += (Math.random() - 0.5) * 44;
        cy += (Math.random() - 0.5) * 44;
        ctx.lineTo(cx, cy);
        hCtx.lineTo(cx, cy);
      }
      ctx.stroke();
      hCtx.stroke();
    }

    // Deeply chiseled architectural frame & ancient concentric rune relief
    const drawChiselRect = (inset, lw) => {
      ctx.strokeStyle = '#736b58';
      ctx.lineWidth = lw;
      ctx.strokeRect(inset, inset, S - inset * 2, S - inset * 2);
      ctx.strokeStyle = 'rgba(238,232,212,0.55)';
      ctx.lineWidth = lw * 0.4;
      ctx.strokeRect(inset + lw * 0.7, inset + lw * 0.7, S - (inset + lw * 0.7) * 2, S - (inset + lw * 0.7) * 2);

      hCtx.strokeStyle = '#262626';
      hCtx.lineWidth = lw + 2;
      hCtx.strokeRect(inset, inset, S - inset * 2, S - inset * 2);
      hCtx.strokeStyle = '#d8d8d8';
      hCtx.lineWidth = lw * 0.6;
      hCtx.strokeRect(inset + lw * 0.8, inset + lw * 0.8, S - (inset + lw * 0.8) * 2, S - (inset + lw * 0.8) * 2);
    };

    drawChiselRect(28, 12);
    drawChiselRect(92, 8);

    // Carved center medallion with subtle polished stone roughness
    for (const rad of [98, 52]) {
      ctx.strokeStyle = '#6f6756';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(S / 2, S / 2, rad, 0, Math.PI * 2);
      ctx.stroke();

      hCtx.strokeStyle = '#242424';
      hCtx.lineWidth = 10;
      hCtx.beginPath();
      hCtx.arc(S / 2, S / 2, rad, 0, Math.PI * 2);
      hCtx.stroke();
    }
    rCtx.fillStyle = 'rgba(135,135,135,0.45)';
    rCtx.beginPath();
    rCtx.arc(S / 2, S / 2, 95, 0, Math.PI * 2);
    rCtx.fill();

    // Rich velvety moss creeping over carved edges & crevices
    for (let i = 0; i < 65; i++) {
      const edge = i % 4;
      let x = Math.random() * S;
      let y = Math.random() * S;
      if (edge === 0) y = Math.random() * 68;
      if (edge === 1) y = S - 68 + Math.random() * 68;
      if (edge === 2) x = Math.random() * 68;
      if (edge === 3) x = S - 68 + Math.random() * 68;
      const r = 16 + Math.random() * 34;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(72,138,44,0.88)' : 'rgba(98,162,56,0.75)');
      g.addColorStop(1, 'rgba(72,138,44,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      // Moss sits slightly raised & softer/more matte
      const hg = hCtx.createRadialGradient(x, y, 2, x, y, r);
      hg.addColorStop(0, 'rgba(215,215,215,0.55)');
      hg.addColorStop(1, 'rgba(156,156,156,0)');
      hCtx.fillStyle = hg;
      hCtx.beginPath();
      hCtx.arc(x, y, r, 0, Math.PI * 2);
      hCtx.fill();

      const rg = rCtx.createRadialGradient(x, y, 2, x, y, r);
      rg.addColorStop(0, 'rgba(242,242,242,0.65)');
      rg.addColorStop(1, 'rgba(200,200,200,0)');
      rCtx.fillStyle = rg;
      rCtx.beginPath();
      rCtx.arc(x, y, r, 0, Math.PI * 2);
      rCtx.fill();
    }
  }
  const stoneNormalC = heightCanvasToNormalCanvas(stoneH.canvas, 3.2);

  // ================= 3. STRATIFIED CLIFF ROCK PBR SET =================
  const rockC = makeCanvas(S);
  const rockH = makeCanvas(S);
  {
    const { ctx } = rockC;
    const hCtx = rockH.ctx;

    ctx.fillStyle = '#7d7569';
    ctx.fillRect(0, 0, S, S);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, S, S);

    // Stratified geological rock layers
    for (let y = 0; y < S; y += 16) {
      const shade = 98 + Math.floor(Math.sin(y * 0.09) * 22 + Math.random() * 24);
      ctx.fillStyle = `rgba(${shade},${shade - 6},${shade - 14},0.55)`;
      ctx.fillRect(0, y, S, 10 + Math.random() * 14);

      const hs = 85 + Math.floor(Math.sin(y * 0.09) * 45 + Math.random() * 35);
      hCtx.fillStyle = `rgba(${hs},${hs},${hs},0.6)`;
      hCtx.fillRect(0, y, S, 10 + Math.random() * 14);
    }

    // Jagged rocky facets & crevices
    for (let i = 0; i < 240; i++) {
      const x = Math.random() * S;
      const y = Math.random() * S;
      const w = 18 + Math.random() * 56;
      const h = 12 + Math.random() * 36;
      const s = 72 + Math.floor(Math.random() * 88);
      ctx.fillStyle = `rgba(${s},${s - 5},${s - 12},0.42)`;
      ctx.fillRect(x, y, w, h);

      const hv = 40 + Math.floor(Math.random() * 175);
      hCtx.fillStyle = `rgba(${hv},${hv},${hv},0.48)`;
      hCtx.fillRect(x, y, w, h);
    }

    // Deep vertical rock fractures
    for (let i = 0; i < 42; i++) {
      let x = Math.random() * S;
      let y = Math.random() * S;
      ctx.strokeStyle = 'rgba(38,34,30,0.52)';
      ctx.lineWidth = 2.2;
      hCtx.strokeStyle = 'rgba(18,18,18,0.85)';
      hCtx.lineWidth = 3.2;
      ctx.beginPath();
      hCtx.beginPath();
      ctx.moveTo(x, y);
      hCtx.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (Math.random() - 0.5) * 30;
        y += 16 + Math.random() * 24;
        ctx.lineTo(x, y);
        hCtx.lineTo(x, y);
      }
      ctx.stroke();
      hCtx.stroke();
    }
  }
  const rockNormalC = heightCanvasToNormalCanvas(rockH.canvas, 3.8);

  // ================= 4. ORGANIC TREE BARK PBR SET =================
  const barkC = makeCanvas(256);
  const barkH = makeCanvas(256);
  {
    const { ctx } = barkC;
    const hCtx = barkH.ctx;
    ctx.fillStyle = '#5c3d28';
    ctx.fillRect(0, 0, 256, 256);
    hCtx.fillStyle = '#707070';
    hCtx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 160; i++) {
      const x = Math.random() * 256;
      const w = 3 + Math.random() * 8;
      const dark = i % 2 === 0;
      ctx.fillStyle = dark ? 'rgba(42,26,16,0.48)' : 'rgba(116,80,52,0.36)';
      ctx.fillRect(x, 0, w, 256);
      hCtx.fillStyle = dark ? 'rgba(32,32,32,0.55)' : 'rgba(205,205,205,0.45)';
      hCtx.fillRect(x, 0, w, 256);
    }
  }
  const barkNormalC = heightCanvasToNormalCanvas(barkH.canvas, 3.0);

  // ================= 5. LEAFY CANOPY FOLIAGE PBR SET =================
  const leafC = makeCanvas(256);
  const leafH = makeCanvas(256);
  {
    const { ctx } = leafC;
    const hCtx = leafH.ctx;
    ctx.fillStyle = '#3d8f34';
    ctx.fillRect(0, 0, 256, 256);
    hCtx.fillStyle = '#606060';
    hCtx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 520; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const rx = 6 + Math.random() * 10;
      const ry = 3 + Math.random() * 6;
      const ang = Math.random() * Math.PI * 2;
      const palette = ['#2f7529', '#48a43a', '#6cc447', '#89d654'];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.fillStyle = palette[i % palette.length];
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      hCtx.save();
      hCtx.translate(x, y);
      hCtx.rotate(ang);
      const hv = 90 + (i % 4) * 45;
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.beginPath();
      hCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      hCtx.fill();
      hCtx.restore();
    }
  }
  const leafNormalC = heightCanvasToNormalCanvas(leafH.canvas, 2.4);

  // ================= 6. WOVEN FABRIC & STITCHED LEATHER NORMAL MAPS (CHARACTERS) =================
  const fabricH = makeCanvas(128);
  {
    const hCtx = fabricH.ctx;
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 4) {
      for (let x = 0; x < 128; x += 4) {
        const over = ((x + y) / 4) % 2 === 0;
        hCtx.fillStyle = over ? '#a8a8a8' : '#5e5e5e';
        hCtx.fillRect(x, y, 3, 2);
        hCtx.fillStyle = over ? '#666666' : '#a0a0a0';
        hCtx.fillRect(x, y + 2, 2, 2);
      }
    }
  }
  const fabricNormalC = heightCanvasToNormalCanvas(fabricH.canvas, 1.4);

  const leatherH = makeCanvas(128);
  {
    const hCtx = leatherH.ctx;
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 420; i++) {
      const x = Math.random() * 128;
      const y = Math.random() * 128;
      const r = 1.5 + Math.random() * 3.5;
      const v = 90 + Math.floor(Math.random() * 90);
      hCtx.fillStyle = `rgba(${v},${v},${v},0.45)`;
      hCtx.beginPath();
      hCtx.arc(x, y, r, 0, Math.PI * 2);
      hCtx.fill();
    }
  }
  const leatherNormalC = heightCanvasToNormalCanvas(leatherH.canvas, 1.8);

  // ================= 7. PORTAL VORTEX, CORRUPTED RIFT, GLOW & SHADOW =================
  const portal = makeCanvas(256);
  {
    const { ctx } = portal;
    const cx = 128;
    const cy = 128;
    const bg = ctx.createRadialGradient(cx, cy, 8, cx, cy, 126);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.24, '#9efff5');
    bg.addColorStop(0.58, '#23c2c9');
    bg.addColorStop(0.88, '#195c8c');
    bg.addColorStop(1, 'rgba(25,92,140,0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 256);

    ctx.save();
    ctx.translate(cx, cy);
    for (let arm = 0; arm < 6; arm++) {
      ctx.rotate((Math.PI * 2) / 6);
      ctx.beginPath();
      for (let t = 0; t < 54; t++) {
        const angle = t * 0.145;
        const rad = t * 2.2;
        const x = Math.cos(angle) * rad;
        const y = Math.sin(angle) * rad;
        if (t === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = arm % 2 === 0 ? 'rgba(255,250,210,0.75)' : 'rgba(130,255,245,0.68)';
      ctx.lineWidth = 5.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  const rift = makeCanvas(256);
  {
    const { ctx } = rift;
    ctx.fillStyle = '#1b071e';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 65; i++) {
      ctx.strokeStyle = i % 2 === 0 ? '#ff3b6b' : '#b83bff';
      ctx.lineWidth = 2.5 + Math.random() * 4;
      ctx.beginPath();
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 95, y + (Math.random() - 0.5) * 95);
      ctx.stroke();
    }
  }

  const glow = makeCanvas(128);
  {
    const { ctx } = glow;
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.32, 'rgba(255,248,215,0.72)');
    g.addColorStop(1, 'rgba(255,248,215,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }

  const shadow = makeCanvas(128);
  {
    const { ctx } = shadow;
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 58);
    g.addColorStop(0, 'rgba(14, 24, 38, 0.56)');
    g.addColorStop(0.62, 'rgba(14, 24, 38, 0.24)');
    g.addColorStop(1, 'rgba(14, 24, 38, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }

  return {
    grass: toColorTex(grassC.canvas, 4, 4),
    grassNormal: toDataTex(grassNormalC, 4, 4),
    grassRoughness: toDataTex(grassR.canvas, 4, 4),

    carvedStone: toColorTex(stoneC.canvas, 1, 1),
    carvedStoneNormal: toDataTex(stoneNormalC, 1, 1),
    carvedStoneRoughness: toDataTex(stoneR.canvas, 1, 1),

    cliffRock: toColorTex(rockC.canvas, 2, 2),
    cliffRockNormal: toDataTex(rockNormalC, 2, 2),

    bark: toColorTex(barkC.canvas, 1, 2),
    barkNormal: toDataTex(barkNormalC, 1, 2),

    foliage: toColorTex(leafC.canvas, 2, 2),
    foliageNormal: toDataTex(leafNormalC, 2, 2),

    fabricNormal: toDataTex(fabricNormalC, 4, 4),
    leatherNormal: toDataTex(leatherNormalC, 3, 3),

    portal: toColorTex(portal.canvas, 1, 1),
    rift: toColorTex(rift.canvas, 2, 1),
    glow: toColorTex(glow.canvas, 1, 1),
    shadow: toColorTex(shadow.canvas, 1, 1)
  };
}

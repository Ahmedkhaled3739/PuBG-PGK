import * as THREE from 'three';
import type { MapThemeSpec } from './types';

export interface ProceduralTextureSet {
  terrainAlbedo: THREE.CanvasTexture;
  terrainRoughness: THREE.CanvasTexture;
  concreteAlbedo: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
  containerBump: THREE.CanvasTexture;
  sandbagAlbedo: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  muzzleFlash: THREE.CanvasTexture;
  applyTheme: (theme: MapThemeSpec) => void;
  dispose: () => void;
}

function makeCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return [c, c.getContext('2d')!];
}

function paintTerrain(ctx: CanvasRenderingContext2D, theme: MapThemeSpec): void {
  ctx.fillStyle = theme.terrainBase;
  ctx.fillRect(0, 0, 512, 512);

  // Macro organic patches for realistic ground variation
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 10 + Math.random() * 34;
    ctx.fillStyle = i % 2 === 0 ? theme.terrainAlt1 : theme.terrainAlt2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine gritty soil/pebble/grass blade micro-noise
  for (let i = 0; i < 11000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const sz = 1 + Math.random() * 2.5;
    const dark = Math.random() < 0.5;
    ctx.fillStyle = dark ? 'rgba(20,18,14,0.16)' : 'rgba(245,235,215,0.11)';
    ctx.fillRect(x, y, sz, sz);
  }
}

export function createProceduralTextures(
  maxAnisotropy: number,
  initialTheme: MapThemeSpec
): ProceduralTextureSet {
  // 1. Gritty Realistic Terrain Albedo
  const [terrC, terrCtx] = makeCanvas(512);
  paintTerrain(terrCtx, initialTheme);
  const terrainAlbedo = new THREE.CanvasTexture(terrC);
  terrainAlbedo.wrapS = THREE.RepeatWrapping;
  terrainAlbedo.wrapT = THREE.RepeatWrapping;
  terrainAlbedo.repeat.set(20, 20);
  terrainAlbedo.colorSpace = THREE.SRGBColorSpace;
  terrainAlbedo.anisotropy = maxAnisotropy;

  // Terrain Roughness (linear space)
  const [trC, trCtx] = makeCanvas(256);
  trCtx.fillStyle = '#e5e5e5';
  trCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const v = 180 + Math.floor(Math.random() * 75);
    trCtx.fillStyle = `rgb(${v},${v},${v})`;
    trCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const terrainRoughness = new THREE.CanvasTexture(trC);
  terrainRoughness.wrapS = THREE.RepeatWrapping;
  terrainRoughness.wrapT = THREE.RepeatWrapping;
  terrainRoughness.repeat.set(20, 20);
  terrainRoughness.anisotropy = maxAnisotropy;

  // 2. Weathered Cracked Concrete (military outpost realism)
  const [concC, concCtx] = makeCanvas(512);
  concCtx.fillStyle = '#b4aca0';
  concCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 8500; i++) {
    const a = 0.04 + Math.random() * 0.1;
    concCtx.fillStyle = Math.random() > 0.5 ? `rgba(235,228,215,${a})` : `rgba(48,44,38,${a})`;
    concCtx.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 2, 2 + Math.random() * 2);
  }
  concCtx.strokeStyle = 'rgba(42,38,32,0.38)';
  concCtx.lineWidth = 2.5;
  for (let y = 128; y < 512; y += 128) {
    concCtx.beginPath();
    concCtx.moveTo(0, y);
    concCtx.lineTo(512, y);
    concCtx.stroke();
  }
  for (let x = 256; x < 512; x += 256) {
    concCtx.beginPath();
    concCtx.moveTo(x, 0);
    concCtx.lineTo(x, 512);
    concCtx.stroke();
  }
  // Rain streaks & weathering dirt near base
  for (let i = 0; i < 24; i++) {
    const rx = Math.random() * 512;
    const g = concCtx.createLinearGradient(rx, 0, rx, 200);
    g.addColorStop(0, 'rgba(35,32,26,0.22)');
    g.addColorStop(1, 'rgba(35,32,26,0)');
    concCtx.fillStyle = g;
    concCtx.fillRect(rx, 0, 6 + Math.random() * 14, 180);
  }
  const baseGrime = concCtx.createLinearGradient(0, 320, 0, 512);
  baseGrime.addColorStop(0, 'rgba(40,35,28,0)');
  baseGrime.addColorStop(1, 'rgba(40,35,28,0.48)');
  concCtx.fillStyle = baseGrime;
  concCtx.fillRect(0, 320, 512, 192);
  const concreteAlbedo = new THREE.CanvasTexture(concC);
  concreteAlbedo.wrapS = THREE.RepeatWrapping;
  concreteAlbedo.wrapT = THREE.RepeatWrapping;
  concreteAlbedo.colorSpace = THREE.SRGBColorSpace;
  concreteAlbedo.anisotropy = maxAnisotropy;

  // Concrete bump map
  const [cbC, cbCtx] = makeCanvas(256);
  cbCtx.fillStyle = '#808080';
  cbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) {
    const v = 90 + Math.floor(Math.random() * 85);
    cbCtx.fillStyle = `rgb(${v},${v},${v})`;
    cbCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  cbCtx.strokeStyle = '#383838';
  cbCtx.lineWidth = 2;
  for (let y = 64; y < 256; y += 64) {
    cbCtx.beginPath();
    cbCtx.moveTo(0, y);
    cbCtx.lineTo(256, y);
    cbCtx.stroke();
  }
  const concreteBump = new THREE.CanvasTexture(cbC);
  concreteBump.wrapS = THREE.RepeatWrapping;
  concreteBump.wrapT = THREE.RepeatWrapping;
  concreteBump.anisotropy = maxAnisotropy;

  // 3. Tactical Ripstop Fabric Bump Map for Soldier Uniforms & Vests
  const [fbC, fbCtx] = makeCanvas(128);
  fbCtx.fillStyle = '#808080';
  fbCtx.fillRect(0, 0, 128, 128);
  fbCtx.strokeStyle = 'rgba(200,200,200,0.35)';
  fbCtx.lineWidth = 1;
  for (let i = 0; i < 128; i += 8) {
    fbCtx.beginPath();
    fbCtx.moveTo(i, 0);
    fbCtx.lineTo(i, 128);
    fbCtx.stroke();
    fbCtx.beginPath();
    fbCtx.moveTo(0, i);
    fbCtx.lineTo(128, i);
    fbCtx.stroke();
  }
  const fabricBump = new THREE.CanvasTexture(fbC);
  fabricBump.wrapS = THREE.RepeatWrapping;
  fabricBump.wrapT = THREE.RepeatWrapping;
  fabricBump.repeat.set(4, 4);
  fabricBump.anisotropy = maxAnisotropy;

  // 4. Corrugated Shipping Container Bump Map
  const [contC, contCtx] = makeCanvas(256);
  for (let x = 0; x < 256; x++) {
    const wave = Math.sin((x / 256) * Math.PI * 2 * 28) * 0.5 + 0.5;
    const v = Math.floor(60 + wave * 175);
    contCtx.fillStyle = `rgb(${v},${v},${v})`;
    contCtx.fillRect(x, 0, 1, 256);
  }
  const containerBump = new THREE.CanvasTexture(contC);
  containerBump.wrapS = THREE.RepeatWrapping;
  containerBump.wrapT = THREE.RepeatWrapping;
  containerBump.anisotropy = maxAnisotropy;

  // 5. Sandbag Burlap Texture
  const [sbC, sbCtx] = makeCanvas(256);
  sbCtx.fillStyle = '#9c8b6e';
  sbCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    sbCtx.fillStyle = y % 64 === 0 ? 'rgba(62,50,34,0.24)' : 'rgba(200,185,155,0.16)';
    sbCtx.fillRect(0, y, 256, 16);
    sbCtx.strokeStyle = 'rgba(42,35,24,0.48)';
    sbCtx.lineWidth = 2;
    sbCtx.strokeRect(0, y, 128, 32);
    sbCtx.strokeRect(128, y, 128, 32);
  }
  const sandbagAlbedo = new THREE.CanvasTexture(sbC);
  sandbagAlbedo.wrapS = THREE.RepeatWrapping;
  sandbagAlbedo.wrapT = THREE.RepeatWrapping;
  sandbagAlbedo.colorSpace = THREE.SRGBColorSpace;
  sandbagAlbedo.anisotropy = maxAnisotropy;

  // 6. Soft Radial Contact Shadow Disc
  const [csC, csCtx] = makeCanvas(128);
  const csGrad = csCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  csGrad.addColorStop(0, 'rgba(8, 10, 12, 0.72)');
  csGrad.addColorStop(0.5, 'rgba(8, 10, 12, 0.34)');
  csGrad.addColorStop(1, 'rgba(8, 10, 12, 0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(csC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  // 7. Realistic Muzzle Flash Star Burst
  const [mfC, mfCtx] = makeCanvas(128);
  const mfGrad = mfCtx.createRadialGradient(64, 64, 2, 64, 64, 60);
  mfGrad.addColorStop(0, 'rgba(255, 255, 235, 1)');
  mfGrad.addColorStop(0.22, 'rgba(255, 198, 88, 0.94)');
  mfGrad.addColorStop(0.55, 'rgba(255, 105, 18, 0.4)');
  mfGrad.addColorStop(1, 'rgba(255, 65, 0, 0)');
  mfCtx.fillStyle = mfGrad;
  mfCtx.fillRect(0, 0, 128, 128);
  const muzzleFlash = new THREE.CanvasTexture(mfC);
  muzzleFlash.colorSpace = THREE.SRGBColorSpace;

  return {
    terrainAlbedo,
    terrainRoughness,
    concreteAlbedo,
    concreteBump,
    fabricBump,
    containerBump,
    sandbagAlbedo,
    contactShadow,
    muzzleFlash,
    applyTheme(theme: MapThemeSpec) {
      paintTerrain(terrCtx, theme);
      terrainAlbedo.needsUpdate = true;
    },
    dispose: () => {
      terrainAlbedo.dispose();
      terrainRoughness.dispose();
      concreteAlbedo.dispose();
      concreteBump.dispose();
      fabricBump.dispose();
      containerBump.dispose();
      sandbagAlbedo.dispose();
      contactShadow.dispose();
      muzzleFlash.dispose();
    },
  };
}

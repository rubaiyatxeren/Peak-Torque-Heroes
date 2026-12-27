import * as THREE from 'three';

export interface ProceduralTexturePack {
  rockAlbedo: THREE.CanvasTexture;
  rockBump: THREE.CanvasTexture;
  groundTop: THREE.CanvasTexture;
  tireTread: THREE.CanvasTexture;
  brushedMetal: THREE.CanvasTexture;
  carbonFiber: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  softParticle: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configure(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic PRNG so procedural textures look rich and consistent with zero 404s. */
function seeded(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  const rand = seeded(4242);

  // 1. Stratified rock/soil albedo + bump
  const [rc, rctx] = makeCanvas(256, 256);
  const [rbc, rbctx] = makeCanvas(256, 256);
  rctx.fillStyle = '#8b8b8b';
  rctx.fillRect(0, 0, 256, 256);
  rbctx.fillStyle = '#808080';
  rbctx.fillRect(0, 0, 256, 256);

  // Horizontal sedimentary rock strata
  for (let y = 0; y < 256; y += 8) {
    const shade = Math.round(115 + Math.sin(y * 0.14) * 24 + (rand() - 0.5) * 32);
    rctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    rctx.fillRect(0, y, 256, 8 + Math.floor(rand() * 5));
    const b = Math.round(95 + rand() * 75);
    rbctx.fillStyle = `rgb(${b},${b},${b})`;
    rbctx.fillRect(0, y, 256, 5);
  }
  // Pebbles & fractures
  for (let i = 0; i < 360; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const rad = 1.5 + rand() * 7.5;
    const v = Math.round(65 + rand() * 140);
    rctx.fillStyle = `rgba(${v},${v},${v},0.32)`;
    rctx.beginPath();
    rctx.ellipse(x, y, rad, rad * 0.58, rand() * Math.PI, 0, Math.PI * 2);
    rctx.fill();
    rbctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
    rbctx.beginPath();
    rbctx.ellipse(x, y, rad, rad * 0.58, 0, 0, Math.PI * 2);
    rbctx.fill();
  }
  const rockAlbedo = configure(new THREE.CanvasTexture(rc), true, maxAnisotropy, 1, 1);
  const rockBump = configure(new THREE.CanvasTexture(rbc), false, maxAnisotropy, 1, 1);

  // 2. Ground driving surface (micro-grit + subtle tire wear tracks)
  const [gc, gctx] = makeCanvas(256, 256);
  gctx.fillStyle = '#cfcfcf';
  gctx.fillRect(0, 0, 256, 256);
  // Subtle wheel tracks across the road ribbon depth
  gctx.fillStyle = 'rgba(0,0,0,0.14)';
  gctx.fillRect(0, 52, 256, 36);
  gctx.fillRect(0, 168, 256, 36);
  for (let i = 0; i < 900; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const s = 1 + rand() * 3.5;
    const v = Math.round(145 + (rand() - 0.5) * 90);
    gctx.fillStyle = `rgba(${v},${v},${v},0.28)`;
    gctx.fillRect(x, y, s, s);
  }
  const groundTop = configure(new THREE.CanvasTexture(gc), true, maxAnisotropy, 1, 1);

  // 3. Aggressive off-road tire tread bump/albedo
  const [tc, tctx] = makeCanvas(128, 128);
  tctx.fillStyle = '#202226';
  tctx.fillRect(0, 0, 128, 128);
  tctx.fillStyle = '#484d57';
  for (let y = 0; y < 128; y += 16) {
    tctx.fillRect(6, y + 2, 48, 10);
    tctx.fillRect(74, y + 8, 48, 10);
  }
  const tireTread = configure(new THREE.CanvasTexture(tc), true, maxAnisotropy, 2, 1);

  // 4. Anisotropic brushed metal
  const [mc, mctx] = makeCanvas(128, 128);
  mctx.fillStyle = '#d4d8df';
  mctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y++) {
    const v = Math.round(188 + (rand() - 0.5) * 48);
    mctx.fillStyle = `rgba(${v},${v},${v + 3},0.35)`;
    mctx.fillRect(0, y, 128, 1);
  }
  const brushedMetal = configure(new THREE.CanvasTexture(mc), true, maxAnisotropy, 1, 1);

  // 5. Carbon fiber weave
  const [cc, cctx] = makeCanvas(64, 64);
  cctx.fillStyle = '#14171c';
  cctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      cctx.fillStyle = ((x + y) / 8) % 2 === 0 ? '#242933' : '#181c23';
      cctx.fillRect(x, y, 4, 8);
      cctx.fillStyle = ((x + y) / 8) % 2 === 0 ? '#11141a' : '#2e3542';
      cctx.fillRect(x + 4, y, 4, 8);
    }
  }
  const carbonFiber = configure(new THREE.CanvasTexture(cc), true, maxAnisotropy, 4, 4);

  // 6. Soft radial contact shadow
  const [sc, sctx] = makeCanvas(128, 128);
  const sg = sctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  sg.addColorStop(0, 'rgba(0,0,0,0.72)');
  sg.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(sc);
  contactShadow.needsUpdate = true;

  // 7. Soft glowing particle sprite
  const [pc, pctx] = makeCanvas(64, 64);
  const pg = pctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  pg.addColorStop(0, 'rgba(255,255,255,1)');
  pg.addColorStop(0.35, 'rgba(255,255,255,0.72)');
  pg.addColorStop(1, 'rgba(255,255,255,0)');
  pctx.fillStyle = pg;
  pctx.fillRect(0, 0, 64, 64);
  const softParticle = new THREE.CanvasTexture(pc);
  softParticle.needsUpdate = true;

  return {
    rockAlbedo,
    rockBump,
    groundTop,
    tireTread,
    brushedMetal,
    carbonFiber,
    contactShadow,
    softParticle,
    dispose() {
      rockAlbedo.dispose();
      rockBump.dispose();
      groundTop.dispose();
      tireTread.dispose();
      brushedMetal.dispose();
      carbonFiber.dispose();
      contactShadow.dispose();
      softParticle.dispose();
    },
  };
}

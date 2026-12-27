import * as THREE from 'three';

/**
 * Generates a crisp 4-band stepped gradient map using RGBAFormat for maximum
 * cross-GPU & SwiftShader WebGL compatibility with MeshToonMaterial.
 */
export function createToonGradientMap(): THREE.DataTexture {
  const levels = [84, 154, 218, 255];
  const data = new Uint8Array(levels.length * 4);
  for (let i = 0; i < levels.length; i++) {
    const v = levels[i];
    data[i * 4] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, levels.length, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Shared dark comic-ink inverted-hull outline material.
 */
export function createToonOutlineMaterial(hex = 0x0b1120): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: hex,
    side: THREE.BackSide,
    fog: true,
  });
}

export interface ToonMaterialCache {
  gradientMap: THREE.DataTexture;
  outlineMat: THREE.MeshBasicMaterial;
  materials: Map<string, THREE.MeshToonMaterial>;
  dispose: () => void;
}

export function createToonMaterialCache(outlineHex = 0x0b1120): ToonMaterialCache {
  const gradientMap = createToonGradientMap();
  const outlineMat = createToonOutlineMaterial(outlineHex);
  const materials = new Map<string, THREE.MeshToonMaterial>();
  return {
    gradientMap,
    outlineMat,
    materials,
    dispose: () => {
      materials.forEach((m) => m.dispose());
      materials.clear();
      gradientMap.dispose();
      outlineMat.dispose();
    },
  };
}

function boostSaturation(src: THREE.Color): THREE.Color {
  const out = src.clone();
  const hsl = { h: 0, s: 0, l: 0 };
  out.getHSL(hsl);
  hsl.s = Math.min(1, hsl.s * 1.24 + (hsl.s > 0.08 ? 0.06 : 0));
  hsl.l = Math.min(0.88, hsl.l * 1.04 + 0.015);
  out.setHSL(hsl.h, hsl.s, hsl.l);
  return out;
}

function getOrCreateToonMaterial(
  src: THREE.Material,
  cache: ToonMaterialCache
): THREE.Material | null {
  if (src instanceof THREE.MeshToonMaterial) return src;
  if (!(src instanceof THREE.MeshStandardMaterial)) return null;

  const col = boostSaturation(src.color);
  const em = src.emissive ? src.emissive.getHexString() : '000000';
  const key = `${col.getHexString()}|${src.map?.uuid ?? ''}|${em}|${src.emissiveIntensity.toFixed(2)}|${src.transparent ? 1 : 0}|${src.opacity.toFixed(2)}|${src.side}|${src.vertexColors ? 1 : 0}|${src.depthWrite ? 1 : 0}`;
  const existing = cache.materials.get(key);
  if (existing) return existing;

  const mat = new THREE.MeshToonMaterial({
    color: col,
    map: src.map ?? null,
    gradientMap: cache.gradientMap,
    emissive: src.emissive ? src.emissive.clone() : new THREE.Color(0x000000),
    emissiveIntensity: src.emissiveIntensity,
    transparent: src.transparent,
    opacity: src.opacity,
    side: src.side,
    vertexColors: src.vertexColors,
    depthWrite: src.depthWrite,
  });
  cache.materials.set(key, mat);
  return mat;
}

export interface ToonStyleOptions {
  outline?: boolean;
  outlineScale?: number;
  maxOutlineMeshes?: number;
}

/**
 * Reversibly toggles cel-shaded MeshToonMaterial + bold inverted-hull comic
 * ink outlines on any Three.js object subtree using a shared material cache.
 */
export function applyCartoonStyle(
  root: THREE.Object3D,
  cache: ToonMaterialCache,
  enabled: boolean,
  options: ToonStyleOptions = {}
): void {
  const wantOutline = options.outline ?? true;
  const outlineScale = options.outlineScale ?? 1.055;
  const maxOutlineMeshes = options.maxOutlineMeshes ?? 48;

  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      meshes.push(obj as THREE.Mesh);
    }
  });

  let outlineCount = 0;
  for (const mesh of meshes) {
    if (mesh.userData.isToonOutline) {
      mesh.visible = enabled && wantOutline;
      continue;
    }
    if (mesh.userData.skipToon) continue;
    const isInstanced = Boolean((mesh as THREE.InstancedMesh).isInstancedMesh);

    if (enabled) {
      if (!mesh.userData.origMaterial) {
        mesh.userData.origMaterial = mesh.material;
      }
      const orig = mesh.userData.origMaterial as THREE.Material | THREE.Material[];
      if (Array.isArray(orig)) {
        mesh.material = orig.map((m) => getOrCreateToonMaterial(m, cache) ?? m);
      } else {
        mesh.material = getOrCreateToonMaterial(orig, cache) ?? orig;
      }

      const primaryMat = Array.isArray(orig) ? orig[0] : orig;
      const isOpaqueSolid =
        primaryMat &&
        !(primaryMat as THREE.Material).transparent &&
        ((primaryMat as THREE.Material).opacity ?? 1) >= 0.99 &&
        !(primaryMat as THREE.MeshBasicMaterial).isMeshBasicMaterial;

      if (wantOutline && !isInstanced && isOpaqueSolid && outlineCount < maxOutlineMeshes) {
        let outlineMesh = mesh.userData.toonOutlineMesh as THREE.Mesh | undefined;
        if (!outlineMesh) {
          outlineMesh = new THREE.Mesh(mesh.geometry, cache.outlineMat);
          outlineMesh.userData.isToonOutline = true;
          outlineMesh.scale.setScalar(outlineScale);
          outlineMesh.castShadow = false;
          outlineMesh.receiveShadow = false;
          mesh.add(outlineMesh);
          mesh.userData.toonOutlineMesh = outlineMesh;
        }
        outlineMesh.visible = true;
        outlineCount++;
      }
    } else {
      if (mesh.userData.origMaterial) {
        mesh.material = mesh.userData.origMaterial;
      }
      const outlineMesh = mesh.userData.toonOutlineMesh as THREE.Mesh | undefined;
      if (outlineMesh) {
        outlineMesh.visible = false;
      }
    }
  }
}

/**
 * Restores original PBR materials before tree disposal so shared cached
 * toon materials are never disposed prematurely by `disposeObjectTree`.
 */
export function restoreOriginalMaterialsBeforeDispose(root: THREE.Object3D): void {
  const outlines: THREE.Object3D[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.userData.isToonOutline) {
      outlines.push(mesh);
      return;
    }
    if (mesh.userData.origMaterial) {
      mesh.material = mesh.userData.origMaterial;
    }
  });
  for (const o of outlines) {
    o.parent?.remove(o);
  }
}

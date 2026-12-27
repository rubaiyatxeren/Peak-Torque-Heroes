import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CHARACTERS, type CharacterId } from '../game/characters';
import { MAPS, VEHICLES } from '../game/data';
import { getTerrainHeight } from '../game/terrain';
import type { MapId, VehicleId } from '../game/types';
import {
  canCreateWebGL,
  createConfiguredRenderer,
  createStudioEnvironment,
  detectSoftwareGl,
  disposeObjectTree,
  parseColorSafe,
} from '../game/three/glUtils';
import { buildHero3D, buildScenicProp3D, buildVehicle3D } from '../game/three/models3D';
import { createProceduralTextures } from '../game/three/textures3D';
import {
  applyCartoonStyle,
  createToonMaterialCache,
  restoreOriginalMaterialsBeforeDispose,
} from '../game/three/toon3D';

export interface Showroom3DProps {
  mode: 'vehicle' | 'character' | 'map';
  vehicleId?: VehicleId;
  characterId?: CharacterId;
  mapId?: MapId;
  cartoon?: boolean;
  className?: string;
}

export function Showroom3D({ mode, vehicleId, characterId, mapId, cartoon = false, className = '' }: Showroom3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({
    yaw: mode === 'map' ? 0.3 : mode === 'character' ? -0.55 : 0.62,
  });

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || !canCreateWebGL()) return;

    const isSoftwareGl = detectSoftwareGl();
    const w = Math.max(120, mount.clientWidth || 320);
    const h = Math.max(100, mount.clientHeight || 200);

    const renderer = createConfiguredRenderer(w, h, isSoftwareGl, true);
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envMap = createStudioEnvironment(renderer);
    scene.environment = envMap;

    const textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());

    const camera = new THREE.PerspectiveCamera(38, w / h, 0.2, 120);
    if (mode === 'vehicle') {
      camera.position.set(0, 1.9, 6.2);
      camera.lookAt(0, 0.65, 0);
    } else if (mode === 'character') {
      camera.position.set(0, 1.55, 4.0);
      camera.lookAt(0, 0.98, 0);
    } else {
      camera.position.set(0, 3.6, 8.8);
      camera.lookAt(0, 0.35, 0);
    }

    // 3-point warm/cool studio lighting
    const hemi = new THREE.HemisphereLight(0xdceeff, 0x262f42, 1.25);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff1d6, 2.45);
    key.position.set(6, 9, 7);
    key.castShadow = !isSoftwareGl;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x38bdf8, 1.25);
    rim.position.set(-6, 4.5, -5);
    scene.add(rim);

    // Rich showroom backdrop
    const bgHex =
      mode === 'map' && mapId
        ? parseColorSafe(MAPS[mapId].skyMid, 0x1e3a8a)
        : new THREE.Color(0x0b1322);
    scene.background = bgHex;
    scene.fog = new THREE.FogExp2(bgHex.getHex(), mode === 'map' ? 0.032 : 0.025);

    const turntable = new THREE.Group();
    scene.add(turntable);

    let accentHex = 0x38bdf8;
    if (mode === 'vehicle' && vehicleId) {
      accentHex = parseColorSafe(VEHICLES[vehicleId].accentColor, 0xfbbf24).getHex();
    } else if (mode === 'character' && characterId) {
      accentHex = parseColorSafe((CHARACTERS[characterId] ?? CHARACTERS.classic).powerColor, 0x38bdf8).getHex();
    } else if (mode === 'map' && mapId) {
      accentHex = parseColorSafe(MAPS[mapId].sunGlow, 0x38bdf8).getHex();
    }

    if (mode !== 'map') {
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(2.9, 3.15, 0.22, 48),
        new THREE.MeshPhysicalMaterial({
          color: 0x111a2b,
          metalness: 0.82,
          roughness: 0.22,
          clearcoat: 0.72,
        })
      );
      disc.position.y = -0.11;
      disc.receiveShadow = true;
      turntable.add(disc);

      // Subtle inner brushed metal ring
      const innerRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.25, 0.02, 8, 48),
        new THREE.MeshBasicMaterial({ color: 0x334155 })
      );
      innerRing.rotation.x = Math.PI / 2;
      innerRing.position.y = 0.01;
      turntable.add(innerRing);

      const glowRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.92, 0.045, 10, 56),
        new THREE.MeshBasicMaterial({ color: accentHex })
      );
      glowRing.rotation.x = Math.PI / 2;
      glowRing.position.y = 0.01;
      turntable.add(glowRing);
    }

    // Populate subject inside turntable
    let subject: THREE.Group | null = null;
    if (mode === 'vehicle' && vehicleId) {
      const vDef = VEHICLES[vehicleId];
      const rig = buildVehicle3D(vDef, textures);
      // Place tires 100% flush on y=0 turntable surface!
      rig.group.position.y = -rig.wheelRestY + vDef.wheelRadius - 0.02;
      turntable.add(rig.group);
      // Subtle grounded shadow right under tires on disc
      rig.shadowMesh.position.set(0, 0.02, 0);
      rig.shadowMesh.scale.set(0.88, 0.88, 1);
      (rig.shadowMesh.material as THREE.MeshBasicMaterial).opacity = 0.65;
      turntable.add(rig.shadowMesh);
      subject = rig.group;
    } else if (mode === 'character' && characterId) {
      const def = CHARACTERS[characterId] ?? CHARACTERS.classic;
      const rig = buildHero3D(def);
      rig.group.scale.setScalar(1.22);
      turntable.add(rig.group);
      subject = rig.group;
    } else if (mode === 'map' && mapId) {
      const map = MAPS[mapId];

      // Gradient sky backdrop sphere inside map preview
      const skyGeo = new THREE.SphereGeometry(28, 20, 14);
      const skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTop: { value: parseColorSafe(map.skyTop, 0x1d4ed8) },
          uBottom: { value: parseColorSafe(map.skyBottom, 0xdbeafe) },
        },
        vertexShader: `
          varying vec3 vPos;
          void main() {
            vPos = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uTop;
          uniform vec3 uBottom;
          varying vec3 vPos;
          void main() {
            float h = clamp((normalize(vPos).y + 0.35) / 1.15, 0.0, 1.0);
            gl_FragColor = vec4(mix(uBottom, uTop, h), 1.0);
          }
        `,
      });
      scene.add(new THREE.Mesh(skyGeo, skyMat));

      const diorama = new THREE.Group();
      const segs = 28;
      const span = 8.4;
      const depth = 4.4;
      const baseBottom = -1.65;
      const sampleY = (t: number) => getTerrainHeight(mapId, t * 24) * 0.24 + 0.32;

      // Sculpted undulating biome top deck (upward-facing +Y winding!)
      const topGeo = new THREE.BufferGeometry();
      const pos: number[] = [];
      const topIdx: number[] = [];
      const wallIdx: number[] = [];
      const topUv: number[] = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const x = (t - 0.5) * span;
        const y = sampleY(t);
        pos.push(x, y, depth * 0.5, x, y, -depth * 0.5);
        topUv.push(t * 2, 0, t * 2, 1);
        if (i < segs) {
          const a = i * 2;
          topIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
          wallIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      topGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      topGeo.setAttribute('uv', new THREE.Float32BufferAttribute(topUv, 2));
      topGeo.setIndex(topIdx);
      topGeo.computeVertexNormals();
      diorama.add(
        new THREE.Mesh(
          topGeo,
          new THREE.MeshStandardMaterial({
            color: parseColorSafe(map.topColor, 0x22c55e),
            map: textures.groundTop,
            roughness: 0.85,
          })
        )
      );

      // Front & Back stratified rock cliff slabs + Left/Right end caps + Bottom cap (solid mini-island!)
      const rockMat = new THREE.MeshStandardMaterial({
        color: parseColorSafe(map.dirtMid, 0x6b4423),
        map: textures.rockAlbedo,
        bumpMap: textures.rockBump,
        bumpScale: 0.16,
        roughness: 0.94,
        side: THREE.DoubleSide,
      });
      const makeWall = (z: number) => {
        const g = new THREE.BufferGeometry();
        const p: number[] = [];
        const uv: number[] = [];
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const x = (t - 0.5) * span;
          p.push(x, sampleY(t), z, x, baseBottom, z);
          uv.push(t * 2, 0, t * 2, 1);
        }
        g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.setIndex(wallIdx);
        g.computeVertexNormals();
        return new THREE.Mesh(g, rockMat);
      };
      diorama.add(makeWall(depth * 0.5), makeWall(-depth * 0.5));

      for (const side of [0, 1]) {
        const sx = (side - 0.5) * span;
        const sy = sampleY(side);
        const cap = new THREE.Mesh(
          new THREE.PlaneGeometry(depth, Math.max(0.5, sy - baseBottom)),
          rockMat
        );
        cap.rotation.y = side === 0 ? -Math.PI / 2 : Math.PI / 2;
        cap.position.set(sx, (sy + baseBottom) * 0.5, 0);
        diorama.add(cap);
      }

      // Bright grass lip ribbon along front edge
      const lipGeo = new THREE.BufferGeometry();
      const lPos: number[] = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const x = (t - 0.5) * span;
        const y = sampleY(t);
        lPos.push(x, y, depth * 0.5 + 0.03, x, y - 0.24, depth * 0.5 + 0.03);
      }
      lipGeo.setAttribute('position', new THREE.Float32BufferAttribute(lPos, 3));
      lipGeo.setIndex(wallIdx);
      lipGeo.computeVertexNormals();
      diorama.add(
        new THREE.Mesh(
          lipGeo,
          new THREE.MeshStandardMaterial({ color: parseColorSafe(map.lipColor, 0x4ade80), roughness: 0.78 })
        )
      );

      // Glowing Sun orb + halo hovering behind ridge
      const sun = new THREE.Mesh(
        new THREE.SphereGeometry(0.95, 16, 12),
        new THREE.MeshBasicMaterial({ color: parseColorSafe(map.sunColor, 0xfde047) })
      );
      sun.position.set(2.2, 2.85, -3.2);
      diorama.add(sun);

      // Puffy miniature clouds
      if (!map.hasDarknessLights) {
        const cMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.92 });
        for (const [cx, cy, cz, cs] of [[-2.4, 2.6, -2.0, 0.45], [0.5, 3.0, -2.5, 0.38]]) {
          const cg = new THREE.Group();
          for (let p = -1; p <= 1; p++) {
            const puff = new THREE.Mesh(new THREE.SphereGeometry((p === 0 ? 1.0 : 0.72) * cs, 10, 8), cMat);
            puff.position.set(p * 0.72 * cs, p === 0 ? 0.14 * cs : 0, 0);
            puff.scale.set(1.2, 0.65, 0.85);
            cg.add(puff);
          }
          cg.position.set(cx, cy, cz);
          diorama.add(cg);
        }
      }

      // 8 Lush signature biome props perched across the diorama hills
      const propKindList =
        map.propKind === 'creepy'
          ? (['carnivore_plant', 'dead_oak', 'eyeball_stalk', 'rib_arch', 'spore_pod', 'carnivore_plant', 'tombstone', 'dead_oak'] as const)
          : map.propKind === 'arctic' || map.propKind === 'lunar'
          ? (['crystal', 'rock', 'pine', 'crystal', 'rock', 'pine', 'crystal', 'rock'] as const)
          : (['pine', 'oak', 'rock', 'bush', 'jungle_palm', 'pine', 'bush', 'oak'] as const);
      for (let i = 0; i < 8; i++) {
        const t = 0.1 + (i / 7) * 0.8;
        const x = (t - 0.5) * span;
        const y = sampleY(t);
        const z = -1.25 + (i % 3) * 1.05;
        const p = buildScenicProp3D(
          { kind: propKindList[i], x, y, scale: 0.48 + (i % 2) * 0.14, variant: i },
          map
        );
        p.position.set(x, y - 0.04, z);
        diorama.add(p);
      }

      turntable.add(diorama);
      subject = diorama;
    }

    const toonCache = cartoon ? createToonMaterialCache(0x0b1120) : null;
    if (cartoon && subject && toonCache) {
      applyCartoonStyle(subject, toonCache, true, {
        outline: mode !== 'map',
        outlineScale: mode === 'character' ? 1.06 : 1.055,
        maxOutlineMeshes: 40,
      });
    }

    let disposed = false;
    let rafId = 0;

    const drawFrame = (t: number) => {
      if (!isSoftwareGl) {
        stateRef.current.yaw += mode === 'map' ? 0.004 : 0.008;
      }
      turntable.rotation.y = stateRef.current.yaw;
      if (subject && mode === 'character') {
        subject.position.y = Math.sin(t * (cartoon ? 3.8 : 2.4)) * (cartoon ? 0.06 : 0.03);
        if (cartoon) {
          const sq = Math.sin(t * 4.4) * 0.035;
          subject.scale.set(1.22 * (1 + sq), 1.22 * (1 - sq), 1.22 * (1 + sq * 0.5));
        }
      } else if (subject && mode === 'vehicle' && cartoon) {
        const sq = Math.sin(t * 4.2) * 0.028;
        subject.scale.set(1 + sq, 1 - sq * 0.85, 1 + sq * 0.45);
      }
      renderer.render(scene, camera);
    };

    const tick = (now: number) => {
      if (disposed) return;
      drawFrame(now * 0.001);
      if (!isSoftwareGl) rafId = requestAnimationFrame(tick);
    };

    drawFrame(0);
    if (!isSoftwareGl) rafId = requestAnimationFrame(tick);

    const ro = new ResizeObserver(() => {
      if (disposed) return;
      const nw = Math.max(120, mount.clientWidth || w);
      const nh = Math.max(100, mount.clientHeight || h);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh, false);
      if (isSoftwareGl) drawFrame(performance.now() * 0.001);
    });
    ro.observe(mount);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      textures.dispose();
      envMap.dispose();
      restoreOriginalMaterialsBeforeDispose(scene);
      toonCache?.dispose();
      disposeObjectTree(scene);
      renderer.dispose();
    };
  }, [mode, vehicleId, characterId, mapId, cartoon]);

  return (
    <div
      ref={mountRef}
      className={`pointer-events-none relative overflow-hidden select-none ${className}`}
      aria-label={`3D ${mode} preview`}
    />
  );
}

import * as THREE from 'three';
import { type BossBattleState, VILLAINS, type VillainId } from '../bosses';
import { type BoardingState, computeBoardingPose, getStandingHeroWorldX } from '../characterIdle';
import { CHARACTERS, type CharacterId } from '../characters';
import { MAPS, VEHICLES } from '../data';
import type { CrashSequenceState } from '../crash';
import type { CameraState } from '../renderer';
import { getTerrainHeight } from '../terrain';
import type {
  BoostPad,
  LaserBeamVfx,
  LightningBoltVfx,
  MapDef,
  MapId,
  Obstacle,
  PhysicsState,
  PickupItem,
  PowerType,
  Projectile,
  RivalRacerState,
  ScenicProp,
  ShockwaveVfx,
  SpringPad,
  VehicleId,
} from '../types';
import type { ZombieModeState } from '../zombies';
import {
  createConfiguredRenderer,
  createStudioEnvironment,
  detectSoftwareGl,
  disposeObjectTree,
  parseColorSafe,
} from './glUtils';
import {
  type BossRig3D,
  buildBoss3D,
  buildHero3D,
  buildObstacle3D,
  buildScenicProp3D,
  buildVehicle3D,
  buildZombie3D,
  type HeroRig3D,
  type VehicleRig3D,
  type ZombieRig3D,
} from './models3D';
import { createProceduralTextures, type ProceduralTexturePack } from './textures3D';
import {
  applyCartoonStyle,
  createToonMaterialCache,
  restoreOriginalMaterialsBeforeDispose,
} from './toon3D';

export interface ThreeRenderParams {
  width: number;
  height: number;
  time: number;
  mapId: MapId;
  vehicleId: VehicleId;
  selectedCharacter: CharacterId;
  selectedPower: PowerType;
  physics: PhysicsState;
  camera: CameraState;
  pickups: PickupItem[];
  props: ScenicProp[];
  obstacles: Obstacle[];
  projectiles: Projectile[];
  boostPads: BoostPad[];
  springPads: SpringPad[];
  laserVfx: LaserBeamVfx;
  shockwaveVfx: ShockwaveVfx;
  lightningBolts: LightningBoltVfx[];
  particles: Array<{ x: number; y: number; size: number; color: string; alpha: number; life: number; maxLife: number }>;
  isTitle: boolean;
  crash: CrashSequenceState;
  boarding?: BoardingState;
  boss?: BossBattleState;
  rival?: RivalRacerState | null;
  zombieState?: ZombieModeState;
  motionEffects: boolean;
  cartoonMode?: boolean;
}

const TERRAIN_SEGMENTS = 110;
const TERRAIN_HALF_SPAN = 46;
const TERRAIN_HALF_DEPTH = 4.6;
const TERRAIN_BOTTOM_OFFSET = -26;
const PARTICLE_POOL_SIZE = 160;
const WEATHER_COUNT = 130;

const _tmpColor = new THREE.Color();
const _tmpMat4 = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpScale = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpUpAxis = new THREE.Vector3(0, 1, 0);

export class ThreeWorldRenderer {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly isSoftwareGl: boolean;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly textures: ProceduralTexturePack;
  private readonly envMap: THREE.Texture;

  // Lighting rig
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly actionLight: THREE.PointLight;

  // Sky & atmosphere
  private readonly skyMesh: THREE.Mesh;
  private readonly skyUniforms: {
    uTop: { value: THREE.Color };
    uMid: { value: THREE.Color };
    uBottom: { value: THREE.Color };
    uTime: { value: number };
    uCartoon: { value: number };
  };
  private readonly sunMesh: THREE.Mesh;
  private readonly sunHalo: THREE.Mesh;
  private readonly starPoints: THREE.Points;
  private readonly cloudGroup: THREE.Group;
  private readonly ridgeFar: THREE.Mesh;
  private readonly ridgeMid: THREE.Mesh;
  private readonly creepyStalkersGroup: THREE.Group;
  private readonly stalkerLegs: Array<{ root: THREE.Group; phase: number; speed: number; baseX: number }> = [];

  // Extruded terrain ribbon
  private readonly terrainTopGeo: THREE.BufferGeometry;
  private readonly terrainTopMat: THREE.MeshStandardMaterial;
  private readonly terrainTopMesh: THREE.Mesh;
  private readonly terrainSideGeo: THREE.BufferGeometry;
  private readonly terrainSideMat: THREE.MeshStandardMaterial;
  private readonly terrainSideMesh: THREE.Mesh;
  private readonly terrainLipGeo: THREE.BufferGeometry;
  private readonly terrainLipMat: THREE.MeshStandardMaterial;
  private readonly terrainLipMesh: THREE.Mesh;
  private readonly grassTuftMesh: THREE.InstancedMesh;
  private grassLastCenterX = Number.NaN;
  private grassLastMapId: MapId | null = null;

  // Dynamic actor groups
  private vehicleRig: VehicleRig3D | null = null;
  private activeVehicleId: VehicleId | null = null;
  private heroRig: HeroRig3D | null = null;
  private activeCharacterId: CharacterId | null = null;
  private rivalVehicleRig: VehicleRig3D | null = null;
  private rivalVehicleId: VehicleId | null = null;
  private rivalHeroRig: HeroRig3D | null = null;
  private rivalHeroId: CharacterId | null = null;
  private bossRig: BossRig3D | null = null;
  private activeBossId: VillainId | null = null;
  private lastMapId: MapId | null = null;

  // Key-diffed entity pools
  private readonly propMeshes = new Map<number, THREE.Group>();
  private readonly obsMeshes = new Map<number, THREE.Group>();
  private readonly pickupMeshes = new Map<number, THREE.Group>();
  private readonly zombieRigs = new Map<number, ZombieRig3D>();
  private readonly projectileMeshes = new Map<number, THREE.Mesh>();
  private readonly boostMeshes = new Map<number, THREE.Mesh>();
  private readonly springMeshes = new Map<number, THREE.Mesh>();
  private readonly vfxGroup = new THREE.Group();

  // Instanced particle & weather systems
  private readonly particleMesh: THREE.InstancedMesh;
  private readonly weatherPoints: THREE.Points;
  private readonly weatherPositions: Float32Array;
  private readonly weatherSpeeds: Float32Array;

  // Shared geometries/materials for coins/fuel/gems
  private readonly coinGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.12, 16).rotateX(Math.PI / 2);
  private readonly coinMat = new THREE.MeshPhysicalMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    metalness: 0.92,
    roughness: 0.18,
    clearcoat: 0.8,
  });
  private readonly fuelGeo = new THREE.BoxGeometry(0.68, 0.82, 0.36);
  private readonly fuelMat = new THREE.MeshPhysicalMaterial({
    color: 0xef4444,
    emissive: 0x991b1b,
    emissiveIntensity: 0.4,
    metalness: 0.25,
    roughness: 0.32,
    clearcoat: 0.6,
  });
  private readonly gemGeo = new THREE.OctahedronGeometry(0.46, 0);
  private readonly gemMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.75,
    metalness: 0.35,
    roughness: 0.1,
    clearcoat: 1.0,
  });

  // Smoothed camera state
  private camCurX = 0;
  private camCurY = 4;
  private camCurZ = 20;
  private lookCurX = 0;
  private lookCurY = 2;
  private camInit = false;
  private lastTerrainCenterX = Number.NaN;
  private lastTerrainMapId: MapId | null = null;
  private cartoonMode = false;
  private readonly toonCache = createToonMaterialCache(0x0b1120);
  private disposed = false;

  constructor(mount: HTMLElement, width: number, height: number) {
    this.isSoftwareGl = detectSoftwareGl();
    this.renderer = createConfiguredRenderer(width, height, this.isSoftwareGl, true);
    mount.innerHTML = '';
    mount.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x88b4e6, 0.011);

    this.camera = new THREE.PerspectiveCamera(48, Math.max(0.5, width / Math.max(1, height)), 0.3, 420);
    this.camera.position.set(0, 5, 21);

    this.envMap = createStudioEnvironment(this.renderer);
    this.scene.environment = this.envMap;

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // 3-Point Warm/Cool Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xbde0ff, 0x3b3024, 1.05);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 2.35);
    this.keyLight.position.set(18, 28, 16);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 90;
    this.keyLight.shadow.camera.left = -28;
    this.keyLight.shadow.camera.right = 28;
    this.keyLight.shadow.camera.top = 24;
    this.keyLight.shadow.camera.bottom = -16;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.03;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x7cc4ff, 0.95);
    this.rimLight.position.set(-20, 12, -18);
    this.scene.add(this.rimLight);

    this.actionLight = new THREE.PointLight(0xffd27a, 0, 22, 1.6);
    this.scene.add(this.actionLight);

    // Dynamic Gradient Sky Dome
    this.skyUniforms = {
      uTop: { value: new THREE.Color(0x1e40af) },
      uMid: { value: new THREE.Color(0x60a5fa) },
      uBottom: { value: new THREE.Color(0xe0f2fe) },
      uTime: { value: 0 },
      uCartoon: { value: 0 },
    };
    this.skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(210, 24, 18),
      new THREE.ShaderMaterial({
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = position;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uTop;
          uniform vec3 uMid;
          uniform vec3 uBottom;
          uniform float uTime;
          uniform float uCartoon;
          varying vec3 vWorldPos;
          void main() {
            float h = clamp((normalize(vWorldPos).y + 0.15) / 1.05, 0.0, 1.0);
            float hs = mix(h, floor(h * 5.0 + 0.5) / 5.0, uCartoon * 0.72);
            vec3 col = hs < 0.45
              ? mix(uBottom, uMid, hs / 0.45)
              : mix(uMid, uTop, (hs - 0.45) / 0.55);
            float shimmer = sin(vWorldPos.x * 0.04 + uTime * 0.25) * 0.015;
            gl_FragColor = vec4(col + shimmer, 1.0);
          }
        `,
      })
    );
    this.scene.add(this.skyMesh);

    // Orbiting 3D Sun / Moon + halo
    this.sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(10, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff5c0, fog: false })
    );
    this.sunHalo = new THREE.Mesh(
      new THREE.SphereGeometry(19, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.14, fog: false, depthWrite: false })
    );
    this.scene.add(this.sunMesh, this.sunHalo);

    // Twinkling 3D Starfield
    const starPositions = new Float32Array(260 * 3);
    for (let i = 0; i < 260; i++) {
      const ang = Math.random() * Math.PI * 2;
      const elev = 0.15 + Math.random() * 0.72;
      const rad = 165;
      starPositions[i * 3] = Math.cos(ang) * Math.cos(elev) * rad;
      starPositions[i * 3 + 1] = Math.sin(elev) * rad;
      starPositions[i * 3 + 2] = -40 - Math.random() * 120;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    this.starPoints = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 1.5, transparent: true, opacity: 0.75, fog: false })
    );
    this.scene.add(this.starPoints);

    // Rich sunlit volumetric 3D cloud clusters (opaque soft shaded spheres, zero alpha overlap artifacts)
    this.cloudGroup = new THREE.Group();
    const cloudTopMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.92, metalness: 0 });
    const cloudBaseMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.95, metalness: 0 });
    for (let i = 0; i < 14; i++) {
      const cluster = new THREE.Group();
      const puffs = [
        [0, 0.9, 0, 3.6, cloudTopMat],
        [-3.4, 0, 0.3, 2.7, cloudBaseMat],
        [3.3, 0.1, -0.2, 2.8, cloudBaseMat],
        [-1.6, 0.55, -0.6, 2.4, cloudTopMat],
        [1.8, 0.5, 0.5, 2.5, cloudTopMat],
      ] as const;
      for (const [px, py, pz, rad, mat] of puffs) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(rad, 12, 10), mat);
        puff.position.set(px, py, pz);
        puff.scale.set(1.25, 0.62, 0.85);
        cluster.add(puff);
      }
      cluster.position.set((i - 7) * 26, 26 + (i % 3) * 6.5, -54 - (i % 4) * 16);
      this.cloudGroup.add(cluster);
    }
    this.scene.add(this.cloudGroup);

    // Sculpted 3D vertex-colored layered alpine mountain ridges (replaces flat triangles!)
    const buildMountainRange = (
      zCenter: number,
      width: number,
      maxHeight: number,
      baseY: number,
      seed: number,
      lowColor: number,
      midColor: number,
      peakColor: number
    ) => {
      const segsX = 68;
      const segsZ = 8;
      const geo = new THREE.PlaneGeometry(width, 28, segsX, segsZ);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const cols = new Float32Array(pos.count * 3);
      const cLow = new THREE.Color(lowColor);
      const cMid = new THREE.Color(midColor);
      const cPeak = new THREE.Color(peakColor);
      const cTmp = new THREE.Color();

      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        // Bell profile in Z so peaks crest along center spine and descend cleanly front & back
        const zn = z / 14;
        const spine = Math.max(0, 1 - zn * zn);
        const n1 = Math.pow(Math.abs(Math.sin(x * 0.022 + seed)), 1.2);
        const n2 = Math.sin(x * 0.064 + seed * 2.1) * 0.28 + Math.cos(x * 0.13 + seed) * 0.12;
        const h = Math.max(0, (n1 + n2 * 0.65) * maxHeight * spine);
        pos.setY(i, baseY + h);

        const hRatio = Math.min(1, h / Math.max(1, maxHeight));
        if (hRatio < 0.55) cTmp.copy(cLow).lerp(cMid, hRatio / 0.55);
        else cTmp.copy(cMid).lerp(cPeak, (hRatio - 0.55) / 0.45);
        cols[i * 3] = cTmp.r;
        cols[i * 3 + 1] = cTmp.g;
        cols[i * 3 + 2] = cTmp.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.94,
          metalness: 0.02,
          flatShading: true,
        })
      );
      mesh.position.set(0, 0, zCenter);
      return mesh;
    };
    this.ridgeFar = buildMountainRange(-86, 460, 40, -18, 1.4, 0x3b4d63, 0x64748b, 0xe2e8f0);
    this.ridgeMid = buildMountainRange(-44, 420, 22, -16, 4.3, 0x1e3a2f, 0x2d5a43, 0x5c8f6e);
    this.scene.add(this.ridgeFar, this.ridgeMid);

    // Distant creepy stilt-stalkers marching on foggy ridges (shown on the 5 brutal creepy maps)
    this.creepyStalkersGroup = new THREE.Group();
    const stalkerMat = new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.95 });
    const stalkerEyeMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    for (let i = 0; i < 4; i++) {
      const root = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.2, 0.9), stalkerMat);
      body.position.y = 8.5;
      root.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.68, 8, 8), stalkerMat);
      head.position.y = 10.6;
      root.add(head);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), stalkerEyeMat);
      eye.position.set(0.45, 10.7, 0.45);
      root.add(eye);
      for (const s of [-0.45, 0.45]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 9.2, 6), stalkerMat);
        leg.position.set(s, 4.4, 0);
        root.add(leg);
      }
      root.position.set(-40 + i * 26, -6, -34 - (i % 2) * 8);
      this.creepyStalkersGroup.add(root);
      this.stalkerLegs.push({ root, phase: i * 1.6, speed: 2.2 + i * 0.45, baseX: -40 + i * 26 });
    }
    this.creepyStalkersGroup.visible = false;
    this.scene.add(this.creepyStalkersGroup);

    // Extruded 3D Terrain Ribbon (top deck, lip glow band, stratified front rock wall)
    const vCountTop = (TERRAIN_SEGMENTS + 1) * 2;
    this.terrainTopGeo = new THREE.BufferGeometry();
    this.terrainTopGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vCountTop * 3), 3));
    this.terrainTopGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vCountTop * 2), 2));
    const idxTop: number[] = [];
    for (let i = 0; i < TERRAIN_SEGMENTS; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      // +Y upward-facing winding order!
      idxTop.push(a, c, b, b, c, d);
    }
    this.terrainTopGeo.setIndex(idxTop);
    this.terrainTopMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      map: this.textures.groundTop,
      bumpMap: this.textures.groundTop,
      bumpScale: 0.06,
      roughness: 0.88,
      metalness: 0.05,
    });
    this.terrainTopMesh = new THREE.Mesh(this.terrainTopGeo, this.terrainTopMat);
    this.terrainTopMesh.receiveShadow = true;
    this.scene.add(this.terrainTopMesh);

    const vCountSide = (TERRAIN_SEGMENTS + 1) * 2;
    this.terrainSideGeo = new THREE.BufferGeometry();
    this.terrainSideGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vCountSide * 3), 3));
    this.terrainSideGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vCountSide * 2), 2));
    const sideColors = new Float32Array(vCountSide * 3);
    for (let i = 0; i <= TERRAIN_SEGMENTS; i++) {
      // Rich dark soil under grass lip fading into deep shadowed bedrock below
      sideColors[i * 6] = 0.85;
      sideColors[i * 6 + 1] = 0.72;
      sideColors[i * 6 + 2] = 0.58;
      sideColors[i * 6 + 3] = 0.24;
      sideColors[i * 6 + 4] = 0.19;
      sideColors[i * 6 + 5] = 0.16;
    }
    this.terrainSideGeo.setAttribute('color', new THREE.BufferAttribute(sideColors, 3));
    const idxSide: number[] = [];
    for (let i = 0; i < TERRAIN_SEGMENTS; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      idxSide.push(a, b, c, b, d, c);
    }
    this.terrainSideGeo.setIndex(idxSide);
    this.terrainSideMat = new THREE.MeshStandardMaterial({
      color: 0x78350f,
      vertexColors: true,
      map: this.textures.rockAlbedo,
      bumpMap: this.textures.rockBump,
      bumpScale: 0.28,
      roughness: 0.96,
      metalness: 0.03,
    });
    this.terrainSideMesh = new THREE.Mesh(this.terrainSideGeo, this.terrainSideMat);
    this.terrainSideMesh.receiveShadow = true;
    this.scene.add(this.terrainSideMesh);

    this.terrainLipGeo = new THREE.BufferGeometry();
    this.terrainLipGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vCountSide * 3), 3));
    this.terrainLipGeo.setIndex(idxSide);
    this.terrainLipMat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      roughness: 0.82,
      metalness: 0.04,
    });
    this.terrainLipMesh = new THREE.Mesh(this.terrainLipGeo, this.terrainLipMat);
    this.scene.add(this.terrainLipMesh);

    // Subtle organic grass blades along road shoulders (small, natural scale)
    const tuftGeo = new THREE.ConeGeometry(0.065, 0.28, 5);
    tuftGeo.translate(0, 0.14, 0);
    const tuftMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.9, metalness: 0.02 });
    this.grassTuftMesh = new THREE.InstancedMesh(tuftGeo, tuftMat, 120);
    this.grassTuftMesh.frustumCulled = false;
    this.scene.add(this.grassTuftMesh);

    this.scene.add(this.vfxGroup);

    // Instanced 3D particles pool
    const partGeo = new THREE.SphereGeometry(0.18, 6, 5);
    const partMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
    this.particleMesh = new THREE.InstancedMesh(partGeo, partMat, PARTICLE_POOL_SIZE);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.count = 0;
    this.scene.add(this.particleMesh);

    // Weather particles (rain, snow, spores, embers, dust)
    this.weatherPositions = new Float32Array(WEATHER_COUNT * 3);
    this.weatherSpeeds = new Float32Array(WEATHER_COUNT);
    for (let i = 0; i < WEATHER_COUNT; i++) {
      this.weatherPositions[i * 3] = (Math.random() - 0.5) * 60;
      this.weatherPositions[i * 3 + 1] = Math.random() * 28 - 4;
      this.weatherPositions[i * 3 + 2] = (Math.random() - 0.5) * 26;
      this.weatherSpeeds[i] = 0.6 + Math.random() * 1.4;
    }
    const wGeo = new THREE.BufferGeometry();
    wGeo.setAttribute('position', new THREE.BufferAttribute(this.weatherPositions, 3));
    this.weatherPoints = new THREE.Points(
      wGeo,
      new THREE.PointsMaterial({
        color: 0xffffff,
        map: this.textures.softParticle,
        size: 0.45,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    this.scene.add(this.weatherPoints);
  }

  public resize(width: number, height: number): void {
    if (this.disposed) return;
    const w = Math.max(320, Math.round(width));
    const h = Math.max(240, Math.round(height));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private applyMapAtmosphere(map: MapDef): void {
    const top = parseColorSafe(map.skyTop, 0x1e40af);
    const mid = parseColorSafe(map.skyMid, 0x60a5fa);
    const bot = parseColorSafe(map.skyBottom, 0xe0f2fe);
    this.skyUniforms.uTop.value.copy(top);
    this.skyUniforms.uMid.value.copy(mid);
    this.skyUniforms.uBottom.value.copy(bot);

    const fogCol = parseColorSafe(map.hazeColor || map.skyBottom, 0x88b4e6);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(fogCol);
      this.scene.fog.density = map.hasCreepyWalkers ? 0.017 : map.hasDarknessLights ? 0.015 : 0.0085;
    }
    this.scene.background = fogCol;

    const sunCol = parseColorSafe(map.sunColor, 0xfff5c0);
    const sunGlow = parseColorSafe(map.sunGlow, 0xfde047);
    (this.sunMesh.material as THREE.MeshBasicMaterial).color.copy(sunCol);
    (this.sunHalo.material as THREE.MeshBasicMaterial).color.copy(sunGlow);
    this.keyLight.color.copy(sunCol).lerp(new THREE.Color(0xffffff), 0.35);
    this.hemiLight.color.copy(mid).lerp(new THREE.Color(0xffffff), 0.25);
    this.hemiLight.groundColor.copy(parseColorSafe(map.dirtMid, 0x3b3024));
    this.rimLight.color.copy(sunGlow).lerp(new THREE.Color(0x93c5fd), 0.4);

    this.terrainTopMat.color.copy(parseColorSafe(map.topColor, 0x22c55e));
    this.terrainLipMat.color.copy(parseColorSafe(map.lipColor, 0x16a34a));
    this.terrainSideMat.color.copy(parseColorSafe(map.dirtMid, 0x78350f));
    const grassOrig = (this.grassTuftMesh.userData.origMaterial as THREE.MeshStandardMaterial | undefined)
      ?? (this.grassTuftMesh.material as THREE.MeshStandardMaterial);
    grassOrig.color.copy(parseColorSafe(map.lipColor || map.topColor, 0x22c55e));
    if (this.cartoonMode) {
      applyCartoonStyle(this.terrainTopMesh, this.toonCache, true, { outline: false });
      applyCartoonStyle(this.terrainLipMesh, this.toonCache, true, { outline: false });
      applyCartoonStyle(this.terrainSideMesh, this.toonCache, true, { outline: false });
      applyCartoonStyle(this.grassTuftMesh, this.toonCache, true, { outline: false });
    }

    // Retint 3D alpine mountain range vertex colors to match active biome!
    const tintRange = (mesh: THREE.Mesh, lowHex: string, midHex: string, peakHex: string, maxH: number, baseY: number) => {
      const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
      const col = mesh.geometry.attributes.color as THREE.BufferAttribute;
      const cLow = parseColorSafe(lowHex, 0x1e293b);
      const cMid = parseColorSafe(midHex, 0x475569);
      const cPeak = parseColorSafe(peakHex, 0xf8fafc);
      const tmp = new THREE.Color();
      for (let i = 0; i < pos.count; i++) {
        const hRatio = Math.max(0, Math.min(1, (pos.getY(i) - baseY) / Math.max(1, maxH)));
        if (hRatio < 0.55) tmp.copy(cLow).lerp(cMid, hRatio / 0.55);
        else tmp.copy(cMid).lerp(cPeak, (hRatio - 0.55) / 0.45);
        col.setXYZ(i, tmp.r, tmp.g, tmp.b);
      }
      col.needsUpdate = true;
    };
    tintRange(this.ridgeFar, map.mountainFar, map.mountainMid, map.hasDarknessLights ? map.mountainMid : '#e2e8f0', 40, -18);
    tintRange(this.ridgeMid, map.dirtDeep || map.mountainMid, map.mountainMid, map.topColor, 22, -16);

    this.creepyStalkersGroup.visible = Boolean(map.hasCreepyWalkers);
    this.starPoints.visible = map.weather === 'stars' || map.hasDarknessLights || map.hasAurora || map.id === 'graveyard_maw';
    this.cloudGroup.visible = !map.hasDarknessLights && map.propKind !== 'lunar';

    const wMat = this.weatherPoints.material as THREE.PointsMaterial;
    if (map.weather === 'snow') {
      wMat.color.setHex(0xffffff);
      wMat.size = 0.5;
      this.weatherPoints.visible = true;
    } else if (map.weather === 'rain' || map.weather === 'neon_rain') {
      wMat.color.setHex(map.weather === 'neon_rain' ? 0x38bdf8 : 0xcbd5e1);
      wMat.size = 0.34;
      this.weatherPoints.visible = true;
    } else if (map.weather === 'embers') {
      wMat.color.setHex(0xff6b2b);
      wMat.size = 0.44;
      this.weatherPoints.visible = true;
    } else if (map.weather === 'spores') {
      wMat.color.setHex(0xd946ef);
      wMat.size = 0.58;
      this.weatherPoints.visible = true;
    } else if (map.weather === 'dust') {
      wMat.color.copy(parseColorSafe(map.dustColor, 0xd6bfa2));
      wMat.size = 0.52;
      this.weatherPoints.visible = true;
    } else {
      this.weatherPoints.visible = false;
    }

    // Clear cached map props so biome assets rebuild cleanly
    for (const m of this.propMeshes.values()) {
      this.scene.remove(m);
      restoreOriginalMaterialsBeforeDispose(m);
      disposeObjectTree(m);
    }
    this.propMeshes.clear();
  }

  private setCartoonMode(enabled: boolean): void {
    if (this.cartoonMode === enabled) return;
    this.cartoonMode = enabled;
    this.skyUniforms.uCartoon.value = enabled ? 1 : 0;
    this.hemiLight.intensity = enabled ? 1.38 : 1.05;
    this.keyLight.intensity = enabled ? 2.15 : 2.35;
    this.rimLight.intensity = enabled ? 1.35 : 0.95;

    // Terrain, mountains, grass, and soft clouds get clean cel bands without duplicate outline draws
    for (const m of [this.terrainTopMesh, this.terrainSideMesh, this.terrainLipMesh, this.ridgeFar, this.ridgeMid, this.grassTuftMesh, this.cloudGroup]) {
      applyCartoonStyle(m, this.toonCache, enabled, { outline: false });
    }
    applyCartoonStyle(this.creepyStalkersGroup, this.toonCache, enabled, { outline: true, outlineScale: 1.045, maxOutlineMeshes: 20 });

    // Actors & dynamic entities get bold comic ink outlines
    if (this.vehicleRig) {
      applyCartoonStyle(this.vehicleRig.group, this.toonCache, enabled, { outline: true, outlineScale: 1.055, maxOutlineMeshes: 40 });
    }
    if (this.heroRig) {
      applyCartoonStyle(this.heroRig.group, this.toonCache, enabled, { outline: true, outlineScale: 1.06, maxOutlineMeshes: 28 });
    }
    if (this.rivalVehicleRig) {
      applyCartoonStyle(this.rivalVehicleRig.group, this.toonCache, enabled, { outline: true, outlineScale: 1.055, maxOutlineMeshes: 28 });
    }
    if (this.rivalHeroRig) {
      applyCartoonStyle(this.rivalHeroRig.group, this.toonCache, enabled, { outline: true, outlineScale: 1.06, maxOutlineMeshes: 20 });
    }
    if (this.bossRig) {
      applyCartoonStyle(this.bossRig.group, this.toonCache, enabled, { outline: true, outlineScale: 1.045, maxOutlineMeshes: 32 });
    }
    for (const m of this.propMeshes.values()) {
      applyCartoonStyle(m, this.toonCache, enabled, { outline: true, outlineScale: 1.045, maxOutlineMeshes: 8 });
    }
    for (const m of this.obsMeshes.values()) {
      applyCartoonStyle(m, this.toonCache, enabled, { outline: true, outlineScale: 1.055, maxOutlineMeshes: 12 });
    }
    for (const m of this.pickupMeshes.values()) {
      applyCartoonStyle(m, this.toonCache, enabled, { outline: true, outlineScale: 1.08, maxOutlineMeshes: 4 });
    }
    for (const z of this.zombieRigs.values()) {
      applyCartoonStyle(z.group, this.toonCache, enabled, { outline: true, outlineScale: 1.06, maxOutlineMeshes: 16 });
    }
    for (const m of this.boostMeshes.values()) {
      applyCartoonStyle(m, this.toonCache, enabled, { outline: true, outlineScale: 1.04, maxOutlineMeshes: 4 });
    }
    for (const m of this.springMeshes.values()) {
      applyCartoonStyle(m, this.toonCache, enabled, { outline: true, outlineScale: 1.04, maxOutlineMeshes: 4 });
    }
  }

  private updateTerrainMesh(mapId: MapId, centerX: number): void {
    const startX = Math.floor((centerX - TERRAIN_HALF_SPAN) / 1.5) * 1.5;
    const step = (TERRAIN_HALF_SPAN * 2) / TERRAIN_SEGMENTS;
    if (
      this.lastTerrainMapId === mapId &&
      Number.isFinite(this.lastTerrainCenterX) &&
      Math.abs(startX - this.lastTerrainCenterX) < 1.2
    ) {
      return;
    }
    this.lastTerrainCenterX = startX;
    this.lastTerrainMapId = mapId;

    const topPos = this.terrainTopGeo.attributes.position as THREE.BufferAttribute;
    const topUv = this.terrainTopGeo.attributes.uv as THREE.BufferAttribute;
    const sidePos = this.terrainSideGeo.attributes.position as THREE.BufferAttribute;
    const sideUv = this.terrainSideGeo.attributes.uv as THREE.BufferAttribute;
    const lipPos = this.terrainLipGeo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i <= TERRAIN_SEGMENTS; i++) {
      const x = startX + i * step;
      const y = getTerrainHeight(mapId, x);
      const u = x * 0.14;

      // Top driving surface (Z from +TERRAIN_HALF_DEPTH to -TERRAIN_HALF_DEPTH)
      const k = i * 2;
      topPos.setXYZ(k, x, y, TERRAIN_HALF_DEPTH);
      topPos.setXYZ(k + 1, x, y, -TERRAIN_HALF_DEPTH);
      topUv.setXY(k, u, 0);
      topUv.setXY(k + 1, u, 1);

      // Glossy/bright biome lip edge just under crest
      lipPos.setXYZ(k, x, y, TERRAIN_HALF_DEPTH + 0.04);
      lipPos.setXYZ(k + 1, x, y - 0.55, TERRAIN_HALF_DEPTH + 0.04);

      // Stratified front rock wall dropping cleanly down into depth
      sidePos.setXYZ(k, x, y - 0.55, TERRAIN_HALF_DEPTH + 0.02);
      sidePos.setXYZ(k + 1, x, y + TERRAIN_BOTTOM_OFFSET, TERRAIN_HALF_DEPTH + 0.02);
      sideUv.setXY(k, u, 0);
      sideUv.setXY(k + 1, u, 2.5);
    }

    topPos.needsUpdate = true;
    topUv.needsUpdate = true;
    sidePos.needsUpdate = true;
    sideUv.needsUpdate = true;
    lipPos.needsUpdate = true;

    this.terrainTopGeo.computeVertexNormals();
    this.terrainSideGeo.computeVertexNormals();
    this.terrainLipGeo.computeVertexNormals();
    this.terrainTopGeo.computeBoundingSphere();
    this.terrainSideGeo.computeBoundingSphere();
    this.terrainLipGeo.computeBoundingSphere();
  }

  private ensureActors(vehicleId: VehicleId, characterId: CharacterId): void {
    if (this.activeVehicleId !== vehicleId || !this.vehicleRig) {
      if (this.vehicleRig) {
        this.scene.remove(this.vehicleRig.group);
        this.scene.remove(this.vehicleRig.shadowMesh);
        restoreOriginalMaterialsBeforeDispose(this.vehicleRig.group);
        disposeObjectTree(this.vehicleRig.group);
        disposeObjectTree(this.vehicleRig.shadowMesh);
      }
      this.vehicleRig = buildVehicle3D(VEHICLES[vehicleId], this.textures);
      if (this.cartoonMode) {
        applyCartoonStyle(this.vehicleRig.group, this.toonCache, true, { outline: true, outlineScale: 1.055, maxOutlineMeshes: 40 });
      }
      this.activeVehicleId = vehicleId;
      this.scene.add(this.vehicleRig.group);
      this.scene.add(this.vehicleRig.shadowMesh);
    }
    if (this.activeCharacterId !== characterId || !this.heroRig) {
      if (this.heroRig) {
        this.scene.remove(this.heroRig.group);
        restoreOriginalMaterialsBeforeDispose(this.heroRig.group);
        disposeObjectTree(this.heroRig.group);
      }
      this.heroRig = buildHero3D(CHARACTERS[characterId] ?? CHARACTERS.classic);
      if (this.cartoonMode) {
        applyCartoonStyle(this.heroRig.group, this.toonCache, true, { outline: true, outlineScale: 1.06, maxOutlineMeshes: 28 });
      }
      this.activeCharacterId = characterId;
      this.scene.add(this.heroRig.group);
    }
  }

  private updateGrassTufts(mapId: MapId, centerX: number): void {
    const startX = Math.floor((centerX - 38) / 1.5) * 1.5;
    if (this.grassLastMapId === mapId && Math.abs(startX - this.grassLastCenterX) < 1.5) return;
    this.grassLastMapId = mapId;
    this.grassLastCenterX = startX;
    let idx = 0;
    for (let i = 0; i < 60 && idx < 120; i++) {
      const x = startX + i * 1.32 + Math.sin(i * 4.7) * 0.25;
      const y = getTerrainHeight(mapId, x);
      const scale = 0.65 + Math.abs(Math.sin(x * 1.9)) * 0.85;
      // Front crest edge
      _tmpPos.set(x, y - 0.04, TERRAIN_HALF_DEPTH - 0.32 - (i % 2) * 0.22);
      _tmpScale.set(1, scale, 1);
      _tmpQuat.setFromAxisAngle(_tmpUpAxis, i * 0.7);
      _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
      this.grassTuftMesh.setMatrixAt(idx++, _tmpMat4);
      // Far road edge
      _tmpPos.set(x + 0.55, y - 0.04, -TERRAIN_HALF_DEPTH + 0.85 + (i % 3) * 0.45);
      _tmpScale.set(1.1, scale * 1.25, 1.1);
      _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
      this.grassTuftMesh.setMatrixAt(idx++, _tmpMat4);
    }
    this.grassTuftMesh.count = idx;
    this.grassTuftMesh.instanceMatrix.needsUpdate = true;
  }

  private syncProps(props: ScenicProp[], map: MapDef, camX: number): void {
    const aliveIds = new Set<number>();
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (Math.abs(p.x - camX) > 52) continue;
      const key = i;
      aliveIds.add(key);
      let g = this.propMeshes.get(key);
      if (!g) {
        g = buildScenicProp3D(p, map);
        if (this.cartoonMode) {
          applyCartoonStyle(g, this.toonCache, true, { outline: true, outlineScale: 1.045, maxOutlineMeshes: 8 });
        }
        g.position.set(p.x, p.y, -2.5 - (p.variant % 3) * 0.9);
        this.scene.add(g);
        this.propMeshes.set(key, g);
      }
      if (p.kind === 'carnivore_plant' || p.kind === 'eyeball_stalk') {
        g.rotation.z = Math.sin(performance.now() * 0.0025 + p.variant * 1.7) * (this.cartoonMode ? 0.14 : 0.08);
      } else if (this.cartoonMode && (p.kind === 'pine' || p.kind === 'oak' || p.kind === 'bush' || p.kind === 'jungle_palm')) {
        g.rotation.z = Math.sin(performance.now() * 0.0018 + p.variant * 2.1) * 0.045;
      }
    }
    for (const [id, mesh] of this.propMeshes.entries()) {
      if (!aliveIds.has(id)) {
        this.scene.remove(mesh);
        restoreOriginalMaterialsBeforeDispose(mesh);
        disposeObjectTree(mesh);
        this.propMeshes.delete(id);
      }
    }
  }

  private syncObstacles(obstacles: Obstacle[], mapId: MapId, camX: number, time: number): void {
    const aliveIds = new Set<number>();
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if ((!o.alive && o.koTimer <= 0) || Math.abs(o.x - camX) > 48) continue;
      aliveIds.add(o.id);
      let g = this.obsMeshes.get(o.id);
      if (!g) {
        g = buildObstacle3D(o);
        if (this.cartoonMode) {
          applyCartoonStyle(g, this.toonCache, true, { outline: true, outlineScale: 1.055, maxOutlineMeshes: 12 });
        }
        this.scene.add(g);
        this.obsMeshes.set(o.id, g);
      }
      const gy = o.isFlying || !o.alive ? o.y : getTerrainHeight(mapId, o.x);
      g.position.set(o.x, gy - (o.isFlying ? 0 : 0.04), 0.15);
      g.rotation.z = !o.alive ? o.koRot : o.isFlying ? Math.sin(time * 5 + o.animPhase) * 0.18 : 0;
      if (!o.alive) {
        g.scale.setScalar(Math.max(0.15, o.koTimer * 2.2));
      } else if (this.cartoonMode) {
        const sq = Math.sin(time * 6.5 + o.animPhase) * 0.06;
        g.scale.set(1 + sq, 1 - sq, 1 + sq * 0.5);
      } else {
        g.scale.setScalar(1);
      }
    }
    for (const [id, mesh] of this.obsMeshes.entries()) {
      if (!aliveIds.has(id)) {
        this.scene.remove(mesh);
        restoreOriginalMaterialsBeforeDispose(mesh);
        disposeObjectTree(mesh);
        this.obsMeshes.delete(id);
      }
    }
  }

  private syncPickups(pickups: PickupItem[], camX: number, time: number): void {
    const aliveIds = new Set<number>();
    for (let i = 0; i < pickups.length; i++) {
      const pk = pickups[i];
      if (pk.collected || Math.abs(pk.x - camX) > 46) continue;
      aliveIds.add(pk.id);
      let g = this.pickupMeshes.get(pk.id);
      if (!g) {
        g = new THREE.Group();
        let mesh: THREE.Mesh;
        if (pk.kind === 'fuel') {
          mesh = new THREE.Mesh(this.fuelGeo, this.fuelMat);
        } else if (pk.kind === 'gem' || pk.kind === 'magnet' || pk.kind === 'shield' || pk.kind === 'energy') {
          mesh = new THREE.Mesh(this.gemGeo, this.gemMat);
        } else {
          mesh = new THREE.Mesh(this.coinGeo, this.coinMat);
        }
        g.add(mesh);
        if (this.cartoonMode) {
          applyCartoonStyle(g, this.toonCache, true, { outline: true, outlineScale: 1.08, maxOutlineMeshes: 4 });
        }
        this.scene.add(g);
        this.pickupMeshes.set(pk.id, g);
      }
      g.position.set(pk.x, pk.y + Math.sin(time * (this.cartoonMode ? 5.2 : 3.8) + pk.id) * (this.cartoonMode ? 0.24 : 0.16), 0);
      g.rotation.y = time * (this.cartoonMode ? 3.4 : 2.6) + pk.id * 0.6;
      if (this.cartoonMode) {
        const pop = 1 + Math.sin(time * 6.5 + pk.id) * 0.08;
        g.scale.setScalar(pop);
      } else {
        g.scale.setScalar(1);
      }
    }
    for (const [id, mesh] of this.pickupMeshes.entries()) {
      if (!aliveIds.has(id)) {
        this.scene.remove(mesh);
        this.pickupMeshes.delete(id);
      }
    }
  }

  private syncPads(boostPads: BoostPad[], springPads: SpringPad[], camX: number, time: number): void {
    const bIds = new Set<number>();
    for (let i = 0; i < boostPads.length; i++) {
      const bp = boostPads[i];
      if (Math.abs(bp.x - camX) > 46) continue;
      bIds.add(i);
      let m = this.boostMeshes.get(i);
      if (!m) {
        m = new THREE.Mesh(
          new THREE.BoxGeometry(bp.width, 0.22, 3.6),
          new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 1.5, roughness: 0.2 })
        );
        if (this.cartoonMode) {
          applyCartoonStyle(m, this.toonCache, true, { outline: true, outlineScale: 1.04, maxOutlineMeshes: 4 });
        }
        this.scene.add(m);
        this.boostMeshes.set(i, m);
      }
      m.position.set(bp.x, bp.y + 0.08, 0);
      const bpMat = m.material as THREE.MeshStandardMaterial | THREE.MeshToonMaterial;
      bpMat.emissiveIntensity = 1.2 + Math.sin(time * 10) * 0.45;
    }
    for (const [id, m] of this.boostMeshes.entries()) {
      if (!bIds.has(id)) {
        this.scene.remove(m);
        restoreOriginalMaterialsBeforeDispose(m);
        disposeObjectTree(m);
        this.boostMeshes.delete(id);
      }
    }

    const sIds = new Set<number>();
    for (let i = 0; i < springPads.length; i++) {
      const sp = springPads[i];
      if (Math.abs(sp.x - camX) > 46) continue;
      sIds.add(i);
      let m = this.springMeshes.get(i);
      if (!m) {
        m = new THREE.Mesh(
          new THREE.BoxGeometry(sp.width, 0.28, 3.2),
          new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0xdb2777, emissiveIntensity: 1.3, roughness: 0.25 })
        );
        if (this.cartoonMode) {
          applyCartoonStyle(m, this.toonCache, true, { outline: true, outlineScale: 1.04, maxOutlineMeshes: 4 });
        }
        this.scene.add(m);
        this.springMeshes.set(i, m);
      }
      m.position.set(sp.x, sp.y + 0.14 - sp.compress * 0.12, 0);
    }
    for (const [id, m] of this.springMeshes.entries()) {
      if (!sIds.has(id)) {
        this.scene.remove(m);
        restoreOriginalMaterialsBeforeDispose(m);
        disposeObjectTree(m);
        this.springMeshes.delete(id);
      }
    }
  }

  private syncZombies(zState: ZombieModeState | undefined, time: number): void {
    const aliveIds = new Set<number>();
    if (zState?.active) {
      for (const z of zState.zombies) {
        aliveIds.add(z.id);
        let rig = this.zombieRigs.get(z.id);
        if (!rig) {
          rig = buildZombie3D(z.archetype, this.textures);
          if (this.cartoonMode) {
            applyCartoonStyle(rig.group, this.toonCache, true, { outline: true, outlineScale: 1.06, maxOutlineMeshes: 16 });
          }
          this.scene.add(rig.group);
          this.zombieRigs.set(z.id, rig);
        }
        const gY = z.y - z.radius * 0.92;
        rig.group.position.set(z.x, gY, 0.18);
        rig.group.rotation.y = z.facing >= 0 ? 0 : Math.PI;
        if (!z.alive) {
          rig.group.rotation.z = -z.koRot * 1.4;
          rig.group.scale.setScalar(Math.max(0.15, z.koTimer * 2.2));
        } else {
          rig.group.rotation.z = 0;
          if (this.cartoonMode) {
            const zSq = Math.sin(z.animTime * 2.6) * 0.055;
            rig.group.scale.set(1 + zSq, 1 - zSq, 1);
          } else {
            rig.group.scale.setScalar(1);
          }
          const stride = Math.sin(z.animTime * 1.3) * 0.55;
          rig.leftLeg.rotation.z = stride;
          rig.rightLeg.rotation.z = -stride;
          rig.leftArm.rotation.z = z.attackWindup > 0 ? 0.85 : -0.15 + Math.sin(z.animTime) * 0.18;
          rig.rightArm.rotation.z = z.attackWindup > 0 ? 0.92 : -0.12 - Math.sin(z.animTime) * 0.18;
          rig.body.rotation.z = z.attackWindup > 0 ? 0.25 : 0.12;
          rig.telegraphRing.visible = z.attackWindup > 0;
          if (z.attackWindup > 0) {
            const p = 1 + Math.sin(time * 24) * 0.2;
            rig.telegraphRing.scale.setScalar(p);
          }
          const hpRatio = Math.max(0.01, Math.min(1, z.hp / Math.max(1, z.maxHp)));
          rig.hpBarGroup.visible = hpRatio < 0.99;
          rig.hpBarFill.scale.x = hpRatio;
          rig.hpBarFill.position.x = -(1 - hpRatio) * 0.5;
        }
      }
    }
    for (const [id, rig] of this.zombieRigs.entries()) {
      if (!aliveIds.has(id)) {
        this.scene.remove(rig.group);
        restoreOriginalMaterialsBeforeDispose(rig.group);
        disposeObjectTree(rig.group);
        this.zombieRigs.delete(id);
      }
    }
  }

  private syncBoss(boss: BossBattleState | undefined, time: number): void {
    const visible = Boolean(boss && boss.phase !== 'inactive' && boss.phase !== 'defeated');
    if (!visible || !boss) {
      if (this.bossRig) this.bossRig.group.visible = false;
      return;
    }
    if (this.activeBossId !== boss.villainId || !this.bossRig) {
      if (this.bossRig) {
        this.scene.remove(this.bossRig.group);
        restoreOriginalMaterialsBeforeDispose(this.bossRig.group);
        disposeObjectTree(this.bossRig.group);
      }
      this.bossRig = buildBoss3D(VILLAINS[boss.villainId]);
      if (this.cartoonMode) {
        applyCartoonStyle(this.bossRig.group, this.toonCache, true, { outline: true, outlineScale: 1.045, maxOutlineMeshes: 32 });
      }
      this.activeBossId = boss.villainId;
      this.scene.add(this.bossRig.group);
    }
    this.bossRig.group.visible = true;
    const hover = Math.sin(time * 2.2) * (this.cartoonMode ? 0.65 : 0.45);
    this.bossRig.group.position.set(boss.x, boss.y + hover - 2.6, -1.2);
    if (this.cartoonMode) {
      const bSq = Math.sin(time * 3.8) * 0.045;
      this.bossRig.group.scale.set(1 + bSq, 1 - bSq, 1 + bSq * 0.5);
    } else {
      this.bossRig.group.scale.setScalar(1);
    }
    this.bossRig.leftArm.rotation.z = Math.sin(time * 2.8) * 0.24;
    this.bossRig.rightArm.rotation.z = -Math.sin(time * 2.8 + 0.5) * 0.24;
    this.bossRig.coreMesh.rotation.y = time * 2.1;
    this.bossRig.auraRing.rotation.z = time * 0.8;
    const flash = boss.hitFlash > 0.1;
    for (const m of this.bossRig.bodyMats) {
      m.emissive.setHex(flash ? 0xffffff : 0x000000);
      m.emissiveIntensity = flash ? boss.hitFlash * 0.9 : 0;
    }
  }

  private syncRival(rival: RivalRacerState | null | undefined, mapId: MapId, time: number): void {
    if (!rival || !rival.vehicleId) {
      if (this.rivalVehicleRig) this.rivalVehicleRig.group.visible = false;
      if (this.rivalHeroRig) this.rivalHeroRig.group.visible = false;
      return;
    }
    if (this.rivalVehicleId !== rival.vehicleId || !this.rivalVehicleRig) {
      if (this.rivalVehicleRig) {
        this.scene.remove(this.rivalVehicleRig.group);
        restoreOriginalMaterialsBeforeDispose(this.rivalVehicleRig.group);
        disposeObjectTree(this.rivalVehicleRig.group);
      }
      this.rivalVehicleRig = buildVehicle3D(VEHICLES[rival.vehicleId], this.textures);
      if (this.cartoonMode) {
        applyCartoonStyle(this.rivalVehicleRig.group, this.toonCache, true, { outline: true, outlineScale: 1.055, maxOutlineMeshes: 28 });
      }
      this.rivalVehicleId = rival.vehicleId;
      this.scene.add(this.rivalVehicleRig.group);
    }
    const rHeroId: CharacterId = rival.characterId ?? 'classic';
    if (this.rivalHeroId !== rHeroId || !this.rivalHeroRig) {
      if (this.rivalHeroRig) {
        this.scene.remove(this.rivalHeroRig.group);
        restoreOriginalMaterialsBeforeDispose(this.rivalHeroRig.group);
        disposeObjectTree(this.rivalHeroRig.group);
      }
      this.rivalHeroRig = buildHero3D(CHARACTERS[rHeroId] ?? CHARACTERS.classic);
      if (this.cartoonMode) {
        applyCartoonStyle(this.rivalHeroRig.group, this.toonCache, true, { outline: true, outlineScale: 1.06, maxOutlineMeshes: 20 });
      }
      this.rivalHeroId = rHeroId;
      this.scene.add(this.rivalHeroRig.group);
    }
    const rx = rival.distance * 1.0;
    const ry = getTerrainHeight(mapId, rx) + VEHICLES[rival.vehicleId].rideHeight + 0.35;
    this.rivalVehicleRig.group.visible = true;
    this.rivalVehicleRig.group.position.set(rx, ry, -1.9);
    this.rivalVehicleRig.rearWheel.rotation.z = -time * 7;
    this.rivalVehicleRig.frontWheel.rotation.z = -time * 7;
    this.rivalHeroRig.group.visible = true;
    this.rivalHeroRig.group.position.set(
      rx + this.rivalVehicleRig.seatOffset.x,
      ry + this.rivalVehicleRig.seatOffset.y - 0.55,
      -1.9
    );
  }

  private syncProjectilesAndVfx(
    projectiles: Projectile[],
    laserVfx: LaserBeamVfx,
    shockwaveVfx: ShockwaveVfx,
    lightningBolts: LightningBoltVfx[],
    boss: BossBattleState | undefined
  ): void {
    const pIds = new Set<number>();
    for (const p of projectiles) {
      pIds.add(p.id);
      let m = this.projectileMeshes.get(p.id);
      if (!m) {
        m = new THREE.Mesh(
          new THREE.SphereGeometry(Math.max(0.28, p.radius * 0.8), 10, 8),
          new THREE.MeshBasicMaterial({ color: parseColorSafe(p.color, 0xfbbf24) })
        );
        this.scene.add(m);
        this.projectileMeshes.set(p.id, m);
      }
      m.position.set(p.x, p.y, 0.25);
    }
    for (const [id, m] of this.projectileMeshes.entries()) {
      if (!pIds.has(id)) {
        this.scene.remove(m);
        disposeObjectTree(m);
        this.projectileMeshes.delete(id);
      }
    }

    // Clear short-lived transient VFX group
    while (this.vfxGroup.children.length > 0) {
      const child = this.vfxGroup.children[0];
      this.vfxGroup.remove(child);
      disposeObjectTree(child);
    }

    if (laserVfx.active) {
      const len = Math.max(0.5, Math.hypot(laserVfx.x2 - laserVfx.x1, laserVfx.y2 - laserVfx.y1));
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(len, Math.max(0.18, laserVfx.thickness ?? 0.35), 0.35),
        new THREE.MeshBasicMaterial({ color: parseColorSafe(laserVfx.color, 0x38bdf8), transparent: true, opacity: 0.85 })
      );
      beam.position.set((laserVfx.x1 + laserVfx.x2) * 0.5, (laserVfx.y1 + laserVfx.y2) * 0.5, 0.3);
      beam.rotation.z = Math.atan2(laserVfx.y2 - laserVfx.y1, laserVfx.x2 - laserVfx.x1);
      this.vfxGroup.add(beam);
    }

    if (shockwaveVfx.active) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(0.2, shockwaveVfx.radius - 0.35), shockwaveVfx.radius + 0.1, 24),
        new THREE.MeshBasicMaterial({
          color: parseColorSafe(shockwaveVfx.color, 0xfbbf24),
          side: THREE.DoubleSide,
          transparent: true,
          opacity: Math.max(0, shockwaveVfx.timer / Math.max(0.05, shockwaveVfx.maxTimer)),
        })
      );
      ring.position.set(shockwaveVfx.x, shockwaveVfx.y, 0.35);
      this.vfxGroup.add(ring);
    }

    for (const bolt of lightningBolts) {
      if (!bolt.active) continue;
      const pts: THREE.Vector3[] = [];
      const segs = 6;
      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const jx = s === 0 || s === segs ? 0 : Math.sin(bolt.seed * 7.1 + s * 4.3) * 1.1;
        pts.push(new THREE.Vector3(bolt.x + jx, bolt.yTop + (bolt.yBottom - bolt.yTop) * t, 0.4));
      }
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: parseColorSafe(bolt.color, 0x38bdf8) })
      );
      this.vfxGroup.add(line);
    }

    if (boss && boss.phase !== 'inactive') {
      for (const bp of boss.projectiles) {
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(Math.max(0.45, bp.radius), 10, 8),
          new THREE.MeshBasicMaterial({ color: parseColorSafe(bp.glow || bp.color, 0xef4444) })
        );
        orb.position.set(bp.x, bp.y, 0.25);
        this.vfxGroup.add(orb);
      }
      for (const hb of boss.heroBolts) {
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(Math.max(0.32, hb.radius), 10, 8),
          new THREE.MeshBasicMaterial({ color: parseColorSafe(hb.color, 0x38bdf8) })
        );
        orb.position.set(hb.x, hb.y, 0.3);
        this.vfxGroup.add(orb);
      }
    }
  }

  public render(params: ThreeRenderParams): void {
    if (this.disposed) return;
    const {
      time,
      mapId,
      vehicleId,
      selectedCharacter,
      physics,
      pickups,
      props,
      obstacles,
      projectiles,
      boostPads,
      springPads,
      laserVfx,
      shockwaveVfx,
      lightningBolts,
      particles,
      isTitle,
      crash,
      boarding,
      boss,
      rival,
      zombieState,
      motionEffects,
      cartoonMode = false,
    } = params;

    const map = MAPS[mapId];
    if (this.lastMapId !== mapId) {
      this.applyMapAtmosphere(map);
      this.lastMapId = mapId;
    }

    this.ensureActors(vehicleId, selectedCharacter);
    this.setCartoonMode(cartoonMode);
    this.skyUniforms.uTime.value = time;

    // Position sky/sun/stars/clouds relative to player camera so horizon is infinite
    const focusX = physics.x;
    const focusY = physics.y;
    this.skyMesh.position.set(focusX, focusY, 0);
    const sunWorldX = focusX + (map.sunPos.x - 0.5) * 145;
    const sunWorldY = focusY + 20 + (0.6 - map.sunPos.y) * 58;
    this.sunMesh.position.set(sunWorldX, sunWorldY, -145);
    this.sunHalo.position.copy(this.sunMesh.position);
    this.starPoints.position.set(focusX, focusY, 0);
    this.cloudGroup.position.set(focusX * 0.72 + ((time * (cartoonMode ? 1.8 : 1.1)) % 60), cartoonMode ? Math.sin(time * 1.4) * 0.7 : 0, 0);
    this.ridgeFar.position.x = focusX * 0.9;
    this.ridgeMid.position.x = focusX * 0.72;

    if (this.creepyStalkersGroup.visible) {
      this.creepyStalkersGroup.position.x = focusX * 0.78;
      for (const s of this.stalkerLegs) {
        s.root.position.x = s.baseX + Math.sin(time * 0.35 + s.phase) * 9;
        s.root.position.y = -6 + Math.abs(Math.sin(time * s.speed + s.phase)) * 1.4;
      }
    }

    // Update extruded 3D terrain ribbon + living grass tufts around camera
    this.updateTerrainMesh(mapId, focusX);
    this.updateGrassTufts(mapId, focusX);

    // Position player vehicle rig
    const vRig = this.vehicleRig!;
    const hRig = this.heroRig!;
    const isOnFoot = boss?.phase === 'phase2_onfoot' || boss?.phase === 'finisher_cine';
    const isRepairing = boss?.phase === 'car_repair_cine';

    vRig.group.visible = !isOnFoot;
    vRig.shadowMesh.visible = !isOnFoot;
    vRig.group.position.set(physics.x, physics.y, 0);
    vRig.group.rotation.z = physics.angle;
    if (cartoonMode) {
      const speedNorm = Math.min(1, Math.abs(physics.vx) / 22);
      const sq = Math.sin(time * (7.5 + speedNorm * 10)) * (0.018 + speedNorm * 0.025);
      vRig.group.scale.set(1 + sq, 1 - sq * 0.85, 1 + sq * 0.45);
    } else {
      vRig.group.scale.setScalar(1);
    }

    // Exact world-to-chassis transform so wheels ALWAYS sit locked on the terrain contact!
    const cosNeg = Math.cos(-physics.angle);
    const sinNeg = Math.sin(-physics.angle);
    const toLocal = (wx: number, wy: number) => {
      const dx = wx - physics.x;
      const dy = wy - physics.y;
      return {
        x: dx * cosNeg - dy * sinNeg,
        y: dx * sinNeg + dy * cosNeg,
      };
    };
    const rLocal = toLocal(physics.rear.worldX, physics.rear.worldY);
    const fLocal = toLocal(physics.front.worldX, physics.front.worldY);
    const isCrashing = Boolean(crash?.active);
    vRig.rearWheel.visible = !(isCrashing && crash.tyres[0]?.detached);
    vRig.frontWheel.visible = !(isCrashing && crash.tyres[1]?.detached);
    vRig.rearWheel.position.set(rLocal.x, rLocal.y, 0);
    vRig.frontWheel.position.set(fLocal.x, fLocal.y, 0);
    vRig.rearWheel.rotation.z = -physics.rear.angle;
    vRig.frontWheel.rotation.z = -physics.front.angle;

    // Stretch & angle coilover suspension shocks from chassis mount (y=0.08) to each wheel axle!
    const aimShock = (shock: THREE.Group, mountX: number, wx: number, wy: number) => {
      if (shock.children.length === 0) return;
      const dx = wx - mountX;
      const dy = wy - 0.08;
      const len = Math.max(0.28, Math.hypot(dx, dy));
      shock.position.set(mountX, 0.08, 0);
      shock.rotation.z = Math.atan2(dx, -dy);
      shock.scale.set(1, len, 1);
    };
    aimShock(vRig.rearShock, vRig.rearWheelRestX, rLocal.x, rLocal.y);
    aimShock(vRig.frontShock, vRig.frontWheelRestX, fLocal.x, fLocal.y);

    vRig.shieldDome.visible = !isCrashing && physics.shieldTimer > 0;
    vRig.magnetRing.visible = !isCrashing && physics.magnetTimer > 0;
    if (vRig.magnetRing.visible) vRig.magnetRing.rotation.z = time * 3;
    for (const th of vRig.thrusters) {
      th.visible = !isCrashing && (physics.nitroActive || physics.boostPadTimer > 0 || VEHICLES[vehicleId].category === 'spaceship');
      if (th.visible) {
        th.scale.set(1, 0.8 + Math.sin(time * 32) * 0.32, 1);
      }
    }
    for (const fr of vRig.flameRings) {
      fr.rotation.z = time * 8;
    }

    // World-space contact shadow ALWAYS flush on ground underneath car, aligned with terrain slope!
    const groundAtCar = getTerrainHeight(mapId, physics.x);
    const groundAhead = getTerrainHeight(mapId, physics.x + 1.2);
    const groundBehind = getTerrainHeight(mapId, physics.x - 1.2);
    const slopeAng = Math.atan2(groundAhead - groundBehind, 2.4);
    const clearance = Math.max(0, physics.y - vRig.rideHeight - vRig.wheelRadius - groundAtCar);
    vRig.shadowMesh.position.set(physics.x, groundAtCar + 0.06, 0);
    vRig.shadowMesh.rotation.set(-Math.PI / 2, slopeAng * 0.85, 0);
    const shScale = Math.max(0.6, 1.0 - clearance * 0.06);
    vRig.shadowMesh.scale.set(shScale, shScale, 1);
    (vRig.shadowMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0.18, 0.62 - clearance * 0.08);

    // Hero positioning: Title idle outside car -> Boarding jump/run/glide -> Seated inside cockpit -> On-foot boss combat!
    const vehicleDef = VEHICLES[vehicleId];
    if (isTitle) {
      const standX = getStandingHeroWorldX(physics.x, vehicleDef.chassisWidth);
      const standY = getTerrainHeight(mapId, standX);
      hRig.group.visible = true;
      hRig.group.position.set(standX, standY, 0.52);
      hRig.group.rotation.set(0, 0.42, 0);
      const breath = Math.sin(time * 2.8) * 0.03;
      hRig.torso.position.y = 0.78 + breath;
      hRig.leftArm.rotation.z = 0.14 + Math.sin(time * 2.2) * 0.08;
      hRig.rightArm.rotation.z = -0.14 - Math.sin(time * 2.2) * 0.08;
      hRig.leftLeg.rotation.z = 0;
      hRig.rightLeg.rotation.z = 0;
    } else if (boarding?.active) {
      const cos = Math.cos(physics.angle);
      const sin = Math.sin(physics.angle);
      const seatX = physics.x + vRig.seatOffset.x * cos - vRig.seatOffset.y * sin;
      const seatY = physics.y + vRig.seatOffset.x * sin + vRig.seatOffset.y * cos;
      const pose = computeBoardingPose(
        boarding.elapsed / Math.max(0.05, boarding.duration),
        boarding.startX,
        boarding.startY,
        seatX,
        seatY,
        boarding.style
      );
      hRig.group.visible = pose.alpha > 0.05;
      hRig.group.position.set(pose.x, pose.y - 0.62, 0.28);
      hRig.group.rotation.set(0, 0, pose.angle);
      const runSwing = Math.sin(time * 18) * 0.5;
      hRig.leftLeg.rotation.z = runSwing;
      hRig.rightLeg.rotation.z = -runSwing;
      hRig.leftArm.rotation.z = -runSwing * 0.8;
      hRig.rightArm.rotation.z = runSwing * 0.8;
    } else if (isOnFoot && boss) {
      hRig.group.visible = true;
      hRig.group.position.set(boss.onFoot.x, boss.onFoot.y - 0.7, 0.22);
      hRig.group.rotation.set(0, boss.onFoot.facing >= 0 ? 0 : Math.PI, 0);
      const swing = Math.abs(boss.onFoot.vx) > 0.5 ? Math.sin(time * 16) * 0.5 : 0;
      hRig.leftLeg.rotation.z = swing;
      hRig.rightLeg.rotation.z = -swing;
      hRig.leftArm.rotation.z = 0.25 - swing * 0.6;
      hRig.rightArm.rotation.z = 0.25 + swing * 0.6;
    } else if (isCrashing) {
      hRig.group.visible = true;
      hRig.group.position.set(crash.driver.x, crash.driver.y - 0.52, 0.45);
      hRig.group.rotation.set(0, 0, crash.driver.bodyAngle);
      hRig.torso.position.y = 0.78;
      const flail = crash.driver.grounded ? 0.35 : Math.sin(time * 18) * 0.9;
      hRig.leftLeg.rotation.z = 0.4 + flail * 0.5;
      hRig.rightLeg.rotation.z = -0.35 - flail * 0.5;
      hRig.leftArm.rotation.z = 1.1 + flail * 0.6;
      hRig.rightArm.rotation.z = -0.9 - flail * 0.6;
    } else if (isRepairing && boss) {
      hRig.group.visible = true;
      hRig.group.position.set(physics.x - 2.4, groundAtCar, 0.55);
      hRig.group.rotation.set(0, 0, 0);
      hRig.leftArm.rotation.z = 1.45;
      hRig.rightArm.rotation.z = 1.45;
    } else {
      // Seated cleanly INSIDE the open roll-cage cockpit/saddle leaning with chassis pitch!
      const cos = Math.cos(physics.angle);
      const sin = Math.sin(physics.angle);
      const sx = physics.x + vRig.seatOffset.x * cos - vRig.seatOffset.y * sin;
      const sy = physics.y + vRig.seatOffset.x * sin + vRig.seatOffset.y * cos;
      hRig.group.visible = true;
      hRig.group.position.set(sx, sy - 0.72, 0);
      hRig.group.rotation.set(0, 0, physics.angle * 0.98);
      hRig.torso.position.y = 0.78;
      // Rotate legs & arms FORWARD (+Z) toward pedals & steering wheel!
      hRig.leftLeg.rotation.z = 1.25;
      hRig.rightLeg.rotation.z = 1.25;
      hRig.leftArm.rotation.z = 0.98;
      hRig.rightArm.rotation.z = 0.98;
    }

    if (hRig.cape) {
      hRig.cape.rotation.z = -0.22 - Math.min(0.65, Math.abs(physics.vx) * 0.028) + Math.sin(time * 9) * 0.14;
    }
    if (hRig.auraRing) {
      hRig.auraRing.rotation.z = time * 1.4;
    }
    if (hRig.flameCrown) {
      hRig.flameCrown.rotation.y = time * 5.2;
      hRig.flameCrown.scale.y = 0.9 + Math.sin(time * 18) * 0.22;
    }

    // Dynamic action PointLight (nitro / muzzle flash / boss energy)
    if (physics.nitroActive || physics.boostPadTimer > 0) {
      this.actionLight.color.setHex(0x38bdf8);
      this.actionLight.intensity = 6;
      this.actionLight.position.set(physics.x - 1.8, physics.y + 0.8, 1.5);
    } else if (physics.hurtFlash > 0.2 || (zombieState?.characterHitFlash ?? 0) > 0.2) {
      this.actionLight.color.setHex(0xef4444);
      this.actionLight.intensity = 9;
      this.actionLight.position.set(physics.x, physics.y + 1.5, 2.2);
    } else {
      this.actionLight.intensity = 0;
    }

    // Sync world props, enemies, pickups, pads, zombies, bosses, rival, VFX
    this.syncProps(props, map, focusX);
    this.syncObstacles(obstacles, mapId, focusX, time);
    this.syncPickups(pickups, focusX, time);
    this.syncPads(boostPads, springPads, focusX, time);
    this.syncZombies(zombieState, time);
    this.syncBoss(boss, time);
    this.syncRival(rival, mapId, time);
    this.syncProjectilesAndVfx(projectiles, laserVfx, shockwaveVfx, lightningBolts, boss);

    // Update instanced particles
    const count = Math.min(PARTICLE_POOL_SIZE, particles.length);
    this.particleMesh.count = count;
    for (let i = 0; i < count; i++) {
      const p = particles[i];
      _tmpPos.set(p.x, p.y, 0.25 + (i % 3) * 0.12);
      const s = Math.max(0.15, p.size * 2.2);
      _tmpScale.set(s, s, s);
      _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
      this.particleMesh.setMatrixAt(i, _tmpMat4);
      _tmpColor.copy(parseColorSafe(p.color, 0xfbbf24));
      this.particleMesh.setColorAt(i, _tmpColor);
    }
    if (count > 0) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    // Animate 3D weather around camera
    if (this.weatherPoints.visible) {
      this.weatherPoints.position.set(focusX, focusY, 0);
      const wp = this.weatherPoints.geometry.attributes.position as THREE.BufferAttribute;
      const vyMult = map.weather === 'rain' || map.weather === 'neon_rain' ? 18 : map.weather === 'embers' ? -4.5 : map.weather === 'spores' ? -1.4 : 3.2;
      for (let i = 0; i < WEATHER_COUNT; i++) {
        let y = this.weatherPositions[i * 3 + 1] - vyMult * 0.016 * this.weatherSpeeds[i];
        let x = this.weatherPositions[i * 3] - (map.weather === 'dust' ? 0.18 : 0.03);
        if (y < -6) y = 24;
        if (y > 25) y = -5;
        if (x < -30) x = 30;
        this.weatherPositions[i * 3] = x;
        this.weatherPositions[i * 3 + 1] = y;
      }
      wp.needsUpdate = true;
    }

    // Cinematic smooth 3D camera choreography
    let targetCamX = physics.x + 3.2;
    let targetCamY = physics.y + 3.2;
    let targetCamZ = 20.5 + Math.min(7.5, Math.abs(physics.vx) * 0.25);
    let targetLookX = physics.x + 2.4;
    let targetLookY = physics.y + 1.0;

    if (isTitle) {
      targetCamX = physics.x - 1.4 + Math.sin(time * 0.32) * 1.1;
      targetCamY = physics.y + 2.0;
      targetCamZ = 10.6;
      targetLookX = physics.x - 0.9;
      targetLookY = physics.y + 0.25;
    } else if (boss && (boss.phase === 'phase1_car' || boss.phase === 'phase2_onfoot' || boss.phase === 'approaching')) {
      targetCamX = (physics.x + boss.x) * 0.5;
      targetCamY = Math.max(physics.y, boss.y * 0.55) + 4.0;
      targetCamZ = 25.5;
      targetLookX = targetCamX;
      targetLookY = physics.y + 2.2;
    } else if (boss?.phase === 'finisher_cine') {
      targetCamX = physics.x + 2.0;
      targetCamY = physics.y + 1.8;
      targetCamZ = 14.5;
      targetLookX = boss.x;
      targetLookY = boss.y + 1.5;
    } else if (isRepairing) {
      targetCamX = physics.x - 1.5 + Math.sin(time * 1.6) * 2.5;
      targetCamY = physics.y + 2.4;
      targetCamZ = 13.0;
      targetLookX = physics.x;
      targetLookY = physics.y + 0.6;
    }

    if (motionEffects && physics.shakeTrauma > 0.01) {
      const sh = physics.shakeTrauma * physics.shakeTrauma * 0.65;
      targetCamX += (Math.random() - 0.5) * sh;
      targetCamY += (Math.random() - 0.5) * sh;
    }

    if (!this.camInit) {
      this.camCurX = targetCamX;
      this.camCurY = targetCamY;
      this.camCurZ = targetCamZ;
      this.lookCurX = targetLookX;
      this.lookCurY = targetLookY;
      this.camInit = true;
    } else {
      const k = 1 - Math.exp(-5.2 * 0.016);
      this.camCurX += (targetCamX - this.camCurX) * k;
      this.camCurY += (targetCamY - this.camCurY) * k;
      this.camCurZ += (targetCamZ - this.camCurZ) * k;
      this.lookCurX += (targetLookX - this.lookCurX) * k;
      this.lookCurY += (targetLookY - this.lookCurY) * k;
    }

    this.camera.position.set(this.camCurX, this.camCurY, this.camCurZ);
    this.camera.lookAt(this.lookCurX, this.lookCurY, 0);

    // Move key directional light along with player so shadow frustum stays razor sharp
    this.keyLight.position.set(this.camCurX + 18, this.camCurY + 28, 18);
    this.keyLight.target.position.set(this.camCurX, physics.y, 0);

    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    restoreOriginalMaterialsBeforeDispose(this.scene);
    this.toonCache.dispose();
    this.textures.dispose();
    this.envMap.dispose();
    disposeObjectTree(this.scene);
    this.renderer.dispose();
  }
}

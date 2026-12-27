import * as THREE from 'three';
import type { VillainDef } from '../bosses';
import type { CharacterDef } from '../characters';
import type { MapDef, Obstacle, ScenicProp, VehicleDef } from '../types';
import type { ZombieArchetype } from '../zombies';
import { parseColorSafe } from './glUtils';
import type { ProceduralTexturePack } from './textures3D';

export interface VehicleRig3D {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  rearWheel: THREE.Group;
  frontWheel: THREE.Group;
  rearShock: THREE.Group;
  frontShock: THREE.Group;
  thrusters: THREE.Mesh[];
  headlightGlows: THREE.Mesh[];
  shieldDome: THREE.Mesh;
  magnetRing: THREE.Mesh;
  flameRings: THREE.Mesh[];
  turret?: THREE.Group;
  wheelRadius: number;
  rideHeight: number;
  rearWheelRestX: number;
  frontWheelRestX: number;
  wheelRestY: number;
  seatOffset: THREE.Vector3;
  shadowMesh: THREE.Mesh;
  wheelSideZ: number;
}

export interface HeroRig3D {
  group: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  cape?: THREE.Mesh;
  auraRing?: THREE.Mesh;
  flameCrown?: THREE.Group;
  weaponGlows: THREE.Mesh[];
}

export interface ZombieRig3D {
  group: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  telegraphRing: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  hpBarGroup: THREE.Group;
  shadowMesh: THREE.Mesh;
  eyeMats: THREE.MeshStandardMaterial[];
}

export interface BossRig3D {
  group: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  coreMesh: THREE.Mesh;
  crownGroup: THREE.Group;
  auraRing: THREE.Mesh;
  eyeMats: THREE.MeshStandardMaterial[];
  bodyMats: THREE.MeshStandardMaterial[];
}

function makeTubeBar(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  mat: THREE.Material,
  segs = 8
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = Math.max(0.01, dir.length());
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, segs), mat);
  mesh.position.addVectors(a, b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  return mesh;
}

function makeTire(
  radius: number,
  width: number,
  rimColor: THREE.Color,
  textures: ProceduralTexturePack,
  isFiery: boolean
): THREE.Group {
  const wheel = new THREE.Group();

  // Grooved rubber tire carcass
  const tireMat = new THREE.MeshStandardMaterial({
    color: isFiery ? 0x1a0b06 : 0x1b1f26,
    map: textures.tireTread,
    bumpMap: textures.tireTread,
    bumpScale: 0.05,
    roughness: isFiery ? 0.6 : 0.88,
    metalness: 0.06,
    emissive: isFiery ? new THREE.Color(0xff4500) : new THREE.Color(0x000000),
    emissiveIntensity: isFiery ? 0.9 : 0,
  });
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 28, 1);
  tireGeo.rotateX(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  wheel.add(tire);

  // Bulged knobby tread shoulder rings for strong off-road silhouette
  const wallGeo = new THREE.TorusGeometry(radius * 0.82, radius * 0.16, 10, 26);
  const wallMat = new THREE.MeshStandardMaterial({
    color: isFiery ? 0x260c05 : 0x15181e,
    roughness: 0.86,
    metalness: 0.08,
    emissive: isFiery ? new THREE.Color(0xff6b00) : new THREE.Color(0x000000),
    emissiveIntensity: isFiery ? 0.65 : 0,
  });
  for (const s of [-1, 1]) {
    const wall = new THREE.Mesh(wallGeo, wallMat);
    wall.position.z = s * (width * 0.36);
    wheel.add(wall);
  }

  // Deep-dish metallic rim barrel (protrudes cleanly to outer tire face!)
  const barrelMat = new THREE.MeshPhysicalMaterial({
    color: isFiery ? 0xff7b00 : 0x1e293b,
    metalness: 0.9,
    roughness: 0.25,
    clearcoat: 0.55,
  });
  const barrelGeo = new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width * 1.02, 22);
  barrelGeo.rotateX(Math.PI / 2);
  wheel.add(new THREE.Mesh(barrelGeo, barrelMat));

  // Inner lip accent ring on both outer faces
  const lipRingGeo = new THREE.TorusGeometry(radius * 0.57, radius * 0.055, 8, 24);
  const lipMat = new THREE.MeshPhysicalMaterial({
    color: isFiery ? 0xff9900 : rimColor,
    metalness: 0.92,
    roughness: 0.16,
    clearcoat: 0.85,
    emissive: isFiery ? new THREE.Color(0xff3300) : new THREE.Color(0x000000),
    emissiveIntensity: isFiery ? 1.2 : 0,
  });
  for (const s of [-1, 1]) {
    const lip = new THREE.Mesh(lipRingGeo, lipMat);
    lip.position.z = s * (width * 0.5);
    wheel.add(lip);
  }

  // Drilled steel brake disc rotor recessed inside spokes on both faces
  const rotorGeo = new THREE.CylinderGeometry(radius * 0.44, radius * 0.44, width * 1.04, 18);
  rotorGeo.rotateX(Math.PI / 2);
  const rotor = new THREE.Mesh(
    rotorGeo,
    new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.92, roughness: 0.3 })
  );
  wheel.add(rotor);

  // Sculpted 5-spoke alloy star clearly protruding to outer sidewall!
  const spokeMat = new THREE.MeshPhysicalMaterial({
    color: isFiery ? 0xfde047 : 0xf1f5f9,
    metalness: 0.94,
    roughness: 0.16,
    clearcoat: 0.65,
    emissive: isFiery ? new THREE.Color(0xff5500) : new THREE.Color(0x000000),
    emissiveIntensity: isFiery ? 1.4 : 0,
  });
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 0.5, radius * 0.13, width * 1.09),
      spokeMat
    );
    spoke.position.set(Math.cos(a) * radius * 0.28, Math.sin(a) * radius * 0.28, 0);
    spoke.rotation.z = a;
    wheel.add(spoke);
  }

  // Center locking lug cap
  const capGeo = new THREE.CylinderGeometry(radius * 0.17, radius * 0.22, width * 1.15, 12);
  capGeo.rotateX(Math.PI / 2);
  const cap = new THREE.Mesh(
    capGeo,
    new THREE.MeshStandardMaterial({ color: rimColor, metalness: 0.88, roughness: 0.2 })
  );
  wheel.add(cap);

  return wheel;
}

function makeCoilShock(springColor: THREE.Color): THREE.Group {
  const g = new THREE.Group();
  const piston = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 1, 8),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.18 })
  );
  piston.position.y = -0.5;
  g.add(piston);

  const springMat = new THREE.MeshStandardMaterial({
    color: springColor,
    metalness: 0.55,
    roughness: 0.3,
  });
  for (let i = 0; i < 5; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.022, 6, 12), springMat);
    ring.rotation.x = Math.PI / 2 + 0.12;
    ring.position.y = -0.18 - i * 0.12;
    g.add(ring);
  }
  return g;
}

function extrudeProfile(
  pts: Array<[number, number]>,
  depth: number,
  bevel = 0.08
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

export function buildVehicle3D(
  def: VehicleDef,
  textures: ProceduralTexturePack
): VehicleRig3D {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const primary = parseColorSafe(def.bodyColor, 0xe11d48);
  const accent = parseColorSafe(def.accentColor, 0xfbbf24);
  const secondary = parseColorSafe(def.secondaryColor, 0x1e293b);
  const glow = parseColorSafe(def.glowColor ?? def.accentColor, 0x38bdf8);

  const isHellcycle = def.id === 'hellcycle';
  const isBike = def.silhouette === 'bike' || def.category === 'bike';
  const isSpaceship = def.silhouette === 'spaceship' || def.silhouette === 'jet' || def.category === 'spaceship';
  const isTank = def.silhouette === 'tank';
  const isMonster = def.silhouette === 'monster';
  const isF1 = def.silhouette === 'f1';
  const isTruck = def.silhouette === 'truck' || def.silhouette === 'cyber_truck' || def.silhouette === 'crawler';
  const isCoupe = def.silhouette === 'drift_ev' || def.silhouette === 'rover';

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: primary,
    metalness: isSpaceship || isTank ? 0.72 : 0.42,
    roughness: isTank ? 0.42 : 0.2,
    clearcoat: isTank ? 0.15 : 0.96,
    clearcoatRoughness: 0.08,
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: accent,
    metalness: 0.72,
    roughness: 0.24,
    clearcoat: 0.7,
    emissive: isHellcycle ? new THREE.Color(0xff4500) : new THREE.Color(0x000000),
    emissiveIntensity: isHellcycle ? 0.85 : 0,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: secondary,
    map: textures.carbonFiber,
    metalness: 0.78,
    roughness: 0.36,
  });
  const cageMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.88,
    roughness: 0.28,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.96,
    roughness: 0.14,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x181c24,
    roughness: 0.82,
    metalness: 0.06,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e40af,
    metalness: 0.18,
    roughness: 0.06,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.48,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfffbe6,
    emissive: isHellcycle ? new THREE.Color(0xff5500) : new THREE.Color(0xfff3b0),
    emissiveIntensity: 2.6,
    roughness: 0.08,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xff2244,
    emissive: new THREE.Color(0xff1133),
    emissiveIntensity: 2.1,
    roughness: 0.12,
  });

  const L = Math.max(2.6, def.chassisWidth);
  const H = Math.max(0.65, def.chassisHeight);
  const D = isBike ? 0.62 : isSpaceship ? 1.85 : isMonster ? 1.56 : 1.38;
  const wheelSideZ = isBike ? 0 : D * 0.58;

  const thrusters: THREE.Mesh[] = [];
  const headlightGlows: THREE.Mesh[] = [];
  const flameRings: THREE.Mesh[] = [];
  let turret: THREE.Group | undefined;

  // Common resting wheel position matching physics restLen
  const wheelRestY = -(def.rideHeight + def.maxExtension * 0.15);

  if (isSpaceship) {
    // Sleek sculpted bevel fuselage
    const hullGeo = extrudeProfile(
      [
        [-L * 0.46, -0.2],
        [-L * 0.36, 0.38],
        [L * 0.08, 0.46],
        [L * 0.54, 0.06],
        [L * 0.52, -0.14],
        [-L * 0.42, -0.26],
      ],
      D * 0.6,
      0.09
    );
    const hull = new THREE.Mesh(hullGeo, paintMat);
    hull.castShadow = true;
    bodyGroup.add(hull);

    // Swept delta wings
    const wingShape = new THREE.Shape();
    wingShape.moveTo(-L * 0.42, 0);
    wingShape.lineTo(L * 0.28, 0);
    wingShape.lineTo(-L * 0.38, D * 0.96);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
    wingGeo.rotateX(Math.PI / 2);
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(wingGeo, darkMetalMat);
      wing.position.set(0, -0.02, s * D * 0.26);
      wing.scale.z = s;
      wing.castShadow = true;
      bodyGroup.add(wing);
    }

    // Reflective cockpit canopy dome
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(H * 0.52, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
      glassMat
    );
    canopy.scale.set(1.65, 0.8, 0.88);
    canopy.position.set(0.22, 0.28, 0);
    bodyGroup.add(canopy);

    // Tail stabilizer fin
    const finGeo = extrudeProfile([[0, 0], [-0.85, 0], [-0.62, 0.95], [-0.32, 0.95]], 0.07, 0.02);
    const fin = new THREE.Mesh(finGeo, accentMat);
    fin.position.set(-L * 0.22, 0.28, 0);
    bodyGroup.add(fin);

    // Twin engine pods & plasma thruster cones
    for (const s of [-0.36, 0.36]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, L * 0.44, 14).rotateZ(Math.PI / 2), darkMetalMat);
      pod.position.set(-L * 0.38, 0.0, s * D);
      bodyGroup.add(pod);
      const glowCone = new THREE.Mesh(
        new THREE.ConeGeometry(0.19, 1.05, 14).rotateZ(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.88 })
      );
      glowCone.position.set(-L * 0.86, 0.0, s * D);
      bodyGroup.add(glowCone);
      thrusters.push(glowCone);
    }
  } else if (isBike) {
    // Curved tubular cradle frame
    const pRear = new THREE.Vector3(def.rearWheelOffset, -0.1, 0);
    const pMidLow = new THREE.Vector3(-0.15, -0.22, 0);
    const pNeck = new THREE.Vector3(0.75, 0.56, 0);
    const pSeatRear = new THREE.Vector3(-0.62, 0.26, 0);
    bodyGroup.add(makeTubeBar(pRear, pMidLow, 0.06, darkMetalMat));
    bodyGroup.add(makeTubeBar(pMidLow, pNeck, 0.065, darkMetalMat));
    bodyGroup.add(makeTubeBar(pRear, pSeatRear, 0.055, darkMetalMat));
    bodyGroup.add(makeTubeBar(pSeatRear, pNeck, 0.055, darkMetalMat));

    // Engine V-twin block
    const eng = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.48, 0.36), chromeMat);
    eng.position.set(0.05, 0.02, 0);
    eng.castShadow = true;
    bodyGroup.add(eng);

    // Sculpted teardrop fuel tank
    const tank = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), paintMat);
    tank.scale.set(1.58, 0.78, 0.68);
    tank.position.set(0.28, 0.42, 0);
    tank.castShadow = true;
    bodyGroup.add(tank);

    // Saddle seat
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.34), seatMat);
    saddle.position.set(-0.34, 0.28, 0);
    bodyGroup.add(saddle);

    // Angled chrome front forks reaching down to front wheel axle
    for (const s of [-0.17, 0.17]) {
      bodyGroup.add(
        makeTubeBar(
          new THREE.Vector3(0.75, 0.58, s),
          new THREE.Vector3(def.frontWheelOffset, wheelRestY * 0.6, s),
          0.048,
          isHellcycle ? accentMat : chromeMat
        )
      );
    }

    // Handlebars + grips
    bodyGroup.add(makeTubeBar(new THREE.Vector3(0.58, 0.82, -0.44), new THREE.Vector3(0.58, 0.82, 0.44), 0.032, chromeMat));
    for (const s of [-0.4, 0.4]) {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.18, 8).rotateX(Math.PI / 2), seatMat);
      grip.position.set(0.58, 0.82, s);
      bodyGroup.add(grip);
    }

    // Swept dual chrome exhaust pipes
    for (const s of [-0.22, 0.22]) {
      bodyGroup.add(
        makeTubeBar(
          new THREE.Vector3(0.22, -0.1, s),
          new THREE.Vector3(-1.05, 0.08, s),
          0.058,
          isHellcycle ? accentMat : chromeMat
        )
      );
    }

    // Rear fender
    const fender = new THREE.Mesh(
      new THREE.TorusGeometry(def.wheelRadius * 1.12, 0.07, 8, 16, Math.PI * 0.72),
      paintMat
    );
    fender.position.set(def.rearWheelOffset, wheelRestY * 0.6, 0);
    fender.rotation.z = Math.PI * 0.35;
    bodyGroup.add(fender);

    if (isHellcycle) {
      const skull = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.3, 1),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.35, emissive: new THREE.Color(0xff4500), emissiveIntensity: 0.8 })
      );
      skull.position.set(0.95, 0.56, 0);
      bodyGroup.add(skull);
      for (const s of [-0.11, 0.11]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffe600 }));
        eye.position.set(1.2, 0.6, s);
        bodyGroup.add(eye);
      }
      for (const wx of [def.rearWheelOffset, def.frontWheelOffset]) {
        const fRing = new THREE.Mesh(
          new THREE.TorusGeometry(def.wheelRadius * 1.16, 0.095, 8, 24),
          new THREE.MeshBasicMaterial({ color: 0xff5500, transparent: true, opacity: 0.88 })
        );
        fRing.position.set(wx, wheelRestY, 0);
        group.add(fRing);
        flameRings.push(fRing);
      }
    }
  } else if (isTank) {
    // Sloped armored hull
    const hullGeo = extrudeProfile(
      [
        [-L * 0.5, -0.18],
        [-L * 0.44, 0.36],
        [L * 0.38, 0.36],
        [L * 0.52, -0.02],
        [L * 0.42, -0.24],
        [-L * 0.46, -0.24],
      ],
      D * 0.92,
      0.06
    );
    const hull = new THREE.Mesh(hullGeo, paintMat);
    hull.castShadow = true;
    bodyGroup.add(hull);

    // Side armored track skirts
    for (const s of [-1, 1]) {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.36, 0.18), darkMetalMat);
      skirt.position.set(0, -0.14, s * (D * 0.54));
      bodyGroup.add(skirt);
    }

    // Rotating turret + long barrel + muzzle brake
    turret = new THREE.Group();
    turret.position.set(-0.08, 0.54, 0);
    const tGeo = extrudeProfile(
      [[-0.95, -0.16], [-0.72, 0.44], [0.64, 0.42], [0.92, -0.08], [0.76, -0.18]],
      D * 0.62,
      0.07
    );
    turret.add(new THREE.Mesh(tGeo, darkMetalMat));
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, L * 0.78, 12).rotateZ(Math.PI / 2), paintMat);
    barrel.position.set(L * 0.5, 0.1, 0);
    turret.add(barrel);
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.28), accentMat);
    muzzle.position.set(L * 0.9, 0.1, 0);
    turret.add(muzzle);
    bodyGroup.add(turret);
  } else if (isF1) {
    // Low tapered F1 monocoque
    const bodyGeo = extrudeProfile(
      [
        [-L * 0.48, -0.12],
        [-L * 0.32, 0.56],
        [-0.08, 0.56],
        [0.32, 0.24],
        [L * 0.54, -0.06],
        [L * 0.48, -0.2],
        [-L * 0.46, -0.2],
      ],
      D * 0.48,
      0.06
    );
    const body = new THREE.Mesh(bodyGeo, paintMat);
    body.castShadow = true;
    bodyGroup.add(body);
    // Sidepods
    for (const s of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(L * 0.46, 0.28, 0.28), darkMetalMat);
      pod.position.set(-0.22, 0.04, s * 0.48);
      bodyGroup.add(pod);
    }
    // Halo safety hoop
    bodyGroup.add(makeTubeBar(new THREE.Vector3(-0.28, 0.52, -0.22), new THREE.Vector3(0.32, 0.44, 0), 0.036, cageMat));
    bodyGroup.add(makeTubeBar(new THREE.Vector3(-0.28, 0.52, 0.22), new THREE.Vector3(0.32, 0.44, 0), 0.036, cageMat));
    // Front & rear aero wings
    const fWing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, D * 1.28), accentMat);
    fWing.position.set(L * 0.52, -0.14, 0);
    bodyGroup.add(fWing);
    const rWing = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, D * 1.18), accentMat);
    rWing.position.set(-L * 0.48, 0.78, 0);
    bodyGroup.add(rWing);
  } else if (isTruck || isMonster) {
    // Sculpted pickup / monster / cyber-truck beveled profile
    const pGeo = extrudeProfile(
      [
        [-L * 0.48, -0.16],
        [-L * 0.48, 0.38],
        [-0.35, 0.42],
        [-0.28, 0.94],
        [0.42, 0.94],
        [0.68, 0.44],
        [L * 0.48, 0.36],
        [L * 0.5, -0.16],
      ],
      D * 0.86,
      0.08
    );
    const hull = new THREE.Mesh(pGeo, paintMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    bodyGroup.add(hull);

    // Side window glass panels (driver visible behind!)
    const wind = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, D * 0.82), glassMat);
    wind.position.set(0.55, 0.68, 0);
    wind.rotation.z = 0.48;
    bodyGroup.add(wind);

    // Roll-bar & LED roof light rack
    for (const s of [-0.36, 0.36]) {
      bodyGroup.add(makeTubeBar(new THREE.Vector3(-0.32, 0.4, s * D), new THREE.Vector3(-0.55, 0.96, s * D * 0.88), 0.048, cageMat));
    }
    bodyGroup.add(makeTubeBar(new THREE.Vector3(-0.55, 0.96, -D * 0.32), new THREE.Vector3(-0.55, 0.96, D * 0.32), 0.052, chromeMat));
    for (let i = -1; i <= 1; i++) {
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 10).rotateZ(Math.PI / 2), headlightMat);
      lamp.position.set(-0.5, 1.04, i * 0.28);
      bodyGroup.add(lamp);
    }

    // Thick flared wheel-arch fenders
    for (const wx of [def.rearWheelOffset, def.frontWheelOffset]) {
      for (const s of [-1, 1]) {
        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(def.wheelRadius * 1.12, 0.09, 8, 16, Math.PI),
          darkMetalMat
        );
        arch.position.set(wx, -0.1, s * (D * 0.47));
        bodyGroup.add(arch);
      }
    }
    // Front bullbar
    bodyGroup.add(makeTubeBar(new THREE.Vector3(L * 0.56, -0.02, -D * 0.36), new THREE.Vector3(L * 0.56, 0.32, -D * 0.36), 0.048, chromeMat));
    bodyGroup.add(makeTubeBar(new THREE.Vector3(L * 0.56, -0.02, D * 0.36), new THREE.Vector3(L * 0.56, 0.32, D * 0.36), 0.048, chromeMat));
    bodyGroup.add(makeTubeBar(new THREE.Vector3(L * 0.56, 0.32, -D * 0.36), new THREE.Vector3(L * 0.56, 0.32, D * 0.36), 0.048, chromeMat));
  } else if (isCoupe) {
    // Low sleek sports coupe / muscle car
    const cGeo = extrudeProfile(
      [
        [-L * 0.48, -0.16],
        [-L * 0.45, 0.36],
        [-0.3, 0.78],
        [0.32, 0.78],
        [0.72, 0.34],
        [L * 0.5, 0.22],
        [L * 0.52, -0.16],
      ],
      D * 0.86,
      0.09
    );
    const hull = new THREE.Mesh(cGeo, paintMat);
    hull.castShadow = true;
    bodyGroup.add(hull);

    // Tinted windshield
    const wind = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, D * 0.84), glassMat);
    wind.position.set(0.52, 0.56, 0);
    wind.rotation.z = 0.72;
    bodyGroup.add(wind);

    // Rear GT wing
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, D * 1.06), accentMat);
    wing.position.set(-L * 0.44, 0.82, 0);
    wing.rotation.z = -0.12;
    bodyGroup.add(wing);
    for (const s of [-0.32, 0.32]) {
      bodyGroup.add(makeTubeBar(new THREE.Vector3(-L * 0.42, 0.38, s * D), new THREE.Vector3(-L * 0.44, 0.8, s * D), 0.04, cageMat));
    }
  } else {
    // DEFAULT: Open-Top Tubular Roll-Cage Trail Buggy (driver FULLY visible!)
    // Sculpted lower tub chassis with raised sloped hood & rear engine deck
    const tubGeo = extrudeProfile(
      [
        [-L * 0.48, -0.16],
        [-L * 0.44, 0.28],
        [-0.75, 0.32],
        [-0.55, 0.04],
        [0.42, 0.04],
        [0.65, 0.34],
        [L * 0.46, 0.24],
        [L * 0.5, -0.14],
      ],
      D * 0.78,
      0.07
    );
    const tub = new THREE.Mesh(tubGeo, paintMat);
    tub.castShadow = true;
    tub.receiveShadow = true;
    bodyGroup.add(tub);

    // Bold center racing stripe on hood & rear deck
    const stripeFront = new THREE.Mesh(new THREE.BoxGeometry(L * 0.32, 0.04, D * 0.22), accentMat);
    stripeFront.position.set(L * 0.3, 0.34, 0);
    stripeFront.rotation.z = -0.1;
    bodyGroup.add(stripeFront);

    // Armored dark skid plate under belly
    const skid = new THREE.Mesh(new THREE.BoxGeometry(L * 0.84, 0.14, D * 0.72), darkMetalMat);
    skid.position.set(0, -0.22, 0);
    bodyGroup.add(skid);

    // Open interior bucket seat & dashboard + steering wheel!
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.52), seatMat);
    seatBase.position.set(-0.22, 0.06, 0);
    bodyGroup.add(seatBase);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.7, 0.5), seatMat);
    seatBack.position.set(-0.48, 0.38, 0);
    seatBack.rotation.z = 0.22;
    bodyGroup.add(seatBack);
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, D * 0.76), seatMat);
    dash.position.set(0.52, 0.28, 0);
    bodyGroup.add(dash);
    const steerCol = makeTubeBar(new THREE.Vector3(0.54, 0.3, 0), new THREE.Vector3(0.28, 0.52, 0), 0.03, chromeMat);
    bodyGroup.add(steerCol);
    const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 8, 16), seatMat);
    steerWheel.position.set(0.27, 0.52, 0);
    steerWheel.rotation.y = Math.PI / 2;
    steerWheel.rotation.x = 0.5;
    bodyGroup.add(steerWheel);

    // Sculpted tubular steel roll cage framing the open cockpit
    for (const s of [-1, 1]) {
      const zOut = s * (D * 0.42);
      const zIn = s * (D * 0.34);
      const aBot = new THREE.Vector3(0.68, 0.32, zOut);
      const aTop = new THREE.Vector3(0.18, 1.06, zIn);
      const bTop = new THREE.Vector3(-0.56, 1.06, zIn);
      const bBot = new THREE.Vector3(-0.78, 0.3, zOut);
      const rBot = new THREE.Vector3(-L * 0.44, 0.26, zOut);
      bodyGroup.add(makeTubeBar(aBot, aTop, 0.044, cageMat));
      bodyGroup.add(makeTubeBar(aTop, bTop, 0.044, cageMat));
      bodyGroup.add(makeTubeBar(bTop, bBot, 0.044, cageMat));
      bodyGroup.add(makeTubeBar(bTop, rBot, 0.04, cageMat));
      // Side nerf bar door rail
      bodyGroup.add(makeTubeBar(aBot, bBot, 0.038, cageMat));
    }
    // Crossbars connecting left & right roll cage hoops
    bodyGroup.add(makeTubeBar(new THREE.Vector3(0.18, 1.06, -D * 0.34), new THREE.Vector3(0.18, 1.06, D * 0.34), 0.042, cageMat));
    bodyGroup.add(makeTubeBar(new THREE.Vector3(-0.56, 1.06, -D * 0.34), new THREE.Vector3(-0.56, 1.06, D * 0.34), 0.042, cageMat));

    // Roof auxiliary off-road LED light bar
    const roofBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, D * 0.62), cageMat);
    roofBar.position.set(0.24, 1.13, 0);
    bodyGroup.add(roofBar);
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, D * 0.56), headlightMat);
    ledStrip.position.set(0.3, 1.13, 0);
    bodyGroup.add(ledStrip);

    // Clear angled glass half-windshield
    const wind = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, D * 0.68), glassMat);
    wind.position.set(0.45, 0.68, 0);
    wind.rotation.z = 0.58;
    bodyGroup.add(wind);

    // Exposed rear V8 engine headers & twin chrome exhaust stacks
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.56), darkMetalMat);
    block.position.set(-1.12, 0.28, 0);
    bodyGroup.add(block);
    const blower = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.34), chromeMat);
    blower.position.set(-1.12, 0.54, 0);
    bodyGroup.add(blower);
    for (const s of [-0.26, 0.26]) {
      bodyGroup.add(makeTubeBar(new THREE.Vector3(-1.18, 0.28, s), new THREE.Vector3(-1.72, 0.42, s), 0.052, chromeMat));
    }

    // Rear angled desert spoiler wing
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, D * 0.96), accentMat);
    wing.position.set(-L * 0.42, 0.98, 0);
    wing.rotation.z = -0.18;
    bodyGroup.add(wing);
    for (const s of [-0.28, 0.28]) {
      bodyGroup.add(makeTubeBar(new THREE.Vector3(-L * 0.42, 0.34, s * D), new THREE.Vector3(-L * 0.42, 0.96, s * D), 0.036, cageMat));
    }

    // Front tubular steel bumper + amber fog pods
    bodyGroup.add(makeTubeBar(new THREE.Vector3(L * 0.52, -0.02, -D * 0.38), new THREE.Vector3(L * 0.52, -0.02, D * 0.38), 0.05, chromeMat));
    bodyGroup.add(makeTubeBar(new THREE.Vector3(L * 0.52, -0.02, -D * 0.32), new THREE.Vector3(L * 0.42, 0.28, -D * 0.32), 0.04, chromeMat));
    bodyGroup.add(makeTubeBar(new THREE.Vector3(L * 0.52, -0.02, D * 0.32), new THREE.Vector3(L * 0.42, 0.28, D * 0.32), 0.04, chromeMat));
  }

  // Nitro exhaust flame cone (all non-spaceships)
  if (!isSpaceship) {
    const exhaustCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 1.15, 12).rotateZ(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.9 })
    );
    exhaustCone.position.set(-L * 0.85, 0.14, 0);
    exhaustCone.visible = false;
    bodyGroup.add(exhaustCone);
    thrusters.push(exhaustCone);
  }

  // Headlights + taillights on all vehicles
  const headZ = isBike || isSpaceship ? [0] : [-D * 0.28, D * 0.28];
  for (const hz of headZ) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, isBike ? 0.22 : 0.24), headlightMat);
    hl.position.set(L * 0.49, isBike ? 0.54 : 0.16, hz);
    bodyGroup.add(hl);
    headlightGlows.push(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, isBike ? 0.2 : 0.26), taillightMat);
    tl.position.set(-L * 0.49, isBike ? 0.32 : 0.22, hz);
    bodyGroup.add(tl);
  }

  // Mount wheels clearly outside fenders/chassis arches + visible coilover shock struts!
  const tireWidth = isBike ? 0.32 : isMonster ? 0.64 : 0.44;
  const rearWheel = new THREE.Group();
  const frontWheel = new THREE.Group();

  if (isBike) {
    rearWheel.add(makeTire(def.wheelRadius, tireWidth, accent, textures, isHellcycle));
    frontWheel.add(makeTire(def.wheelRadius, tireWidth, accent, textures, isHellcycle));
  } else {
    // Pair of left & right wheels on each axle so vehicle looks truly 3D from every angle!
    for (const s of [-1, 1]) {
      const rw = makeTire(def.wheelRadius, tireWidth, accent, textures, isHellcycle);
      rw.position.z = s * wheelSideZ;
      rearWheel.add(rw);
      const fw = makeTire(def.wheelRadius, tireWidth, accent, textures, isHellcycle);
      fw.position.z = s * wheelSideZ;
      frontWheel.add(fw);
    }
    // Axle beam connecting left & right hubs
    const axleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.35 });
    const axleGeo = new THREE.CylinderGeometry(0.065, 0.065, wheelSideZ * 2, 10).rotateX(Math.PI / 2);
    rearWheel.add(new THREE.Mesh(axleGeo, axleMat));
    frontWheel.add(new THREE.Mesh(axleGeo, axleMat));
  }

  rearWheel.position.set(def.rearWheelOffset, wheelRestY, 0);
  frontWheel.position.set(def.frontWheelOffset, wheelRestY, 0);
  if (isSpaceship) {
    rearWheel.scale.setScalar(0.5);
    frontWheel.scale.setScalar(0.5);
  }
  group.add(rearWheel, frontWheel);

  // Dynamic Coilover Suspension Shocks (hidden on spaceships/bikes)
  const rearShock = new THREE.Group();
  const frontShock = new THREE.Group();
  if (!isBike && !isSpaceship) {
    for (const s of [-1, 1]) {
      const rs = makeCoilShock(accent);
      rs.position.z = s * (D * 0.44);
      rearShock.add(rs);
      const fs = makeCoilShock(accent);
      fs.position.z = s * (D * 0.44);
      frontShock.add(fs);
    }
    rearShock.position.set(def.rearWheelOffset, 0.08, 0);
    frontShock.position.set(def.frontWheelOffset, 0.08, 0);
    group.add(rearShock, frontShock);
  }

  // Energy Shield Dome
  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(L * 0.72, 22, 16),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.22,
      roughness: 0.1,
      metalness: 0.1,
      depthWrite: false,
    })
  );
  shieldDome.scale.set(1.08, 0.78, 0.85);
  shieldDome.visible = false;
  group.add(shieldDome);

  // Magnet Halo Ring
  const magnetRing = new THREE.Mesh(
    new THREE.TorusGeometry(L * 0.74, 0.06, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.75 })
  );
  magnetRing.rotation.x = Math.PI / 2;
  magnetRing.visible = false;
  group.add(magnetRing);

  // World-space grounded contact shadow disc (managed by ThreeWorldRenderer directly in scene!)
  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(L * 1.42, D * 1.78),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    })
  );
  shadowMesh.rotation.x = -Math.PI / 2;

  return {
    group,
    bodyGroup,
    rearWheel,
    frontWheel,
    rearShock,
    frontShock,
    thrusters,
    headlightGlows,
    shieldDome,
    magnetRing,
    flameRings,
    turret,
    wheelRadius: def.wheelRadius,
    rideHeight: def.rideHeight,
    rearWheelRestX: def.rearWheelOffset,
    frontWheelRestX: def.frontWheelOffset,
    wheelRestY,
    seatOffset: new THREE.Vector3(isBike ? -0.25 : -0.18, isBike ? 0.34 : 0.12, 0),
    shadowMesh,
    wheelSideZ,
  };
}

export function buildHero3D(def: CharacterDef): HeroRig3D {
  const group = new THREE.Group();
  const suitColor = parseColorSafe(def.suitColor, 0x2563eb);
  const accentColor = parseColorSafe(def.suitAccent, 0xfbbf24);
  const skinColor = parseColorSafe(def.skinColor, 0xf1c27d);
  const eyeColor = parseColorSafe(def.eyeColor, 0xffffff);
  const powerColor = parseColorSafe(def.powerColor, 0x38bdf8);

  const isMetalSuit = def.id === 'iron_man' || def.id === 'warmachine' || def.id === 'cyborg' || def.id === 'silver_surfer';
  const suitMat = new THREE.MeshPhysicalMaterial({
    color: suitColor,
    roughness: isMetalSuit ? 0.2 : 0.42,
    metalness: isMetalSuit ? 0.92 : 0.24,
    clearcoat: isMetalSuit || def.id === 'spider_man' ? 0.9 : 0.28,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    metalness: 0.72,
    roughness: 0.26,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x161b26,
    roughness: 0.65,
    metalness: 0.35,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: def.id === 'ghost_rider' ? 0xfef3c7 : skinColor,
    roughness: 0.62,
    metalness: 0.04,
    emissive: def.id === 'ghost_rider' ? new THREE.Color(0xff5500) : new THREE.Color(0x000000),
    emissiveIntensity: def.id === 'ghost_rider' ? 0.6 : 0,
  });
  const weaponGlows: THREE.Mesh[] = [];

  // Sculpted Heroic Torso (pivot at waist)
  const torso = new THREE.Group();
  torso.position.y = 0.78;
  group.add(torso);

  // Pelvis / hip joint
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.145, 0.14, 14), darkTrimMat);
  pelvis.position.y = -0.02;
  torso.add(pelvis);

  // Athletic tapered chest capsule
  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.185, 0.32, 8, 16), suitMat);
  chest.scale.set(0.84, 1.0, 1.24);
  chest.position.y = 0.3;
  chest.castShadow = true;
  torso.add(chest);

  // Sculpted pectoral chest plate
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.34), accentMat);
  chestPlate.position.set(0.14, 0.36, 0);
  torso.add(chestPlate);

  // Glowing arc / emblem badge
  const emblem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.068, 0.05, 16).rotateZ(Math.PI / 2),
    def.hasPower
      ? new THREE.MeshStandardMaterial({ color: powerColor, emissive: powerColor, emissiveIntensity: 1.7, roughness: 0.15 })
      : new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfbbf24, emissiveIntensity: 0.7, roughness: 0.2 })
  );
  emblem.position.set(0.195, 0.36, 0);
  torso.add(emblem);
  if (def.hasPower) weaponGlows.push(emblem);

  // Utility belt + center buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.085, 16), accentMat);
  belt.scale.set(0.9, 1, 1.22);
  belt.position.y = 0.05;
  torso.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.12), darkTrimMat);
  buckle.position.set(0.18, 0.05, 0);
  torso.add(buckle);

  // Sculpted rounded shoulder pauldrons
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), def.id === 'kratos' ? (s === -1 ? accentMat : skinMat) : accentMat);
    p.position.set(0, 0.48, s * 0.24);
    p.scale.set(1.05, 0.88, 1.05);
    torso.add(p);
  }

  // Neck + Sculpted Head / Racing Helmet
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.12, 10), skinMat);
  neck.position.set(0, 0.58, 0);
  torso.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.72, 0);
  torso.add(head);

  const isMasked = ['iron_mask', 'spider_mask', 'panther_cowl', 'ant_helm', 'bat_cowl', 'speed_cowl', 'helmet'].includes(def.hairStyle);
  const skull = new THREE.Mesh(
    def.id === 'ghost_rider' ? new THREE.DodecahedronGeometry(0.195, 1) : new THREE.SphereGeometry(0.19, 20, 16),
    isMasked || def.id === 'classic' ? suitMat : skinMat
  );
  skull.scale.set(1.05, 1.08, 0.96);
  skull.castShadow = true;
  head.add(skull);

  // Glossy curved helmet visor / glowing eyes
  if (def.id === 'classic' || def.hairStyle === 'helmet') {
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.195, 0.195, 0.11, 16, 1, false, -0.78, 1.56),
      new THREE.MeshPhysicalMaterial({ color: 0x0f172a, emissive: 0x1e3a8a, emissiveIntensity: 0.45, metalness: 0.9, roughness: 0.08, clearcoat: 1 })
    );
    visor.rotation.y = Math.PI / 2;
    visor.position.set(0.02, 0.02, 0);
    head.add(visor);
    // Racing helmet stripe
    const hStripe = new THREE.Mesh(new THREE.TorusGeometry(0.192, 0.024, 6, 18, Math.PI * 0.9), accentMat);
    hStripe.position.set(0, 0.02, 0);
    hStripe.rotation.z = -0.15;
    head.add(hStripe);
  } else {
    const eyeMat = new THREE.MeshStandardMaterial({
      color: eyeColor,
      emissive: def.hasPower ? eyeColor : new THREE.Color(0x000000),
      emissiveIntensity: def.hasPower ? 1.9 : 0,
      roughness: 0.12,
    });
    for (const s of [-0.068, 0.068]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), eyeMat);
      eye.scale.set(0.8, 0.72, 1.25);
      eye.position.set(0.175, 0.025, s);
      head.add(eye);
    }
  }

  // Distinct headgear / hair / crowns / tattoos
  const hairCol = parseColorSafe(def.hairColor ?? def.suitAccent, 0x2a1a10);
  const hairMat = new THREE.MeshStandardMaterial({ color: hairCol, roughness: 0.65, metalness: 0.1 });
  let flameCrown: THREE.Group | undefined;

  if (def.hairStyle === 'flame' || def.id === 'ghost_rider' || def.id === 'human_torch') {
    flameCrown = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const f = new THREE.Mesh(
        new THREE.ConeGeometry(0.072, 0.3 + (i % 2) * 0.12, 7),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xff5500 : 0xfde047, transparent: true, opacity: 0.92 })
      );
      const a = (i / 7) * Math.PI * 2;
      f.position.set(Math.cos(a) * 0.08, 0.22, Math.sin(a) * 0.08);
      flameCrown.add(f);
    }
    head.add(flameCrown);
  } else if (def.hairStyle === 'loki_horns' || def.hairStyle === 'bat_cowl' || def.hairStyle === 'cowl_ears') {
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(
        new THREE.ConeGeometry(0.042, def.hairStyle === 'loki_horns' ? 0.38 : 0.2, 8),
        def.hairStyle === 'loki_horns' ? accentMat : suitMat
      );
      horn.position.set(0.02, 0.24, s * 0.13);
      horn.rotation.x = s * -0.42;
      head.add(horn);
    }
  } else if (def.hairStyle === 'winged_helm') {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.205, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), accentMat);
    head.add(helm);
  } else if (def.hairStyle === 'spiky' || def.hairStyle === 'short' || def.hairStyle === 'long' || def.hairStyle === 'bob') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.205, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    cap.position.y = 0.025;
    head.add(cap);
  }
  if (def.id === 'kratos') {
    const tat = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.055), new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.58 }));
    tat.position.set(0.175, 0.04, -0.075);
    tat.rotation.x = 0.22;
    head.add(tat);
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.5), new THREE.MeshStandardMaterial({ color: 0x26201c, roughness: 0.85 }));
    beard.position.set(0.08, -0.08, 0);
    head.add(beard);
  }

  // Sculpted articulated Arms + Gloves
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(0, 0.46, side * 0.25);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.34, 6, 12), def.id === 'kratos' ? skinMat : suitMat);
    upper.position.y = -0.2;
    upper.castShadow = true;
    arm.add(upper);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), accentMat);
    glove.position.y = -0.42;
    arm.add(glove);
    torso.add(arm);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Signature handheld weapons
  if (def.id === 'kratos') {
    for (const arm of [leftArm, rightArm]) {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.52, 0.13, 0.04),
        new THREE.MeshStandardMaterial({ color: 0xffedd5, emissive: new THREE.Color(0xff4500), emissiveIntensity: 1.7, metalness: 0.9, roughness: 0.12 })
      );
      blade.position.set(0.26, -0.42, 0);
      arm.add(blade);
      weaponGlows.push(blade);
    }
  } else if (def.id === 'captain_america') {
    const shield = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.05, 20).rotateZ(Math.PI / 2),
      new THREE.MeshPhysicalMaterial({ color: 0xdc2626, metalness: 0.85, roughness: 0.18, clearcoat: 0.88 })
    );
    shield.position.set(0.08, -0.34, 0.12);
    rightArm.add(shield);
  } else if (def.id === 'thor') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.44, 8), new THREE.MeshStandardMaterial({ color: 0x78350f }));
    handle.position.set(0.1, -0.4, 0);
    const headM = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.16, 0.15),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.95, roughness: 0.16, emissive: new THREE.Color(0x38bdf8), emissiveIntensity: 0.7 })
    );
    headM.position.set(0.1, -0.62, 0);
    rightArm.add(handle, headM);
    weaponGlows.push(headM);
  }

  // Sculpted articulated Legs + Racing Boots
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(0, 0.74, side * 0.11);
    const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.44, 6, 12), suitMat);
    limb.position.y = -0.3;
    limb.castShadow = true;
    leg.add(limb);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.16), darkTrimMat);
    boot.position.set(0.05, -0.66, 0);
    leg.add(boot);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.06, 12), accentMat);
    cuff.position.set(0, -0.56, 0);
    leg.add(cuff);
    group.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Billowing cape / racing scarf
  let cape: THREE.Mesh | undefined;
  const scarfOrCapeCol = def.capeColor ? parseColorSafe(def.capeColor, 0xdc2626) : null;
  if (scarfOrCapeCol) {
    cape = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.94, 4, 6),
      new THREE.MeshStandardMaterial({ color: scarfOrCapeCol, roughness: 0.78, side: THREE.DoubleSide })
    );
    cape.position.set(-0.22, 0.16, 0);
    cape.rotation.y = Math.PI / 2;
    cape.rotation.z = -0.22;
    torso.add(cape);
  } else {
    // Classic Racer signature fluttering gold scarf!
    cape = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 0.58, 2, 4),
      new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.72, side: THREE.DoubleSide })
    );
    cape.position.set(-0.18, 0.36, 0.05);
    cape.rotation.y = Math.PI / 2;
    cape.rotation.z = -0.55;
    torso.add(cape);
  }

  let auraRing: THREE.Mesh | undefined;
  if (def.hasPower) {
    auraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.6, 28),
      new THREE.MeshBasicMaterial({ color: powerColor, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
    );
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.position.y = 0.03;
    group.add(auraRing);
  }

  return {
    group,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    cape,
    auraRing,
    flameCrown,
    weaponGlows,
  };
}

export function buildZombie3D(
  archetype: ZombieArchetype,
  textures: ProceduralTexturePack
): ZombieRig3D {
  const group = new THREE.Group();
  const s = archetype === 'brute' ? 1.48 : archetype === 'runner' ? 0.94 : 1.06;
  const skinCol = archetype === 'brute' ? 0x3b4e2f : archetype === 'runner' ? 0x5c7347 : 0x627a52;
  const clothCol = archetype === 'brute' ? 0x321c28 : archetype === 'runner' ? 0x422e3c : 0x334155;
  const eyeCol = archetype === 'brute' ? 0xff4500 : archetype === 'runner' ? 0xef4444 : 0xa3e635;

  const skinMat = new THREE.MeshStandardMaterial({ color: skinCol, roughness: 0.88, metalness: 0.04 });
  const clothMat = new THREE.MeshStandardMaterial({ color: clothCol, roughness: 0.94, metalness: 0.02 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: eyeCol, emissive: new THREE.Color(eyeCol), emissiveIntensity: 2.5, roughness: 0.1 });

  const body = new THREE.Group();
  body.position.y = 0.74 * s;
  group.add(body);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2 * s, 0.34 * s, 6, 12), clothMat);
  torso.scale.set(0.92, 1.0, 1.18);
  torso.position.y = 0.25 * s;
  torso.castShadow = true;
  body.add(torso);

  if (archetype === 'brute') {
    const podMat = new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: new THREE.Color(0x9333ea), emissiveIntensity: 1.5, roughness: 0.28 });
    for (const [px, py, pz] of [[-0.2, 0.44, 0.2], [0.1, 0.56, -0.22], [-0.12, 0.26, -0.24]]) {
      const pod = new THREE.Mesh(new THREE.SphereGeometry(0.14 * s, 10, 8), podMat);
      pod.position.set(px * s, py * s, pz * s);
      body.add(pod);
    }
  }

  const head = new THREE.Group();
  head.position.set(0.1 * s, 0.66 * s, 0);
  body.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21 * s, 14, 12), skinMat);
  skull.scale.set(1.05, 1.08, 0.92);
  skull.castShadow = true;
  head.add(skull);

  for (const sz of [-0.072, 0.072]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.044 * s, 8, 8), eyeMat);
    eye.position.set(0.185 * s, 0.03 * s, sz * s);
    head.add(eye);
  }

  const makeZArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(0.1 * s, 0.44 * s, side * 0.25 * s);
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068 * s, 0.42 * s, 5, 10).rotateZ(Math.PI / 2), skinMat);
    mesh.position.x = 0.26 * s;
    mesh.castShadow = true;
    arm.add(mesh);
    body.add(arm);
    return arm;
  };
  const leftArm = makeZArm(-1);
  const rightArm = makeZArm(1);

  const makeZLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(0, 0.68 * s, side * 0.11 * s);
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.078 * s, 0.5 * s, 5, 10), clothMat);
    mesh.position.y = -0.34 * s;
    mesh.castShadow = true;
    leg.add(mesh);
    group.add(leg);
    return leg;
  };
  const leftLeg = makeZLeg(-1);
  const rightLeg = makeZLeg(1);

  const telegraphRing = new THREE.Mesh(
    new THREE.RingGeometry(0.75 * s, 1.02 * s, 24),
    new THREE.MeshBasicMaterial({ color: 0xff2244, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.06;
  telegraphRing.visible = false;
  group.add(telegraphRing);

  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, 1.98 * s, 0);
  const hpBg = new THREE.Mesh(new THREE.PlaneGeometry(1.15 * s, 0.15), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
  const hpBarFill = new THREE.Mesh(new THREE.PlaneGeometry(1.06 * s, 0.1), new THREE.MeshBasicMaterial({ color: 0x84cc16 }));
  hpBarFill.position.z = 0.01;
  hpBarGroup.add(hpBg, hpBarFill);
  group.add(hpBarGroup);

  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35 * s, 1.05 * s),
    new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, opacity: 0.58, depthWrite: false })
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.03;
  group.add(shadowMesh);

  return {
    group,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    telegraphRing,
    hpBarFill,
    hpBarGroup,
    shadowMesh,
    eyeMats: [eyeMat],
  };
}

export function buildBoss3D(def: VillainDef): BossRig3D {
  const group = new THREE.Group();
  const primary = parseColorSafe(def.primaryColor, 0x7e22ce);
  const secondary = parseColorSafe(def.secondaryColor, 0xfbbf24);
  const glow = parseColorSafe(def.glowColor, 0x38bdf8);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: primary,
    metalness: 0.68,
    roughness: 0.24,
    clearcoat: 0.72,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: secondary,
    metalness: 0.88,
    roughness: 0.2,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: glow,
    emissive: glow,
    emissiveIntensity: 3.0,
    roughness: 0.1,
  });

  const torso = new THREE.Group();
  torso.position.y = 3.2;
  group.add(torso);

  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(1.28, 1.85, 8, 16), bodyMat);
  chest.scale.set(0.85, 1.0, 1.32);
  chest.castShadow = true;
  torso.add(chest);

  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 12), armorMat);
    p.scale.set(1.15, 0.9, 1.15);
    p.position.set(0, 1.4, s * 1.75);
    torso.add(p);
  }

  const coreMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.58, 1),
    new THREE.MeshBasicMaterial({ color: glow })
  );
  coreMesh.position.set(-1.18, 0.48, 0);
  torso.add(coreMesh);

  const head = new THREE.Group();
  head.position.set(-0.08, 2.42, 0);
  torso.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.92, 18, 14), bodyMat);
  head.add(skull);

  for (const sz of [-0.32, 0.32]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.28), eyeMat);
    eye.position.set(-0.84, 0.08, sz);
    head.add(eye);
  }

  const crownGroup = new THREE.Group();
  head.add(crownGroup);
  if (def.id === 'galactus') {
    for (const sz of [-1, 1]) {
      const fork = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.5, 0.42), armorMat);
      fork.position.set(0, 1.0, sz * 1.15);
      fork.rotation.x = sz * 0.26;
      crownGroup.add(fork);
    }
  } else {
    for (let i = 0; i < 5; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.38, 6), armorMat);
      const a = ((i - 2) / 2) * 0.85;
      spike.position.set(0.1, 0.95, Math.sin(a) * 0.88);
      spike.rotation.x = Math.sin(a) * 0.55;
      crownGroup.add(spike);
    }
  }

  const makeBArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(-0.1, 1.25, side * 2.0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 1.75, 6, 12), bodyMat);
    upper.position.y = -1.1;
    arm.add(upper);
    const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.76, 1), armorMat);
    fist.position.set(-0.16, -2.5, 0);
    arm.add(fist);
    torso.add(arm);
    return arm;
  };
  const leftArm = makeBArm(-1);
  const rightArm = makeBArm(1);

  const auraRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.9, 0.12, 10, 48),
    new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.55 })
  );
  auraRing.rotation.y = Math.PI / 2;
  auraRing.position.set(0.9, 3.6, 0);
  group.add(auraRing);

  group.scale.setScalar(def.scale * 0.85);

  return {
    group,
    torso,
    head,
    leftArm,
    rightArm,
    coreMesh,
    crownGroup,
    auraRing,
    eyeMats: [eyeMat],
    bodyMats: [bodyMat, armorMat],
  };
}

export function buildScenicProp3D(prop: ScenicProp, map: MapDef): THREE.Group {
  const g = new THREE.Group();
  const s = prop.scale || 1;
  const trunkMat = new THREE.MeshStandardMaterial({ color: prop.kind === 'dead_oak' ? 0x261d1c : 0x54361f, roughness: 0.94 });

  switch (prop.kind) {
    case 'carnivore_plant': {
      const stemMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.72 });
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.28 * s, 1.9 * s, 10), stemMat);
      stem.position.y = 0.95 * s;
      stem.rotation.z = -0.1;
      const maw = new THREE.Mesh(
        new THREE.SphereGeometry(0.68 * s, 14, 10),
        new THREE.MeshStandardMaterial({ color: 0x9f1239, emissive: new THREE.Color(0x4c0519), emissiveIntensity: 0.65, roughness: 0.4 })
      );
      maw.scale.set(1.25, 0.86, 0.95);
      maw.position.set(0.24 * s, 2.0 * s, 0);
      for (let i = 0; i < 6; i++) {
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.085 * s, 0.36 * s, 5), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.32 }));
        tooth.position.set(0.55 * s, 2.0 * s + (i % 2 === 0 ? 0.28 : -0.28) * s, (Math.floor(i / 2) - 1) * 0.24 * s);
        tooth.rotation.z = i % 2 === 0 ? Math.PI : 0;
        g.add(tooth);
      }
      g.add(stem, maw);
      break;
    }
    case 'eyeball_stalk': {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * s, 0.2 * s, 2.2 * s, 10), new THREE.MeshStandardMaterial({ color: 0x581c87, roughness: 0.62 }));
      stalk.position.y = 1.1 * s;
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.52 * s, 14, 12), new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.16 }));
      sclera.position.y = 2.4 * s;
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.22 * s, 10, 8), new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: new THREE.Color(0xf43f5e), emissiveIntensity: 1.6 }));
      iris.position.set(0.38 * s, 2.4 * s, 0);
      g.add(stalk, sclera, iris);
      break;
    }
    case 'rib_arch': {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(2.1 * s, 0.22 * s, 10, 18, Math.PI), new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.72 }));
      g.add(arch);
      break;
    }
    case 'dead_oak': {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.46 * s, 3.6 * s, 10), trunkMat);
      trunk.position.y = 1.8 * s;
      g.add(trunk);
      for (const ang of [-0.68, 0.72]) {
        const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * s, 0.18 * s, 1.9 * s, 6), trunkMat);
        branch.position.set(ang * 0.9 * s, 3.1 * s, 0);
        branch.rotation.z = ang;
        g.add(branch);
      }
      const eyeGlow = new THREE.Mesh(new THREE.SphereGeometry(0.11 * s, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
      eyeGlow.position.set(0.24 * s, 2.1 * s, 0.16 * s);
      g.add(eyeGlow);
      break;
    }
    case 'spore_pod': {
      const base = new THREE.Mesh(new THREE.ConeGeometry(0.56 * s, 0.9 * s, 10), new THREE.MeshStandardMaterial({ color: 0x3b0764, roughness: 0.65 }));
      base.position.y = 0.45 * s;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.46 * s, 12, 10), new THREE.MeshStandardMaterial({ color: 0xd946ef, emissive: new THREE.Color(0xc026d3), emissiveIntensity: 1.2, roughness: 0.28 }));
      cap.position.y = 1.05 * s;
      g.add(base, cap);
      break;
    }
    case 'tombstone': {
      const stone = new THREE.Mesh(new THREE.BoxGeometry(0.85 * s, 1.35 * s, 0.26 * s), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 }));
      stone.position.y = 0.65 * s;
      stone.rotation.z = (prop.variant % 2 === 0 ? 1 : -1) * 0.08;
      g.add(stone);
      break;
    }
    case 'crystal': {
      const col = parseColorSafe(map.sunGlow, 0x38bdf8);
      for (let i = 0; i < 4; i++) {
        const shard = new THREE.Mesh(
          new THREE.ConeGeometry((0.24 + (i % 2) * 0.12) * s, (1.5 + i * 0.42) * s, 6),
          new THREE.MeshPhysicalMaterial({ color: col, emissive: col, emissiveIntensity: 0.65, roughness: 0.1, metalness: 0.2, clearcoat: 1 })
        );
        shard.position.set((i - 1.5) * 0.3 * s, (0.75 + i * 0.16) * s, (i % 2 === 0 ? -0.1 : 0.15) * s);
        shard.rotation.z = (i - 1.5) * 0.24;
        g.add(shard);
      }
      break;
    }
    case 'jungle_palm':
    case 'cactus': {
      const col = prop.kind === 'cactus' ? 0x15803d : 0x6b4423;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.26 * s, 2.9 * s, 10), new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 }));
      trunk.position.y = 1.45 * s;
      trunk.rotation.z = 0.08;
      g.add(trunk);
      if (prop.kind === 'jungle_palm') {
        const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72 });
        for (let i = 0; i < 6; i++) {
          const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.32 * s, 1.9 * s, 5), leafMat);
          const a = (i / 6) * Math.PI * 2;
          leaf.position.set(Math.cos(a) * 0.7 * s, 2.88 * s, Math.sin(a) * 0.7 * s);
          leaf.rotation.z = Math.cos(a) * 1.15;
          leaf.rotation.x = Math.sin(a) * 1.15;
          g.add(leaf);
        }
      } else {
        for (const side of [-1, 1]) {
          const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.13 * s, 0.8 * s, 5, 8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 }));
          arm.position.set(side * 0.34 * s, 1.65 * s, 0);
          arm.rotation.z = -side * 0.65;
          g.add(arm);
        }
      }
      break;
    }
    case 'pine': {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.3 * s, 1.5 * s, 10), trunkMat);
      trunk.position.y = 0.75 * s;
      g.add(trunk);
      const baseFoliage = parseColorSafe(map.topColor, 0x15803d).clone();
      for (let i = 0; i < 4; i++) {
        const tierCol = baseFoliage.clone().multiplyScalar(0.55 + i * 0.14);
        const tier = new THREE.Mesh(
          new THREE.ConeGeometry((1.35 - i * 0.25) * s, 1.65 * s, 10),
          new THREE.MeshStandardMaterial({ color: tierCol, roughness: 0.86 })
        );
        tier.position.y = (1.55 + i * 0.86) * s;
        tier.castShadow = true;
        g.add(tier);
      }
      break;
    }
    case 'oak':
    case 'bush':
    case 'mesa_shrub': {
      const fBase = parseColorSafe(map.topColor, 0x15803d).clone().multiplyScalar(0.75);
      const fMat = new THREE.MeshStandardMaterial({ color: fBase, roughness: 0.84 });
      const fLight = new THREE.MeshStandardMaterial({ color: fBase.clone().multiplyScalar(1.22), roughness: 0.8 });
      if (prop.kind === 'oak') {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.34 * s, 2.0 * s, 10), trunkMat);
        trunk.position.y = 1.0 * s;
        g.add(trunk);
        const offsets = [[0, 2.35, 0, 1.0], [-0.7, 2.0, 0.3, 0.76], [0.72, 2.05, -0.25, 0.74], [0.1, 2.75, 0.2, 0.72]];
        offsets.forEach(([ox, oy, oz, rad], idx) => {
          const lobe = new THREE.Mesh(new THREE.SphereGeometry(rad * s, 12, 10), idx % 2 === 0 ? fMat : fLight);
          lobe.position.set(ox * s, oy * s, oz * s);
          lobe.castShadow = true;
          g.add(lobe);
        });
      } else {
        for (let i = 0; i < 3; i++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry((0.52 + (i === 1 ? 0.14 : 0)) * s, 10, 8), i === 1 ? fLight : fMat);
          puff.position.set((i - 1) * 0.42 * s, 0.42 * s, 0);
          g.add(puff);
        }
      }
      break;
    }
    case 'rock':
    default: {
      const rockCol = parseColorSafe(map.dirtMid, 0x64748b);
      const rockMat = new THREE.MeshStandardMaterial({ color: rockCol, roughness: 0.92 });
      const main = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75 * s, 1), rockMat);
      main.scale.set(1.28, 0.72, 0.95);
      main.position.y = 0.42 * s;
      main.castShadow = true;
      const sideRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 * s, 0), rockMat);
      sideRock.scale.set(1.1, 0.68, 0.9);
      sideRock.position.set(0.62 * s, 0.26 * s, 0.25 * s);
      // Mossy biome cap on boulder
      const moss = new THREE.Mesh(
        new THREE.SphereGeometry(0.62 * s, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.42),
        new THREE.MeshStandardMaterial({ color: parseColorSafe(map.topColor, 0x22c55e).multiplyScalar(0.82), roughness: 0.9 })
      );
      moss.scale.set(1.22, 0.45, 0.92);
      moss.position.y = 0.66 * s;
      g.add(main, sideRock, moss);
      break;
    }
  }
  return g;
}

/**
 * Every grounded obstacle is built with its bottom at y = 0 so it always sits FLUSH on terrain.
 */
export function buildObstacle3D(obs: Obstacle): THREE.Group {
  const g = new THREE.Group();
  const r = Math.max(0.55, obs.radius);

  if (obs.kind === 'crate') {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x9a5b24, roughness: 0.85, metalness: 0.05 });
    const braceMat = new THREE.MeshStandardMaterial({ color: 0x5c3413, roughness: 0.88 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(r * 1.4, r * 1.4, r * 1.4), woodMat);
    box.position.y = r * 0.7;
    box.castShadow = true;
    g.add(box);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(r * 1.46, r * 0.16, r * 1.46), braceMat);
    frame.position.y = r * 0.14;
    const frameTop = frame.clone();
    frameTop.position.y = r * 1.26;
    const diag = new THREE.Mesh(new THREE.BoxGeometry(r * 1.65, r * 0.14, r * 1.48), braceMat);
    diag.position.y = r * 0.7;
    diag.rotation.z = Math.PI / 4;
    g.add(frame, frameTop, diag);
    return g;
  }

  if (obs.kind === 'barrel' || obs.isDestructibleProp) {
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.62, r * 0.62, r * 1.45, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.45, clearcoat: 0.4 })
    );
    cyl.position.y = r * 0.725;
    cyl.castShadow = true;
    g.add(cyl);
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.64, r * 0.64, r * 0.24, 16), stripeMat);
    band.position.y = r * 0.725;
    g.add(band);
    return g;
  }

  if (obs.kind === 'slime') {
    const slimeMat = new THREE.MeshPhysicalMaterial({
      color: 0x22c55e,
      emissive: 0x15803d,
      emissiveIntensity: 0.45,
      roughness: 0.12,
      clearcoat: 1,
      transparent: true,
      opacity: 0.86,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 0.92, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), slimeMat);
    dome.scale.set(1.15, 0.95, 1.0);
    dome.position.y = 0.04;
    dome.castShadow = true;
    g.add(dome);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    for (const s of [-0.26, 0.26]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(r * 0.16, 8, 8), eyeMat);
      e.position.set(-r * 0.68, r * 0.42, s * r);
      g.add(e);
    }
    return g;
  }

  if (obs.isFlying) {
    // Sleek hovering enemy drone / winged flyer
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(r * 0.62, 14, 10),
      new THREE.MeshStandardMaterial({ color: 0x312e81, metalness: 0.78, roughness: 0.26 })
    );
    body.scale.set(1.25, 0.72, 1.0);
    g.add(body);
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(r * 0.22, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e })
    );
    eye.position.set(-r * 0.62, 0, 0);
    g.add(eye);
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(
        new THREE.BoxGeometry(r * 0.6, 0.08, r * 1.45),
        new THREE.MeshStandardMaterial({ color: 0x4f46e5, metalness: 0.6, roughness: 0.3 })
      );
      wing.position.set(0, 0.12, s * r * 0.92);
      g.add(wing);
    }
    return g;
  }

  // Grounded quadruped beast (boar, wolf, bear, yeti, scorpion, cactus_beast, creepy walker)
  const isCreepy = obs.kind === 'zombie' || obs.kind === 'crawler_horror' || obs.kind === 'carnivore_walker';
  const furCol =
    obs.kind === 'yeti' ? 0xe2e8f0 :
    obs.kind === 'wolf' ? 0x475569 :
    obs.kind === 'cactus_beast' ? 0x15803d :
    obs.kind === 'scorpion' ? 0xb45309 :
    isCreepy ? 0x4d7c0f : 0x5c3622;

  const bodyMat = new THREE.MeshStandardMaterial({ color: furCol, roughness: 0.82, metalness: 0.08 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: isCreepy ? 0xef4444 : 0xfde047 });

  const legH = r * 0.48;
  for (const lx of [-r * 0.45, r * 0.45]) {
    for (const lz of [-r * 0.32, r * 0.32]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.12, r * 0.09, legH, 8), bodyMat);
      leg.position.set(lx, legH * 0.5, lz);
      g.add(leg);
    }
  }
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.46, r * 0.72, 6, 12).rotateZ(Math.PI / 2), bodyMat);
  torso.position.y = legH + r * 0.32;
  torso.castShadow = true;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(r * 0.36, 12, 10), bodyMat);
  head.position.set(-r * 0.68, legH + r * 0.42, 0);
  g.add(head);

  for (const sz of [-0.18, 0.18]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(r * 0.09, 8, 8), eyeMat);
    eye.position.set(-r * 0.96, legH + r * 0.48, sz * r);
    g.add(eye);
    // White tusks / horns for fierce readable silhouette
    const tusk = new THREE.Mesh(new THREE.ConeGeometry(r * 0.06, r * 0.34, 6), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.3 }));
    tusk.position.set(-r * 0.92, legH + r * 0.24, sz * r * 1.1);
    tusk.rotation.z = Math.PI / 2 + 0.35;
    g.add(tusk);
  }
  return g;
}

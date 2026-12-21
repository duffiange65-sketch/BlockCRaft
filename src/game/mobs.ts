import * as THREE from 'three';
import { BLOCKS } from './blocks';
import { BlockId } from './types';
import { VoxelWorld } from './world';

export type MobKind = 'sheep' | 'pig' | 'slime';

interface MobEntity {
  id: number;
  kind: MobKind;
  group: THREE.Group;
  legs: THREE.Object3D[];
  head?: THREE.Object3D;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  wanderTimer: number;
  moveActive: boolean;
  walkPhase: number;
  hurtFlash: number;
  hp: number;
}

function buildSheepGroup(): { group: THREE.Group; legs: THREE.Object3D[]; head: THREE.Object3D } {
  const group = new THREE.Group();
  const woolMat = new THREE.MeshStandardMaterial({ color: 0xf2efe9, roughness: 0.92, metalness: 0.0 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6c7b1, roughness: 0.85, metalness: 0.0 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.75, metalness: 0.05 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x191919, roughness: 0.3 });

  // Body (wool coat + underbody)
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.62, 1.04), woolMat);
  body.position.set(0, 0.72, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Head group pivoted at neck
  const head = new THREE.Group();
  head.position.set(0, 0.92, 0.56);

  const headWool = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.44), woolMat);
  headWool.position.set(0, 0.04, 0.14);
  headWool.castShadow = true;
  head.add(headWool);

  const face = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.12), skinMat);
  face.position.set(0, 0.01, 0.34);
  head.add(face);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.04), eyeMat);
  eyeL.position.set(-0.11, 0.07, 0.4);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.11;
  head.add(eyeL, eyeR);

  group.add(head);

  // 4 articulated legs pivoted at hip (y = 0.44)
  const legOffsets: [number, number][] = [
    [-0.22, 0.34],
    [0.22, 0.34],
    [-0.22, -0.34],
    [0.22, -0.34],
  ];
  const legs: THREE.Object3D[] = [];
  for (const [lx, lz] of legOffsets) {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, 0.44, lz);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.18), skinMat);
    upper.position.set(0, -0.17, 0);
    upper.castShadow = true;
    const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.18), hoofMat);
    hoof.position.set(0, -0.39, 0);
    legPivot.add(upper, hoof);
    group.add(legPivot);
    legs.push(legPivot);
  }

  return { group, legs, head };
}

function buildPigGroup(): { group: THREE.Group; legs: THREE.Object3D[]; head: THREE.Object3D } {
  const group = new THREE.Group();
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf09da8, roughness: 0.82, metalness: 0.0 });
  const snoutMat = new THREE.MeshStandardMaterial({ color: 0xe27d8b, roughness: 0.72, metalness: 0.0 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1a1718, roughness: 0.25 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.98), pinkMat);
  body.position.set(0, 0.58, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const head = new THREE.Group();
  head.position.set(0, 0.72, 0.52);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.42), pinkMat);
  skull.position.set(0, 0, 0.16);
  skull.castShadow = true;
  head.add(skull);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.1), snoutMat);
  snout.position.set(0, -0.07, 0.39);
  head.add(snout);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.04), eyeMat);
  eyeL.position.set(-0.14, 0.07, 0.37);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.14;
  head.add(eyeL, eyeR);

  group.add(head);

  const legOffsets: [number, number][] = [
    [-0.2, 0.32],
    [0.2, 0.32],
    [-0.2, -0.32],
    [0.2, -0.32],
  ];
  const legs: THREE.Object3D[] = [];
  for (const [lx, lz] of legOffsets) {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, 0.34, lz);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.18), pinkMat);
    leg.position.set(0, -0.17, 0);
    leg.castShadow = true;
    legPivot.add(leg);
    group.add(legPivot);
    legs.push(legPivot);
  }

  return { group, legs, head };
}

function buildSlimeGroup(): { group: THREE.Group; legs: THREE.Object3D[]; head?: THREE.Object3D } {
  const group = new THREE.Group();
  const outerMat = new THREE.MeshStandardMaterial({
    color: 0x6cd658,
    roughness: 0.2,
    metalness: 0.05,
    transparent: true,
    opacity: 0.78,
  });
  const coreMat = new THREE.MeshStandardMaterial({ color: 0x3b8f2c, roughness: 0.6 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x162414, roughness: 0.3 });

  const outer = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.76), outerMat);
  outer.position.set(0, 0.38, 0);
  outer.castShadow = true;
  group.add(outer);

  const core = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), coreMat);
  core.position.set(0, 0.38, 0);
  group.add(core);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.05), eyeMat);
  eyeL.position.set(-0.16, 0.46, 0.37);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.16;
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.05), eyeMat);
  mouth.position.set(0, 0.28, 0.37);
  group.add(eyeL, eyeR, mouth);

  return { group, legs: [] };
}

export class MobManager {
  public readonly group = new THREE.Group();
  private mobs: MobEntity[] = [];
  private nextId = 1;

  public spawnInitial(world: VoxelWorld, centerX: number, centerZ: number, count = 12) {
    this.clear();
    const kinds: MobKind[] = ['sheep', 'pig', 'sheep', 'slime'];
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const radius = 8 + Math.random() * 26;
      const x = Math.floor(centerX + Math.cos(angle) * radius) + 0.5;
      const z = Math.floor(centerZ + Math.sin(angle) * radius) + 0.5;
      const y = world.getSurfaceY(x, z);
      const kind = kinds[i % kinds.length];
      this.spawnMob(kind, x, y, z);
    }
  }

  public spawnMob(kind: MobKind, x: number, y: number, z: number) {
    const built =
      kind === 'sheep'
        ? buildSheepGroup()
        : kind === 'pig'
          ? buildPigGroup()
          : buildSlimeGroup();

    built.group.position.set(x, y, z);
    this.group.add(built.group);

    this.mobs.push({
      id: this.nextId++,
      kind,
      group: built.group,
      legs: built.legs,
      head: built.head,
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.random() * Math.PI * 2,
      wanderTimer: 1 + Math.random() * 4,
      moveActive: Math.random() > 0.4,
      walkPhase: Math.random() * Math.PI * 2,
      hurtFlash: 0,
      hp: kind === 'slime' ? 8 : 10,
    });
  }

  public update(dt: number, world: VoxelWorld, playerX: number, playerZ: number) {
    const clampedDt = Math.min(dt, 0.05);

    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];

      // Despawn if super far away
      const dxp = m.x - playerX;
      const dzp = m.z - playerZ;
      if (dxp * dxp + dzp * dzp > 95 * 95) {
        // Respawn nearer
        const ang = Math.random() * Math.PI * 2;
        const r = 18 + Math.random() * 20;
        m.x = playerX + Math.cos(ang) * r;
        m.z = playerZ + Math.sin(ang) * r;
        m.y = world.getSurfaceY(m.x, m.z) + 0.5;
        m.vy = 0;
      }

      m.wanderTimer -= clampedDt;
      if (m.wanderTimer <= 0) {
        m.wanderTimer = 1.5 + Math.random() * 3.5;
        m.moveActive = Math.random() > 0.35;
        m.yaw += (Math.random() - 0.5) * 2.4;
      }

      const speed = m.kind === 'slime' ? 1.8 : 1.55;
      if (m.moveActive) {
        m.vx = Math.sin(m.yaw) * speed;
        m.vz = Math.cos(m.yaw) * speed;
      } else {
        m.vx *= 0.85;
        m.vz *= 0.85;
      }

      // Gravity & simple voxel ground/step check
      m.vy -= 22 * clampedDt;

      const nextX = m.x + m.vx * clampedDt;
      const nextZ = m.z + m.vz * clampedDt;

      const blockAtFeet = world.getBlock(nextX, m.y + 0.2, nextZ);
      const blockAtHead = world.getBlock(nextX, m.y + 1.2, nextZ);
      const solidFeet = blockAtFeet !== BlockId.Air && BLOCKS[blockAtFeet].solid;
      const solidHead = blockAtHead !== BlockId.Air && BLOCKS[blockAtHead].solid;

      if (!solidFeet && !solidHead) {
        m.x = nextX;
        m.z = nextZ;
      } else if (solidFeet && !solidHead) {
        // Step up 1 block
        const above = world.getBlock(nextX, m.y + 1.2, nextZ);
        if (above === BlockId.Air || !BLOCKS[above].solid) {
          m.vy = Math.max(m.vy, 6.2);
          m.x = nextX;
          m.z = nextZ;
        } else {
          m.yaw += Math.PI * 0.7;
        }
      } else {
        m.yaw += Math.PI * 0.7;
      }

      // Y movement & ground landing
      const nextY = m.y + m.vy * clampedDt;
      const below = world.getBlock(m.x, nextY - 0.05, m.z);
      const inWater = world.getBlock(m.x, m.y + 0.3, m.z) === BlockId.Water;
      if (inWater) {
        m.vy = Math.min(m.vy + 26 * clampedDt, 2.2);
        m.y += m.vy * clampedDt;
      } else if (below !== BlockId.Air && BLOCKS[below].solid && m.vy <= 0) {
        m.y = Math.floor(nextY - 0.05) + 1;
        if (m.kind === 'slime' && m.moveActive && Math.random() < 0.05) {
          m.vy = 6.2; // Slimes hop!
        } else {
          m.vy = 0;
        }
      } else {
        m.y = Math.max(1, nextY);
      }

      // Animate legs & head
      if (m.legs.length === 4) {
        if (m.moveActive) {
          m.walkPhase += clampedDt * 8;
          const swing = Math.sin(m.walkPhase) * 0.52;
          m.legs[0].rotation.x = swing;
          m.legs[1].rotation.x = -swing;
          m.legs[2].rotation.x = -swing;
          m.legs[3].rotation.x = swing;
        } else {
          for (const leg of m.legs) {
            leg.rotation.x *= 0.85;
          }
        }
      }

      if (m.head) {
        m.head.rotation.y = Math.sin(m.walkPhase * 0.3) * 0.12;
      }

      if (m.hurtFlash > 0) {
        m.hurtFlash = Math.max(0, m.hurtFlash - clampedDt);
      }

      m.group.position.set(m.x, m.y, m.z);
      m.group.rotation.y = THREE.MathUtils.lerp(m.group.rotation.y, m.yaw, 0.15);
    }
  }

  public tryHitMob(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    damage: number,
  ): { hit: boolean; killed: boolean; kind?: MobKind } {
    let best: MobEntity | null = null;
    let bestDist = 4.2;

    const toMob = new THREE.Vector3();
    for (const m of this.mobs) {
      toMob.set(m.x - origin.x, m.y + 0.65 - origin.y, m.z - origin.z);
      const proj = toMob.dot(dir);
      if (proj < 0 || proj > bestDist) continue;
      const perpSq = toMob.lengthSq() - proj * proj;
      if (perpSq < 0.75 * 0.75) {
        best = m;
        bestDist = proj;
      }
    }

    if (!best) return { hit: false, killed: false };

    best.hp -= damage;
    best.vy = 5.5;
    best.vx = dir.x * 5;
    best.vz = dir.z * 5;
    best.hurtFlash = 0.25;

    if (best.hp <= 0) {
      const kind = best.kind;
      this.removeMob(best);
      return { hit: true, killed: true, kind };
    }
    return { hit: true, killed: false, kind: best.kind };
  }

  private removeMob(mob: MobEntity) {
    this.group.remove(mob.group);
    mob.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry.dispose();
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
        else mesh.material.dispose();
      }
    });
    this.mobs = this.mobs.filter((m) => m.id !== mob.id);
  }

  public clear() {
    for (const m of [...this.mobs]) {
      this.removeMob(m);
    }
    this.mobs = [];
  }
}

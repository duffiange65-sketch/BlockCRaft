import * as THREE from 'three';
import { BLOCKS, getAtlasTexture, getTileUV } from './blocks';
import { hashCoords, SeededNoise } from './noise';
import { BlockId, TargetBlockInfo, TerrainPreset } from './types';

export const CHUNK_SIZE = 16;
export const CHUNK_HEIGHT = 64;
export const WATER_LEVEL = 22;

interface ChunkMeshes {
  opaque: THREE.Mesh | null;
  water: THREE.Mesh | null;
  emissive: THREE.Mesh | null;
}

interface ChunkData {
  cx: number;
  cz: number;
  blocks: Uint8Array;
  dirty: boolean;
  meshes: ChunkMeshes;
}

const FACES: {
  dir: [number, number, number];
  corners: [number, number, number][];
  shade: number;
  faceKey: 'top' | 'bottom' | 'side';
  uAxis: [number, number, number];
  vAxis: [number, number, number];
}[] = [
  // +Y Top
  {
    dir: [0, 1, 0],
    corners: [
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
      [0, 1, 0],
    ],
    shade: 1.0,
    faceKey: 'top',
    uAxis: [1, 0, 0],
    vAxis: [0, 0, -1],
  },
  // -Y Bottom
  {
    dir: [0, -1, 0],
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
    shade: 0.6,
    faceKey: 'bottom',
    uAxis: [1, 0, 0],
    vAxis: [0, 0, 1],
  },
  // +Z Front
  {
    dir: [0, 0, 1],
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
    shade: 0.88,
    faceKey: 'side',
    uAxis: [1, 0, 0],
    vAxis: [0, 1, 0],
  },
  // -Z Back
  {
    dir: [0, 0, -1],
    corners: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
    shade: 0.88,
    faceKey: 'side',
    uAxis: [-1, 0, 0],
    vAxis: [0, 1, 0],
  },
  // +X Right
  {
    dir: [1, 0, 0],
    corners: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ],
    shade: 0.78,
    faceKey: 'side',
    uAxis: [0, 0, -1],
    vAxis: [0, 1, 0],
  },
  // -X Left
  {
    dir: [-1, 0, 0],
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    shade: 0.78,
    faceKey: 'side',
    uAxis: [0, 0, 1],
    vAxis: [0, 1, 0],
  },
];

const AO_CURVE = [0.46, 0.67, 0.84, 1.0];

export class VoxelWorld {
  public readonly group = new THREE.Group();
  private chunks = new Map<string, ChunkData>();
  private edits = new Map<string, BlockId>(); // "x,y,z" -> BlockId
  private seed: number;
  private preset: TerrainPreset;
  private heightNoise: SeededNoise;
  private detailNoise: SeededNoise;
  private biomeNoise: SeededNoise;
  private caveNoise: SeededNoise;

  private opaqueMat: THREE.MeshStandardMaterial;
  private waterMat: THREE.MeshStandardMaterial;
  private emissiveMat: THREE.MeshStandardMaterial;

  constructor(
    seed: number,
    preset: TerrainPreset,
    renderer: THREE.WebGLRenderer,
    savedEdits?: Record<string, BlockId>,
  ) {
    this.seed = seed;
    this.preset = preset;
    this.heightNoise = new SeededNoise(seed);
    this.detailNoise = new SeededNoise(seed + 1013);
    this.biomeNoise = new SeededNoise(seed + 4099);
    this.caveNoise = new SeededNoise(seed + 7919);

    if (savedEdits) {
      for (const [k, v] of Object.entries(savedEdits)) {
        this.edits.set(k, v);
      }
    }

    const atlas = getAtlasTexture(renderer);

    this.opaqueMat = new THREE.MeshStandardMaterial({
      map: atlas,
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.04,
      alphaTest: 0.45,
      side: THREE.FrontSide,
    });

    this.waterMat = new THREE.MeshStandardMaterial({
      map: atlas,
      vertexColors: true,
      transparent: true,
      opacity: 0.82,
      roughness: 0.14,
      metalness: 0.06,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.emissiveMat = new THREE.MeshStandardMaterial({
      map: atlas,
      vertexColors: true,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: atlas,
      emissiveIntensity: 0.85,
      roughness: 0.6,
      metalness: 0.0,
    });
  }

  private static chunkKey(cx: number, cz: number): string {
    return `${cx},${cz}`;
  }

  private static index(lx: number, y: number, lz: number): number {
    return (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
  }

  public getSeed(): number {
    return this.seed;
  }

  public getEditsObject(): Record<string, BlockId> {
    const out: Record<string, BlockId> = {};
    this.edits.forEach((v, k) => {
      out[k] = v;
    });
    return out;
  }

  public getBiomeAt(x: number, z: number): string {
    if (this.preset === 'flat') return 'Plaines plates';
    const temp = this.biomeNoise.fbm2D(x * 0.005, z * 0.005, 3);
    const moist = this.detailNoise.fbm2D(x * 0.005 + 100, z * 0.005 - 100, 3);
    const ridge = this.heightNoise.fbm2D(x * 0.012, z * 0.012, 4);
    if (ridge > 0.24) return 'Montagnes enneigées';
    if (temp > 0.12 && moist < 0.05) return 'Désert';
    if (moist > 0.08) return 'Forêt de chênes';
    return 'Plaines';
  }

  private getTerrainInfo(x: number, z: number): { height: number; biome: 'desert' | 'mountain' | 'forest' | 'plains' } {
    if (this.preset === 'flat') {
      return { height: 7, biome: 'plains' };
    }
    const temp = this.biomeNoise.fbm2D(x * 0.005, z * 0.005, 3);
    const moist = this.detailNoise.fbm2D(x * 0.005 + 100, z * 0.005 - 100, 3);
    const base = this.heightNoise.fbm2D(x * 0.012, z * 0.012, 4);
    const hills = this.detailNoise.fbm2D(x * 0.035, z * 0.035, 3);

    let biome: 'desert' | 'mountain' | 'forest' | 'plains' = 'plains';
    if (base > 0.24) biome = 'mountain';
    else if (temp > 0.12 && moist < 0.05) biome = 'desert';
    else if (moist > 0.08) biome = 'forest';

    let h = 25 + base * 22 + hills * 6;
    if (biome === 'mountain') {
      h += (base - 0.24) * 32;
    } else if (biome === 'desert') {
      h = 23 + base * 10 + hills * 3;
    }

    const clamped = Math.max(4, Math.min(CHUNK_HEIGHT - 12, Math.round(h)));
    return { height: clamped, biome };
  }

  public getSurfaceY(x: number, z: number): number {
    const wx = Math.floor(x);
    const wz = Math.floor(z);
    for (let y = CHUNK_HEIGHT - 1; y >= 1; y--) {
      const b = this.getBlock(wx, y, wz);
      if (b !== BlockId.Air && b !== BlockId.Leaves) {
        return y + 1;
      }
    }
    return this.getTerrainInfo(wx, wz).height + 1;
  }

  private generateChunk(cx: number, cz: number): ChunkData {
    const blocks = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);
    const baseX = cx * CHUNK_SIZE;
    const baseZ = cz * CHUNK_SIZE;

    // 1. Base terrain & caves & ores
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const wx = baseX + lx;
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wz = baseZ + lz;
        const { height, biome } = this.getTerrainInfo(wx, wz);

        for (let y = 0; y < CHUNK_HEIGHT; y++) {
          let id = BlockId.Air;

          if (y === 0) {
            id = BlockId.Bedrock;
          } else if (this.preset === 'flat') {
            if (y <= 3) id = BlockId.Stone;
            else if (y <= 6) id = BlockId.Dirt;
            else if (y === 7) id = BlockId.Grass;
          } else if (y <= height) {
            if (y === height) {
              if (y <= WATER_LEVEL + 1 && biome !== 'mountain') {
                id = BlockId.Sand;
              } else if (biome === 'desert') {
                id = BlockId.Sand;
              } else if (biome === 'mountain' && y >= 33) {
                id = BlockId.Snow;
              } else if (biome === 'mountain' && y >= 29) {
                id = BlockId.Stone;
              } else {
                id = BlockId.Grass;
              }
            } else if (y >= height - 3) {
              if (biome === 'desert') id = y === height - 3 ? BlockId.Sandstone : BlockId.Sand;
              else if (biome === 'mountain' && y >= 29) id = BlockId.Stone;
              else id = BlockId.Dirt;
            } else {
              id = BlockId.Stone;
              // Ore veins
              const oreRoll = hashCoords(wx, y, wz, this.seed + 333);
              if (y <= 11 && oreRoll < 0.011) id = BlockId.DiamondOre;
              else if (y <= 16 && oreRoll < 0.022) id = BlockId.GoldOre;
              else if (y <= 26 && oreRoll < 0.048) id = BlockId.IronOre;
              else if (y <= 34 && oreRoll < 0.082) id = BlockId.CoalOre;
            }

            // Carve natural caves underground
            if (y >= 2 && y < height - 3) {
              const cVal = Math.abs(this.caveNoise.noise3D(wx * 0.065, y * 0.09, wz * 0.065));
              if (cVal < 0.068) {
                id = y <= 3 ? BlockId.Lava : BlockId.Air;
              }
            }
          } else if (y <= WATER_LEVEL) {
            id = BlockId.Water;
          }

          blocks[VoxelWorld.index(lx, y, lz)] = id;
        }
      }
    }

    // 2. Trees (keep 2 blocks inside chunk edges so canopies fit cleanly inside chunk)
    if (this.preset !== 'flat') {
      for (let lx = 2; lx < CHUNK_SIZE - 2; lx++) {
        const wx = baseX + lx;
        for (let lz = 2; lz < CHUNK_SIZE - 2; lz++) {
          const wz = baseZ + lz;
          const { height, biome } = this.getTerrainInfo(wx, wz);
          if (height <= WATER_LEVEL + 1 || biome === 'desert' || biome === 'mountain') continue;
          if (blocks[VoxelWorld.index(lx, height, lz)] !== BlockId.Grass) continue;

          const treeProb = biome === 'forest' ? 0.045 : 0.012;
          const roll = hashCoords(wx, 77, wz, this.seed + 909);
          if (roll < treeProb) {
            const trunkH = 4 + Math.floor(hashCoords(wx, 12, wz, this.seed) * 2);
            // Trunk
            for (let ty = 1; ty <= trunkH; ty++) {
              if (height + ty < CHUNK_HEIGHT - 1) {
                blocks[VoxelWorld.index(lx, height + ty, lz)] = BlockId.Log;
              }
            }
            // Leaf canopy
            const topY = height + trunkH;
            for (let dy = -1; dy <= 2; dy++) {
              const radius = dy === 2 ? 1 : dy === 1 ? 1 : 2;
              for (let dx = -radius; dx <= radius; dx++) {
                for (let dz = -radius; dz <= radius; dz++) {
                  if (Math.abs(dx) === radius && Math.abs(dz) === radius && dy !== 0) continue;
                  const ty = topY + dy;
                  if (ty < 0 || ty >= CHUNK_HEIGHT) continue;
                  const idx = VoxelWorld.index(lx + dx, ty, lz + dz);
                  if (blocks[idx] === BlockId.Air) {
                    blocks[idx] = BlockId.Leaves;
                  }
                }
              }
            }
          }
        }
      }
    }

    // 3. Apply player edits inside this chunk
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const wx = baseX + lx;
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wz = baseZ + lz;
        for (let y = 0; y < CHUNK_HEIGHT; y++) {
          const key = `${wx},${y},${wz}`;
          const edited = this.edits.get(key);
          if (edited !== undefined) {
            blocks[VoxelWorld.index(lx, y, lz)] = edited;
          }
        }
      }
    }

    return {
      cx,
      cz,
      blocks,
      dirty: true,
      meshes: { opaque: null, water: null, emissive: null },
    };
  }

  public getBlock(wx: number, wy: number, wz: number): BlockId {
    const y = Math.floor(wy);
    if (y < 0 || y >= CHUNK_HEIGHT) return BlockId.Air;
    const x = Math.floor(wx);
    const z = Math.floor(wz);

    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.chunks.get(VoxelWorld.chunkKey(cx, cz));
    if (!chunk) {
      const edited = this.edits.get(`${x},${y},${z}`);
      if (edited !== undefined) return edited;
      return BlockId.Air;
    }

    const lx = x - cx * CHUNK_SIZE;
    const lz = z - cz * CHUNK_SIZE;
    return chunk.blocks[VoxelWorld.index(lx, y, lz)] as BlockId;
  }

  public setBlock(wx: number, wy: number, wz: number, id: BlockId): boolean {
    const y = Math.floor(wy);
    if (y <= 0 || y >= CHUNK_HEIGHT) return false;
    const x = Math.floor(wx);
    const z = Math.floor(wz);

    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const key = VoxelWorld.chunkKey(cx, cz);
    const chunk = this.chunks.get(key);
    if (!chunk) return false;

    const lx = x - cx * CHUNK_SIZE;
    const lz = z - cz * CHUNK_SIZE;
    chunk.blocks[VoxelWorld.index(lx, y, lz)] = id;
    chunk.dirty = true;
    this.edits.set(`${x},${y},${z}`, id);

    // Mark neighbor chunks dirty if on boundary
    if (lx === 0) this.markDirty(cx - 1, cz);
    if (lx === CHUNK_SIZE - 1) this.markDirty(cx + 1, cz);
    if (lz === 0) this.markDirty(cx, cz - 1);
    if (lz === CHUNK_SIZE - 1) this.markDirty(cx, cz + 1);

    return true;
  }

  private markDirty(cx: number, cz: number) {
    const c = this.chunks.get(VoxelWorld.chunkKey(cx, cz));
    if (c) c.dirty = true;
  }

  private isOccluding(wx: number, wy: number, wz: number): boolean {
    const b = this.getBlock(wx, wy, wz);
    if (b === BlockId.Air) return false;
    return !BLOCKS[b].transparent;
  }

  private vertexAO(side1: boolean, side2: boolean, corner: boolean): number {
    if (side1 && side2) return AO_CURVE[0];
    return AO_CURVE[3 - ((side1 ? 1 : 0) + (side2 ? 1 : 0) + (corner ? 1 : 0))];
  }

  private buildChunkMeshes(chunk: ChunkData) {
    this.disposeChunkMeshes(chunk);

    const opaquePos: number[] = [];
    const opaqueNorm: number[] = [];
    const opaqueUv: number[] = [];
    const opaqueCol: number[] = [];
    const opaqueIdx: number[] = [];

    const waterPos: number[] = [];
    const waterNorm: number[] = [];
    const waterUv: number[] = [];
    const waterCol: number[] = [];
    const waterIdx: number[] = [];

    const emissivePos: number[] = [];
    const emissiveNorm: number[] = [];
    const emissiveUv: number[] = [];
    const emissiveCol: number[] = [];
    const emissiveIdx: number[] = [];

    const baseX = chunk.cx * CHUNK_SIZE;
    const baseZ = chunk.cz * CHUNK_SIZE;

    const pushFace = (
      target: 'opaque' | 'water' | 'emissive',
      wx: number,
      y: number,
      wz: number,
      faceIdx: number,
      tileIdx: number,
      aos: [number, number, number, number],
      shade: number,
      scaleX = 1,
      scaleY = 1,
      scaleZ = 1,
      offsetX = 0,
      offsetY = 0,
      offsetZ = 0,
    ) => {
      const posArr = target === 'opaque' ? opaquePos : target === 'water' ? waterPos : emissivePos;
      const normArr = target === 'opaque' ? opaqueNorm : target === 'water' ? waterNorm : emissiveNorm;
      const uvArr = target === 'opaque' ? opaqueUv : target === 'water' ? waterUv : emissiveUv;
      const colArr = target === 'opaque' ? opaqueCol : target === 'water' ? waterCol : emissiveCol;
      const idxArr = target === 'opaque' ? opaqueIdx : target === 'water' ? waterIdx : emissiveIdx;

      const face = FACES[faceIdx];
      const vStart = posArr.length / 3;
      const { u0, v0, u1, v1 } = getTileUV(tileIdx);
      const uvCoords = [
        [u0, v0],
        [u1, v0],
        [u1, v1],
        [u0, v1],
      ];

      for (let i = 0; i < 4; i++) {
        const c = face.corners[i];
        posArr.push(
          wx + offsetX + c[0] * scaleX,
          y + offsetY + c[1] * scaleY,
          wz + offsetZ + c[2] * scaleZ,
        );
        normArr.push(face.dir[0], face.dir[1], face.dir[2]);
        uvArr.push(uvCoords[i][0], uvCoords[i][1]);
        const b = shade * aos[i];
        colArr.push(b, b, b);
      }

      // Flip quad diagonal when AO differs to eliminate interpolation artifacts
      if (aos[0] + aos[2] > aos[1] + aos[3]) {
        idxArr.push(vStart, vStart + 1, vStart + 2, vStart, vStart + 2, vStart + 3);
      } else {
        idxArr.push(vStart + 1, vStart + 2, vStart + 3, vStart + 1, vStart + 3, vStart);
      }
    };

    for (let y = 0; y < CHUNK_HEIGHT; y++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wz = baseZ + lz;
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const wx = baseX + lx;
          const blockId = chunk.blocks[VoxelWorld.index(lx, y, lz)] as BlockId;
          if (blockId === BlockId.Air) continue;
          const def = BLOCKS[blockId];

          // Special slim geometry for Torches
          if (blockId === BlockId.Torch) {
            for (let f = 0; f < 6; f++) {
              pushFace(
                'emissive',
                wx,
                y,
                wz,
                f,
                def.textures.side,
                [1, 1, 1, 1],
                1.0,
                0.22,
                0.7,
                0.22,
                0.39,
                0.0,
                0.39,
              );
            }
            continue;
          }

          const isWaterOrGlass = blockId === BlockId.Water || blockId === BlockId.Glass;
          const target: 'opaque' | 'water' | 'emissive' = def.emissive
            ? 'emissive'
            : isWaterOrGlass
              ? 'water'
              : 'opaque';

          const isTopWater =
            blockId === BlockId.Water && this.getBlock(wx, y + 1, wz) !== BlockId.Water;

          for (let f = 0; f < 6; f++) {
            const face = FACES[f];
            const nx = wx + face.dir[0];
            const ny = y + face.dir[1];
            const nz = wz + face.dir[2];

            const neighbor = this.getBlock(nx, ny, nz);
            if (neighbor === blockId && isWaterOrGlass) continue;
            if (neighbor !== BlockId.Air) {
              const nDef = BLOCKS[neighbor];
              if (!nDef.transparent) continue;
              if (blockId === BlockId.Water && neighbor === BlockId.Water) continue;
            }

            // Compute vertex Ambient Occlusion for solid blocks
            let aos: [number, number, number, number] = [1, 1, 1, 1];
            if (target === 'opaque' && blockId !== BlockId.Leaves) {
              aos = face.corners.map((c) => {
                const su = c[0] * face.uAxis[0] + c[1] * face.uAxis[1] + c[2] * face.uAxis[2] === 1 ? 1 : -1;
                const sv = c[0] * face.vAxis[0] + c[1] * face.vAxis[1] + c[2] * face.vAxis[2] === 1 ? 1 : -1;

                // Determine plane signs relative to corner
                const uOff = face.uAxis[0] !== 0 ? (c[0] === 1 ? 1 : -1) : face.uAxis[1] !== 0 ? (c[1] === 1 ? 1 : -1) : c[2] === 1 ? 1 : -1;
                const vOff = face.vAxis[0] !== 0 ? (c[0] === 1 ? 1 : -1) : face.vAxis[1] !== 0 ? (c[1] === 1 ? 1 : -1) : c[2] === 1 ? 1 : -1;
                void su;
                void sv;

                const s1x = nx + Math.abs(face.uAxis[0]) * uOff;
                const s1y = ny + Math.abs(face.uAxis[1]) * uOff;
                const s1z = nz + Math.abs(face.uAxis[2]) * uOff;

                const s2x = nx + Math.abs(face.vAxis[0]) * vOff;
                const s2y = ny + Math.abs(face.vAxis[1]) * vOff;
                const s2z = nz + Math.abs(face.vAxis[2]) * vOff;

                const cx = nx + Math.abs(face.uAxis[0]) * uOff + Math.abs(face.vAxis[0]) * vOff;
                const cy = ny + Math.abs(face.uAxis[1]) * uOff + Math.abs(face.vAxis[1]) * vOff;
                const cz = nz + Math.abs(face.uAxis[2]) * uOff + Math.abs(face.vAxis[2]) * vOff;

                return this.vertexAO(
                  this.isOccluding(s1x, s1y, s1z),
                  this.isOccluding(s2x, s2y, s2z),
                  this.isOccluding(cx, cy, cz),
                );
              }) as [number, number, number, number];
            }

            const tileIdx = def.textures[face.faceKey];
            const yScale = isTopWater ? 0.86 : 1;
            pushFace(target, wx, y, wz, f, tileIdx, aos, face.shade, 1, yScale, 1, 0, 0, 0);
          }
        }
      }
    }

    const createMesh = (
      pos: number[],
      norm: number[],
      uv: number[],
      col: number[],
      idx: number[],
      mat: THREE.Material,
      castShadow: boolean,
      receiveShadow: boolean,
      renderOrder = 0,
    ): THREE.Mesh | null => {
      if (idx.length === 0) return null;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setIndex(idx);
      geo.computeBoundingSphere();

      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      mesh.renderOrder = renderOrder;
      this.group.add(mesh);
      return mesh;
    };

    chunk.meshes.opaque = createMesh(opaquePos, opaqueNorm, opaqueUv, opaqueCol, opaqueIdx, this.opaqueMat, true, true, 0);
    chunk.meshes.emissive = createMesh(emissivePos, emissiveNorm, emissiveUv, emissiveCol, emissiveIdx, this.emissiveMat, false, false, 0);
    chunk.meshes.water = createMesh(waterPos, waterNorm, waterUv, waterCol, waterIdx, this.waterMat, false, true, 2);
    chunk.dirty = false;
  }

  private disposeChunkMeshes(chunk: ChunkData) {
    const { opaque, water, emissive } = chunk.meshes;
    for (const m of [opaque, water, emissive]) {
      if (m) {
        this.group.remove(m);
        m.geometry.dispose();
      }
    }
    chunk.meshes = { opaque: null, water: null, emissive: null };
  }

  /**
   * Loads chunks within renderDistance around player and rebuilds dirty meshes (max 2 per frame for silky FPS).
   */
  public updateAround(px: number, pz: number, renderDistance: number, rebuildBudget = 3) {
    const pcx = Math.floor(px / CHUNK_SIZE);
    const pcz = Math.floor(pz / CHUNK_SIZE);

    const neededKeys = new Set<string>();
    const missing: { cx: number; cz: number; distSq: number }[] = [];

    for (let dx = -renderDistance; dx <= renderDistance; dx++) {
      for (let dz = -renderDistance; dz <= renderDistance; dz++) {
        if (dx * dx + dz * dz > renderDistance * renderDistance + 1) continue;
        const cx = pcx + dx;
        const cz = pcz + dz;
        const key = VoxelWorld.chunkKey(cx, cz);
        neededKeys.add(key);
        if (!this.chunks.has(key)) {
          missing.push({ cx, cz, distSq: dx * dx + dz * dz });
        }
      }
    }

    // Unload distant chunks
    for (const [key, chunk] of this.chunks.entries()) {
      if (!neededKeys.has(key)) {
        this.disposeChunkMeshes(chunk);
        this.chunks.delete(key);
      }
    }

    // Generate missing chunks closest-first
    missing.sort((a, b) => a.distSq - b.distSq);
    let generated = 0;
    for (const m of missing) {
      const chunk = this.generateChunk(m.cx, m.cz);
      this.chunks.set(VoxelWorld.chunkKey(m.cx, m.cz), chunk);
      // Mark neighbors dirty so border faces cull cleanly
      this.markDirty(m.cx - 1, m.cz);
      this.markDirty(m.cx + 1, m.cz);
      this.markDirty(m.cx, m.cz - 1);
      this.markDirty(m.cx, m.cz + 1);
      generated++;
      if (generated >= 4 && rebuildBudget < 10) break;
    }

    // Build dirty chunk meshes closest-first
    const dirtyChunks: { chunk: ChunkData; distSq: number }[] = [];
    for (const chunk of this.chunks.values()) {
      if (chunk.dirty) {
        const dx = chunk.cx - pcx;
        const dz = chunk.cz - pcz;
        dirtyChunks.push({ chunk, distSq: dx * dx + dz * dz });
      }
    }
    dirtyChunks.sort((a, b) => a.distSq - b.distSq);

    let built = 0;
    for (const item of dirtyChunks) {
      this.buildChunkMeshes(item.chunk);
      built++;
      if (built >= rebuildBudget) break;
    }
  }

  public prewarmAround(px: number, pz: number, renderDistance: number) {
    for (let i = 0; i < 6; i++) {
      this.updateAround(px, pz, renderDistance, 64);
    }
  }

  /**
   * Exact 3D Amanatides-Woo DDA voxel raycast.
   */
  public raycast(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist = 6.5,
  ): TargetBlockInfo | null {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);

    const stepX = dir.x >= 0 ? 1 : -1;
    const stepY = dir.y >= 0 ? 1 : -1;
    const stepZ = dir.z >= 0 ? 1 : -1;

    const tDeltaX = dir.x !== 0 ? Math.abs(1 / dir.x) : 1e9;
    const tDeltaY = dir.y !== 0 ? Math.abs(1 / dir.y) : 1e9;
    const tDeltaZ = dir.z !== 0 ? Math.abs(1 / dir.z) : 1e9;

    let tMaxX =
      dir.x !== 0
        ? ((dir.x > 0 ? x + 1 - origin.x : origin.x - x) * tDeltaX)
        : 1e9;
    let tMaxY =
      dir.y !== 0
        ? ((dir.y > 0 ? y + 1 - origin.y : origin.y - y) * tDeltaY)
        : 1e9;
    let tMaxZ =
      dir.z !== 0
        ? ((dir.z > 0 ? z + 1 - origin.z : origin.z - z) * tDeltaZ)
        : 1e9;

    let nx = 0;
    let ny = 0;
    let nz = 0;
    let dist = 0;

    for (let i = 0; i < 64; i++) {
      const b = this.getBlock(x, y, z);
      if (b !== BlockId.Air && !BLOCKS[b].liquid) {
        return { x, y, z, nx, ny, nz, blockId: b, distance: dist };
      }

      if (tMaxX < tMaxY) {
        if (tMaxX < tMaxZ) {
          dist = tMaxX;
          if (dist > maxDist) break;
          x += stepX;
          tMaxX += tDeltaX;
          nx = -stepX;
          ny = 0;
          nz = 0;
        } else {
          dist = tMaxZ;
          if (dist > maxDist) break;
          z += stepZ;
          tMaxZ += tDeltaZ;
          nx = 0;
          ny = 0;
          nz = -stepZ;
        }
      } else {
        if (tMaxY < tMaxZ) {
          dist = tMaxY;
          if (dist > maxDist) break;
          y += stepY;
          tMaxY += tDeltaY;
          nx = 0;
          ny = -stepY;
          nz = 0;
        } else {
          dist = tMaxZ;
          if (dist > maxDist) break;
          z += stepZ;
          tMaxZ += tDeltaZ;
          nx = 0;
          ny = 0;
          nz = -stepZ;
        }
      }
    }
    return null;
  }

  public dispose() {
    for (const chunk of this.chunks.values()) {
      this.disposeChunkMeshes(chunk);
    }
    this.chunks.clear();
    this.opaqueMat.dispose();
    this.waterMat.dispose();
    this.emissiveMat.dispose();
  }
}

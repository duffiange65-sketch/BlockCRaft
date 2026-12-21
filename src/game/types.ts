export type GameMode = 'survival' | 'creative';
export type TimeMode = 'dynamic' | 'day' | 'night';
export type TerrainPreset = 'default' | 'flat';

export enum BlockId {
  Air = 0,
  Grass = 1,
  Dirt = 2,
  Stone = 3,
  Cobble = 4,
  Log = 5,
  Planks = 6,
  Leaves = 7,
  Sand = 8,
  Sandstone = 9,
  Glass = 10,
  Bricks = 11,
  CoalOre = 12,
  IronOre = 13,
  GoldOre = 14,
  DiamondOre = 15,
  Obsidian = 16,
  Water = 17,
  Lava = 18,
  CraftingTable = 19,
  Torch = 20,
  TNT = 21,
  Snow = 22,
  Bedrock = 23,
  Glowstone = 24,
  Bookshelf = 25,
}

export type ItemCategory = 'block' | 'tool' | 'material' | 'food';

export type ItemId =
  | BlockId
  | 'stick'
  | 'coal'
  | 'iron_ingot'
  | 'gold_ingot'
  | 'diamond'
  | 'apple'
  | 'wood_pickaxe'
  | 'stone_pickaxe'
  | 'iron_pickaxe'
  | 'diamond_pickaxe'
  | 'wood_sword'
  | 'stone_sword'
  | 'iron_sword'
  | 'diamond_sword';

export interface InventorySlot {
  itemId: ItemId;
  count: number;
}

export interface BlockDefinition {
  id: BlockId;
  name: string;
  hardness: number; // seconds to break by hand (-1 = unbreakable)
  transparent: boolean;
  liquid: boolean;
  solid: boolean;
  emissive?: boolean;
  dropId?: ItemId;
  dropCount?: number;
  toolMultiplier?: 'pickaxe' | 'axe' | 'shovel';
  textures: {
    top: number;
    bottom: number;
    side: number;
  };
  colorHex: string; // particle & fallback tint
}

export interface ItemDefinition {
  id: ItemId;
  name: string;
  category: ItemCategory;
  maxStack: number;
  blockId?: BlockId;
  miningSpeed?: number; // multiplier for pickaxes
  damage?: number; // for swords
  foodRestore?: number;
}

export interface CraftingRecipe {
  id: string;
  result: InventorySlot;
  requiresTable: boolean;
  // Ingredients needed (shapeless or grid-based; we support structured 2x2/3x3 patterns + quick recipe book)
  pattern: (ItemId | null)[][];
}

export interface TargetBlockInfo {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  blockId: BlockId;
  distance: number;
}

export interface PlayerHudState {
  x: number;
  y: number;
  z: number;
  biome: string;
  health: number; // 0..20
  maxHealth: number;
  hunger: number; // 0..20
  maxHunger: number;
  isFlying: boolean;
  isUnderwater: boolean;
  isSprinting: boolean;
  dayCount: number;
  timeOfDay: number; // 0..1 (0.25 = noon, 0.75 = midnight)
  targetBlock: TargetBlockInfo | null;
  breakProgress: number; // 0..1
  fps: number;
}

export interface WorldSettings {
  seed: number;
  gameMode: GameMode;
  timeMode: TimeMode;
  terrainPreset: TerrainPreset;
  renderDistance: number; // in chunks radius (2..5)
  volume: number; // 0..1
  mouseSensitivity: number; // 0.3..2.0
  gamepadSensitivity?: number; // 0.4..2.5
}

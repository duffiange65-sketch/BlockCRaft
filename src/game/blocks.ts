import * as THREE from 'three';
import {
  BlockDefinition,
  BlockId,
  CraftingRecipe,
  ItemDefinition,
  ItemId,
} from './types';

/**
 * Procedural 16x16 pixel-art texture atlas (16x16 grid = 256 tiles max)
 * and complete registry of blocks, items, icons, and crafting recipes.
 */

export const ATLAS_GRID = 16;
export const TILE_SIZE = 16;

// Tile indices inside the 16x16 atlas
const T = {
  GRASS_TOP: 0,
  GRASS_SIDE: 1,
  DIRT: 2,
  STONE: 3,
  COBBLE: 4,
  LOG_TOP: 5,
  LOG_SIDE: 6,
  PLANKS: 7,
  LEAVES: 8,
  SAND: 9,
  SANDSTONE_TOP: 10,
  SANDSTONE_SIDE: 11,
  GLASS: 12,
  BRICKS: 13,
  COAL_ORE: 14,
  IRON_ORE: 15,
  GOLD_ORE: 16,
  DIAMOND_ORE: 17,
  OBSIDIAN: 18,
  WATER: 19,
  LAVA: 20,
  CRAFT_TOP: 21,
  CRAFT_SIDE: 22,
  TORCH: 23,
  TNT_TOP: 24,
  TNT_SIDE: 25,
  SNOW: 26,
  BEDROCK: 27,
  GLOWSTONE: 28,
  BOOKSHELF_SIDE: 29,
};

export const BLOCKS: Record<BlockId, BlockDefinition> = {
  [BlockId.Air]: {
    id: BlockId.Air,
    name: 'Air',
    hardness: 0,
    transparent: true,
    liquid: false,
    solid: false,
    textures: { top: 0, bottom: 0, side: 0 },
    colorHex: '#000000',
  },
  [BlockId.Grass]: {
    id: BlockId.Grass,
    name: "Bloc d'herbe",
    hardness: 0.6,
    transparent: false,
    liquid: false,
    solid: true,
    dropId: BlockId.Dirt,
    toolMultiplier: 'shovel',
    textures: { top: T.GRASS_TOP, bottom: T.DIRT, side: T.GRASS_SIDE },
    colorHex: '#5ca338',
  },
  [BlockId.Dirt]: {
    id: BlockId.Dirt,
    name: 'Terre',
    hardness: 0.5,
    transparent: false,
    liquid: false,
    solid: true,
    toolMultiplier: 'shovel',
    textures: { top: T.DIRT, bottom: T.DIRT, side: T.DIRT },
    colorHex: '#866043',
  },
  [BlockId.Stone]: {
    id: BlockId.Stone,
    name: 'Roche',
    hardness: 1.5,
    transparent: false,
    liquid: false,
    solid: true,
    dropId: BlockId.Cobble,
    toolMultiplier: 'pickaxe',
    textures: { top: T.STONE, bottom: T.STONE, side: T.STONE },
    colorHex: '#7f7f7f',
  },
  [BlockId.Cobble]: {
    id: BlockId.Cobble,
    name: 'Pierre taillée',
    hardness: 1.8,
    transparent: false,
    liquid: false,
    solid: true,
    toolMultiplier: 'pickaxe',
    textures: { top: T.COBBLE, bottom: T.COBBLE, side: T.COBBLE },
    colorHex: '#6c6c6c',
  },
  [BlockId.Log]: {
    id: BlockId.Log,
    name: 'Bûche de chêne',
    hardness: 1.2,
    transparent: false,
    liquid: false,
    solid: true,
    toolMultiplier: 'axe',
    textures: { top: T.LOG_TOP, bottom: T.LOG_TOP, side: T.LOG_SIDE },
    colorHex: '#6d5533',
  },
  [BlockId.Planks]: {
    id: BlockId.Planks,
    name: 'Planches de chêne',
    hardness: 1.0,
    transparent: false,
    liquid: false,
    solid: true,
    toolMultiplier: 'axe',
    textures: { top: T.PLANKS, bottom: T.PLANKS, side: T.PLANKS },
    colorHex: '#b8945f',
  },
  [BlockId.Leaves]: {
    id: BlockId.Leaves,
    name: 'Feuillage',
    hardness: 0.25,
    transparent: true,
    liquid: false,
    solid: true,
    textures: { top: T.LEAVES, bottom: T.LEAVES, side: T.LEAVES },
    colorHex: '#3e8428',
  },
  [BlockId.Sand]: {
    id: BlockId.Sand,
    name: 'Sable',
    hardness: 0.45,
    transparent: false,
    liquid: false,
    solid: true,
    toolMultiplier: 'shovel',
    textures: { top: T.SAND, bottom: T.SAND, side: T.SAND },
    colorHex: '#dfd39b',
  },
  [BlockId.Sandstone]: {
    id: BlockId.Sandstone,
    name: 'Grès',
    hardness: 1.1,
    transparent: false,
    liquid: false,
    solid: true,
    toolMultiplier: 'pickaxe',
    textures: { top: T.SANDSTONE_TOP, bottom: T.SANDSTONE_TOP, side: T.SANDSTONE_SIDE },
    colorHex: '#d8cb91',
  },
  [BlockId.Glass]: {
    id: BlockId.Glass,
    name: 'Verre',
    hardness: 0.3,
    transparent: true,
    liquid: false,
    solid: true,
    textures: { top: T.GLASS, bottom: T.GLASS, side: T.GLASS },
    colorHex: '#bde9f7',
  },
  [BlockId.Bricks]: {
    id: BlockId.Bricks,
    name: 'Briques',
    hardness: 1.8,
    transparent: false,
    liquid: false,
    solid: true,
    toolMultiplier: 'pickaxe',
    textures: { top: T.BRICKS, bottom: T.BRICKS, side: T.BRICKS },
    colorHex: '#9d4c3b',
  },
  [BlockId.CoalOre]: {
    id: BlockId.CoalOre,
    name: 'Minerai de charbon',
    hardness: 2.0,
    transparent: false,
    liquid: false,
    solid: true,
    dropId: 'coal',
    toolMultiplier: 'pickaxe',
    textures: { top: T.COAL_ORE, bottom: T.COAL_ORE, side: T.COAL_ORE },
    colorHex: '#464646',
  },
  [BlockId.IronOre]: {
    id: BlockId.IronOre,
    name: 'Minerai de fer',
    hardness: 2.4,
    transparent: false,
    liquid: false,
    solid: true,
    dropId: 'iron_ingot',
    toolMultiplier: 'pickaxe',
    textures: { top: T.IRON_ORE, bottom: T.IRON_ORE, side: T.IRON_ORE },
    colorHex: '#b8967c',
  },
  [BlockId.GoldOre]: {
    id: BlockId.GoldOre,
    name: "Minerai d'or",
    hardness: 2.6,
    transparent: false,
    liquid: false,
    solid: true,
    dropId: 'gold_ingot',
    toolMultiplier: 'pickaxe',
    textures: { top: T.GOLD_ORE, bottom: T.GOLD_ORE, side: T.GOLD_ORE },
    colorHex: '#ebd147',
  },
  [BlockId.DiamondOre]: {
    id: BlockId.DiamondOre,
    name: 'Minerai de diamant',
    hardness: 3.2,
    transparent: false,
    liquid: false,
    solid: true,
    dropId: 'diamond',
    toolMultiplier: 'pickaxe',
    textures: { top: T.DIAMOND_ORE, bottom: T.DIAMOND_ORE, side: T.DIAMOND_ORE },
    colorHex: '#4de4e6',
  },
  [BlockId.Obsidian]: {
    id: BlockId.Obsidian,
    name: 'Obsidienne',
    hardness: 6.0,
    transparent: false,
    liquid: false,
    solid: true,
    toolMultiplier: 'pickaxe',
    textures: { top: T.OBSIDIAN, bottom: T.OBSIDIAN, side: T.OBSIDIAN },
    colorHex: '#251a33',
  },
  [BlockId.Water]: {
    id: BlockId.Water,
    name: 'Eau',
    hardness: -1,
    transparent: true,
    liquid: true,
    solid: false,
    textures: { top: T.WATER, bottom: T.WATER, side: T.WATER },
    colorHex: '#2b6ef2',
  },
  [BlockId.Lava]: {
    id: BlockId.Lava,
    name: 'Lave',
    hardness: -1,
    transparent: false,
    liquid: true,
    solid: false,
    emissive: true,
    textures: { top: T.LAVA, bottom: T.LAVA, side: T.LAVA },
    colorHex: '#ea5c14',
  },
  [BlockId.CraftingTable]: {
    id: BlockId.CraftingTable,
    name: 'Établi',
    hardness: 1.2,
    transparent: false,
    liquid: false,
    solid: true,
    toolMultiplier: 'axe',
    textures: { top: T.CRAFT_TOP, bottom: T.PLANKS, side: T.CRAFT_SIDE },
    colorHex: '#a37143',
  },
  [BlockId.Torch]: {
    id: BlockId.Torch,
    name: 'Torche',
    hardness: 0.1,
    transparent: true,
    liquid: false,
    solid: false,
    emissive: true,
    textures: { top: T.TORCH, bottom: T.TORCH, side: T.TORCH },
    colorHex: '#ffbe3d',
  },
  [BlockId.TNT]: {
    id: BlockId.TNT,
    name: 'TNT',
    hardness: 0.3,
    transparent: false,
    liquid: false,
    solid: true,
    textures: { top: T.TNT_TOP, bottom: T.TNT_TOP, side: T.TNT_SIDE },
    colorHex: '#d93829',
  },
  [BlockId.Snow]: {
    id: BlockId.Snow,
    name: 'Neige',
    hardness: 0.35,
    transparent: false,
    liquid: false,
    solid: true,
    toolMultiplier: 'shovel',
    textures: { top: T.SNOW, bottom: T.SNOW, side: T.SNOW },
    colorHex: '#eef5f8',
  },
  [BlockId.Bedrock]: {
    id: BlockId.Bedrock,
    name: 'Bedrock',
    hardness: -1,
    transparent: false,
    liquid: false,
    solid: true,
    textures: { top: T.BEDROCK, bottom: T.BEDROCK, side: T.BEDROCK },
    colorHex: '#333333',
  },
  [BlockId.Glowstone]: {
    id: BlockId.Glowstone,
    name: 'Pierre lumineuse',
    hardness: 0.6,
    transparent: false,
    liquid: false,
    solid: true,
    emissive: true,
    textures: { top: T.GLOWSTONE, bottom: T.GLOWSTONE, side: T.GLOWSTONE },
    colorHex: '#f6d268',
  },
  [BlockId.Bookshelf]: {
    id: BlockId.Bookshelf,
    name: 'Bibliothèque',
    hardness: 1.0,
    transparent: false,
    liquid: false,
    solid: true,
    toolMultiplier: 'axe',
    textures: { top: T.PLANKS, bottom: T.PLANKS, side: T.BOOKSHELF_SIDE },
    colorHex: '#946e42',
  },
};

export const ITEMS: Record<string, ItemDefinition> = {};

// Register all placeable blocks as items
for (const block of Object.values(BLOCKS)) {
  if (block.id === BlockId.Air) continue;
  ITEMS[String(block.id)] = {
    id: block.id,
    name: block.name,
    category: 'block',
    maxStack: 64,
    blockId: block.id,
  };
}

// Register materials, food, and tools
const EXTRA_ITEMS: ItemDefinition[] = [
  { id: 'stick', name: 'Bâton', category: 'material', maxStack: 64 },
  { id: 'coal', name: 'Charbon', category: 'material', maxStack: 64 },
  { id: 'iron_ingot', name: 'Lingot de fer', category: 'material', maxStack: 64 },
  { id: 'gold_ingot', name: "Lingot d'or", category: 'material', maxStack: 64 },
  { id: 'diamond', name: 'Diamant', category: 'material', maxStack: 64 },
  { id: 'apple', name: 'Pomme', category: 'food', maxStack: 16, foodRestore: 5 },
  { id: 'wood_pickaxe', name: 'Pioche en bois', category: 'tool', maxStack: 1, miningSpeed: 2.2 },
  { id: 'stone_pickaxe', name: 'Pioche en pierre', category: 'tool', maxStack: 1, miningSpeed: 3.6 },
  { id: 'iron_pickaxe', name: 'Pioche en fer', category: 'tool', maxStack: 1, miningSpeed: 5.5 },
  { id: 'diamond_pickaxe', name: 'Pioche en diamant', category: 'tool', maxStack: 1, miningSpeed: 8.5 },
  { id: 'wood_sword', name: 'Épée en bois', category: 'tool', maxStack: 1, damage: 4 },
  { id: 'stone_sword', name: 'Épée en pierre', category: 'tool', maxStack: 1, damage: 5 },
  { id: 'iron_sword', name: 'Épée en fer', category: 'tool', maxStack: 1, damage: 7 },
  { id: 'diamond_sword', name: 'Épée en diamant', category: 'tool', maxStack: 1, damage: 9 },
];

for (const item of EXTRA_ITEMS) {
  ITEMS[String(item.id)] = item;
}

export function getItemDef(id: ItemId): ItemDefinition | undefined {
  return ITEMS[String(id)];
}

export const RECIPES: CraftingRecipe[] = [
  {
    id: 'planks',
    result: { itemId: BlockId.Planks, count: 4 },
    requiresTable: false,
    pattern: [[BlockId.Log]],
  },
  {
    id: 'sticks',
    result: { itemId: 'stick', count: 4 },
    requiresTable: false,
    pattern: [[BlockId.Planks], [BlockId.Planks]],
  },
  {
    id: 'crafting_table',
    result: { itemId: BlockId.CraftingTable, count: 1 },
    requiresTable: false,
    pattern: [
      [BlockId.Planks, BlockId.Planks],
      [BlockId.Planks, BlockId.Planks],
    ],
  },
  {
    id: 'torch',
    result: { itemId: BlockId.Torch, count: 4 },
    requiresTable: false,
    pattern: [['coal'], ['stick']],
  },
  {
    id: 'sandstone',
    result: { itemId: BlockId.Sandstone, count: 2 },
    requiresTable: false,
    pattern: [
      [BlockId.Sand, BlockId.Sand],
      [BlockId.Sand, BlockId.Sand],
    ],
  },
  {
    id: 'wood_pickaxe',
    result: { itemId: 'wood_pickaxe', count: 1 },
    requiresTable: true,
    pattern: [
      [BlockId.Planks, BlockId.Planks, BlockId.Planks],
      [null, 'stick', null],
      [null, 'stick', null],
    ],
  },
  {
    id: 'stone_pickaxe',
    result: { itemId: 'stone_pickaxe', count: 1 },
    requiresTable: true,
    pattern: [
      [BlockId.Cobble, BlockId.Cobble, BlockId.Cobble],
      [null, 'stick', null],
      [null, 'stick', null],
    ],
  },
  {
    id: 'iron_pickaxe',
    result: { itemId: 'iron_pickaxe', count: 1 },
    requiresTable: true,
    pattern: [
      ['iron_ingot', 'iron_ingot', 'iron_ingot'],
      [null, 'stick', null],
      [null, 'stick', null],
    ],
  },
  {
    id: 'diamond_pickaxe',
    result: { itemId: 'diamond_pickaxe', count: 1 },
    requiresTable: true,
    pattern: [
      ['diamond', 'diamond', 'diamond'],
      [null, 'stick', null],
      [null, 'stick', null],
    ],
  },
  {
    id: 'wood_sword',
    result: { itemId: 'wood_sword', count: 1 },
    requiresTable: true,
    pattern: [[BlockId.Planks], [BlockId.Planks], ['stick']],
  },
  {
    id: 'stone_sword',
    result: { itemId: 'stone_sword', count: 1 },
    requiresTable: true,
    pattern: [[BlockId.Cobble], [BlockId.Cobble], ['stick']],
  },
  {
    id: 'iron_sword',
    result: { itemId: 'iron_sword', count: 1 },
    requiresTable: true,
    pattern: [['iron_ingot'], ['iron_ingot'], ['stick']],
  },
  {
    id: 'diamond_sword',
    result: { itemId: 'diamond_sword', count: 1 },
    requiresTable: true,
    pattern: [['diamond'], ['diamond'], ['stick']],
  },
  {
    id: 'tnt',
    result: { itemId: BlockId.TNT, count: 1 },
    requiresTable: true,
    pattern: [
      [BlockId.Sand, 'coal', BlockId.Sand],
      ['coal', BlockId.Sand, 'coal'],
      [BlockId.Sand, 'coal', BlockId.Sand],
    ],
  },
  {
    id: 'bricks',
    result: { itemId: BlockId.Bricks, count: 4 },
    requiresTable: false,
    pattern: [
      [BlockId.Dirt, BlockId.Stone],
      [BlockId.Stone, BlockId.Dirt],
    ],
  },
  {
    id: 'glass',
    result: { itemId: BlockId.Glass, count: 4 },
    requiresTable: false,
    pattern: [
      [BlockId.Sand, 'coal'],
    ],
  },
  {
    id: 'glowstone',
    result: { itemId: BlockId.Glowstone, count: 2 },
    requiresTable: true,
    pattern: [
      [BlockId.Torch, BlockId.Glass],
      [BlockId.Glass, BlockId.Torch],
    ],
  },
  {
    id: 'bookshelf',
    result: { itemId: BlockId.Bookshelf, count: 1 },
    requiresTable: true,
    pattern: [
      [BlockId.Planks, BlockId.Planks, BlockId.Planks],
      [BlockId.Dirt, BlockId.Bricks, BlockId.Dirt],
      [BlockId.Planks, BlockId.Planks, BlockId.Planks],
    ],
  },
];

// Trim empty rows/cols of a crafting grid and match against recipes
export function matchCraftingGrid(
  grid: (ItemId | null)[][],
): CraftingRecipe | null {
  let minR = grid.length;
  let maxR = -1;
  let minC = grid[0].length;
  let maxC = -1;

  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] !== null) {
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      }
    }
  }
  if (maxR === -1) return null;

  const h = maxR - minR + 1;
  const w = maxC - minC + 1;

  for (const recipe of RECIPES) {
    const rh = recipe.pattern.length;
    const rw = recipe.pattern[0].length;
    if (rh !== h || rw !== w) continue;

    let match = true;
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        if (grid[minR + r][minC + c] !== recipe.pattern[r][c]) {
          match = false;
          break;
        }
      }
      if (!match) break;
    }
    if (match) return recipe;
  }
  return null;
}

// ---------- Procedural 16x16 Pixel-Art Atlas Builder ----------

let cachedAtlasCanvas: HTMLCanvasElement | null = null;
let cachedAtlasTexture: THREE.CanvasTexture | null = null;
const iconCache = new Map<string, string>();

function prng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 1000) / 1000;
  };
}

function drawTile(
  ctx: CanvasRenderingContext2D,
  tileIndex: number,
  drawer: (px: (x: number, y: number, color: string) => void) => void,
) {
  const tx = (tileIndex % ATLAS_GRID) * TILE_SIZE;
  const ty = Math.floor(tileIndex / ATLAS_GRID) * TILE_SIZE;
  const px = (x: number, y: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(tx + x, ty + y, 1, 1);
  };
  drawer(px);
}

function fillNoiseTile(
  ctx: CanvasRenderingContext2D,
  tileIndex: number,
  palette: string[],
  seed: number,
) {
  const rand = prng(seed);
  drawTile(ctx, tileIndex, (px) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const c = palette[Math.floor(rand() * palette.length)];
        px(x, y, c);
      }
    }
  });
}

export function buildAtlasCanvas(): HTMLCanvasElement {
  if (cachedAtlasCanvas) return cachedAtlasCanvas;

  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_GRID * TILE_SIZE;
  canvas.height = ATLAS_GRID * TILE_SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  // Grass Top
  fillNoiseTile(ctx, T.GRASS_TOP, ['#599d34', '#63ab3a', '#4f8f2d', '#6db442', '#52932f'], 11);

  // Dirt
  fillNoiseTile(ctx, T.DIRT, ['#866043', '#79553a', '#936a4b', '#6d4c34', '#8b6346'], 22);

  // Grass Side (top 3-5 pixels green overhang, dirt below)
  {
    const rand = prng(33);
    const dirtPal = ['#866043', '#79553a', '#936a4b', '#6d4c34'];
    const grassPal = ['#599d34', '#63ab3a', '#4f8f2d', '#6db442'];
    drawTile(ctx, T.GRASS_SIDE, (px) => {
      for (let x = 0; x < 16; x++) {
        const depth = 2 + Math.floor(rand() * 3);
        for (let y = 0; y < 16; y++) {
          if (y <= depth) {
            px(x, y, grassPal[Math.floor(rand() * grassPal.length)]);
          } else {
            px(x, y, dirtPal[Math.floor(rand() * dirtPal.length)]);
          }
        }
      }
    });
  }

  // Stone
  fillNoiseTile(ctx, T.STONE, ['#7d7d7d', '#868686', '#727272', '#8e8e8e', '#6b6b6b'], 44);

  // Cobblestone
  {
    const rand = prng(55);
    const pal = ['#6e6e6e', '#7c7c7c', '#5e5e5e', '#868686'];
    drawTile(ctx, T.COBBLE, (px) => {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const mortar = y % 4 === 0 || (x + (Math.floor(y / 4) % 2) * 3) % 6 === 0;
          px(x, y, mortar ? '#4c4c4c' : pal[Math.floor(rand() * pal.length)]);
        }
      }
    });
  }

  // Log Top (tree rings)
  drawTile(ctx, T.LOG_TOP, (px) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const dx = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
        if (dx > 6.5) px(x, y, '#594227');
        else if (dx > 5.0) px(x, y, '#b8945f');
        else if (dx > 3.5) px(x, y, '#9b7745');
        else if (dx > 2.0) px(x, y, '#bc9862');
        else px(x, y, '#8f6b3a');
      }
    }
  });

  // Log Side (bark)
  {
    const rand = prng(66);
    const pal = ['#674f30', '#584226', '#735836', '#4d3921'];
    drawTile(ctx, T.LOG_SIDE, (px) => {
      for (let x = 0; x < 16; x++) {
        const stripe = x % 3 === 0 ? 1 : 0;
        for (let y = 0; y < 16; y++) {
          px(x, y, pal[(Math.floor(rand() * 2) + stripe) % pal.length]);
        }
      }
    });
  }

  // Planks
  {
    const rand = prng(77);
    const pal = ['#b8945f', '#ad8853', '#c29f69', '#a47f4b'];
    drawTile(ctx, T.PLANKS, (px) => {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          if (y % 4 === 0) px(x, y, '#816236');
          else if ((x + Math.floor(y / 4) * 5) % 11 === 0) px(x, y, '#8f6e3f');
          else px(x, y, pal[Math.floor(rand() * pal.length)]);
        }
      }
    });
  }

  // Leaves
  {
    const rand = prng(88);
    const pal = ['#3b8025', '#47942e', '#2f6a1d', '#50a236'];
    drawTile(ctx, T.LEAVES, (px) => {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          if (rand() < 0.18) continue; // alpha cutout holes!
          px(x, y, pal[Math.floor(rand() * pal.length)]);
        }
      }
    });
  }

  // Sand
  fillNoiseTile(ctx, T.SAND, ['#dfd39b', '#e6dbab', '#d5c78c', '#d8cb91'], 99);

  // Sandstone Top & Side
  fillNoiseTile(ctx, T.SANDSTONE_TOP, ['#dfd39b', '#d2c489', '#e5daaa'], 101);
  {
    const rand = prng(102);
    drawTile(ctx, T.SANDSTONE_SIDE, (px) => {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          if (y === 3 || y === 10) px(x, y, '#bcae74');
          else if (y < 3) px(x, y, rand() > 0.5 ? '#e4d9a6' : '#d8cb91');
          else px(x, y, rand() > 0.5 ? '#d4c58a' : '#cbb97d');
        }
      }
    });
  }

  // Glass
  drawTile(ctx, T.GLASS, (px) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        if (x === 0 || y === 0 || x === 15 || y === 15) {
          px(x, y, 'rgba(186, 232, 245, 0.92)');
        } else if ((x === 3 && y >= 2 && y <= 5) || (x === 4 && y === 2) || (x === 11 && y >= 10 && y <= 12)) {
          px(x, y, 'rgba(255, 255, 255, 0.78)');
        } else {
          px(x, y, 'rgba(170, 224, 245, 0.18)');
        }
      }
    }
  });

  // Bricks
  {
    const rand = prng(111);
    const pal = ['#9b4838', '#a65140', '#8d4031', '#ae5a48'];
    drawTile(ctx, T.BRICKS, (px) => {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const mortar = y % 4 === 0 || (x + (Math.floor(y / 4) % 2) * 4) % 8 === 0;
          px(x, y, mortar ? '#c6c2b8' : pal[Math.floor(rand() * pal.length)]);
        }
      }
    });
  }

  // Ores on Stone base
  const drawOre = (tileIndex: number, speckPalette: string[], seed: number) => {
    fillNoiseTile(ctx, tileIndex, ['#7d7d7d', '#868686', '#727272', '#6b6b6b'], seed);
    const rand = prng(seed + 500);
    drawTile(ctx, tileIndex, (px) => {
      for (let i = 0; i < 10; i++) {
        const cx = 2 + Math.floor(rand() * 11);
        const cy = 2 + Math.floor(rand() * 11);
        const c1 = speckPalette[0];
        const c2 = speckPalette[1] ?? c1;
        px(cx, cy, c1);
        px(cx + 1, cy, c2);
        if (rand() > 0.4) px(cx, cy + 1, c1);
      }
    });
  };
  drawOre(T.COAL_ORE, ['#242424', '#383838'], 121);
  drawOre(T.IRON_ORE, ['#d2aa8b', '#b88b6d'], 122);
  drawOre(T.GOLD_ORE, ['#f7dc44', '#d9a71c'], 123);
  drawOre(T.DIAMOND_ORE, ['#54eff0', '#2bc2cb'], 124);

  // Obsidian
  fillNoiseTile(ctx, T.OBSIDIAN, ['#1b1226', '#261a36', '#140c1c', '#322247'], 130);

  // Water
  fillNoiseTile(
    ctx,
    T.WATER,
    ['rgba(43, 110, 242, 0.78)', 'rgba(55, 125, 250, 0.78)', 'rgba(36, 98, 224, 0.78)'],
    140,
  );

  // Lava
  fillNoiseTile(ctx, T.LAVA, ['#ea5c14', '#f78820', '#fcd238', '#cf4108'], 150);

  // Crafting Table Top & Side
  drawTile(ctx, T.CRAFT_TOP, (px) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        if (x === 0 || y === 0 || x === 15 || y === 15) px(x, y, '#694827');
        else if (x === 5 || x === 10 || y === 5 || y === 10) px(x, y, '#4a3219');
        else px(x, y, (x + y) % 2 === 0 ? '#a87643' : '#9c6c3b');
      }
    }
  });
  drawTile(ctx, T.CRAFT_SIDE, (px) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        if (y < 3) px(x, y, '#6f4b28');
        else if ((x === 4 || x === 11) && y >= 5 && y <= 11) px(x, y, '#595959');
        else if (y === 6 && x >= 4 && x <= 11) px(x, y, '#8c8c8c');
        else px(x, y, y % 4 === 0 ? '#816236' : '#b8945f');
      }
    }
  });

  // Torch
  drawTile(ctx, T.TORCH, (px) => {
    for (let y = 4; y < 16; y++) {
      for (let x = 6; x < 10; x++) {
        if (y < 7) px(x, y, y === 4 ? '#fff6a6' : '#ff991f');
        else px(x, y, x === 7 ? '#9c7140' : '#7a552c');
      }
    }
  });

  // TNT Top & Side
  drawTile(ctx, T.TNT_TOP, (px) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const ring = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
        if (ring < 2.2) px(x, y, '#383838');
        else px(x, y, (x + y) % 2 === 0 ? '#cb3c2c' : '#b53324');
      }
    }
  });
  drawTile(ctx, T.TNT_SIDE, (px) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        if (y >= 5 && y <= 10) {
          // White band with dark TNT marks
          const isLetter =
            (y === 6 && (x >= 2 && x <= 4 || x === 6 || x === 9 || (x >= 11 && x <= 13))) ||
            (y >= 7 && y <= 9 && (x === 3 || x === 6 || x === 9 || x === 12)) ||
            (y === 7 && x === 7) ||
            (y === 8 && x === 8);
          px(x, y, isLetter ? '#1e1e1e' : '#f1efe7');
        } else {
          px(x, y, x % 2 === 0 ? '#d23b2a' : '#b93122');
        }
      }
    }
  });

  // Snow
  fillNoiseTile(ctx, T.SNOW, ['#f4f9fc', '#e9f2f7', '#ffffff', '#dde9f0'], 180);

  // Bedrock
  fillNoiseTile(ctx, T.BEDROCK, ['#1e1e1e', '#3a3a3a', '#4d4d4d', '#292929', '#121212'], 190);

  // Glowstone
  fillNoiseTile(ctx, T.GLOWSTONE, ['#f7d96e', '#e5b23e', '#fff3a8', '#bd8728'], 200);

  // Bookshelf Side
  {
    const bookColors = ['#b43b3b', '#3b73b4', '#4a9b46', '#c29936', '#7b4fa3'];
    const rand = prng(210);
    drawTile(ctx, T.BOOKSHELF_SIDE, (px) => {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          if (y === 0 || y === 7 || y === 8 || y === 15) {
            px(x, y, '#9c7744');
          } else if (x === 0 || x === 15) {
            px(x, y, '#8a6637');
          } else if (y === 1 || y === 9) {
            px(x, y, '#291f16');
          } else {
            const bookIdx = Math.floor((x + (y > 8 ? 2 : 0)) / 2) % bookColors.length;
            const c = bookColors[(bookIdx + (y > 8 ? 2 : 0)) % bookColors.length];
            px(x, y, y === 3 || y === 11 ? '#e2d7be' : rand() > 0.1 ? c : '#2d241b');
          }
        }
      }
    });
  }

  cachedAtlasCanvas = canvas;
  return canvas;
}

export function getAtlasTexture(renderer?: THREE.WebGLRenderer): THREE.CanvasTexture {
  if (!cachedAtlasTexture) {
    const canvas = buildAtlasCanvas();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    if (renderer) {
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    }
    tex.needsUpdate = true;
    cachedAtlasTexture = tex;
  }
  return cachedAtlasTexture;
}

export function getTileUV(tileIndex: number): { u0: number; v0: number; u1: number; v1: number } {
  const col = tileIndex % ATLAS_GRID;
  const row = Math.floor(tileIndex / ATLAS_GRID);
  const step = 1 / ATLAS_GRID;
  // Tiny inset avoids neighbor bleeding on GPU rasterizers
  const eps = 0.0008;
  const u0 = col * step + eps;
  const u1 = (col + 1) * step - eps;
  const v1 = 1 - row * step - eps;
  const v0 = 1 - (row + 1) * step + eps;
  return { u0, v0, u1, v1 };
}

/**
 * Generates crisp 2D isometric cube or pixel-art item icons as data URLs for HUD/inventory.
 */
export function getItemIconUrl(itemId: ItemId): string {
  const key = String(itemId);
  const existing = iconCache.get(key);
  if (existing) return existing;

  const size = 48;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const atlas = buildAtlasCanvas();

  if (typeof itemId === 'number' && BLOCKS[itemId]) {
    const b = BLOCKS[itemId];
    if (itemId === BlockId.Torch) {
      const tx = (b.textures.side % ATLAS_GRID) * TILE_SIZE;
      const ty = Math.floor(b.textures.side / ATLAS_GRID) * TILE_SIZE;
      ctx.drawImage(atlas, tx, ty, 16, 16, 6, 4, 36, 38);
    } else {
      // Draw crisp isometric 3-face cube preview
      const drawFace = (tileIdx: number, a: number, bSkew: number, cSkew: number, d: number, e: number, f: number, shade: string | null) => {
        const tx = (tileIdx % ATLAS_GRID) * TILE_SIZE;
        const ty = Math.floor(tileIdx / ATLAS_GRID) * TILE_SIZE;
        ctx.save();
        ctx.setTransform(a, bSkew, cSkew, d, e, f);
        ctx.drawImage(atlas, tx, ty, 16, 16, 0, 0, 16, 16);
        if (shade) {
          ctx.fillStyle = shade;
          ctx.fillRect(0, 0, 16, 16);
        }
        ctx.restore();
      };
      // Top face
      drawFace(b.textures.top, 1.15, 0.55, -1.15, 0.55, 24, 5, null);
      // Left face
      drawFace(b.textures.side, 1.15, 0.55, 0, 1.25, 5.6, 13.8, 'rgba(0,0,0,0.14)');
      // Right face
      drawFace(b.textures.side, 1.15, -0.55, 0, 1.25, 24, 22.6, 'rgba(0,0,0,0.34)');
    }
  } else {
    // Draw crisp pixel-art sprites for tools & materials on a 16x16 grid scaled to 48x48
    const p = (x: number, y: number, color: string, w = 1, h = 1) => {
      ctx.fillStyle = color;
      ctx.fillRect(x * 3, y * 3, w * 3, h * 3);
    };

    const drawPickaxe = (headColor: string, highlight: string) => {
      for (let i = 3; i <= 12; i++) {
        p(i, 15 - i, '#7d552d');
      }
      // Head
      p(4, 2, headColor, 6, 2);
      p(10, 3, headColor, 3, 2);
      p(12, 5, headColor, 2, 4);
      p(5, 2, highlight, 4, 1);
      p(11, 4, highlight, 1, 2);
    };

    const drawSword = (blade: string, edge: string, hilt: string) => {
      p(2, 13, '#6b4926', 2, 2);
      p(4, 11, hilt, 2, 2);
      p(3, 10, hilt, 1, 1);
      p(6, 12, hilt, 1, 1);
      for (let i = 0; i < 8; i++) {
        p(6 + i, 9 - i, blade, 2, 2);
        p(6 + i, 9 - i, edge, 1, 1);
      }
    };

    switch (itemId) {
      case 'stick':
        for (let i = 3; i <= 12; i++) p(i, 15 - i, i % 2 === 0 ? '#8c6239' : '#6e4b28', 2, 1);
        break;
      case 'coal':
        p(4, 5, '#2b2b2b', 8, 6);
        p(5, 4, '#3e3e3e', 6, 8);
        p(6, 6, '#525252', 2, 2);
        break;
      case 'iron_ingot':
        p(3, 6, '#b8b8b8', 10, 4);
        p(4, 5, '#e2e2e2', 8, 3);
        p(5, 5, '#ffffff', 5, 1);
        break;
      case 'gold_ingot':
        p(3, 6, '#d9a71c', 10, 4);
        p(4, 5, '#f7dc44', 8, 3);
        p(5, 5, '#fff6a6', 5, 1);
        break;
      case 'diamond':
        p(5, 3, '#33d2db', 6, 10);
        p(3, 5, '#59f2f7', 10, 6);
        p(5, 5, '#c4ffff', 3, 3);
        break;
      case 'apple':
        p(7, 2, '#5c3c1e', 1, 2);
        p(8, 2, '#52a331', 2, 1);
        p(4, 4, '#d92b2b', 8, 8);
        p(3, 5, '#b82020', 10, 6);
        p(5, 5, '#ff7878', 2, 2);
        break;
      case 'wood_pickaxe':
        drawPickaxe('#9e7442', '#bf925a');
        break;
      case 'stone_pickaxe':
        drawPickaxe('#7a7a7a', '#a6a6a6');
        break;
      case 'iron_pickaxe':
        drawPickaxe('#c9c9c9', '#ffffff');
        break;
      case 'diamond_pickaxe':
        drawPickaxe('#2cd5df', '#a6fbff');
        break;
      case 'wood_sword':
        drawSword('#9e7442', '#bf925a', '#6b4926');
        break;
      case 'stone_sword':
        drawSword('#7a7a7a', '#a6a6a6', '#5e4022');
        break;
      case 'iron_sword':
        drawSword('#d4d4d4', '#ffffff', '#6b4926');
        break;
      case 'diamond_sword':
        drawSword('#2cd5df', '#a6fbff', '#6b4926');
        break;
    }
  }

  const url = c.toDataURL();
  iconCache.set(key, url);
  return url;
}

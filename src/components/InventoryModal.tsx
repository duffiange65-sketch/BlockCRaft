import React, { useMemo, useState } from 'react';
import { Hammer, X } from 'lucide-react';
import { getItemDef, ITEMS, matchCraftingGrid, RECIPES } from '../game/blocks';
import { CraftingRecipe, GameMode, InventorySlot, ItemId } from '../game/types';
import { ItemIcon } from './ItemIcon';

interface InventoryModalProps {
  gameMode: GameMode;
  useCraftingTable: boolean;
  hotbar: (InventorySlot | null)[];
  backpack: (InventorySlot | null)[];
  onUpdateInventory: (
    nextHotbar: (InventorySlot | null)[],
    nextBackpack: (InventorySlot | null)[],
  ) => void;
  onSelectHotbar: (idx: number) => void;
  onClose: () => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  gameMode,
  useCraftingTable,
  hotbar,
  backpack,
  onUpdateInventory,
  onSelectHotbar,
  onClose,
}) => {
  const gridDim = useCraftingTable ? 3 : 2;
  const [craftGrid, setCraftGrid] = useState<(InventorySlot | null)[][]>(() =>
    Array.from({ length: gridDim }, () => Array.from({ length: gridDim }, () => null)),
  );
  const [heldSlot, setHeldSlot] = useState<InventorySlot | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const allItems = useMemo(() => Object.values(ITEMS), []);
  const filteredCreativeItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter((item) => item.name.toLowerCase().includes(q));
  }, [allItems, searchQuery]);

  // Count total items player has in backpack + hotbar for quick-craft availability
  const itemCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of [...hotbar, ...backpack]) {
      if (!s) continue;
      const k = String(s.itemId);
      counts.set(k, (counts.get(k) ?? 0) + s.count);
    }
    return counts;
  }, [hotbar, backpack]);

  const matchedRecipe = useMemo(() => {
    const idGrid = craftGrid.map((row) => row.map((cell) => (cell ? cell.itemId : null)));
    const found = matchCraftingGrid(idGrid);
    if (!found) return null;
    if (found.requiresTable && !useCraftingTable) return null;
    return found;
  }, [craftGrid, useCraftingTable]);

  // Return items still in crafting grid back to inventory before closing
  const handleClose = () => {
    const nextHotbar = hotbar.map((s) => (s ? { ...s } : null));
    const nextBackpack = backpack.map((s) => (s ? { ...s } : null));

    const returnItem = (slot: InventorySlot | null) => {
      if (!slot) return;
      const def = getItemDef(slot.itemId);
      const maxStack = def?.maxStack ?? 64;
      let rem = slot.count;
      for (const arr of [nextHotbar, nextBackpack]) {
        for (let i = 0; i < arr.length && rem > 0; i++) {
          const cur = arr[i];
          if (cur && cur.itemId === slot.itemId && cur.count < maxStack) {
            const add = Math.min(rem, maxStack - cur.count);
            cur.count += add;
            rem -= add;
          }
        }
      }
      for (const arr of [nextHotbar, nextBackpack]) {
        for (let i = 0; i < arr.length && rem > 0; i++) {
          if (!arr[i]) {
            const add = Math.min(rem, maxStack);
            arr[i] = { itemId: slot.itemId, count: add };
            rem -= add;
          }
        }
      }
    };

    returnItem(heldSlot);
    for (const row of craftGrid) {
      for (const cell of row) returnItem(cell);
    }
    onUpdateInventory(nextHotbar, nextBackpack);
    onClose();
  };

  const handleSlotClick = (
    listType: 'hotbar' | 'backpack',
    idx: number,
    rightClick = false,
  ) => {
    const nextHotbar = hotbar.map((s) => (s ? { ...s } : null));
    const nextBackpack = backpack.map((s) => (s ? { ...s } : null));
    const arr = listType === 'hotbar' ? nextHotbar : nextBackpack;
    const current = arr[idx];

    if (!heldSlot) {
      if (!current) return;
      if (rightClick && current.count > 1) {
        const half = Math.ceil(current.count / 2);
        setHeldSlot({ itemId: current.itemId, count: half });
        current.count -= half;
      } else {
        setHeldSlot(current);
        arr[idx] = null;
      }
    } else {
      const maxStack = getItemDef(heldSlot.itemId)?.maxStack ?? 64;
      if (!current) {
        if (rightClick && heldSlot.count > 1) {
          arr[idx] = { itemId: heldSlot.itemId, count: 1 };
          setHeldSlot({ itemId: heldSlot.itemId, count: heldSlot.count - 1 });
        } else {
          arr[idx] = heldSlot;
          setHeldSlot(null);
        }
      } else if (current.itemId === heldSlot.itemId && current.count < maxStack) {
        const want = rightClick ? 1 : heldSlot.count;
        const add = Math.min(want, maxStack - current.count);
        current.count += add;
        const rem = heldSlot.count - add;
        setHeldSlot(rem > 0 ? { itemId: heldSlot.itemId, count: rem } : null);
      } else {
        arr[idx] = heldSlot;
        setHeldSlot(current);
      }
    }

    onUpdateInventory(nextHotbar, nextBackpack);
  };

  const handleCraftCellClick = (r: number, c: number) => {
    const nextGrid = craftGrid.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
    const current = nextGrid[r][c];

    if (!heldSlot) {
      if (!current) return;
      setHeldSlot(current);
      nextGrid[r][c] = null;
    } else {
      const maxStack = getItemDef(heldSlot.itemId)?.maxStack ?? 64;
      if (!current) {
        nextGrid[r][c] = { itemId: heldSlot.itemId, count: 1 };
        const rem = heldSlot.count - 1;
        setHeldSlot(rem > 0 ? { itemId: heldSlot.itemId, count: rem } : null);
      } else if (current.itemId === heldSlot.itemId && current.count < maxStack) {
        current.count += 1;
        const rem = heldSlot.count - 1;
        setHeldSlot(rem > 0 ? { itemId: heldSlot.itemId, count: rem } : null);
      } else {
        nextGrid[r][c] = heldSlot;
        setHeldSlot(current);
      }
    }
    setCraftGrid(nextGrid);
  };

  const handleTakeCraftResult = () => {
    if (!matchedRecipe) return;
    const res = matchedRecipe.result;
    const maxStack = getItemDef(res.itemId)?.maxStack ?? 64;

    if (heldSlot && (heldSlot.itemId !== res.itemId || heldSlot.count + res.count > maxStack)) {
      return;
    }

    // Deduct 1 from every non-empty cell in crafting grid
    const nextGrid = craftGrid.map((row) =>
      row.map((cell) => {
        if (!cell) return null;
        return cell.count > 1 ? { itemId: cell.itemId, count: cell.count - 1 } : null;
      }),
    );
    setCraftGrid(nextGrid);

    if (!heldSlot) {
      setHeldSlot({ itemId: res.itemId, count: res.count });
    } else {
      setHeldSlot({ itemId: res.itemId, count: heldSlot.count + res.count });
    }
  };

  const canQuickCraft = (recipe: CraftingRecipe): boolean => {
    if (recipe.requiresTable && !useCraftingTable) return false;
    const needed = new Map<string, number>();
    for (const row of recipe.pattern) {
      for (const cell of row) {
        if (cell !== null) {
          const k = String(cell);
          needed.set(k, (needed.get(k) ?? 0) + 1);
        }
      }
    }
    for (const [k, qty] of needed.entries()) {
      if ((itemCounts.get(k) ?? 0) < qty) return false;
    }
    return true;
  };

  const handleQuickCraft = (recipe: CraftingRecipe) => {
    if (!canQuickCraft(recipe)) return;
    const nextHotbar = hotbar.map((s) => (s ? { ...s } : null));
    const nextBackpack = backpack.map((s) => (s ? { ...s } : null));

    const consumeItem = (itemId: ItemId) => {
      for (const arr of [nextBackpack, nextHotbar]) {
        for (let i = 0; i < arr.length; i++) {
          const s = arr[i];
          if (s && s.itemId === itemId) {
            if (s.count > 1) s.count -= 1;
            else arr[i] = null;
            return;
          }
        }
      }
    };

    for (const row of recipe.pattern) {
      for (const cell of row) {
        if (cell !== null) consumeItem(cell);
      }
    }

    // Add output
    let rem = recipe.result.count;
    const maxStack = getItemDef(recipe.result.itemId)?.maxStack ?? 64;
    for (const arr of [nextHotbar, nextBackpack]) {
      for (let i = 0; i < arr.length && rem > 0; i++) {
        const s = arr[i];
        if (s && s.itemId === recipe.result.itemId && s.count < maxStack) {
          const add = Math.min(rem, maxStack - s.count);
          s.count += add;
          rem -= add;
        }
      }
    }
    for (const arr of [nextHotbar, nextBackpack]) {
      for (let i = 0; i < arr.length && rem > 0; i++) {
        if (!arr[i]) {
          const add = Math.min(rem, maxStack);
          arr[i] = { itemId: recipe.result.itemId, count: add };
          rem -= add;
        }
      }
    }

    onUpdateInventory(nextHotbar, nextBackpack);
  };

  const handleCreativePick = (itemId: ItemId) => {
    const nextHotbar = hotbar.map((s) => (s ? { ...s } : null));
    const emptyIdx = nextHotbar.findIndex((s) => s === null);
    const targetIdx = emptyIdx !== -1 ? emptyIdx : 0;
    nextHotbar[targetIdx] = { itemId, count: 64 };
    onUpdateInventory(nextHotbar, backpack);
    onSelectHotbar(targetIdx);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-gamepad-scope="true"
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4"
    >
      <div className="w-full max-w-4xl bg-[#141b24] border border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-[#0f151c]">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-lg font-bold text-white">
              {gameMode === 'creative'
                ? 'Catalogue Créatif'
                : useCraftingTable
                  ? 'Établi (Artisanat 3×3)'
                  : 'Inventaire & Artisanat'}
            </h2>
            {heldSlot && (
              <div className="flex items-center gap-2 px-2.5 py-1 rounded bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-200">
                <ItemIcon itemId={heldSlot.itemId} size={20} />
                <span>
                  En main : {getItemDef(heldSlot.itemId)?.name} ×{heldSlot.count}
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Fermer l'inventaire"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left / Main Section */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            {gameMode === 'creative' ? (
              <div className="flex flex-col gap-3">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher un bloc ou outil..."
                  className="w-full px-3.5 py-2 rounded-lg bg-[#0c1117] border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
                <div className="grid grid-cols-7 sm:grid-cols-9 gap-1.5 max-h-64 overflow-y-auto p-1">
                  {filteredCreativeItems.map((item) => (
                    <button
                      key={String(item.id)}
                      type="button"
                      onClick={() => handleCreativePick(item.id)}
                      title={item.name}
                      className="aspect-square flex items-center justify-center rounded bg-[#1b2430] hover:bg-[#273446] border border-slate-700/80 hover:border-emerald-400 transition-colors cursor-pointer"
                    >
                      <ItemIcon itemId={item.id} size={32} />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              /* Survival Crafting Area */
              <div className="bg-[#0f151c] border border-slate-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div
                    className="grid gap-1.5"
                    style={{ gridTemplateColumns: `repeat(${gridDim}, minmax(0, 1fr))` }}
                  >
                    {craftGrid.map((row, r) =>
                      row.map((cell, c) => (
                        <button
                          key={`${r}-${c}`}
                          type="button"
                          onClick={() => handleCraftCellClick(r, c)}
                          className="relative w-12 h-12 rounded bg-[#1a222d] hover:bg-[#243040] border border-slate-700 flex items-center justify-center cursor-pointer"
                        >
                          {cell && (
                            <>
                              <ItemIcon itemId={cell.itemId} size={32} />
                              {cell.count > 1 && (
                                <span className="absolute bottom-0.5 right-1 text-[10px] font-mono-tabular font-bold text-white">
                                  {cell.count}
                                </span>
                              )}
                            </>
                          )}
                        </button>
                      )),
                    )}
                  </div>

                  <span className="text-slate-400 text-lg font-bold">→</span>

                  <button
                    type="button"
                    onClick={handleTakeCraftResult}
                    disabled={!matchedRecipe}
                    className={`relative w-14 h-14 rounded-lg border-2 flex items-center justify-center transition-colors ${
                      matchedRecipe
                        ? 'bg-emerald-950/50 border-emerald-500 hover:bg-emerald-900/60 cursor-pointer'
                        : 'bg-[#171f29] border-slate-800 opacity-60 cursor-default'
                    }`}
                    title={matchedRecipe ? getItemDef(matchedRecipe.result.itemId)?.name : 'Résultat'}
                  >
                    {matchedRecipe && (
                      <>
                        <ItemIcon itemId={matchedRecipe.result.itemId} size={36} />
                        {matchedRecipe.result.count > 1 && (
                          <span className="absolute bottom-0.5 right-1 text-[11px] font-mono-tabular font-bold text-white">
                            {matchedRecipe.result.count}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                </div>

                <p className="text-xs text-slate-400 max-w-[200px]">
                  Cliquez sur un objet pour le prendre, puis cliquez dans la grille d&apos;artisanat ou utilisez une recette rapide.
                </p>
              </div>
            )}

            {/* 27-slot Backpack */}
            <div>
              <div className="text-xs font-medium text-slate-400 mb-2">Sac à dos</div>
              <div className="grid grid-cols-9 gap-1.5">
                {backpack.map((slot, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSlotClick('backpack', idx, false)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      handleSlotClick('backpack', idx, true);
                    }}
                    title={slot ? getItemDef(slot.itemId)?.name : 'Emplacement vide'}
                    className="relative aspect-square rounded bg-[#1b2430] hover:bg-[#253142] border border-slate-700/80 flex items-center justify-center cursor-pointer"
                  >
                    {slot && (
                      <>
                        <ItemIcon itemId={slot.itemId} size={30} />
                        {gameMode === 'survival' && slot.count > 1 && (
                          <span className="absolute bottom-0.5 right-1 text-[10px] font-mono-tabular font-bold text-white">
                            {slot.count}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* 9-slot Hotbar */}
            <div>
              <div className="text-xs font-medium text-slate-400 mb-2">Barre d&apos;accès rapide</div>
              <div className="grid grid-cols-9 gap-1.5">
                {hotbar.map((slot, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSlotClick('hotbar', idx, false)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      handleSlotClick('hotbar', idx, true);
                    }}
                    title={slot ? getItemDef(slot.itemId)?.name : `Emplacement ${idx + 1}`}
                    className="relative aspect-square rounded bg-[#212b3a] hover:bg-[#2b394d] border border-slate-600 flex items-center justify-center cursor-pointer"
                  >
                    <span className="absolute top-0.5 left-1 text-[9px] font-mono-tabular text-slate-400">
                      {idx + 1}
                    </span>
                    {slot && (
                      <>
                        <ItemIcon itemId={slot.itemId} size={30} />
                        {gameMode === 'survival' && slot.count > 1 && (
                          <span className="absolute bottom-0.5 right-1 text-[10px] font-mono-tabular font-bold text-white">
                            {slot.count}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Section: Recipe Book */}
          <div className="lg:col-span-5 bg-[#0f151c] border border-slate-800 rounded-lg p-4 flex flex-col gap-3 max-h-[460px]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Hammer className="w-4 h-4 text-emerald-400" />
                <span>Livre de recettes</span>
              </div>
              {!useCraftingTable && gameMode === 'survival' && (
                <span className="text-[11px] text-amber-300/90">
                  Posez un Établi pour les recettes 3×3
                </span>
              )}
            </div>

            <div className="overflow-y-auto flex flex-col gap-1.5 pr-1">
              {RECIPES.map((recipe) => {
                const outDef = getItemDef(recipe.result.itemId);
                const craftable = gameMode === 'survival' && canQuickCraft(recipe);
                const lockedTable = recipe.requiresTable && !useCraftingTable;

                // Summarize ingredients
                const reqMap = new Map<ItemId, number>();
                for (const row of recipe.pattern) {
                  for (const cell of row) {
                    if (cell !== null) reqMap.set(cell, (reqMap.get(cell) ?? 0) + 1);
                  }
                }
                const summary = Array.from(reqMap.entries())
                  .map(([id, qty]) => `${qty}× ${getItemDef(id)?.name ?? id}`)
                  .join(' · ');

                return (
                  <button
                    key={recipe.id}
                    type="button"
                    disabled={!craftable}
                    onClick={() => handleQuickCraft(recipe)}
                    className={`w-full flex items-center justify-between gap-3 p-2.5 rounded-lg border text-left transition-colors ${
                      craftable
                        ? 'bg-[#18222e] hover:bg-[#1f2d3d] border-emerald-500/50 cursor-pointer'
                        : 'bg-[#121821] border-slate-800/80 opacity-60 cursor-default'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ItemIcon itemId={recipe.result.itemId} size={28} />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {outDef?.name} {recipe.result.count > 1 ? `×${recipe.result.count}` : ''}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">{summary}</div>
                      </div>
                    </div>
                    <span className="text-[11px] font-medium shrink-0 text-emerald-400">
                      {lockedTable ? 'Établi requis' : craftable ? 'Fabriquer' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

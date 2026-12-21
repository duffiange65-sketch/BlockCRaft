import { useCallback, useEffect, useRef, useState } from 'react';
import { GameMenuModal } from './components/GameMenuModal';
import { HudOverlay } from './components/HudOverlay';
import { InventoryModal } from './components/InventoryModal';
import { getItemDef } from './game/blocks';
import { GamepadMenuAction, VoxelGameEngine } from './game/engine';
import {
  BlockId,
  InventorySlot,
  ItemId,
  PlayerHudState,
  TerrainPreset,
  WorldSettings,
} from './game/types';

const STORAGE_KEY = 'craftbloc_world_v1';

const DEFAULT_SETTINGS: WorldSettings = {
  seed: 42197,
  gameMode: 'survival',
  timeMode: 'dynamic',
  terrainPreset: 'default',
  renderDistance: 3,
  volume: 0.6,
  mouseSensitivity: 1.0,
  gamepadSensitivity: 1.0,
};

function createStarterHotbar(): (InventorySlot | null)[] {
  return [
    { itemId: 'wood_pickaxe', count: 1 },
    { itemId: 'wood_sword', count: 1 },
    { itemId: BlockId.Torch, count: 12 },
    { itemId: BlockId.Planks, count: 24 },
    { itemId: BlockId.Cobble, count: 16 },
    { itemId: BlockId.CraftingTable, count: 1 },
    { itemId: BlockId.TNT, count: 4 },
    { itemId: 'apple', count: 5 },
    { itemId: BlockId.Glass, count: 12 },
  ];
}

function createEmptyBackpack(): (InventorySlot | null)[] {
  return Array.from({ length: 27 }, () => null);
}

interface SavedBundle {
  settings?: WorldSettings;
  hotbar?: (InventorySlot | null)[];
  backpack?: (InventorySlot | null)[];
  snapshot?: {
    edits?: Record<string, BlockId>;
    playerPos?: { x: number; y: number; z: number; yaw: number; pitch: number };
    timeOfDay?: number;
    dayCount?: number;
    health?: number;
    hunger?: number;
  };
}

function loadSavedBundle(): SavedBundle | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedBundle;
  } catch {
    return null;
  }
}

export default function App() {
  const initialSaved = useRef<SavedBundle | null>(loadSavedBundle());

  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<VoxelGameEngine | null>(null);

  const [settings, setSettings] = useState<WorldSettings>(
    () => initialSaved.current?.settings ?? DEFAULT_SETTINGS,
  );
  const [worldVersion, setWorldVersion] = useState(0);

  const [hotbar, setHotbar] = useState<(InventorySlot | null)[]>(
    () => initialSaved.current?.hotbar ?? createStarterHotbar(),
  );
  const [backpack, setBackpack] = useState<(InventorySlot | null)[]>(
    () => initialSaved.current?.backpack ?? createEmptyBackpack(),
  );
  const [selectedSlot, setSelectedSlot] = useState(0);

  const [isMenuOpen, setIsMenuOpen] = useState(true);
  const [hasStartedOnce, setHasStartedOnce] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [craftingTableOpen, setCraftingTableOpen] = useState(false);
  const [isDead, setIsDead] = useState(false);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [gamepadConnected, setGamepadConnected] = useState(false);
  const [gamepadName, setGamepadName] = useState('');
  const [webglError, setWebglError] = useState<string | null>(null);

  const [hud, setHud] = useState<PlayerHudState>({
    x: 8,
    y: 30,
    z: 8,
    biome: 'Plaines',
    health: 20,
    maxHealth: 20,
    hunger: 20,
    maxHunger: 20,
    isFlying: false,
    isUnderwater: false,
    isSprinting: false,
    dayCount: 1,
    timeOfDay: 0.24,
    targetBlock: null,
    breakProgress: 0,
    fps: 60,
  });

  // Mutable refs for engine callbacks so WebGL canvas never remounts on state changes
  const hotbarRef = useRef(hotbar);
  const backpackRef = useRef(backpack);
  const selectedSlotRef = useRef(selectedSlot);
  const menuOpenRef = useRef(isMenuOpen);
  const invOpenRef = useRef(inventoryOpen);
  const deadRef = useRef(isDead);
  const settingsRef = useRef(settings);

  hotbarRef.current = hotbar;
  backpackRef.current = backpack;
  selectedSlotRef.current = selectedSlot;
  menuOpenRef.current = isMenuOpen;
  invOpenRef.current = inventoryOpen;
  deadRef.current = isDead;
  settingsRef.current = settings;

  const persistInventory = useCallback(
    (nextHotbar: (InventorySlot | null)[], nextBackpack: (InventorySlot | null)[]) => {
      try {
        const curRaw = localStorage.getItem(STORAGE_KEY);
        const cur = curRaw ? (JSON.parse(curRaw) as SavedBundle) : {};
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            ...cur,
            settings: settingsRef.current,
            hotbar: nextHotbar,
            backpack: nextBackpack,
          }),
        );
      } catch {
        // Ignore quota error
      }
    },
    [],
  );

  const addItemToInventory = useCallback(
    (itemId: ItemId, count: number) => {
      const def = getItemDef(itemId);
      const maxStack = def?.maxStack ?? 64;
      let rem = count;

      const nextHotbar = hotbarRef.current.map((s) => (s ? { ...s } : null));
      const nextBackpack = backpackRef.current.map((s) => (s ? { ...s } : null));

      for (const arr of [nextHotbar, nextBackpack]) {
        for (let i = 0; i < arr.length && rem > 0; i++) {
          const s = arr[i];
          if (s && s.itemId === itemId && s.count < maxStack) {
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
            arr[i] = { itemId, count: add };
            rem -= add;
          }
        }
      }

      setHotbar(nextHotbar);
      setBackpack(nextBackpack);
      persistInventory(nextHotbar, nextBackpack);
    },
    [persistInventory],
  );

  const consumeSelectedItem = useCallback(() => {
    const idx = selectedSlotRef.current;
    const nextHotbar = hotbarRef.current.map((s) => (s ? { ...s } : null));
    const slot = nextHotbar[idx];
    if (!slot) return;
    if (slot.count > 1) {
      slot.count -= 1;
    } else {
      nextHotbar[idx] = null;
    }
    setHotbar(nextHotbar);
    persistInventory(nextHotbar, backpackRef.current);
  }, [persistInventory]);

  const handleGamepadMenuActionRef = useRef<(action: GamepadMenuAction) => void>(() => {});
  handleGamepadMenuActionRef.current = (action: GamepadMenuAction) => {
    const triggerInventoryClose = () => {
      const closeBtn = document.querySelector<HTMLButtonElement>(
        '[aria-label="Fermer l\'inventaire"]',
      );
      if (closeBtn) {
        closeBtn.click();
      } else {
        setInventoryOpen(false);
        setCraftingTableOpen(false);
      }
    };

    if (action === 'prevSlot') {
      setSelectedSlot((prev) => (prev + 8) % 9);
      return;
    }
    if (action === 'nextSlot') {
      setSelectedSlot((prev) => (prev + 1) % 9);
      return;
    }

    if (deadRef.current) {
      if (action === 'confirm' || action === 'start') {
        handleRespawn();
      }
      return;
    }

    if (action === 'back') {
      if (invOpenRef.current) {
        triggerInventoryClose();
      } else if (menuOpenRef.current && hasStartedOnce) {
        handleResume();
      }
      return;
    }

    if (action === 'inventory') {
      if (invOpenRef.current) {
        triggerInventoryClose();
      }
      return;
    }

    if (action === 'start') {
      if (invOpenRef.current) {
        triggerInventoryClose();
      } else if (menuOpenRef.current) {
        handleResume();
      }
      return;
    }

    // D-pad / Left-stick focus navigation across the active dialog
    const scope = document.querySelector<HTMLElement>('[data-gamepad-scope="true"]');
    if (!scope) return;

    const focusables = Array.from(
      scope.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input[type="range"]:not([disabled]), input[type="text"]:not([disabled])',
      ),
    ).filter((el) => el.offsetParent !== null);

    if (focusables.length === 0) return;

    const activeEl = document.activeElement as HTMLElement | null;
    const currentIdx = activeEl ? focusables.indexOf(activeEl) : -1;

    if (action === 'confirm') {
      if (currentIdx >= 0) {
        const el = focusables[currentIdx];
        if (el.tagName === 'BUTTON') {
          el.click();
          return;
        }
      }
      if (menuOpenRef.current) {
        handleResume();
      }
      return;
    }

    // Adjust focused range slider with Left/Right
    if (
      (action === 'navLeft' || action === 'navRight') &&
      activeEl instanceof HTMLInputElement &&
      activeEl.type === 'range'
    ) {
      const step = Number(activeEl.step) || 1;
      const min = Number(activeEl.min);
      const max = Number(activeEl.max);
      const val = Number(activeEl.value);
      const nextVal = Math.min(
        max,
        Math.max(min, Number((val + (action === 'navRight' ? step : -step)).toFixed(2))),
      );
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(activeEl, String(nextVal));
      activeEl.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }

    if (action === 'navDown' || action === 'navRight') {
      const nextIdx = currentIdx < 0 ? 0 : (currentIdx + 1) % focusables.length;
      focusables[nextIdx].focus();
      focusables[nextIdx].scrollIntoView({ block: 'nearest' });
    } else if (action === 'navUp' || action === 'navLeft') {
      const nextIdx = currentIdx < 0 ? focusables.length - 1 : (currentIdx - 1 + focusables.length) % focusables.length;
      focusables[nextIdx].focus();
      focusables[nextIdx].scrollIntoView({ block: 'nearest' });
    }
  };

  // Mount Three.js Voxel Engine once per worldVersion
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let engine: VoxelGameEngine | null = null;
    try {
      engine = new VoxelGameEngine(
        container,
        settingsRef.current,
        {
          onHudUpdate: (nextHud) => setHud(nextHud),
          onBlockDrop: (itemId, count) => addItemToInventory(itemId, count),
          onConsumeSelected: () => consumeSelectedItem(),
          onOpenCraftingTable: () => {
            setCraftingTableOpen(true);
            setInventoryOpen(true);
          },
          onPointerLockChange: (locked) => setPointerLocked(locked),
          onPauseRequested: () => {
            if (invOpenRef.current) {
              setInventoryOpen(false);
              setCraftingTableOpen(false);
            } else {
              setIsMenuOpen(true);
            }
          },
          onToggleInventory: () => {
            if (menuOpenRef.current || deadRef.current) return;
            setInventoryOpen((prev) => {
              const next = !prev;
              if (!next) setCraftingTableOpen(false);
              else setCraftingTableOpen(false);
              return next;
            });
          },
          onSelectHotbar: (idx) => {
            if (idx === -1) {
              setSelectedSlot((prev) => (prev + 1) % 9);
            } else if (idx === -2) {
              setSelectedSlot((prev) => (prev + 8) % 9);
            } else {
              setSelectedSlot(idx);
            }
          },
          onPlayerDied: () => setIsDead(true),
          onGamepadStatusChange: (connected, name) => {
            setGamepadConnected(connected);
            setGamepadName(name);
          },
          onGamepadMenuAction: (action) => handleGamepadMenuActionRef.current(action),
        },
        worldVersion === 0 ? initialSaved.current?.snapshot : undefined,
      );
      engineRef.current = engine;
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'WebGL non disponible');
    }

    return () => {
      engine?.dispose();
      engineRef.current = null;
    };
  }, [worldVersion, addItemToInventory, consumeSelectedItem]);

  // Sync paused state & selected item to engine
  const isPaused = isMenuOpen || inventoryOpen || isDead;

  useEffect(() => {
    engineRef.current?.setPaused(isPaused);
  }, [isPaused]);

  useEffect(() => {
    const slot = hotbar[selectedSlot];
    engineRef.current?.setSelectedItem(slot ? slot.itemId : null);
  }, [hotbar, selectedSlot]);

  useEffect(() => {
    engineRef.current?.updateSettings(settings);
  }, [settings]);

  const handleResume = () => {
    setIsMenuOpen(false);
    setHasStartedOnce(true);
    engineRef.current?.setPaused(false);
    engineRef.current?.requestLock();
  };

  const handleRespawn = () => {
    setIsDead(false);
    engineRef.current?.respawnPlayer();
    engineRef.current?.setPaused(false);
    engineRef.current?.requestLock();
  };

  const handleNewWorld = (terrainPreset: TerrainPreset) => {
    const nextSettings: WorldSettings = {
      ...settings,
      terrainPreset,
      seed: Math.floor(10000 + Math.random() * 89999),
    };
    const starterHotbar = createStarterHotbar();
    const emptyPack = createEmptyBackpack();
    initialSaved.current = null;
    localStorage.removeItem(STORAGE_KEY);
    setSettings(nextSettings);
    setHotbar(starterHotbar);
    setBackpack(emptyPack);
    setSelectedSlot(0);
    setIsDead(false);
    setWorldVersion((v) => v + 1);
    setIsMenuOpen(false);
    setHasStartedOnce(true);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b0f14]">
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="w-full h-full" />

      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e141c] p-6">
          <div className="max-w-md bg-[#161e29] border border-red-500/40 rounded-xl p-6 text-center">
            <h2 className="font-display text-xl font-bold text-white mb-2">
              Rendu 3D indisponible
            </h2>
            <p className="text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      )}

      {/* Semantic HUD Overlay */}
      <HudOverlay
        hud={hud}
        gameMode={settings.gameMode}
        hotbar={hotbar}
        selectedSlot={selectedSlot}
        pointerLocked={pointerLocked}
        isPaused={isPaused}
        gamepadConnected={gamepadConnected}
        gamepadName={gamepadName}
        onSelectSlot={(idx) => setSelectedSlot(idx)}
        onOpenInventory={() => {
          setCraftingTableOpen(false);
          setInventoryOpen(true);
        }}
        onOpenMenu={() => setIsMenuOpen(true)}
        onRequestLock={() => engineRef.current?.requestLock()}
      />

      {/* Inventory & Crafting Modal */}
      {inventoryOpen && !isMenuOpen && !isDead && (
        <InventoryModal
          gameMode={settings.gameMode}
          useCraftingTable={craftingTableOpen}
          hotbar={hotbar}
          backpack={backpack}
          onUpdateInventory={(nextHotbar, nextBackpack) => {
            setHotbar(nextHotbar);
            setBackpack(nextBackpack);
            persistInventory(nextHotbar, nextBackpack);
          }}
          onSelectHotbar={(idx) => setSelectedSlot(idx)}
          onClose={() => {
            setInventoryOpen(false);
            setCraftingTableOpen(false);
            engineRef.current?.requestLock();
          }}
        />
      )}

      {/* Title / Pause / Settings Modal */}
      {(isMenuOpen || isDead) && (
        <GameMenuModal
          hasStartedOnce={hasStartedOnce}
          isDead={isDead}
          settings={settings}
          gamepadConnected={gamepadConnected}
          gamepadName={gamepadName}
          onUpdateSettings={(next) => {
            setSettings(next);
            persistInventory(hotbar, backpack);
          }}
          onResume={handleResume}
          onRespawn={handleRespawn}
          onNewWorld={handleNewWorld}
        />
      )}
    </div>
  );
}

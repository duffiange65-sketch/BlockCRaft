import React from 'react';
import { Backpack, Gamepad2, Heart, Menu, Pause } from 'lucide-react';
import { BLOCKS, getItemDef } from '../game/blocks';
import { GameMode, InventorySlot, PlayerHudState } from '../game/types';
import { ItemIcon } from './ItemIcon';

interface HudOverlayProps {
  hud: PlayerHudState;
  gameMode: GameMode;
  hotbar: (InventorySlot | null)[];
  selectedSlot: number;
  pointerLocked: boolean;
  isPaused: boolean;
  gamepadConnected: boolean;
  gamepadName: string;
  onSelectSlot: (idx: number) => void;
  onOpenInventory: () => void;
  onOpenMenu: () => void;
  onRequestLock: () => void;
}

function formatClock(timeOfDay: number): string {
  // 0.25 = 12:00, 0.75 = 00:00
  const hoursFloat = ((timeOfDay + 0.25) % 1) * 24;
  const h = Math.floor(hoursFloat);
  const m = Math.floor((hoursFloat - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  gameMode,
  hotbar,
  selectedSlot,
  pointerLocked,
  isPaused,
  gamepadConnected,
  gamepadName,
  onSelectSlot,
  onOpenInventory,
  onOpenMenu,
  onRequestLock,
}) => {
  const activeSlot = hotbar[selectedSlot];
  const activeDef = activeSlot ? getItemDef(activeSlot.itemId) : undefined;
  const targetDef = hud.targetBlock ? BLOCKS[hud.targetBlock.blockId] : undefined;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Underwater Blue Tint */}
      {hud.isUnderwater && (
        <div className="pointer-events-none fixed inset-0 bg-[#1a4e96]/35" />
      )}

      {/* Top Row: Compact coordinates & discreet quick actions */}
      <div className="flex items-start justify-between p-4 gap-4">
        <div className="bg-[#0e141c]/82 border border-white/12 rounded-lg px-3.5 py-2 text-xs text-slate-200 flex items-center gap-3 shadow-sm">
          <span className="font-mono-tabular font-semibold text-white">
            {hud.x} / {hud.y} / {hud.z}
          </span>
          <span className="text-slate-500" aria-hidden="true">·</span>
          <span className="text-slate-300">{hud.biome}</span>
          <span className="text-slate-500" aria-hidden="true">·</span>
          <span className="font-mono-tabular text-slate-300">
            Jour {hud.dayCount} ({formatClock(hud.timeOfDay)})
          </span>
          <span className="text-slate-500" aria-hidden="true">·</span>
          <span className="text-emerald-400 font-medium">
            {gameMode === 'creative' ? (hud.isFlying ? 'Créatif (Vol)' : 'Créatif') : 'Survie'}
          </span>
          {gamepadConnected && (
            <>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <span
                className="inline-flex items-center gap-1.5 text-sky-300 font-medium whitespace-nowrap"
                title={gamepadName || 'Manette connectée'}
              >
                <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                <span>Manette</span>
              </span>
            </>
          )}
        </div>

        {/* Interactive HUD buttons when cursor is unlocked */}
        {!isPaused && (
          <div className="pointer-events-auto flex items-center gap-2">
            {!pointerLocked && !gamepadConnected && (
              <button
                type="button"
                onClick={onRequestLock}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Capturer la souris
              </button>
            )}
            <button
              type="button"
              onClick={onOpenInventory}
              className="px-3 py-2 rounded-lg bg-[#0e141c]/85 hover:bg-[#1a2432] border border-white/15 text-slate-100 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Inventaire (E)"
            >
              <Backpack className="w-3.5 h-3.5" />
              <span>Inventaire</span>
            </button>
            <button
              type="button"
              onClick={onOpenMenu}
              className="px-3 py-2 rounded-lg bg-[#0e141c]/85 hover:bg-[#1a2432] border border-white/15 text-slate-100 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Menu (Échap)"
            >
              {pointerLocked ? <Pause className="w-3.5 h-3.5" /> : <Menu className="w-3.5 h-3.5" />}
              <span>Menu</span>
            </button>
          </div>
        )}
      </div>

      {/* Center Crosshair & Target Readout */}
      {!isPaused && (
        <div className="pointer-events-none fixed inset-0 flex flex-col items-center justify-center">
          <div className="relative w-6 h-6 flex items-center justify-center">
            <div className="w-4 h-0.5 bg-white/90 shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
            <div className="absolute w-0.5 h-4 bg-white/90 shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
          </div>

          {hud.breakProgress > 0.02 && (
            <div className="mt-3 w-20 h-1.5 bg-black/70 rounded-sm overflow-hidden border border-white/20">
              <div
                className="h-full bg-amber-400 transition-none"
                style={{ width: `${Math.min(100, Math.round(hud.breakProgress * 100))}%` }}
              />
            </div>
          )}

          {targetDef && (
            <div className="mt-4 px-2.5 py-0.5 rounded bg-black/65 text-[11px] text-slate-200 font-medium">
              {targetDef.name}
            </div>
          )}
        </div>
      )}

      {/* Bottom Center: Survival Bars + Hotbar */}
      <div className="flex flex-col items-center pb-5 px-4 gap-2">
        {activeDef && (
          <div className="text-xs font-medium text-white bg-[#0e141c]/80 px-3 py-1 rounded border border-white/10">
            {activeDef.name}
          </div>
        )}

        {gameMode === 'survival' && (
          <div className="w-full max-w-[468px] flex items-center justify-between px-1">
            {/* Health Hearts (10 hearts = 20 HP) */}
            <div className="flex items-center gap-0.5" aria-label={`Vie ${hud.health} sur ${hud.maxHealth}`}>
              {Array.from({ length: 10 }).map((_, i) => {
                const hpForHeart = hud.health - i * 2;
                const filled = hpForHeart >= 2;
                const half = hpForHeart === 1;
                return (
                  <Heart
                    key={i}
                    className={`w-4 h-4 ${
                      filled
                        ? 'text-red-500 fill-red-500'
                        : half
                          ? 'text-red-400 fill-red-400/50'
                          : 'text-slate-700 fill-slate-900/70'
                    }`}
                  />
                );
              })}
            </div>

            {/* Hunger Drumsticks (10 units = 20 hunger) */}
            <div className="flex items-center gap-1" aria-label={`Faim ${hud.hunger} sur ${hud.maxHunger}`}>
              {Array.from({ length: 10 }).map((_, i) => {
                const hungerForSlot = hud.hunger - i * 2;
                const full = hungerForSlot >= 2;
                const half = hungerForSlot === 1;
                return (
                  <div
                    key={i}
                    className={`w-3.5 h-3.5 rounded-sm border ${
                      full
                        ? 'bg-amber-500 border-amber-300'
                        : half
                          ? 'bg-amber-600/55 border-amber-400/60'
                          : 'bg-slate-900/80 border-slate-700'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* 9-Slot Hotbar */}
        <div className="pointer-events-auto flex items-center gap-1 bg-[#0e141c]/90 border-2 border-slate-600/70 p-1.5 rounded-lg shadow-xl">
          {hotbar.map((slot, idx) => {
            const isSelected = idx === selectedSlot;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectSlot(idx)}
                className={`relative w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center rounded transition-transform cursor-pointer ${
                  isSelected
                    ? 'bg-white/18 border-2 border-white scale-105 z-10'
                    : 'bg-[#1a222d] border border-slate-700/80 hover:bg-[#232d3b]'
                }`}
              >
                <span className="absolute top-0.5 left-1 text-[10px] font-mono-tabular text-slate-400">
                  {idx + 1}
                </span>
                {slot && (
                  <>
                    <ItemIcon itemId={slot.itemId} size={32} />
                    {gameMode === 'survival' && slot.count > 1 && (
                      <span className="absolute bottom-0.5 right-1 text-[11px] font-mono-tabular font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,1)]">
                        {slot.count}
                      </span>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </div>

        {/* Discreet single-line control hint */}
        {!isPaused && (
          <div className="text-[11px] text-slate-300/85 bg-[#0e141c]/70 px-3 py-1 rounded text-center">
            {gamepadConnected
              ? 'LS : Bouger · RS : Caméra · A : Sauter · RT : Miner · LT : Poser · LB/RB : Bloc · X : Inventaire · Start : Menu'
              : 'ZQSD : Bouger · Clic gauche : Miner · Clic droit / F : Poser · E : Inventaire · Échap : Menu'}
          </div>
        )}
      </div>
    </div>
  );
};

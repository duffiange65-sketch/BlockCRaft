import React, { useState } from 'react';
import { Compass, Gamepad2, Play, RotateCcw, Sliders, Volume2 } from 'lucide-react';
import { GameMode, TerrainPreset, TimeMode, WorldSettings } from '../game/types';

interface GameMenuModalProps {
  hasStartedOnce: boolean;
  isDead: boolean;
  settings: WorldSettings;
  gamepadConnected: boolean;
  gamepadName: string;
  onUpdateSettings: (next: WorldSettings) => void;
  onResume: () => void;
  onRespawn: () => void;
  onNewWorld: (preset: TerrainPreset) => void;
}

export const GameMenuModal: React.FC<GameMenuModalProps> = ({
  hasStartedOnce,
  isDead,
  settings,
  gamepadConnected,
  gamepadName,
  onUpdateSettings,
  onResume,
  onRespawn,
  onNewWorld,
}) => {
  const [controlsTab, setControlsTab] = useState<'keyboard' | 'gamepad'>(() =>
    gamepadConnected ? 'gamepad' : 'keyboard',
  );
  const setMode = (gameMode: GameMode) => onUpdateSettings({ ...settings, gameMode });
  const setTime = (timeMode: TimeMode) => onUpdateSettings({ ...settings, timeMode });

  if (isDead) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#1c0808]/85 p-4">
        <div className="w-full max-w-md bg-[#161a22] border border-red-500/40 rounded-xl p-7 text-center shadow-2xl">
          <h1 className="font-display text-3xl font-bold text-red-400 mb-2">Vous avez péri</h1>
          <p className="text-sm text-slate-300 mb-6">
            Votre aventure reprend à votre point d&apos;apparition initial dans ce monde.
          </p>
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={onRespawn}
              className="w-full py-3 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              Réapparaître
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-gamepad-scope="true"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#090d12]/78 p-4"
    >
      <div className="w-full max-w-2xl bg-[#131922] border border-slate-700/80 rounded-xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Title Banner */}
        <div className="px-6 py-5 border-b border-slate-800 bg-[#0e131a] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              CraftBloc 3D
            </h1>
            <p className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>
                Monde voxel procédural · Graine{' '}
                <span className="font-mono-tabular text-slate-300">{settings.seed}</span>
              </span>
              {gamepadConnected && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-sky-300 font-medium">
                    <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{gamepadName || 'Manette connectée'}</span>
                  </span>
                </>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={onResume}
            className="px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{hasStartedOnce ? 'Reprendre la partie' : 'Jouer maintenant'}</span>
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6 overflow-y-auto">
          {/* Mode & World Controls */}
          <div className="flex flex-col gap-4">
            <div>
              <label className="text-xs font-medium text-slate-400 block mb-2">Mode de jeu</label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#0c1016] rounded-lg border border-slate-800">
                <button
                  type="button"
                  onClick={() => setMode('survival')}
                  className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    settings.gameMode === 'survival'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Survie
                </button>
                <button
                  type="button"
                  onClick={() => setMode('creative')}
                  className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    settings.gameMode === 'creative'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Créatif (Vol & Blocs)
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-400 block mb-2">Cycle Jour / Nuit</label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0c1016] rounded-lg border border-slate-800">
                {(
                  [
                    ['dynamic', 'Dynamique'],
                    ['day', 'Jour'],
                    ['night', 'Nuit'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setTime(val)}
                    className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      settings.timeMode === val
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Sliders */}
            <div className="flex flex-col gap-3 pt-1">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-300 flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-slate-400" /> Distance de vue
                  </span>
                  <span className="font-mono-tabular text-slate-300">
                    {settings.renderDistance} chunks
                  </span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={5}
                  step={1}
                  value={settings.renderDistance}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, renderDistance: Number(e.target.value) })
                  }
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-300 flex items-center gap-1.5">
                    <Volume2 className="w-3.5 h-3.5 text-slate-400" /> Volume audio
                  </span>
                  <span className="font-mono-tabular text-slate-300">
                    {Math.round(settings.volume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.volume}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, volume: Number(e.target.value) })
                  }
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-300 flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-slate-400" /> Sensibilité souris
                  </span>
                  <span className="font-mono-tabular text-slate-300">
                    {settings.mouseSensitivity.toFixed(1)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.1}
                  value={settings.mouseSensitivity}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, mouseSensitivity: Number(e.target.value) })
                  }
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-300 flex items-center gap-1.5">
                    <Gamepad2 className="w-3.5 h-3.5 text-slate-400" /> Sensibilité manette
                  </span>
                  <span className="font-mono-tabular text-slate-300">
                    {(settings.gamepadSensitivity ?? 1.0).toFixed(1)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.4}
                  step={0.1}
                  value={settings.gamepadSensitivity ?? 1.0}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, gamepadSensitivity: Number(e.target.value) })
                  }
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Controls & World Generation */}
          <div className="flex flex-col justify-between gap-4">
            <div className="bg-[#0d1218] border border-slate-800 rounded-lg p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-xs font-semibold text-white">Commandes</h3>
                <div className="flex items-center gap-1 p-0.5 bg-[#090d12] rounded border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setControlsTab('keyboard')}
                    className={`px-2 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      controlsTab === 'keyboard'
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Clavier
                  </button>
                  <button
                    type="button"
                    onClick={() => setControlsTab('gamepad')}
                    className={`px-2 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      controlsTab === 'gamepad'
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Manette
                  </button>
                </div>
              </div>

              {controlsTab === 'keyboard' ? (
                <div className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-xs text-slate-300">
                  <span className="text-slate-400">Z Q S D / Flèches</span>
                  <span>Se déplacer</span>
                  <span className="text-slate-400">Espace</span>
                  <span>Sauter (×2 Vol Créatif)</span>
                  <span className="text-slate-400">Shift / C</span>
                  <span>Courir / Descendre</span>
                  <span className="text-slate-400">Clic gauche</span>
                  <span>Miner / Attaquer</span>
                  <span className="text-slate-400">Clic droit ou F</span>
                  <span>Poser / Établi / TNT</span>
                  <span className="text-slate-400">E / Tab</span>
                  <span>Inventaire & Recettes</span>
                  <span className="text-slate-400">1–9 ou Molette</span>
                  <span>Changer de bloc</span>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-xs text-slate-300">
                    <span className="text-slate-400">Stick gauche (LS)</span>
                    <span>Se déplacer</span>
                    <span className="text-slate-400">Stick droit (RS)</span>
                    <span>Regarder / Viser</span>
                    <span className="text-slate-400">A / Croix</span>
                    <span>Sauter (×2 Vol)</span>
                    <span className="text-slate-400">B / Rond</span>
                    <span>Descendre / Retour</span>
                    <span className="text-slate-400">RT / R2</span>
                    <span>Miner / Attaquer</span>
                    <span className="text-slate-400">LT / L2</span>
                    <span>Poser / Interagir</span>
                    <span className="text-slate-400">LB / RB ou Croix dir.</span>
                    <span>Changer de bloc</span>
                    <span className="text-slate-400">X / Carré · Select</span>
                    <span>Inventaire & Artisanat</span>
                    <span className="text-slate-400">Y / Triangle</span>
                    <span>Vol (Créatif) / Inv.</span>
                    <span className="text-slate-400">L3 · Start</span>
                    <span>Sprint · Pause</span>
                  </div>
                  {!gamepadConnected && (
                    <p className="text-[11px] text-slate-400 pt-1.5 border-t border-slate-800/80">
                      Connectez une manette USB ou Bluetooth (Xbox, PlayStation, Android) puis appuyez sur un bouton.
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <div className="text-xs font-medium text-slate-400">Générer un nouveau monde</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onNewWorld('default')}
                  className="py-2 px-3 rounded-lg bg-[#1c2532] hover:bg-[#263244] border border-slate-700 text-xs font-medium text-slate-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Biomes naturels</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNewWorld('flat')}
                  className="py-2 px-3 rounded-lg bg-[#1c2532] hover:bg-[#263244] border border-slate-700 text-xs font-medium text-slate-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Monde superplat</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

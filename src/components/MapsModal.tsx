import { useState } from 'react';
import { ArrowLeft, Check, Lock } from 'lucide-react';
import { MAP_ORDER, MAPS } from '../game/data';
import { MapId, SaveData } from '../game/types';
import { CoinIcon } from './Icons';
import { MapArt } from './MapArt';
import { Showroom3D } from './Showroom3D';

type MapFilter = 'all' | 'unlocked' | 'easy_med' | 'hard_plus';

interface MapsModalProps {
  save: SaveData;
  onSelectMap: (id: MapId) => void;
  onUnlockMap: (id: MapId) => void;
  onRace: () => void;
  onClose: () => void;
}

export function MapsModal({
  save,
  onSelectMap,
  onUnlockMap,
  onRace,
  onClose,
}: MapsModalProps) {
  const [filter, setFilter] = useState<MapFilter>('all');

  const unlockedCount = MAP_ORDER.filter((id) => save.unlockedMaps[id]).length;
  const visibleMaps = MAP_ORDER.filter((id) => {
    const m = MAPS[id];
    if (filter === 'unlocked') return Boolean(save.unlockedMaps[id]);
    if (filter === 'easy_med') return m.difficultyLabel === 'Easy' || m.difficultyLabel === 'Medium';
    if (filter === 'hard_plus') return m.difficultyLabel !== 'Easy' && m.difficultyLabel !== 'Medium';
    return true;
  });

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0a0f18]/80 p-3 sm:p-6">
      <div className="animate-modal-pop flex h-full max-h-[820px] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#101826] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back to menu"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/12 bg-[#182438] text-white hover:bg-[#22324d] transition"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white leading-none">
                Stages ({MAP_ORDER.length})
              </h2>
              <p className="text-xs text-slate-400">
                {unlockedCount}/{MAP_ORDER.length} unlocked · unique gravity, weather & monsters
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#0b111c] px-3 py-1.5">
            <CoinIcon className="h-5 w-5" />
            <span className="font-mono-num text-lg font-extrabold text-[#fde047]">
              {save.coins.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Clean Filter Strip */}
        <div className="flex items-center gap-2 overflow-x-auto border-b border-white/8 bg-[#0b111c]/60 px-4 py-2 sm:px-6">
          {(
            [
              { id: 'all', label: `All (${MAP_ORDER.length})` },
              { id: 'unlocked', label: `Unlocked (${unlockedCount})` },
              { id: 'easy_med', label: 'Easy & Medium' },
              { id: 'hard_plus', label: 'Hard & Extreme+' },
            ] as Array<{ id: MapFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`shrink-0 rounded-lg px-3 py-1.5 font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider transition ${
                filter === tab.id
                  ? 'bg-[#f59e0b] text-[#0f172a]'
                  : 'bg-[#152033] text-slate-300 hover:bg-[#1e2d45] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Map Cards Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {/* Selected Stage Preview (with 3D Diorama only in 3D modes) */}
          <div className="relative mb-4 flex flex-col sm:flex-row items-stretch gap-3 overflow-hidden rounded-xl border border-white/12 bg-[#0b1220] p-2.5 sm:p-3">
            {(save.settings?.rendererMode ?? '2d') !== '2d' && (
              <div className="relative h-36 sm:h-40 w-full sm:w-80 shrink-0 overflow-hidden rounded-lg border border-white/10">
                <Showroom3D
                  mode="map"
                  mapId={save.selectedMap}
                  cartoon={save.settings?.rendererMode === '3d_cartoon'}
                  className="h-full w-full"
                />
              </div>
            )}
            <div className="flex flex-1 flex-col justify-between gap-2 py-0.5">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
                  Selected Stage
                </div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white leading-none mt-0.5">
                  {MAPS[save.selectedMap].name}
                </div>
                <p className="text-xs text-slate-300 mt-1">{MAPS[save.selectedMap].subtitle}</p>
                <p className="text-[11px] font-semibold text-slate-400 mt-1.5">
                  {MAPS[save.selectedMap].difficultyLabel} · Gravity {(MAPS[save.selectedMap].gravity / 16.4).toFixed(2)}g · {MAPS[save.selectedMap].coinValueMult}x Coins · {MAPS[save.selectedMap].xpMult}x XP
                </p>
              </div>
              <button
                type="button"
                onClick={onRace}
                className="self-start rounded-lg bg-[#f59e0b] px-5 py-2 font-display text-base font-extrabold uppercase tracking-wider text-[#0f172a] hover:bg-[#fbbf24] transition"
              >
                Enter Stage
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleMaps.map((id) => {
              const map = MAPS[id];
              const unlocked = save.unlockedMaps[id];
              const selected = save.selectedMap === id;
              const best = save.bestByMap[id] ?? 0;
              const canUnlock = save.coins >= map.unlockCost;

              return (
                <div
                  key={id}
                  className={`flex flex-col overflow-hidden rounded-xl border bg-[#152033] transition ${
                    selected ? 'border-[#fbbf24]' : 'border-white/10'
                  }`}
                >
                  <div className="relative h-32 w-full overflow-hidden">
                    <MapArt map={map} className="h-full w-full" />
                    <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#152033] to-transparent" />
                  </div>

                  <div className="flex flex-1 flex-col justify-between gap-3 p-4 pt-1">
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
                          {map.name}
                        </h3>
                        <span className="font-mono-num text-xs font-bold text-[#fbbf24]">
                          {map.coinValueMult}x Coins · {map.xpMult}x XP
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5">{map.subtitle}</p>

                      <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold text-slate-400">
                        <span>{map.difficultyLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>Gravity {(map.gravity / 16.4).toFixed(2)}g</span>
                        <span aria-hidden="true">·</span>
                        <span>Grip {Math.round(map.gripMultiplier * 100)}%</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num text-slate-200">Best {best}m</span>
                      </div>
                      <div className="mt-1 text-[11px] text-rose-300/90 capitalize">
                        Hazards: {map.enemyPool.map((e) => e.replace('_', ' ')).join(', ')}
                      </div>
                    </div>

                    {unlocked ? (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectMap(id)}
                          className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg py-2.5 font-display text-base font-extrabold uppercase tracking-wider transition ${
                            selected
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : 'bg-[#1e2d45] text-white border border-white/10 hover:bg-[#273a57]'
                          }`}
                        >
                          {selected && <Check className="h-4 w-4" />}
                          {selected ? 'Selected' : 'Select Stage'}
                        </button>
                        {selected && (
                          <button
                            type="button"
                            onClick={onRace}
                            className="rounded-lg bg-[#f59e0b] px-5 py-2.5 font-display text-base font-extrabold uppercase tracking-wider text-[#0f172a] hover:bg-[#fbbf24] transition"
                          >
                            Race
                          </button>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!canUnlock}
                        onClick={() => onUnlockMap(id)}
                        className={`flex w-full items-center justify-center gap-2 rounded-lg py-2.5 font-display text-base font-extrabold uppercase tracking-wider transition ${
                          canUnlock
                            ? 'bg-[#22c55e] text-[#052e16] hover:bg-[#4ade80]'
                            : 'bg-[#1d2a40] text-slate-400 border border-white/10 cursor-not-allowed'
                        }`}
                      >
                        <Lock className="h-4 w-4" />
                        <span>Unlock</span>
                        <CoinIcon className="h-4 w-4" />
                        <span className="font-mono-num">{map.unlockCost.toLocaleString()}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

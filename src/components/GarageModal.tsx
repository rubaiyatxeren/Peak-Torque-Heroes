import { useState } from 'react';
import { ArrowLeft, Check, Lock, Zap } from 'lucide-react';
import { POWER_META, UPGRADE_LABELS, VEHICLE_ORDER, VEHICLES } from '../game/data';
import { getUpgradeCost, getXpProgress } from '../game/progression';
import { SaveData, UpgradeKey, VehicleCategory, VehicleId } from '../game/types';
import { CoinIcon } from './Icons';
import { Showroom3D } from './Showroom3D';
import { VehicleArt } from './VehicleArt';

interface GarageModalProps {
  save: SaveData;
  activeTabVehicle: VehicleId;
  onSelectTab: (id: VehicleId) => void;
  onEquipVehicle: (id: VehicleId) => void;
  onUnlockVehicle: (id: VehicleId) => void;
  onUpgrade: (vehicleId: VehicleId, key: UpgradeKey) => void;
  onRace: () => void;
  onClose: () => void;
}

const UPGRADE_KEYS: UpgradeKey[] = ['engine', 'suspension', 'tires', 'fuel', 'nitro', 'weapon'];

const CATEGORY_TABS: Array<{ id: 'all' | VehicleCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'car', label: 'Cars' },
  { id: 'bike', label: 'Bikes' },
  { id: 'spaceship', label: 'Spaceships' },
];

export function GarageModal({
  save,
  activeTabVehicle,
  onSelectTab,
  onEquipVehicle,
  onUnlockVehicle,
  onUpgrade,
  onRace,
  onClose,
}: GarageModalProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | VehicleCategory>('all');
  const vehicle = VEHICLES[activeTabVehicle];
  const progress = save.vehicles[activeTabVehicle];
  const xpInfo = getXpProgress(progress.xp);
  const isSelected = save.selectedVehicle === activeTabVehicle;
  const canAffordUnlock = save.coins >= vehicle.unlockCost;
  const filteredVehicles = VEHICLE_ORDER.filter((id) => {
    if (categoryFilter === 'all') return true;
    return (VEHICLES[id].category ?? 'car') === categoryFilter;
  });

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0a0f18]/80 p-2 sm:p-4">
      <div className="animate-modal-pop flex h-full max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#101826] shadow-2xl">
        {/* Top Bar */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-3 py-2 sm:px-6 sm:py-3">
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
                Garage & Tuning
              </h2>
              <p className="text-xs text-slate-400">Upgrades & custom leveling per vehicle</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#0b111c] px-3 py-1.5">
              <CoinIcon className="h-5 w-5" />
              <span className="font-mono-num text-lg font-extrabold text-[#fde047]">
                {save.coins.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={onRace}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#f59e0b] px-4 py-2 font-display text-lg font-extrabold uppercase tracking-wider text-[#0f172a] hover:bg-[#fbbf24] transition"
            >
              Race
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-white/10 bg-[#0b111c] px-3 py-1.5 sm:px-6">
          {CATEGORY_TABS.map((cat) => {
            const active = categoryFilter === cat.id;
            const count =
              cat.id === 'all'
                ? VEHICLE_ORDER.length
                : VEHICLE_ORDER.filter((id) => (VEHICLES[id].category ?? 'car') === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategoryFilter(cat.id);
                  if (cat.id !== 'all' && (VEHICLES[activeTabVehicle].category ?? 'car') !== cat.id) {
                    const first = VEHICLE_ORDER.find((id) => (VEHICLES[id].category ?? 'car') === cat.id);
                    if (first) onSelectTab(first);
                  }
                }}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider transition whitespace-nowrap ${
                  active
                    ? 'border-[#fbbf24] bg-[#fbbf24] text-[#0f172a]'
                    : 'border-white/10 bg-[#141f32] text-slate-300 hover:bg-[#1d2c46]'
                }`}
              >
                <span>{cat.label}</span>
                <span className={`font-mono-num text-[10px] ${active ? 'text-[#0f172a]/75' : 'text-slate-400'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Vehicle Switcher Tabs */}
        <div className="flex shrink-0 gap-2 overflow-x-auto border-b border-white/10 bg-[#0c1320] px-3 py-2 sm:px-6">
          {filteredVehicles.map((id) => {
            const v = VEHICLES[id];
            const vp = save.vehicles[id];
            const lv = getXpProgress(vp.xp).level;
            const active = id === activeTabVehicle;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                className={`flex shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-left transition whitespace-nowrap ${
                  active
                    ? 'border-[#fbbf24] bg-[#1e2d45] text-white'
                    : 'border-white/10 bg-[#131d2e] text-slate-300 hover:bg-[#1a263b]'
                }`}
              >
                <span
                  className="h-3 w-3 rounded-full shrink-0"
                  style={{ backgroundColor: v.bodyColor }}
                />
                <span className="font-display text-base font-bold uppercase tracking-wide">
                  {v.name}
                </span>
                <span className="font-mono-num text-[11px] font-bold text-slate-400">
                  {vp.unlocked ? `LV ${lv}` : 'Locked'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Showcase & Custom Leveling Card */}
            <div className="flex flex-col gap-4 lg:col-span-5">
              <div className="rounded-xl border border-white/10 bg-[#152033] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-3xl font-extrabold uppercase tracking-wide text-white leading-tight">
                      {vehicle.name}
                    </h3>
                    <p className="text-xs text-slate-300">{vehicle.tagline}</p>
                    <p className="mt-1 text-[11px] font-bold uppercase tracking-wider" style={{ color: POWER_META[vehicle.defaultPower].color }}>
                      Signature Power · {POWER_META[vehicle.defaultPower].name}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="font-display text-xl font-extrabold text-[#fbbf24] leading-none">
                      LV {xpInfo.level}
                    </div>
                    <div className="font-mono-num text-[11px] text-slate-400">
                      {xpInfo.isMax ? 'MAX' : `${xpInfo.xpInLevel}/${xpInfo.xpNeeded} XP`}
                    </div>
                  </div>
                </div>

                {/* Vehicle Preview: 2D VehicleArt in Classic 2D, auto-rotating 3D Showroom in 3D modes */}
                <div className="relative my-4 overflow-hidden rounded-xl border border-white/10 bg-[#0b1220]">
                  {(save.settings?.rendererMode ?? '2d') === '2d' ? (
                    <div className="flex h-44 sm:h-52 w-full items-center justify-center p-3">
                      <VehicleArt vehicle={vehicle} className="h-full w-full max-w-md" />
                    </div>
                  ) : (
                    <Showroom3D
                      mode="vehicle"
                      vehicleId={activeTabVehicle}
                      cartoon={save.settings?.rendererMode === '3d_cartoon'}
                      className="h-44 sm:h-52 w-full"
                    />
                  )}
                </div>

                {/* Custom XP Progress Bar */}
                <div className="mb-4">
                  <div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-300">
                    <span>Vehicle Mastery XP</span>
                    <span className="font-mono-num">{Math.round(xpInfo.ratio * 100)}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0b111c] border border-white/10">
                    <div
                      className="h-full bg-[#38bdf8] transition-all duration-300"
                      style={{ width: `${xpInfo.ratio * 100}%` }}
                    />
                  </div>
                </div>

                {/* Select or Unlock Button */}
                {progress.unlocked ? (
                  isSelected ? (
                    <div className="flex items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 py-2.5 font-display text-lg font-extrabold uppercase tracking-wider text-emerald-300">
                      <Check className="h-5 w-5" /> Selected for Race
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onEquipVehicle(activeTabVehicle)}
                      className="w-full rounded-lg bg-[#fbbf24] py-2.5 font-display text-lg font-extrabold uppercase tracking-wider text-[#0f172a] hover:bg-[#fcd34d] transition"
                    >
                      Select Vehicle
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    disabled={!canAffordUnlock}
                    onClick={() => onUnlockVehicle(activeTabVehicle)}
                    className={`flex w-full items-center justify-center gap-2 rounded-lg py-2.5 font-display text-lg font-extrabold uppercase tracking-wider transition ${
                      canAffordUnlock
                        ? 'bg-[#22c55e] text-[#052e16] hover:bg-[#4ade80]'
                        : 'cursor-not-allowed bg-[#1e293b] text-slate-400 border border-white/10'
                    }`}
                  >
                    <Lock className="h-4 w-4" />
                    <span>Unlock</span>
                    <CoinIcon className="h-4 w-4" />
                    <span className="font-mono-num">{vehicle.unlockCost.toLocaleString()}</span>
                  </button>
                )}

                {/* Vehicle Base Ratings */}
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-x-4 gap-y-2 border-t border-white/10 pt-3">
                  {(['power', 'grip', 'suspension', 'fuel', 'firepower'] as const).map((statKey) => (
                    <div key={statKey}>
                      <div className="flex justify-between text-[11px] font-semibold text-slate-300 capitalize">
                        <span>{statKey}</span>
                        <span className="font-mono-num">{vehicle.rating[statKey]}/10</span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#0b111c]">
                        <div
                          className="h-full"
                          style={{
                            width: `${vehicle.rating[statKey] * 10}%`,
                            backgroundColor: statKey === 'firepower' ? POWER_META[vehicle.defaultPower].color : '#f59e0b',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Custom Leveling Perks List */}
              <div className="rounded-xl border border-white/10 bg-[#152033] p-4">
                <h4 className="mb-2.5 flex items-center gap-1.5 font-display text-lg font-extrabold uppercase tracking-wide text-white">
                  <Zap className="h-4 w-4 text-[#38bdf8]" /> Leveling Perks
                </h4>
                <div className="space-y-2">
                  {vehicle.perks.map((perk) => {
                    const unlocked = xpInfo.level >= perk.level;
                    return (
                      <div
                        key={perk.level}
                        className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs ${
                          unlocked
                            ? 'border-sky-400/35 bg-sky-500/12 text-white'
                            : 'border-white/5 bg-[#0e1624] text-slate-400'
                        }`}
                      >
                        <div>
                          <div className="font-bold">
                            LV {perk.level} · {perk.title}
                          </div>
                          <div className={unlocked ? 'text-sky-200' : 'text-slate-500'}>
                            {perk.description}
                          </div>
                        </div>
                        <span className={`font-bold uppercase tracking-wider text-[10px] ${unlocked ? 'text-emerald-300' : 'text-slate-500'}`}>
                          {unlocked ? 'Active' : 'Locked'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Upgrade Grid */}
            <div className="flex flex-col gap-3 lg:col-span-7">
              <div className="flex items-center justify-between">
                <h4 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
                  Performance Upgrades
                </h4>
                <span className="text-xs text-slate-400">
                  Max level {vehicle.maxUpgradeLevel} per part
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
                {UPGRADE_KEYS.map((key) => {
                  const lv = progress.upgrades[key];
                  const isMax = lv >= vehicle.maxUpgradeLevel;
                  const cost = getUpgradeCost(vehicle, key, lv);
                  const canBuy = progress.unlocked && !isMax && save.coins >= cost;
                  const meta = UPGRADE_LABELS[key];

                  return (
                    <div
                      key={key}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-white/10 bg-[#152033] p-4 sm:flex-row sm:items-center"
                    >
                      <div className="flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-display text-xl font-extrabold uppercase tracking-wide text-white">
                            {meta.name}
                          </span>
                          <span className="font-mono-num text-xs font-bold text-[#fbbf24]">
                            LV {lv}/{vehicle.maxUpgradeLevel}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mb-2">{meta.stat}</p>
                        {/* Segmented level bar */}
                        <div className="flex gap-1">
                          {Array.from({ length: vehicle.maxUpgradeLevel }).map((_, i) => (
                            <span
                              key={i}
                              className={`h-2 flex-1 rounded-sm ${
                                i < lv ? 'bg-[#fbbf24]' : 'bg-[#0b111c]'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => onUpgrade(activeTabVehicle, key)}
                        className={`flex min-w-[132px] items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 font-display text-base font-extrabold uppercase tracking-wider transition whitespace-nowrap ${
                          isMax
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 cursor-default'
                            : canBuy
                            ? 'bg-[#f59e0b] text-[#0f172a] hover:bg-[#fbbf24] active:scale-95'
                            : 'bg-[#1d2a40] text-slate-400 border border-white/10 cursor-not-allowed'
                        }`}
                      >
                        {isMax ? (
                          <span>Maxed</span>
                        ) : (
                          <>
                            <CoinIcon className="h-4 w-4" />
                            <span className="font-mono-num">{cost.toLocaleString()}</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onRace}
                className="sm:hidden mt-2 w-full rounded-xl bg-[#f59e0b] py-3 font-display text-xl font-extrabold uppercase tracking-wider text-[#0f172a]"
              >
                Race Now
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

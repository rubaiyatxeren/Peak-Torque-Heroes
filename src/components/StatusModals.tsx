import { Flag, Home, LogOut, Play, RotateCcw, Settings, Sparkles, Wrench } from 'lucide-react';
import { MAPS, VEHICLES } from '../game/data';
import { RunSnapshot } from '../game/types';
import { CoinIcon } from './Icons';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onSettings: () => void;
  onEndGame: () => void;
  onGarage: () => void;
  onTitle: () => void;
  inRoom?: boolean;
  onLeaveRoom?: () => void;
}

export function PauseModal({
  onResume,
  onRestart,
  onSettings,
  onEndGame,
  onGarage,
  onTitle,
  inRoom = false,
  onLeaveRoom,
}: PauseModalProps) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0a0f18]/78 p-4">
      <div className="animate-modal-pop max-h-full w-full max-w-sm overflow-y-auto rounded-2xl border border-white/15 bg-[#101826] p-5 sm:p-6 shadow-2xl">
        <h2 className="text-center font-display text-4xl font-extrabold uppercase italic tracking-wide text-white">
          Paused
        </h2>
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#f59e0b] py-3 font-display text-xl font-extrabold uppercase tracking-wider text-[#0f172a] hover:bg-[#fbbf24] transition"
          >
            <Play className="h-5 w-5 fill-current" /> Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-[#1a263b] py-2.5 font-display text-lg font-bold uppercase tracking-wider text-white hover:bg-[#24344f] transition"
          >
            <RotateCcw className="h-4 w-4" /> Restart Run
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onSettings}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-sky-400/25 bg-[#152238] py-2.5 font-display text-base font-bold uppercase tracking-wider text-sky-200 hover:bg-[#1f3150] transition"
            >
              <Settings className="h-4 w-4" /> Settings
            </button>
            <button
              type="button"
              onClick={onEndGame}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-950/55 py-2.5 font-display text-base font-bold uppercase tracking-wider text-rose-200 hover:bg-rose-900/65 transition"
            >
              <Flag className="h-4 w-4" /> End Game
            </button>
          </div>
          {inRoom && onLeaveRoom && (
            <button
              type="button"
              onClick={onLeaveRoom}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/35 bg-amber-950/45 py-2.5 font-display text-base font-bold uppercase tracking-wider text-amber-200 hover:bg-amber-900/55 transition"
            >
              <LogOut className="h-4 w-4" /> Exit Room
            </button>
          )}
          <button
            type="button"
            onClick={onGarage}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-[#1a263b] py-2.5 font-display text-lg font-bold uppercase tracking-wider text-white hover:bg-[#24344f] transition"
          >
            <Wrench className="h-4 w-4" /> Garage
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="flex w-full items-center justify-center gap-2 rounded-xl py-2.5 font-display text-base font-bold uppercase tracking-wider text-slate-300 hover:text-white transition"
          >
            <Home className="h-4 w-4" /> Title Screen
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  snapshot: RunSnapshot;
  onPlayAgain: () => void;
  onGarage: () => void;
  onChallenges: () => void;
  onTitle: () => void;
}

export function GameOverModal({
  snapshot,
  onPlayAgain,
  onGarage,
  onChallenges,
  onTitle,
}: GameOverModalProps) {
  const vehicle = VEHICLES[snapshot.vehicleId];
  const map = MAPS[snapshot.mapId];
  const heading =
    snapshot.failReason === 'fuel'
      ? 'Out of Fuel'
      : snapshot.failReason === 'crash'
      ? 'Driver Down'
      : 'Run Finished';

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0a0f18]/82 p-4">
      <div className="animate-modal-pop max-h-full w-full max-w-md overflow-y-auto rounded-2xl border border-white/15 bg-[#101826] p-4 sm:p-6 shadow-2xl">
        <div className="text-center">
          <div className="text-xs font-bold uppercase tracking-widest text-slate-400">
            {map.name} · {vehicle.name}
          </div>
          <h2 className="mt-1 font-display text-4xl font-extrabold uppercase italic tracking-wide text-white leading-none">
            {heading}
          </h2>
          {snapshot.isNewRecord && (
            <div className="mt-1.5 font-display text-lg font-extrabold uppercase tracking-wider text-[#fde047]">
              New Personal Best!
            </div>
          )}
        </div>

        {/* Core Run Stats */}
        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-white/10 bg-[#152033] p-3 text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Distance
            </div>
            <div className="font-mono-num text-2xl font-extrabold text-white">
              {snapshot.distance}m
            </div>
            <div className="font-mono-num text-[10px] text-slate-400">
              Best {snapshot.bestDistance}m
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#152033] p-3 text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Coins
            </div>
            <div className="mt-0.5 flex items-center justify-center gap-1 font-mono-num text-xl font-extrabold text-[#fde047]">
              <CoinIcon className="h-4 w-4" />
              {snapshot.totalCoinsAwarded.toLocaleString()}
            </div>
            <div className="font-mono-num text-[10px] text-slate-400">
              +{snapshot.bonusCoins} bonus
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#152033] p-3 text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Vehicle XP
            </div>
            <div className="font-mono-num text-2xl font-extrabold text-[#38bdf8]">
              +{snapshot.xpEarned}
            </div>
            <div className="font-mono-num text-[10px] text-slate-400">
              LV {snapshot.newLevel} · {snapshot.flips} flips
            </div>
          </div>
        </div>

        {/* Secondary stats row */}
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-semibold text-slate-300">
          {snapshot.gameMode === 'zombies' ? (
            <>
              <span className="text-emerald-300 font-bold">
                {snapshot.zombiesKilled ?? 0} Zombies · Wave {snapshot.zombieWave ?? 1}
              </span>
              <span aria-hidden="true">·</span>
            </>
          ) : null}
          <span className="text-[#fb7185] font-bold">{snapshot.kills} KOs</span>
          <span aria-hidden="true">·</span>
          <span>Top Speed {snapshot.maxSpeedKmh} km/h</span>
          <span aria-hidden="true">·</span>
          <span>Max Air {snapshot.maxAirtime.toFixed(1)}s</span>
        </div>

        {/* Level Up Banner */}
        {snapshot.leveledUp && (
          <div className="mt-4 rounded-xl border border-sky-400/40 bg-sky-500/15 p-3 text-center">
            <div className="flex items-center justify-center gap-1.5 font-display text-xl font-extrabold uppercase tracking-wider text-sky-200">
              <Sparkles className="h-4 w-4 text-[#fde047]" />
              {vehicle.name} Leveled Up! LV {snapshot.previousLevel} → LV {snapshot.newLevel}
            </div>
            {snapshot.unlockedPerks.length > 0 && (
              <div className="mt-1 text-xs font-semibold text-sky-100">
                Unlocked: {snapshot.unlockedPerks.map((p) => `${p.title} (${p.description})`).join(', ')}
              </div>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#f59e0b] py-3 font-display text-xl font-extrabold uppercase tracking-wider text-[#0f172a] hover:bg-[#fbbf24] transition"
          >
            <RotateCcw className="h-5 w-5" /> Play Again
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onGarage}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#1a263b] py-2.5 font-display text-base font-bold uppercase tracking-wider text-white hover:bg-[#24344f] transition"
            >
              <Wrench className="h-4 w-4" /> Garage
            </button>
            {snapshot.newlyClaimableChallenges > 0 ? (
              <button
                type="button"
                onClick={onChallenges}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#fbbf24]/60 bg-[#fbbf24]/15 py-2.5 font-display text-base font-bold uppercase tracking-wider text-[#fde047] hover:bg-[#fbbf24]/25 transition"
              >
                Claim ({snapshot.newlyClaimableChallenges})
              </button>
            ) : (
              <button
                type="button"
                onClick={onTitle}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#1a263b] py-2.5 font-display text-base font-bold uppercase tracking-wider text-white hover:bg-[#24344f] transition"
              >
                <Home className="h-4 w-4" /> Menu
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

import { ArrowLeft, Check, Trophy } from 'lucide-react';
import { CHALLENGES, VEHICLES } from '../game/data';
import { getChallengeProgress } from '../game/progression';
import { SaveData } from '../game/types';
import { CoinIcon } from './Icons';

interface ChallengesModalProps {
  save: SaveData;
  onClaim: (challengeId: string) => void;
  onClose: () => void;
}

export function ChallengesModal({ save, onClaim, onClose }: ChallengesModalProps) {
  const activeVehicleName = VEHICLES[save.selectedVehicle].name;
  const completedCount = CHALLENGES.filter((c) => getChallengeProgress(c, save).completed).length;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0a0f18]/80 p-3 sm:p-6">
      <div className="animate-modal-pop flex h-full max-h-[780px] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#101826] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3 sm:px-6">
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
                Challenges
              </h2>
              <p className="text-xs text-slate-400">
                {completedCount}/{CHALLENGES.length} completed · XP rewards apply to {activeVehicleName}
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

        {/* Challenge List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {CHALLENGES.map((ch) => {
              const p = getChallengeProgress(ch, save);
              const formattedCur =
                ch.metric === 'airtime_run' ? p.current.toFixed(1) : Math.floor(p.current).toLocaleString();
              const formattedTgt =
                ch.metric === 'airtime_run' ? p.target.toFixed(1) : p.target.toLocaleString();

              return (
                <div
                  key={ch.id}
                  className={`flex flex-col justify-between gap-3 rounded-xl border p-4 ${
                    p.completed && !p.claimed
                      ? 'border-[#fbbf24] bg-[#1e2a3f]'
                      : 'border-white/10 bg-[#152033]'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-xl font-extrabold uppercase tracking-wide text-white leading-tight">
                          {ch.title}
                        </h3>
                        <p className="text-xs text-slate-300 mt-0.5">{ch.description}</p>
                      </div>
                      <Trophy
                        className={`h-5 w-5 shrink-0 ${
                          p.completed ? 'text-[#fbbf24]' : 'text-slate-600'
                        }`}
                      />
                    </div>

                    <div className="mt-3">
                      <div className="mb-1 flex justify-between font-mono-num text-[11px] font-bold text-slate-300">
                        <span>
                          {formattedCur} / {formattedTgt}
                        </span>
                        <span>{Math.round(p.ratio * 100)}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#0b111c]">
                        <div
                          className={`h-full transition-all ${
                            p.completed ? 'bg-emerald-400' : 'bg-[#38bdf8]'
                          }`}
                          style={{ width: `${p.ratio * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <span className="flex items-center gap-1 text-[#fde047] font-mono-num">
                        <CoinIcon className="h-4 w-4" />
                        {ch.rewardCoins.toLocaleString()}
                      </span>
                      <span className="text-slate-500">·</span>
                      <span className="text-sky-300 font-mono-num">+{ch.rewardXp} XP</span>
                    </div>

                    {p.claimed ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-emerald-300">
                        <Check className="h-4 w-4" /> Claimed
                      </span>
                    ) : p.completed ? (
                      <button
                        type="button"
                        onClick={() => onClaim(ch.id)}
                        className="rounded-lg bg-[#fbbf24] px-3.5 py-1.5 font-display text-sm font-extrabold uppercase tracking-wider text-[#0f172a] hover:bg-[#fcd34d] transition"
                      >
                        Claim
                      </button>
                    ) : (
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        In Progress
                      </span>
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

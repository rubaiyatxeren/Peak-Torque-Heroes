import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Lock, Play, Sparkles } from 'lucide-react';
import { drawCharacterBust } from '../game/characterArt';
import {
  CHARACTER_GROUPS,
  CHARACTER_ORDER,
  CHARACTERS,
  CharacterDef,
  CharacterGroup,
  CharacterId,
} from '../game/characters';
import { CoinIcon } from './Icons';
import { Showroom3D } from './Showroom3D';

function CharacterPortrait({ character }: { character: CharacterDef }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = 72;
    const h = 72;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Subtle radial backdrop tinted to the character's signature power
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 6, w * 0.5, h * 0.5, w * 0.62);
    bg.addColorStop(0, `${character.powerColor}44`);
    bg.addColorStop(1, '#0b111c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle corner ring accent
    ctx.strokeStyle = `${character.powerColor}55`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, 29, 0, Math.PI * 2);
    ctx.stroke();

    drawCharacterBust(ctx, character, w * 0.52, h * 0.42, 42, 1.25, {
      headAngle: 0,
      speedRatio: 0.25,
      drawTorso: true,
      drawCape: true,
    });
  }, [character]);

  return (
    <canvas
      ref={canvasRef}
      width={72}
      height={72}
      aria-hidden="true"
      className="h-[68px] w-[68px] sm:h-[72px] sm:w-[72px] shrink-0 rounded-xl border border-white/15 bg-[#0b111c]"
    />
  );
}

interface CharactersModalProps {
  coins: number;
  selectedCharacter: CharacterId;
  unlockedCharacters: Record<CharacterId, boolean>;
  rendererMode?: '2d' | '3d_cartoon' | '3d';
  onSelectCharacter: (id: CharacterId) => void;
  onUnlockCharacter: (id: CharacterId) => void;
  onRace: () => void;
  onClose: () => void;
}

export function CharactersModal({
  coins,
  selectedCharacter,
  unlockedCharacters,
  rendererMode = '2d',
  onSelectCharacter,
  onUnlockCharacter,
  onRace,
  onClose,
}: CharactersModalProps) {
  const [groupFilter, setGroupFilter] = useState<'all' | CharacterGroup>('all');

  const filtered = CHARACTER_ORDER.filter((id) => {
    if (groupFilter === 'all') return true;
    return CHARACTERS[id].group === groupFilter;
  });

  const activeDef = CHARACTERS[selectedCharacter] ?? CHARACTERS.classic;

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-[#060a12]/80 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Choose character"
    >
      <div className="animate-modal-pop flex w-full max-w-5xl max-h-full flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0d1421] shadow-2xl">
        {/* Header (shrink-0 so always visible on short rotated phones) */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-3 py-2 sm:px-5 sm:py-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-[#152033] text-white hover:bg-[#1e2d47] transition"
              aria-label="Back to menu"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-2xl font-extrabold uppercase tracking-wider text-white leading-none truncate">
                Heroes &amp; Powers
              </h2>
              <p className="text-[10px] sm:text-xs text-slate-400 truncate mt-0.5">
                {activeDef.hasPower ? (
                  <>
                    {activeDef.name}:{' '}
                    <span style={{ color: activeDef.powerColor }} className="font-bold">
                      {activeDef.powerName}
                    </span>{' '}
                    — usable alongside vehicle weapons
                  </>
                ) : (
                  <>
                    {activeDef.name}: Non-Powered Starter — uses vehicle weapons &amp; default crash blast
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0b111c] px-2.5 py-1">
              <CoinIcon className="h-4 w-4" />
              <span className="font-mono-num text-sm sm:text-base font-extrabold text-[#fde047]">
                {coins.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={onRace}
              className="flex shrink-0 items-center gap-1.5 rounded-lg border border-[#0f172a] bg-gradient-to-b from-[#fbbf24] to-[#f59e0b] px-3 py-1.5 sm:px-4 sm:py-2 font-display text-sm sm:text-base font-extrabold uppercase italic tracking-wider text-[#0f172a] hover:from-[#fde047] hover:to-[#fbbf24] transition"
            >
              <Play className="h-3.5 w-3.5 sm:h-4 sm:w-4 fill-current" /> Race
            </button>
          </div>
        </div>

        {/* Group Filter Tabs */}
        <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-white/10 bg-[#0b111c] px-3 py-2 sm:px-5">
          {CHARACTER_GROUPS.map((g) => {
            const active = groupFilter === g.id;
            const count =
              g.id === 'all'
                ? CHARACTER_ORDER.length
                : CHARACTER_ORDER.filter((id) => CHARACTERS[id].group === g.id).length;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroupFilter(g.id)}
                className={`flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider transition whitespace-nowrap ${
                  active
                    ? 'border-[#fbbf24] bg-[#fbbf24] text-[#0f172a]'
                    : 'border-white/10 bg-[#141f32] text-slate-300 hover:bg-[#1d2c46]'
                }`}
              >
                <span>{g.label}</span>
                <span className={`font-mono-num text-[10px] ${active ? 'text-[#0f172a]/75' : 'text-slate-400'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Character Grid */}
        <div className="min-h-0 flex-1 overflow-y-auto p-2.5 sm:p-4">
          {/* Active Hero Summary (with 3D Showcase only in 3D modes) */}
          <div className="relative mb-3 flex flex-col sm:flex-row items-center gap-3 overflow-hidden rounded-xl border border-white/12 bg-[#0b1220] p-2 sm:p-3">
            {rendererMode !== '2d' && (
              <div className="relative h-36 sm:h-40 w-full sm:w-56 shrink-0 overflow-hidden rounded-lg border border-white/10">
                <Showroom3D
                  mode="character"
                  characterId={activeDef.id}
                  cartoon={rendererMode === '3d_cartoon'}
                  className="h-full w-full"
                />
              </div>
            )}
            <div className="min-w-0 flex-1 text-center sm:text-left px-1">
              <div className="font-display text-xl sm:text-2xl font-extrabold uppercase tracking-wide text-white leading-tight">
                {activeDef.name}
              </div>
              <p className="text-xs text-slate-300 mt-0.5">{activeDef.tagline}</p>
              {activeDef.hasPower && (
                <div className="mt-1.5 flex flex-wrap items-center justify-center sm:justify-start gap-2 text-[11px] font-bold">
                  <span style={{ color: activeDef.powerColor }} className="uppercase tracking-wider">
                    {activeDef.powerName}
                  </span>
                  <span className="text-slate-400">· {activeDef.powerDesc}</span>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 sm:gap-2.5">
            {filtered.map((id) => {
              const ch = CHARACTERS[id];
              const isUnlocked = id === 'classic' || Boolean(unlockedCharacters[id]);
              const isSelected = id === selectedCharacter && isUnlocked;
              const canAfford = coins >= ch.unlockCost;
              return (
                <div
                  key={id}
                  data-character-card={id}
                  onClick={() => {
                    if (isUnlocked) onSelectCharacter(id);
                  }}
                  role={isUnlocked ? 'button' : undefined}
                  tabIndex={isUnlocked ? 0 : undefined}
                  onKeyDown={(e) => {
                    if (isUnlocked && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      onSelectCharacter(id);
                    }
                  }}
                  className={`relative flex items-start gap-2.5 rounded-xl border p-2 sm:p-2.5 text-left transition ${
                    isUnlocked ? 'cursor-pointer' : ''
                  } ${
                    isSelected
                      ? 'bg-[#17243b] shadow-lg'
                      : isUnlocked
                      ? 'border-white/10 bg-[#111a2b] hover:border-white/25 hover:bg-[#152136]'
                      : 'border-white/10 bg-[#0d1524]/90'
                  }`}
                  style={isSelected ? { borderColor: ch.powerColor } : undefined}
                >
                  <div className="relative shrink-0">
                    <div className={!isUnlocked ? 'opacity-55 grayscale-[35%]' : ''}>
                      <CharacterPortrait character={ch} />
                    </div>
                    {!isUnlocked && (
                      <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/35">
                        <Lock className="h-5 w-5 text-white drop-shadow" />
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-display text-base sm:text-lg font-extrabold uppercase leading-tight text-white truncate">
                        {ch.name}
                      </span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
                          ch.gender === 'F'
                            ? 'bg-pink-500/20 text-pink-300'
                            : 'bg-sky-500/20 text-sky-300'
                        }`}
                      >
                        {ch.gender}
                      </span>
                    </div>

                    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 truncate">
                      {ch.tagline}
                    </div>

                    <div className="mt-1 flex items-center gap-1.5 text-xs font-bold">
                      {ch.hasPower ? (
                        <>
                          <Sparkles className="h-3 w-3 shrink-0" style={{ color: ch.powerColor }} />
                          <span className="truncate" style={{ color: ch.powerColor }}>
                            {ch.powerName}
                          </span>
                        </>
                      ) : (
                        <span className="rounded bg-slate-700/70 px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-slate-200">
                          Non-Powered Starter
                        </span>
                      )}
                    </div>

                    <p className="mt-0.5 text-[11px] leading-snug text-slate-300 line-clamp-2">
                      {ch.powerDesc}
                    </p>

                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      {ch.hasPower ? (
                        <span className="font-mono-num text-[10px] text-slate-400">
                          Cost {ch.energyCost} · DMG x{ch.damageMult.toFixed(1)}
                        </span>
                      ) : (
                        <span className="font-mono-num text-[10px] text-slate-400">
                          Default Blast
                        </span>
                      )}
                      {!isUnlocked ? (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={(e) => {
                            e.stopPropagation();
                            onUnlockCharacter(id);
                          }}
                          className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider transition ${
                            canAfford
                              ? 'bg-[#22c55e] text-[#052e16] hover:bg-[#4ade80]'
                              : 'cursor-not-allowed border border-white/10 bg-[#1e293b] text-slate-400'
                          }`}
                        >
                          <Lock className="h-3 w-3" />
                          <CoinIcon className="h-3 w-3" />
                          <span className="font-mono-num">{ch.unlockCost.toLocaleString()}</span>
                        </button>
                      ) : isSelected ? (
                        <span
                          className="inline-flex items-center gap-1 font-display text-[11px] font-extrabold uppercase tracking-wider"
                          style={{ color: ch.powerColor }}
                        >
                          <Check className="h-3 w-3" /> Selected
                        </span>
                      ) : (
                        <span className="font-display text-[11px] font-bold uppercase tracking-wider text-slate-300">
                          Equip
                        </span>
                      )}
                    </div>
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

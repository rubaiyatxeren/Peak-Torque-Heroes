import { useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronUp, Flag, Flame, LogOut, Magnet, Mic, MicOff, Pause, Radio, RotateCcw, Settings, Shield, Skull, Sparkles, Volume2, VolumeX, X, Zap } from 'lucide-react';
import { CHARACTERS } from '../game/characters';
import { POWER_META } from '../game/data';
import { deriveVoiceLabel, type VoiceConnectionState } from '../game/voiceSignals';
import { GameSettings, HudSnapshot, PowerType } from '../game/types';
import { CoinIcon, FuelIcon, NitroIcon } from './Icons';

const POWER_ORDER: PowerType[] = ['laser', 'fire', 'plasma', 'nova'];

function PowerIcon({
  power,
  className,
  color,
}: {
  power: PowerType;
  className?: string;
  color?: string;
}) {
  const style = color ? { color } : undefined;
  if (power === 'laser') return <Zap className={className} style={style} />;
  if (power === 'fire') return <Flame className={className} style={style} />;
  if (power === 'plasma') return <Sparkles className={className} style={style} />;
  return <Radio className={className} style={style} />;
}

interface PlayingHudProps {
  hud: HudSnapshot;
  muted: boolean;
  settings: GameSettings;
  gasPressed: boolean;
  brakePressed: boolean;
  nitroPressed: boolean;
  firePressed: boolean;
  onGasChange: (pressed: boolean) => void;
  onBrakeChange: (pressed: boolean) => void;
  onNitroChange: (pressed: boolean) => void;
  onFireChange: (pressed: boolean) => void;
  onLeftChange?: (pressed: boolean) => void;
  onRightChange?: (pressed: boolean) => void;
  onJumpChange?: (pressed: boolean) => void;
  onSelectPower: (power: PowerType) => void;
  onSelectPowerSlot: (slot: 'vehicle' | 'character') => void;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onOpenSettings?: () => void;
  onEndGame?: () => void;
  onSkipCrash?: () => void;
  inRoom?: boolean;
  onLeaveRoom?: () => void;
  roomNotice?: string | null;
  onDismissRoomNotice?: () => void;
  micOn?: boolean;
  rivalMicOn?: boolean;
  voiceStatus?: VoiceConnectionState;
  voiceError?: string | null;
  voiceBusy?: boolean;
  onToggleMic?: () => void;
}

export function PlayingHud({
  hud,
  muted,
  settings,
  gasPressed,
  brakePressed,
  nitroPressed,
  firePressed,
  onGasChange,
  onBrakeChange,
  onNitroChange,
  onFireChange,
  onLeftChange,
  onRightChange,
  onJumpChange,
  onSelectPower,
  onSelectPowerSlot,
  onToggleMute,
  onPause,
  onRestart,
  onOpenSettings,
  onEndGame,
  onSkipCrash,
  inRoom = false,
  onLeaveRoom,
  roomNotice = null,
  onDismissRoomNotice,
  micOn = false,
  rivalMicOn = false,
  voiceStatus = 'idle',
  voiceError = null,
  voiceBusy = false,
  onToggleMic,
}: PlayingHudProps) {
  const [powerMenuOpen, setPowerMenuOpen] = useState(false);

  const fuelPct = Math.round(hud.fuelRatio * 100);
  const nitroPct = Math.round(hud.nitroRatio * 100);
  const fuelColor = hud.fuelRatio < 0.25 ? '#ef4444' : hud.fuelRatio < 0.5 ? '#f59e0b' : '#22c55e';
  const activePowerMeta = POWER_META[hud.selectedPower];
  const activeChar = CHARACTERS[hud.selectedCharacter ?? 'classic'] ?? CHARACTERS.classic;
  const hasCharPower = Boolean(activeChar.hasPower);
  const usingCharPower = hasCharPower && hud.activePowerSlot === 'character';
  const activeOrbColor = usingCharPower ? activeChar.powerColor : activePowerMeta.color;
  const activeOrbLabel = usingCharPower ? activeChar.powerShort : activePowerMeta.short;
  const displaySpeed = settings.speedUnit === 'mph' ? Math.round(hud.speedKmh * 0.621371) : hud.speedKmh;
  const speedUnitLabel = settings.speedUnit === 'mph' ? 'mph' : 'km/h';
  const isButtonStyle = settings.controlStyle === 'buttons';

  // SVG circular energy gauge ring around the compact Fire button
  const ringR = 29;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc * (1 - Math.max(0, Math.min(1, hud.energyRatio)));

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-5 overflow-hidden">
      {/* Low fuel peripheral danger pulse */}
      {hud.lowFuel && (
        <div
          className="pointer-events-none absolute inset-0 animate-fuel-pulse"
          style={{
            boxShadow: 'inset 0 0 110px rgba(239, 68, 68, 0.72)',
          }}
        />
      )}

      {/* Zombies mode rear-chase danger gradient */}
      {hud.gameMode === 'zombies' && (hud.zombieThreatRatio ?? 0) > 0.08 && (
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-150"
          style={{
            opacity: Math.min(1, hud.zombieThreatRatio ?? 0),
            boxShadow: 'inset 95px 0 105px -36px rgba(220, 38, 38, 0.85)',
          }}
        />
      )}

      {/* Room presence notice (friend left/offline, joined, or host closed room) */}
      {roomNotice && (
        <div className="pointer-events-auto absolute left-1/2 top-2.5 z-30 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-amber-400/50 bg-[#101826]/95 px-3 py-1.5 text-xs font-bold text-amber-200 shadow-lg">
          <span>{roomNotice}</span>
          {onDismissRoomNotice && (
            <button
              type="button"
              aria-label="Dismiss notice"
              onClick={onDismissRoomNotice}
              className="rounded p-0.5 text-amber-200/80 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* TOP BAR CLUSTER (minimal perimeter HUD, >= 90% viewport unobstructed) */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left: Coins, Distance, Fuel Gauge & compact status */}
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-1.5 rounded-lg bg-[#0d1421]/85 px-2 py-1 sm:px-2.5 sm:py-1.5 border border-white/10">
              <CoinIcon className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
              <span className="font-mono-num text-base sm:text-lg font-extrabold leading-none text-[#fde047]">
                {hud.coinsTotal.toLocaleString()}
              </span>
            </div>

            <div className="flex items-baseline gap-1 rounded-lg bg-[#0d1421]/85 px-2 py-1 sm:px-2.5 sm:py-1.5 border border-white/10">
              <span className="font-mono-num text-base sm:text-lg font-extrabold leading-none text-white">
                {hud.distance}
              </span>
              <span className="font-display text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-300">
                m
              </span>
              <span className="hidden sm:inline text-[11px] font-semibold text-slate-400">
                / {hud.bestDistance}m
              </span>
            </div>

            {hud.rivalName && hud.rivalDistance !== undefined && (
              <div className="flex items-center gap-1.5 rounded-lg bg-[#0b1628]/88 px-2 py-1 sm:px-2.5 sm:py-1.5 border border-sky-400/35">
                {rivalMicOn && (
                  <Mic className="h-3.5 w-3.5 shrink-0 text-emerald-400 animate-pulse" aria-label="Friend mic on" />
                )}
                <span className="max-w-[74px] sm:max-w-[100px] truncate font-display text-[11px] sm:text-xs font-extrabold uppercase tracking-wide text-sky-200">
                  {hud.rivalName}
                </span>
                {hud.rivalStatus === 'crashed' ? (
                  <span className="font-mono-num text-[11px] font-extrabold text-amber-300">
                    OUT
                  </span>
                ) : (
                  <span
                    className={`font-mono-num text-[11px] sm:text-xs font-extrabold ${
                      hud.distance - hud.rivalDistance >= 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {hud.distance - hud.rivalDistance >= 0 ? '+' : ''}
                    {hud.distance - hud.rivalDistance}m
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Fuel Bar */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <FuelIcon className={`h-4 w-4 sm:h-5 sm:w-5 shrink-0 ${hud.lowFuel ? 'animate-pulse' : ''}`} />
            <div className="relative h-3 w-28 sm:h-3.5 sm:w-44 overflow-hidden rounded-full bg-[#0d1421]/90 border border-white/15">
              <div
                className="h-full transition-transform duration-75 origin-left"
                style={{
                  width: '100%',
                  transform: `scaleX(${hud.fuelRatio})`,
                  backgroundColor: fuelColor,
                }}
              />
            </div>
            <span className="font-mono-num text-[11px] sm:text-xs font-bold text-white hud-text-stroke-sm">
              {fuelPct}%
            </span>
          </div>

          {/* Zombies Mode: Always-visible Hull HP Bar */}
          {hud.gameMode === 'zombies' && (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="w-4 sm:w-5 text-center font-display text-[10px] sm:text-xs font-extrabold uppercase text-rose-300 hud-text-stroke-sm">
                HP
              </span>
              <div className="relative h-2.5 w-28 sm:h-3 sm:w-44 overflow-hidden rounded-full bg-[#0d1421]/90 border border-rose-400/35">
                <div
                  className="h-full transition-transform duration-75 origin-left"
                  style={{
                    width: '100%',
                    transform: `scaleX(${Math.max(0, Math.min(1, hud.healthRatio))})`,
                    backgroundColor:
                      hud.healthRatio < 0.35
                        ? '#ef4444'
                        : hud.healthRatio < 0.65
                        ? '#f59e0b'
                        : '#22c55e',
                  }}
                />
              </div>
              <span className="font-mono-num text-[11px] sm:text-xs font-bold text-rose-100 hud-text-stroke-sm">
                {Math.round(hud.healthRatio * 100)}%
              </span>
            </div>
          )}

          {/* Single slim metadata line (zero pill bloat) */}
          <div className="flex flex-wrap items-center gap-x-2.5 text-[11px] font-bold tracking-wide text-slate-100 hud-text-stroke-sm">
            <span>LV {hud.vehicleLevel}</span>
            {hud.gameMode === 'zombies' ? (
              <>
                <span className="text-rose-300">WAVE {hud.zombieWave ?? 1}</span>
                <span className="text-emerald-300">Z {hud.zombiesKilled ?? 0}</span>
                {hud.closestChaserDist !== null && hud.closestChaserDist !== undefined && (
                  <span className="text-rose-400">{hud.closestChaserDist}m BEHIND</span>
                )}
              </>
            ) : (
              <span className="text-[#fb7185]">KO {hud.kills}</span>
            )}
            {hud.comboMultiplier > 1 && (
              <span className="text-[#fde047]">x{hud.comboMultiplier.toFixed(1).replace(/\.0$/, '')}</span>
            )}
            {hud.flips > 0 && <span className="text-[#fde047]">Flips {hud.flips}</span>}
            {hud.gameMode !== 'zombies' && hud.healthRatio < 0.99 && (
              <span className={hud.healthRatio < 0.4 ? 'text-red-400' : 'text-amber-300'}>
                Hull {Math.round(hud.healthRatio * 100)}%
              </span>
            )}
          </div>

          {/* Active Magnet / Shield Power-up Timer Bars */}
          {(hud.magnetRatio > 0 || hud.shieldRatio > 0) && (
            <div className="flex items-center gap-2 pt-0.5">
              {hud.magnetRatio > 0 && (
                <div className="flex items-center gap-1 rounded-md bg-[#0b111c]/85 px-1.5 py-0.5 border border-cyan-400/40">
                  <Magnet className="h-3.5 w-3.5 text-cyan-300" />
                  <div className="h-1.5 w-12 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full origin-left bg-cyan-400"
                      style={{ width: '100%', transform: `scaleX(${hud.magnetRatio})` }}
                    />
                  </div>
                </div>
              )}
              {hud.shieldRatio > 0 && (
                <div className="flex items-center gap-1 rounded-md bg-[#0b111c]/85 px-1.5 py-0.5 border border-blue-400/40">
                  <Shield className="h-3.5 w-3.5 text-blue-300" />
                  <div className="h-1.5 w-12 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full origin-left bg-blue-400"
                      style={{ width: '100%', transform: `scaleX(${hud.shieldRatio})` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Center: Sleek Cinematic Boss Health Bar (active during boss battles) OR Stunt Callout */}
        {hud.bossActive && hud.bossMaxHp ? (
          <div className="flex flex-col items-center w-full max-w-[240px] sm:max-w-[380px] mx-auto pt-0.5 gap-1">
            <div className="flex items-center gap-2 w-full justify-between px-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="flex h-5 w-5 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-md border border-white/20 bg-[#090d16]/90 shadow-md"
                  style={{ boxShadow: `0 0 12px ${hud.bossGlow ?? '#e879f9'}55` }}
                >
                  <Skull className="h-3.5 w-3.5" style={{ color: hud.bossGlow ?? '#e879f9' }} />
                </span>
                <div className="flex flex-col min-w-0 leading-none">
                  <span className="truncate font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider text-white hud-text-stroke-sm">
                    {hud.bossName}
                  </span>
                  {hud.bossTitle && (
                    <span className="hidden sm:block truncate text-[9px] font-bold uppercase tracking-widest text-slate-300/90">
                      {hud.bossTitle}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-mono-num text-[10px] sm:text-xs font-extrabold text-slate-100 hud-text-stroke-sm">
                  {Math.max(0, hud.bossHp ?? 0)}
                </span>
                <span
                  className="font-display text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-[#090d16]/90 border border-white/20"
                  style={{
                    color:
                      hud.bossPhase === 'car_repair_cine'
                        ? '#4ade80'
                        : hud.bossPhase === 'finisher_cine'
                        ? '#fde047'
                        : hud.bossPhase === 'phase2_onfoot'
                        ? '#38bdf8'
                        : hud.bossPhase === 'car_destroy_fx'
                        ? '#fb923c'
                        : '#f87171',
                  }}
                >
                  {hud.bossPhase === 'car_repair_cine'
                    ? 'REPAIR'
                    : hud.bossPhase === 'finisher_cine'
                    ? 'FINISHER'
                    : hud.bossPhase === 'phase2_onfoot'
                    ? 'ON FOOT'
                    : hud.bossPhase === 'car_destroy_fx'
                    ? 'BLAST!'
                    : 'CAR DUEL'}
                </span>
              </div>
            </div>
            <div className="relative h-3 sm:h-4 w-full overflow-hidden rounded-full bg-[#090d16]/92 border border-white/25 shadow-[0_6px_18px_rgba(0,0,0,0.55)]">
              <div
                className="h-full origin-left transition-transform duration-100"
                style={{
                  width: '100%',
                  transform: `scaleX(${Math.max(0, Math.min(1, (hud.bossHp ?? 0) / Math.max(1, hud.bossMaxHp)))})`,
                  background: `linear-gradient(90deg, ${hud.bossColor ?? '#6d28d9'}, ${hud.bossSecondary ?? '#e879f9'})`,
                }}
              />
              {/* 50% Car Destruction threshold divider */}
              <div
                className="absolute inset-y-0 left-1/2 w-0.5 bg-white/80 shadow-[0_0_6px_#ffffff]"
                aria-hidden="true"
              />
            </div>
          </div>
        ) : hud.calloutText ? (
          <div
            key={hud.calloutKey}
            className="animate-modal-pop hidden sm:flex flex-col items-center text-center pt-1"
          >
            <div
              className="font-display text-3xl md:text-4xl font-extrabold italic tracking-wide uppercase hud-text-stroke"
              style={{ color: hud.calloutColor }}
            >
              {hud.calloutText}
            </div>
            {hud.calloutSub && (
              <div className="font-mono-num text-xs font-bold uppercase tracking-widest text-white hud-text-stroke-sm">
                {hud.calloutSub}
              </div>
            )}
          </div>
        ) : null}

        {/* Top-Right: Utility Buttons + Speedometer */}
        <div className="flex flex-col items-end gap-1.5 sm:gap-2 shrink-0">
          <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto">
            {inRoom && onToggleMic && (
              <button
                type="button"
                tabIndex={-1}
                disabled={voiceBusy}
                aria-pressed={micOn}
                aria-label={micOn ? 'Turn microphone off' : 'Turn microphone on'}
                title={voiceError ?? deriveVoiceLabel(micOn, voiceStatus, Boolean(hud.rivalName))}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMic();
                }}
                className={`relative flex h-9 sm:h-10 items-center justify-center gap-1.5 rounded-lg border px-2 sm:px-2.5 active:scale-95 transition disabled:opacity-60 ${
                  micOn
                    ? 'border-emerald-400/65 bg-emerald-500/25 text-emerald-200 hover:bg-emerald-500/35'
                    : voiceStatus === 'error'
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                    : 'border-white/15 bg-[#0d1421]/85 text-slate-200 hover:bg-[#1a263b]'
                }`}
              >
                {micOn ? (
                  <Mic className="h-4 w-4 text-emerald-300" />
                ) : (
                  <MicOff className="h-4 w-4" />
                )}
                <span className="hidden md:inline font-display text-[11px] font-extrabold uppercase tracking-wider">
                  {deriveVoiceLabel(micOn, voiceStatus, Boolean(hud.rivalName))}
                </span>
                {micOn && (
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
                )}
              </button>
            )}
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg bg-[#0d1421]/85 border border-white/15 text-white hover:bg-[#1a263b] active:scale-95 transition"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Restart run"
              title="Restart run"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg bg-[#0d1421]/85 border border-white/15 text-white hover:bg-[#1a263b] active:scale-95 transition"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            {onOpenSettings && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Open settings"
                title="Settings"
                data-hud-settings="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenSettings();
                }}
                className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg bg-[#0d1421]/85 border border-sky-400/35 text-sky-200 hover:bg-[#172842] active:scale-95 transition"
              >
                <Settings className="h-4 w-4" />
              </button>
            )}
            {onEndGame && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="End game"
                title="End Game"
                data-hud-end-game="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onEndGame();
                }}
                className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg bg-rose-950/85 border border-rose-400/45 text-rose-200 hover:bg-rose-900/90 active:scale-95 transition"
              >
                <Flag className="h-4 w-4" />
              </button>
            )}
            {inRoom && onLeaveRoom && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Exit room"
                title="Exit Room"
                data-hud-exit-room="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onLeaveRoom();
                }}
                className="flex h-9 sm:h-10 items-center justify-center gap-1 rounded-lg bg-amber-950/85 border border-amber-400/45 px-2 text-amber-200 hover:bg-amber-900/90 active:scale-95 transition"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden md:inline font-display text-[11px] font-extrabold uppercase tracking-wider">
                  Exit
                </span>
              </button>
            )}
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game"
              title="Pause"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg bg-[#0d1421]/85 border border-white/15 text-white hover:bg-[#1a263b] active:scale-95 transition"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
          {inRoom && voiceError && (
            <div className="max-w-[190px] sm:max-w-[240px] rounded-md border border-amber-400/45 bg-[#0d1421]/92 px-2 py-1 text-right text-[10px] font-semibold text-amber-200 leading-tight">
              {voiceError}
            </div>
          )}

          <div className="flex flex-col items-end">
            <div className="flex items-baseline gap-1">
              <span className="font-mono-num text-2xl sm:text-3xl font-extrabold leading-none text-white hud-text-stroke">
                {displaySpeed}
              </span>
              <span className="font-display text-xs font-bold uppercase tracking-wider text-slate-200 hud-text-stroke-sm">
                {speedUnitLabel}
              </span>
            </div>
            <div className="mt-1 h-2 w-20 sm:w-24 overflow-hidden rounded-full bg-[#0d1421]/90 border border-white/15">
              <div
                className="h-full origin-left transition-transform duration-75"
                style={{
                  width: '100%',
                  transform: `scaleX(${hud.rpm})`,
                  backgroundColor: hud.rpm > 0.85 ? '#ef4444' : hud.rpm > 0.6 ? '#f59e0b' : '#38bdf8',
                }}
              />
            </div>
            {settings.showFps && (
              <span className="mt-1 font-mono-num text-[10px] font-bold text-emerald-300 hud-text-stroke-sm">
                {hud.fps} FPS
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Mobile stunt callout positioned clear above pedals */}
      {hud.calloutText && (
        <div
          key={`m-${hud.calloutKey}`}
          className="animate-modal-pop flex sm:hidden flex-col items-center text-center self-center -mt-10"
        >
          <div
            className="font-display text-3xl font-extrabold italic tracking-wide uppercase hud-text-stroke"
            style={{ color: hud.calloutColor }}
          >
            {hud.calloutText}
          </div>
          {hud.calloutSub && (
            <div className="font-mono-num text-xs font-bold text-white hud-text-stroke-sm">
              {hud.calloutSub}
            </div>
          )}
        </div>
      )}

      {/* Crash Cinematic Overlay: unobstructed view + slim countdown & skip button */}
      {hud.crashing ? (
        <div className="pointer-events-auto absolute inset-x-0 bottom-5 flex items-center justify-center">
          <button
            type="button"
            onClick={() => onSkipCrash?.()}
            className="flex items-center gap-2.5 rounded-full border border-orange-400/50 bg-[#0b111c]/88 px-4 py-1.5 font-display text-sm font-extrabold uppercase tracking-widest text-amber-200 hover:bg-[#1a263b] transition shadow-xl"
          >
            <span className="font-mono-num text-base text-[#fde047]">
              {(hud.crashRemainingSec ?? 0).toFixed(1)}s
            </span>
            <span className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-800">
              <span
                className="block h-full origin-left bg-gradient-to-r from-orange-500 to-yellow-300"
                style={{ width: '100%', transform: `scaleX(${1 - (hud.crashProgress ?? 0)})` }}
              />
            </span>
            <span className="text-xs text-slate-300">Skip</span>
          </button>
        </div>
      ) : hud.bossPhase === 'car_repair_cine' ? (
        /* 3-SECOND HERO MAGIC CAR REPAIR PROGRESS BAR */
        <div className="pointer-events-none flex flex-col items-center gap-1.5 pb-4 sm:pb-6">
          <div className="flex items-center gap-2 rounded-full border border-white/20 bg-[#090d16]/90 px-4 py-1.5 shadow-2xl backdrop-blur-md">
            <Sparkles className="h-4 w-4 animate-spin" style={{ color: hasCharPower ? activeChar.powerColor : '#4ade80' }} />
            <span className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-widest text-white">
              Magic Car Repair
            </span>
            <span className="font-mono-num text-xs sm:text-sm font-extrabold text-emerald-300">
              {Math.max(0, (1 - (hud.repairProgress ?? 0)) * 3.0).toFixed(1)}s
            </span>
          </div>
          <div className="h-2.5 w-52 sm:w-72 overflow-hidden rounded-full bg-[#090d16]/90 border border-white/25 shadow-lg">
            <div
              className="h-full origin-left transition-transform duration-75"
              style={{
                width: '100%',
                transform: `scaleX(${Math.max(0, Math.min(1, hud.repairProgress ?? 0))})`,
                background: `linear-gradient(90deg, ${hasCharPower ? activeChar.powerColor : '#22c55e'}, ${hasCharPower ? activeChar.powerSecondary : '#fde047'})`,
              }}
            />
          </div>
        </div>
      ) : hud.bossPhase === 'finisher_cine' || hud.bossPhase === 'car_destroy_fx' ? (
        <div className="pointer-events-none flex items-center justify-center pb-6">
          <span
            className="rounded-full border border-white/20 bg-[#090d16]/80 px-5 py-1.5 font-display text-lg sm:text-2xl font-extrabold italic uppercase tracking-widest hud-text-stroke backdrop-blur-sm"
            style={{ color: hud.bossPhase === 'finisher_cine' ? '#fde047' : '#f97316' }}
          >
            {hud.bossPhase === 'finisher_cine' ? 'FINISHING MOVE' : 'CAR DESTROYED'}
          </span>
        </div>
      ) : hud.bossPhase === 'phase2_onfoot' ? (
        /* PHASE 2 ON-FOOT SUPERHERO MOVEMENT, CLEAN HERO VITAL BARS & OWN-POWER CONTROLS */
        <div className="flex items-end justify-between gap-2 sm:gap-4 pb-1 sm:pb-2">
          <div className="flex items-center gap-2 sm:gap-3 pointer-events-auto">
            <button
              type="button"
              aria-label="Move left"
              tabIndex={-1}
              onPointerDown={(e) => {
                e.preventDefault();
                try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                onLeftChange?.(true);
              }}
              onPointerUp={() => onLeftChange?.(false)}
              onPointerCancel={() => onLeftChange?.(false)}
              onLostPointerCapture={() => onLeftChange?.(false)}
              className={`pedal-btn flex h-14 w-14 sm:h-18 sm:w-18 items-center justify-center rounded-2xl border border-white/25 bg-[#0d1421]/82 backdrop-blur-md text-white shadow-[0_6px_18px_rgba(0,0,0,0.45)] ${
                brakePressed ? 'pedal-btn-active bg-sky-500/35 border-sky-300/70' : ''
              }`}
            >
              <ChevronLeft className="h-7 w-7 sm:h-8 sm:w-8" />
            </button>
            <button
              type="button"
              aria-label="Move right"
              tabIndex={-1}
              onPointerDown={(e) => {
                e.preventDefault();
                try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                onRightChange?.(true);
              }}
              onPointerUp={() => onRightChange?.(false)}
              onPointerCancel={() => onRightChange?.(false)}
              onLostPointerCapture={() => onRightChange?.(false)}
              className={`pedal-btn flex h-14 w-14 sm:h-18 sm:w-18 items-center justify-center rounded-2xl border border-white/25 bg-[#0d1421]/82 backdrop-blur-md text-white shadow-[0_6px_18px_rgba(0,0,0,0.45)] ${
                gasPressed ? 'pedal-btn-active bg-sky-500/35 border-sky-300/70' : ''
              }`}
            >
              <ChevronRight className="h-7 w-7 sm:h-8 sm:w-8" />
            </button>
          </div>

          {/* Sleek Center Hero HP & Power Energy Bars */}
          <div className="hidden xs:flex sm:flex flex-col items-center gap-1 rounded-xl border border-white/15 bg-[#090d16]/78 px-3 py-1.5 backdrop-blur-md shadow-xl min-w-[126px] sm:min-w-[180px]">
            <div className="flex w-full items-center gap-1.5">
              <span className="w-6 text-[9px] font-extrabold uppercase tracking-wider text-emerald-300">HP</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800/90 border border-white/10">
                <div
                  className="h-full origin-left transition-transform duration-75"
                  style={{
                    width: '100%',
                    transform: `scaleX(${hud.onFootHpRatio ?? 1})`,
                    backgroundColor: (hud.onFootHpRatio ?? 1) < 0.3 ? '#ef4444' : '#22c55e',
                  }}
                />
              </div>
            </div>
            <div className="flex w-full items-center gap-1.5">
              <span className="w-6 text-[9px] font-extrabold uppercase tracking-wider text-sky-300">PWR</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800/90 border border-white/10">
                <div
                  className="h-full origin-left transition-transform duration-75"
                  style={{
                    width: '100%',
                    transform: `scaleX(${hud.onFootEnergyRatio ?? 1})`,
                    backgroundColor: hasCharPower ? activeChar.powerColor : '#38bdf8',
                  }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-end gap-2 sm:gap-3 pointer-events-auto">
            <button
              type="button"
              aria-label="Jump"
              tabIndex={-1}
              onPointerDown={(e) => {
                e.preventDefault();
                try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                onJumpChange?.(true);
              }}
              onPointerUp={() => onJumpChange?.(false)}
              onPointerCancel={() => onJumpChange?.(false)}
              onLostPointerCapture={() => onJumpChange?.(false)}
              className={`pedal-btn flex h-14 w-14 sm:h-18 sm:w-18 flex-col items-center justify-center rounded-full border border-sky-300/60 bg-[#0c4a6e]/82 backdrop-blur-md text-white shadow-[0_6px_18px_rgba(0,0,0,0.45)] ${
                nitroPressed ? 'pedal-btn-active bg-sky-500/70' : ''
              }`}
            >
              <ChevronUp className="h-5 w-5 sm:h-6 sm:w-6" />
              <span className="font-display text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider leading-none">
                Jump
              </span>
            </button>

            <button
              type="button"
              aria-label="Hero power attack"
              tabIndex={-1}
              onPointerDown={(e) => {
                e.preventDefault();
                try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                onFireChange(true);
              }}
              onPointerUp={() => onFireChange(false)}
              onPointerCancel={() => onFireChange(false)}
              onLostPointerCapture={() => onFireChange(false)}
              className={`pedal-btn flex h-16 w-16 sm:h-20 sm:w-20 flex-col items-center justify-center rounded-full border-2 text-slate-950 shadow-[0_8px_24px_rgba(0,0,0,0.5)] ${
                firePressed ? 'pedal-btn-active scale-95' : ''
              }`}
              style={{
                borderColor: hasCharPower ? activeChar.powerSecondary : '#fde047',
                background: `radial-gradient(circle at 35% 30%, #ffffff, ${
                  hasCharPower ? activeChar.powerColor : '#38bdf8'
                } 68%, #0f172a 100%)`,
                boxShadow: `0 0 22px ${hasCharPower ? activeChar.powerColor : '#38bdf8'}66, 0 6px 16px rgba(0,0,0,0.5)`,
              }}
            >
              <Sparkles className="h-5 w-5 sm:h-6 sm:w-6 text-slate-950" />
              <span className="mt-0.5 max-w-[58px] truncate font-display text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                {hasCharPower ? activeChar.powerShort : 'Power'}
              </span>
            </button>
          </div>
        </div>
      ) : (
      /* BOTTOM PEDAL ROW — Clean, zero extra rows covering the track! */
      <div className="flex items-end justify-between gap-2 sm:gap-4 pb-0.5 sm:pb-2">
        {/* BRAKE / TILT LEFT Pedal */}
        <button
          type="button"
          aria-label="Brake pedal"
          tabIndex={-1}
          onPointerDown={(e) => {
            e.preventDefault();
            try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
            onBrakeChange(true);
          }}
          onPointerUp={() => onBrakeChange(false)}
          onPointerCancel={() => onBrakeChange(false)}
          onLostPointerCapture={() => onBrakeChange(false)}
          className={`pointer-events-auto pedal-btn flex ${
            isButtonStyle ? 'h-16 w-20 sm:h-20 sm:w-24 rounded-full' : 'h-20 w-20 sm:h-28 sm:w-28 rounded-xl'
          } flex-col items-center justify-between border-2 border-[#0f172a] bg-gradient-to-b from-[#64748b] via-[#334155] to-[#1e293b] p-2 sm:p-2.5 shadow-[0_6px_0_#0f172a,0_10px_20px_rgba(0,0,0,0.45)] ${
            brakePressed ? 'pedal-btn-active shadow-[0_2px_0_#0f172a]' : ''
          }`}
        >
          <span className="font-display text-xs font-extrabold uppercase tracking-widest text-rose-300">
            Brake
          </span>
          <div className="flex w-full flex-col gap-1 px-1.5 sm:gap-1.5 sm:px-2">
            <span className="h-1.5 w-full rounded-full bg-[#0f172a]/70" />
            <span className="h-1.5 w-full rounded-full bg-[#0f172a]/70" />
            <span className="h-1.5 w-full rounded-full bg-[#0f172a]/70" />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
            Tilt L
          </span>
        </button>

        {/* Right Side: Collapsible Compact Weapon Orb + Nitro + GAS Pedal */}
        <div className="flex items-end gap-2 sm:gap-3.5">
          {/* Compact Fire Trigger with integrated Energy Ring & expandable mini switcher */}
          <div className="relative flex flex-col items-center pointer-events-auto">
            {/* Pop-up Dual Power Picker: Hero Power + 4 Vehicle Powers (ONLY visible when opened) */}
            {powerMenuOpen && (
              <div
                role="menu"
                aria-label="Choose hero or vehicle power"
                className="animate-modal-pop absolute bottom-full mb-2.5 flex flex-col gap-1 rounded-xl border border-white/15 bg-[#0b111c]/95 p-1.5 shadow-2xl"
              >
                {hasCharPower && (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      aria-label={`Select hero power ${activeChar.powerName}`}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSelectPowerSlot('character');
                        setPowerMenuOpen(false);
                      }}
                      className={`flex h-9 items-center gap-2 rounded-lg border px-2.5 text-left transition active:scale-95 whitespace-nowrap ${
                        usingCharPower
                          ? 'bg-[#172338] text-white'
                          : 'border-transparent bg-transparent text-slate-200 hover:bg-[#152033]'
                      }`}
                      style={usingCharPower ? { borderColor: activeChar.powerColor } : undefined}
                    >
                      <Sparkles className="h-4 w-4 shrink-0" style={{ color: activeChar.powerColor }} />
                      <span className="font-display text-xs font-extrabold uppercase tracking-wider">
                        {activeChar.powerShort}
                      </span>
                      <span className="ml-auto font-mono-num text-[10px] text-slate-400">
                        C
                      </span>
                    </button>

                    <div className="my-0.5 h-px w-full bg-white/10" />
                  </>
                )}

                {POWER_ORDER.map((power) => {
                  const meta = POWER_META[power];
                  const active = !usingCharPower && hud.selectedPower === power;
                  return (
                    <button
                      key={power}
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      aria-label={`Select ${meta.name}`}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSelectPower(power);
                        onSelectPowerSlot('vehicle');
                        setPowerMenuOpen(false);
                      }}
                      className={`flex h-9 items-center gap-2 rounded-lg border px-2.5 text-left transition active:scale-95 whitespace-nowrap ${
                        active
                          ? 'bg-[#172338] text-white'
                          : 'border-transparent bg-transparent text-slate-300 hover:bg-[#152033]'
                      }`}
                      style={active ? { borderColor: meta.color } : undefined}
                    >
                      <PowerIcon power={power} className="h-4 w-4 shrink-0" color={meta.color} />
                      <span className="font-display text-xs font-extrabold uppercase tracking-wider">
                        {meta.short}
                      </span>
                      <span className="ml-auto font-mono-num text-[10px] text-slate-400">
                        {meta.key}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Tiny Power Switch Toggle Pill right above Fire Orb */}
            <button
              type="button"
              tabIndex={-1}
              aria-label="Switch hero or vehicle power"
              aria-expanded={powerMenuOpen}
              onClick={(e) => {
                e.currentTarget.blur();
                setPowerMenuOpen((v) => !v);
              }}
              className="mb-1.5 flex h-8 items-center gap-1.5 rounded-full border border-white/25 bg-[#0d1421]/92 px-2.5 text-white hover:bg-[#1a263b] active:scale-95 transition shadow-md"
              style={powerMenuOpen ? { borderColor: activeOrbColor } : undefined}
            >
              <span className="flex items-center gap-1">
                {hasCharPower && (
                  <span
                    className="h-2 w-2 rounded-full transition-opacity ring-1 ring-white/40"
                    style={{
                      backgroundColor: activeChar.powerColor,
                      opacity: usingCharPower ? 1 : 0.35,
                    }}
                  />
                )}
                {POWER_ORDER.map((p) => (
                  <span
                    key={p}
                    className="h-1.5 w-1.5 rounded-full transition-opacity"
                    style={{
                      backgroundColor: POWER_META[p].color,
                      opacity: !usingCharPower && hud.selectedPower === p ? 1 : 0.3,
                    }}
                  />
                ))}
              </span>
              <ChevronUp
                className={`h-3.5 w-3.5 transition-transform ${powerMenuOpen ? 'rotate-180' : ''}`}
                style={{ color: activeOrbColor }}
              />
            </button>

            {/* Sleek Circular Fire Button with SVG Energy Ring */}
            <button
              type="button"
              aria-label="Fire weapon"
              tabIndex={-1}
              onPointerDown={(e) => {
                e.preventDefault();
                setPowerMenuOpen(false);
                try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                onFireChange(true);
              }}
              onPointerUp={() => onFireChange(false)}
              onPointerCancel={() => onFireChange(false)}
              onLostPointerCapture={() => onFireChange(false)}
              className={`pedal-btn relative flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full bg-[#0b111c]/92 shadow-[0_5px_0_#060a12,0_10px_22px_rgba(0,0,0,0.48)] ${
                firePressed ? 'pedal-btn-active shadow-[0_2px_0_#060a12]' : ''
              } ${!hud.powerReady ? 'opacity-65' : ''}`}
            >
              {/* Circular SVG energy ring */}
              <svg
                className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
                viewBox="0 0 68 68"
                aria-hidden="true"
              >
                <circle
                  cx="34"
                  cy="34"
                  r={ringR}
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="4.5"
                />
                <circle
                  cx="34"
                  cy="34"
                  r={ringR}
                  fill="none"
                  stroke={activeOrbColor}
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCirc}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <div className="flex flex-col items-center justify-center leading-none px-1">
                {usingCharPower ? (
                  <Sparkles
                    className="h-5 w-5 sm:h-6 sm:w-6"
                    style={{ color: firePressed ? '#ffffff' : activeOrbColor }}
                  />
                ) : (
                  <PowerIcon
                    power={hud.selectedPower}
                    className="h-5 w-5 sm:h-6 sm:w-6"
                    color={firePressed ? '#ffffff' : activeOrbColor}
                  />
                )}
                <span
                  className="mt-0.5 max-w-[54px] truncate font-display text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider"
                  style={{ color: firePressed ? '#ffffff' : activeOrbColor }}
                >
                  {activeOrbLabel}
                </span>
              </div>
            </button>
          </div>

          {/* Nitro Boost Button */}
          <button
            type="button"
            aria-label="Nitro boost"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
              onNitroChange(true);
            }}
            onPointerUp={() => onNitroChange(false)}
            onPointerCancel={() => onNitroChange(false)}
            onLostPointerCapture={() => onNitroChange(false)}
            className={`pointer-events-auto pedal-btn flex h-16 w-14 sm:h-20 sm:w-18 flex-col items-center justify-between rounded-xl border-2 p-1.5 sm:p-2 shadow-[0_5px_0_#082f49,0_10px_20px_rgba(0,0,0,0.4)] ${
              nitroPressed || hud.nitroActive
                ? 'pedal-btn-active border-[#e0f2fe] bg-[#0284c7] shadow-[0_2px_0_#082f49]'
                : 'border-[#0c4a6e] bg-gradient-to-b from-[#0ea5e9] to-[#0369a1]'
            }`}
          >
            <NitroIcon className="h-4 w-4 sm:h-5 sm:w-5" />
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#082f49]">
              <div
                className="h-full origin-left bg-[#bae6fd] transition-transform duration-75"
                style={{ width: '100%', transform: `scaleX(${hud.nitroRatio})` }}
              />
            </div>
            <span className="font-mono-num text-[10px] font-extrabold text-white">
              {nitroPct}%
            </span>
          </button>

          {/* GAS Pedal */}
          <button
            type="button"
            aria-label="Gas pedal"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
              onGasChange(true);
            }}
            onPointerUp={() => onGasChange(false)}
            onPointerCancel={() => onGasChange(false)}
            onLostPointerCapture={() => onGasChange(false)}
            className={`pointer-events-auto pedal-btn flex ${
              isButtonStyle ? 'h-20 w-20 sm:h-24 sm:w-24 rounded-full' : 'h-24 w-20 sm:h-32 sm:w-28 rounded-xl'
            } flex-col items-center justify-between border-2 border-[#0f172a] bg-gradient-to-b from-[#f59e0b] via-[#d97706] to-[#92400e] p-2 sm:p-2.5 shadow-[0_6px_0_#451a03,0_10px_20px_rgba(0,0,0,0.45)] ${
              gasPressed ? 'pedal-btn-active shadow-[0_2px_0_#451a03]' : ''
            }`}
          >
            <span className="font-display text-sm font-extrabold uppercase tracking-widest text-[#fffbeb]">
              Gas
            </span>
            <div className="flex w-full flex-col gap-1 px-1.5 sm:gap-1.5 sm:px-2">
              <span className="h-1.5 w-full rounded-full bg-[#451a03]/65" />
              <span className="h-1.5 w-full rounded-full bg-[#451a03]/65" />
              <span className="h-1.5 w-full rounded-full bg-[#451a03]/65" />
              <span className="h-1.5 w-full rounded-full bg-[#451a03]/65" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#fef3c7]">
              Tilt R
            </span>
          </button>
        </div>
      </div>
      )}
    </div>
  );
}

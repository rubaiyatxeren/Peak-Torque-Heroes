import { useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Cloud,
  CloudCheck,
  Cpu,
  Crosshair,
  Flag,
  Flame,
  Gauge,
  LogIn,
  LogOut,
  RotateCcw,
  Sliders,
  Sparkles,
  Sun,
  Vibrate,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import type { CloudUser } from '../game/cloudSave';
import { PWAInstallButton } from './PWAInstallButton';
import {
  CameraZoomMode,
  ControlStyle,
  DlssMobileMode,
  GameSettings,
  GraphicsQuality,
  SpeedUnit,
  TargetFps,
} from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  muted: boolean;
  user: CloudUser | null;
  authBusy: boolean;
  cloudStatus: 'idle' | 'saving' | 'synced' | 'error';
  authError: string | null;
  inGame?: boolean;
  returnLabel?: string;
  onEndGame?: () => void;
  inRoom?: boolean;
  onLeaveRoom?: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onToggleMute: () => void;
  onTestSound?: () => void;
  onResetSave: () => void;
  onClose: () => void;
}

function SegmentedRow<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ id: T; label: string }>;
  value: T;
  onChange: (val: T) => void;
}) {
  return (
    <div className="grid grid-flow-col auto-cols-fr gap-1.5 rounded-xl border border-white/10 bg-[#0b111c] p-1">
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`rounded-lg px-2.5 py-2 font-display text-sm font-extrabold uppercase tracking-wider transition ${
              active
                ? 'bg-[#f59e0b] text-[#0f172a] shadow'
                : 'text-slate-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function ToggleRow({
  icon,
  label,
  hint,
  checked,
  onToggle,
}: {
  icon: React.ReactNode;
  label: string;
  hint: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      role="switch"
      aria-checked={checked}
      className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#152033] px-4 py-3 text-left hover:bg-[#1a2840] transition"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0b111c] text-sky-400">
          {icon}
        </span>
        <div className="min-w-0">
          <div className="font-display text-base font-extrabold uppercase tracking-wide text-white leading-tight">
            {label}
          </div>
          <div className="text-xs text-slate-400 truncate">{hint}</div>
        </div>
      </div>
      <span
        className={`relative h-7 w-12 shrink-0 rounded-full border transition ${
          checked
            ? 'border-emerald-400/50 bg-emerald-500'
            : 'border-white/15 bg-[#0b111c]'
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5.5' : 'translate-x-0.5'
          }`}
        />
      </span>
    </button>
  );
}

export function SettingsModal({
  settings,
  muted,
  user,
  authBusy,
  cloudStatus,
  authError,
  inGame = false,
  returnLabel,
  onEndGame,
  inRoom = false,
  onLeaveRoom,
  onSignIn,
  onSignOut,
  onUpdateSettings,
  onToggleMute,
  onTestSound,
  onResetSave,
  onClose,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const volPct = Math.round(settings.sfxVolume * 100);
  const sliderFill = muted
    ? `linear-gradient(90deg, #475569 0%, #334155 ${volPct}%, #0b111c ${volPct}%, #0b111c 100%)`
    : `linear-gradient(90deg, #10b981 0%, #f59e0b ${Math.max(1, volPct * 0.6)}%, #fde047 ${volPct}%, #0b111c ${volPct}%, #0b111c 100%)`;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0a0f18]/82 p-3 sm:p-6">
      <div className="animate-modal-pop flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#101826] shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-white/10 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label={returnLabel ?? (inGame ? 'Back to game' : 'Back to menu')}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-[#182438] text-white hover:bg-[#22324d] transition"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white leading-none">
                Settings
              </h2>
              <p className="text-xs text-slate-400 truncate">
                {inGame ? 'Game paused · tune settings or end run' : 'Graphics, DLSS mobile, controls & audio tuning'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {inRoom && onLeaveRoom && (
              <button
                type="button"
                onClick={onLeaveRoom}
                className="flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-950/60 px-2.5 py-2 font-display text-xs font-extrabold uppercase tracking-wider text-amber-200 hover:bg-amber-900/70 transition"
              >
                <LogOut className="h-3.5 w-3.5" /> Exit Room
              </button>
            )}
            {inGame && onEndGame && (
              <button
                type="button"
                onClick={onEndGame}
                className="flex items-center gap-1.5 rounded-lg border border-rose-400/45 bg-rose-950/65 px-2.5 py-2 font-display text-xs font-extrabold uppercase tracking-wider text-rose-200 hover:bg-rose-900/75 transition"
              >
                <Flag className="h-3.5 w-3.5" /> End Game
              </button>
            )}
            {!inGame && <Sliders className="h-5 w-5 text-[#fbbf24]" />}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Google Cloud Save Section */}
          <section className="space-y-3 rounded-xl border border-sky-400/25 bg-[#121e33] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-10 w-10 shrink-0 rounded-full border border-sky-400/40 object-cover"
                  />
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-sky-400/30 bg-[#0b111c] text-sky-400">
                    {cloudStatus === 'synced' ? (
                      <CloudCheck className="h-5 w-5 text-emerald-400" />
                    ) : (
                      <Cloud className="h-5 w-5" />
                    )}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="font-display text-lg font-extrabold uppercase tracking-wide text-white leading-tight truncate">
                    {user ? user.displayName || 'Google Account' : 'Google Cloud Save'}
                  </div>
                  <div className="text-xs text-slate-300 truncate">
                    {user
                      ? `${user.email ?? 'Signed in'} · ${
                          cloudStatus === 'saving'
                            ? 'Saving...'
                            : cloudStatus === 'synced'
                            ? 'Cloud synced'
                            : cloudStatus === 'error'
                            ? 'Sync paused (retry on change)'
                            : 'Auto-sync enabled'
                        }`
                      : 'Sign in to automatically back up cars, heroes, maps & coins'}
                  </div>
                </div>
              </div>

              {user ? (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={onSignOut}
                  className="flex shrink-0 items-center gap-1.5 rounded-lg border border-white/15 bg-[#182438] px-3.5 py-2 font-display text-sm font-extrabold uppercase tracking-wider text-white hover:bg-[#22324d] disabled:opacity-60 transition"
                >
                  <LogOut className="h-4 w-4" /> Sign Out
                </button>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={onSignIn}
                  className="flex shrink-0 items-center gap-1.5 rounded-lg bg-[#fbbf24] px-3.5 py-2 font-display text-sm font-extrabold uppercase tracking-wider text-[#0f172a] hover:bg-[#fde047] disabled:opacity-60 transition"
                >
                  <LogIn className="h-4 w-4" /> {authBusy ? 'Signing in...' : 'Sign in with Google'}
                </button>
              )}
            </div>
            {authError && (
              <p className="rounded-lg border border-rose-400/30 bg-rose-950/40 px-3 py-1.5 text-xs font-semibold text-rose-200">
                {authError}
              </p>
            )}
          </section>

          {/* Upgraded Tactile Audio Section */}
          <section className="space-y-3 rounded-xl border border-emerald-400/20 bg-[#152033] p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {muted ? (
                  <VolumeX className="h-5 w-5 text-rose-400" />
                ) : (
                  <Volume2 className="h-5 w-5 text-emerald-400" />
                )}
                <span className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                  SFX Volume
                </span>
                {/* Animated equalizer level bars */}
                <span className="flex items-end gap-0.5 h-4 ml-1" aria-hidden="true">
                  {[20, 45, 70, 90].map((thresh, idx) => {
                    const active = !muted && volPct >= thresh;
                    return (
                      <span
                        key={thresh}
                        className={`w-1 rounded-sm transition-all duration-150 ${
                          active
                            ? idx >= 3
                              ? 'bg-[#fde047]'
                              : idx >= 2
                              ? 'bg-[#f59e0b]'
                              : 'bg-emerald-400'
                            : 'bg-white/15'
                        }`}
                        style={{ height: `${6 + idx * 3}px` }}
                      />
                    );
                  })}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono-num rounded-md border border-amber-400/35 bg-[#0b111c] px-2 py-0.5 text-xs font-extrabold text-[#fde047]">
                  {muted ? '0%' : `${volPct}%`}
                </span>
                <button
                  type="button"
                  onClick={onToggleMute}
                  className={`rounded-lg border px-3 py-1 font-display text-xs font-extrabold uppercase tracking-wider transition ${
                    muted
                      ? 'border-rose-400/50 bg-rose-500/20 text-rose-300'
                      : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                  }`}
                >
                  {muted ? 'Muted' : 'Sound On'}
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="relative flex items-center py-1">
                <input
                  type="range"
                  aria-label="SFX Volume"
                  min={0}
                  max={100}
                  step={1}
                  value={volPct}
                  onChange={(e) => onUpdateSettings({ sfxVolume: Number(e.target.value) / 100 })}
                  onPointerUp={() => onTestSound?.()}
                  className="pt-slider w-full"
                  style={{ background: sliderFill }}
                />
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[0, 25, 50, 75, 100].map((step) => {
                  const active = !muted && Math.abs(volPct - step) <= 3;
                  return (
                    <button
                      key={step}
                      type="button"
                      onClick={() => {
                        onUpdateSettings({ sfxVolume: step / 100 });
                        if (step > 0) onTestSound?.();
                      }}
                      className={`rounded-lg border py-1 font-mono-num text-[11px] font-extrabold transition ${
                        active
                          ? 'border-amber-400/60 bg-amber-400/20 text-[#fde047]'
                          : 'border-white/10 bg-[#0b111c] text-slate-400 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      {step}%
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Graphics & Camera */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <label className="flex items-center justify-between gap-2 font-display text-sm font-extrabold uppercase tracking-wider text-slate-200">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-amber-300" /> Rendering Engine
                </span>
                <span className="font-mono-num text-[11px] font-bold text-amber-300">
                  {(settings.rendererMode ?? '2d') === '3d_cartoon'
                    ? 'Three.js Animated Cartoon'
                    : (settings.rendererMode ?? '2d') === '3d'
                    ? 'Three.js Real-Time 3D PBR'
                    : 'Classic Illustrated 2D'}
                </span>
              </label>
              <SegmentedRow<'2d' | '3d_cartoon' | '3d'>
                options={[
                  { id: '2d', label: 'Classic 2D' },
                  { id: '3d_cartoon', label: '3D Cartoon' },
                  { id: '3d', label: '3D PBR' },
                ]}
                value={settings.rendererMode ?? '2d'}
                onChange={(val) => onUpdateSettings({ rendererMode: val })}
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <label className="flex items-center justify-between gap-2 font-display text-sm font-extrabold uppercase tracking-wider text-slate-200">
                <span className="flex items-center gap-1.5">
                  <Zap className="h-4 w-4 text-[#fbbf24]" /> Target Frame Rate
                </span>
                <span className="font-mono-num text-[11px] font-bold text-emerald-300">
                  {settings.targetFps === 30
                    ? 'Battery Saver'
                    : settings.targetFps === 60
                    ? 'Balanced Smooth'
                    : 'Ultra High Refresh'}
                </span>
              </label>
              <SegmentedRow<string>
                options={[
                  { id: '30', label: '30 FPS' },
                  { id: '60', label: '60 FPS' },
                  { id: '120', label: '120 FPS' },
                ]}
                value={String(settings.targetFps)}
                onChange={(val) => onUpdateSettings({ targetFps: Number(val) as TargetFps })}
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <label className="flex items-center justify-between gap-2 font-display text-sm font-extrabold uppercase tracking-wider text-slate-200">
                <span className="flex items-center gap-1.5">
                  <Cpu className="h-4 w-4 text-cyan-400" /> DLSS Mobile Upscaling
                </span>
                <span className="font-mono-num text-[11px] font-bold text-cyan-300">
                  {settings.dlssMobile === 'off'
                    ? 'Native Resolution'
                    : settings.dlssMobile === 'ultra_quality'
                    ? '96% Crisp AI Upscale'
                    : settings.dlssMobile === 'balanced'
                    ? '80% Smooth + Sharp'
                    : '65% Max FPS Boost'}
                </span>
              </label>
              <SegmentedRow<DlssMobileMode>
                options={[
                  { id: 'off', label: 'Off' },
                  { id: 'performance', label: 'Perf' },
                  { id: 'balanced', label: 'Bal' },
                  { id: 'ultra_quality', label: 'Ultra' },
                ]}
                value={settings.dlssMobile}
                onChange={(dlssMobile) => onUpdateSettings({ dlssMobile })}
              />
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-1.5 font-display text-sm font-extrabold uppercase tracking-wider text-slate-200">
                <Sparkles className="h-4 w-4 text-sky-400" /> Graphics Quality
              </label>
              <SegmentedRow<GraphicsQuality>
                options={[
                  { id: 'low', label: 'Low' },
                  { id: 'medium', label: 'Med' },
                  { id: 'high', label: 'High' },
                ]}
                value={settings.graphicsQuality}
                onChange={(graphicsQuality) => onUpdateSettings({ graphicsQuality })}
              />
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-1.5 font-display text-sm font-extrabold uppercase tracking-wider text-slate-200">
                <Camera className="h-4 w-4 text-amber-400" /> Camera Zoom
              </label>
              <SegmentedRow<CameraZoomMode>
                options={[
                  { id: 'close', label: 'Close' },
                  { id: 'normal', label: 'Normal' },
                  { id: 'wide', label: 'Wide' },
                ]}
                value={settings.cameraZoom}
                onChange={(cameraZoom) => onUpdateSettings({ cameraZoom })}
              />
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-1.5 font-display text-sm font-extrabold uppercase tracking-wider text-slate-200">
                <Sliders className="h-4 w-4 text-emerald-400" /> Control Style
              </label>
              <SegmentedRow<ControlStyle>
                options={[
                  { id: 'pedals', label: 'Pedals' },
                  { id: 'buttons', label: 'Buttons' },
                ]}
                value={settings.controlStyle}
                onChange={(controlStyle) => onUpdateSettings({ controlStyle })}
              />
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-1.5 font-display text-sm font-extrabold uppercase tracking-wider text-slate-200">
                <Gauge className="h-4 w-4 text-rose-400" /> Speed Unit
              </label>
              <SegmentedRow<SpeedUnit>
                options={[
                  { id: 'kmh', label: 'km/h' },
                  { id: 'mph', label: 'mph' },
                ]}
                value={settings.speedUnit}
                onChange={(speedUnit) => onUpdateSettings({ speedUnit })}
              />
            </div>
          </section>

          {/* VFX & Realistic Graphics Toggles */}
          <section className="space-y-2.5">
            <ToggleRow
              icon={<Sun className="h-4 w-4 text-amber-300" />}
              label="Instant Realistic Graphics"
              hint="Dynamic headlight cones, volumetric atmosphere & cinematic vignette"
              checked={settings.realisticGraphics}
              onToggle={() => onUpdateSettings({ realisticGraphics: !settings.realisticGraphics })}
            />
            <ToggleRow
              icon={<Sparkles className="h-4 w-4 text-cyan-300" />}
              label="Energy Bloom VFX"
              hint="Additive glow halos around lasers, projectiles & shockwaves"
              checked={settings.bloomFx}
              onToggle={() => onUpdateSettings({ bloomFx: !settings.bloomFx })}
            />
            <ToggleRow
              icon={<Zap className="h-4 w-4 text-rose-300" />}
              label="Impact Hit-Flash"
              hint="Crisp screen impact flash when taking damage"
              checked={settings.hitFlashFx}
              onToggle={() => onUpdateSettings({ hitFlashFx: !settings.hitFlashFx })}
            />
            <ToggleRow
              icon={<Flame className="h-4 w-4 text-orange-400" />}
              label="3s Crash Blast Animation"
              hint="Show explosion, flying tyres & driver injury before Game Over"
              checked={settings.crashCinematic}
              onToggle={() => onUpdateSettings({ crashCinematic: !settings.crashCinematic })}
            />
            <ToggleRow
              icon={<Wind className="h-4 w-4 text-cyan-400" />}
              label="Speed Lines & Motion FX"
              hint="Show high-speed wind streaks and boost trail overlays"
              checked={settings.motionEffects}
              onToggle={() => onUpdateSettings({ motionEffects: !settings.motionEffects })}
            />
            <ToggleRow
              icon={<Crosshair className="h-4 w-4" />}
              label="Auto-Fire Weapons"
              hint="Automatically fire when monsters are directly ahead"
              checked={settings.autoFire}
              onToggle={() => onUpdateSettings({ autoFire: !settings.autoFire })}
            />
            <ToggleRow
              icon={<Vibrate className="h-4 w-4" />}
              label="Screen Shake"
              hint="Impact kick on turbo boosts, explosions & crashes"
              checked={settings.screenShake}
              onToggle={() => onUpdateSettings({ screenShake: !settings.screenShake })}
            />
            <ToggleRow
              icon={<Gauge className="h-4 w-4" />}
              label="Show FPS Counter"
              hint="Display live frame rate in top corner while racing"
              checked={settings.showFps}
              onToggle={() => onUpdateSettings({ showFps: !settings.showFps })}
            />
          </section>

          <PWAInstallButton variant="full" />

          {/* Safe Inline Reset Progress */}
          <section className="rounded-xl border border-rose-500/25 bg-rose-950/20 p-4">
            {!confirmReset ? (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="font-display text-base font-extrabold uppercase tracking-wide text-rose-200">
                    Reset Progress
                  </div>
                  <div className="text-xs text-rose-300/75">
                    Clear all coins, upgrades, unlocked cars & stage records
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="flex items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/15 px-3.5 py-2 font-display text-sm font-extrabold uppercase tracking-wider text-rose-200 hover:bg-rose-500/25 transition shrink-0"
                >
                  <RotateCcw className="h-4 w-4" /> Reset
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm font-bold text-rose-200">
                  Erase all saved progress? This cannot be undone.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-lg border border-white/15 bg-[#182438] px-3.5 py-2 font-display text-sm font-extrabold uppercase tracking-wider text-white hover:bg-[#22324d] transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmReset(false);
                      onResetSave();
                    }}
                    className="rounded-lg bg-rose-600 px-3.5 py-2 font-display text-sm font-extrabold uppercase tracking-wider text-white hover:bg-rose-500 transition"
                  >
                    Yes, Erase
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

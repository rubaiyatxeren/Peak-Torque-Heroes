import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Link2, LogIn, LogOut, Mic, MicOff, Play, UserPlus, Users, X } from 'lucide-react';
import { drawCharacterBust } from '../game/characterArt';
import { CHARACTERS, type CharacterDef, type CharacterId } from '../game/characters';
import type { CloudUser } from '../game/cloudSave';
import { MAPS, VEHICLES } from '../game/data';
import { buildInviteUrl, normalizeRoomCode, type RaceRoomData } from '../game/multiplayer';
import { deriveVoiceLabel, type VoiceConnectionState } from '../game/voiceSignals';
import type { MapId, VehicleDef, VehicleId } from '../game/types';
import { VehicleArt } from './VehicleArt';

function HeroPortrait({ character }: { character: CharacterDef }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = 64;
    const h = 64;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 4, w * 0.5, h * 0.5, w * 0.65);
    bg.addColorStop(0, `${character.powerColor}48`);
    bg.addColorStop(1, '#0b111c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = `${character.powerColor}66`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, 26, 0, Math.PI * 2);
    ctx.stroke();

    drawCharacterBust(ctx, character, w * 0.52, h * 0.42, 36, 1.2, {
      headAngle: 0,
      speedRatio: 0.25,
      drawTorso: true,
      drawCape: true,
    });
  }, [character]);

  return (
    <canvas
      ref={canvasRef}
      width={64}
      height={64}
      aria-label={character.name}
      className="h-14 w-14 sm:h-16 sm:w-16 shrink-0 rounded-xl border border-white/15 bg-[#0b111c]"
    />
  );
}

function RacerShowcase({
  car,
  hero,
}: {
  car: VehicleDef;
  hero: CharacterDef;
}) {
  return (
    <div className="mt-2 flex items-center gap-2 rounded-lg border border-white/10 bg-[#0b1220]/90 p-2">
      <HeroPortrait character={hero} />
      <div className="min-w-0 flex-1">
        <VehicleArt vehicle={car} className="h-14 sm:h-16 w-full" />
      </div>
    </div>
  );
}

interface InviteFriendModalProps {
  user: CloudUser | null;
  authBusy: boolean;
  authError: string | null;
  room: RaceRoomData | null;
  roomRole: 'host' | 'guest' | null;
  roomBusy: boolean;
  roomError: string | null;
  roomNotice?: string | null;
  onDismissRoomNotice?: () => void;
  joinCode: string;
  selectedMap: MapId;
  selectedVehicle: VehicleId;
  selectedCharacter: CharacterId;
  micOn: boolean;
  rivalMicOn: boolean;
  voiceStatus: VoiceConnectionState;
  voiceError: string | null;
  voiceBusy: boolean;
  onToggleMic: () => void;
  onJoinCodeChange: (value: string) => void;
  onSignIn: () => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onStartTogether: () => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

export function InviteFriendModal({
  user,
  authBusy,
  authError,
  room,
  roomRole,
  roomBusy,
  roomError,
  roomNotice = null,
  onDismissRoomNotice,
  joinCode,
  selectedMap,
  selectedVehicle,
  selectedCharacter,
  micOn,
  rivalMicOn,
  voiceStatus,
  voiceError,
  voiceBusy,
  onToggleMic,
  onJoinCodeChange,
  onSignIn,
  onCreateRoom,
  onJoinRoom,
  onStartTogether,
  onLeaveRoom,
  onClose,
}: InviteFriendModalProps) {
  const [copiedWhat, setCopiedWhat] = useState<'code' | 'link' | null>(null);

  const handleCopy = async (kind: 'code' | 'link') => {
    if (!room) return;
    const text = kind === 'code' ? room.roomCode : buildInviteUrl(room.roomCode);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      setCopiedWhat(kind);
      window.setTimeout(() => setCopiedWhat((c) => (c === kind ? null : c)), 1800);
    } catch {
      // Clipboard blocked in restricted iframe; code remains visibly selectable
    }
  };

  const guestJoined = Boolean(room && room.guestUid && room.guestStatus !== 'empty');
  const mapDef = MAPS[room?.mapId ?? selectedMap] ?? MAPS.countryside;
  const hostCar = VEHICLES[(room?.hostVehicle ?? selectedVehicle) as VehicleId] ?? VEHICLES.trail_buggy;
  const hostHero = CHARACTERS[(room?.hostCharacter ?? selectedCharacter) as CharacterId] ?? CHARACTERS.classic;
  const guestCar = VEHICLES[(room?.guestVehicle || 'trail_buggy') as VehicleId] ?? VEHICLES.trail_buggy;
  const guestHero = CHARACTERS[(room?.guestCharacter || 'classic') as CharacterId] ?? CHARACTERS.classic;

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[#070b14]/78 p-3 sm:p-5 backdrop-blur-sm">
      <div className="animate-modal-pop flex w-full max-w-2xl max-h-full flex-col overflow-hidden rounded-2xl border border-sky-400/25 bg-[#0e1626] text-white shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#0b111e] px-4 py-2.5 sm:px-5 sm:py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 border border-sky-400/40">
              <UserPlus className="h-4 w-4 text-sky-300" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-wider text-white leading-tight">
                Play With a Friend
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Full car & hero sync · expires automatically when host closes
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close invite modal"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-3.5 sm:p-5">
          {roomNotice && (
            <div className="mb-3 flex items-center justify-between gap-2 rounded-lg border border-amber-400/45 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200">
              <span>{roomNotice}</span>
              {onDismissRoomNotice && (
                <button
                  type="button"
                  aria-label="Dismiss room notice"
                  onClick={onDismissRoomNotice}
                  className="rounded p-0.5 text-amber-200/80 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
          {!user ? (
            <div className="flex flex-col items-center justify-center gap-3 py-5 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/35 bg-amber-400/10">
                <Users className="h-6 w-6 text-[#fde047]" />
              </div>
              <div className="space-y-1 max-w-sm">
                <h3 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                  Sign in with Google to Invite Friends
                </h3>
                <p className="text-xs text-slate-300">
                  Create a private 6-character race room, send the link to your friend, and see their full car and hero racing live beside yours.
                </p>
              </div>
              {authError && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200">
                  {authError}
                </div>
              )}
              <button
                type="button"
                disabled={authBusy}
                onClick={onSignIn}
                className="flex items-center gap-2 rounded-xl border-2 border-[#0f172a] bg-gradient-to-b from-[#fbbf24] to-[#f59e0b] px-5 py-2.5 font-display text-base font-extrabold uppercase tracking-wider text-[#0f172a] shadow-[0_4px_0_#78350f] hover:from-[#fde047] hover:to-[#fbbf24] disabled:opacity-60 transition"
              >
                <LogIn className="h-4 w-4" />
                {authBusy ? 'Signing In...' : 'Sign In With Google'}
              </button>
            </div>
          ) : !room ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Create Room Card */}
              <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-sky-400/25 bg-[#121d31] p-3.5">
                <div>
                  <div className="font-display text-sm font-extrabold uppercase tracking-wider text-sky-300">
                    Host a Race
                  </div>
                  <p className="mt-0.5 text-xs text-slate-300">
                    Track: <span className="font-bold text-white">{mapDef.name}</span>
                  </p>
                  <RacerShowcase car={hostCar} hero={hostHero} />
                </div>
                <button
                  type="button"
                  disabled={roomBusy}
                  onClick={onCreateRoom}
                  className="flex items-center justify-center gap-2 rounded-xl border-2 border-[#0f172a] bg-gradient-to-b from-[#38bdf8] to-[#0284c7] px-4 py-2.5 font-display text-sm font-extrabold uppercase tracking-wider text-white shadow-[0_4px_0_#0c4a6e] hover:brightness-110 disabled:opacity-60 transition"
                >
                  <UserPlus className="h-4 w-4" />
                  {roomBusy ? 'Creating...' : 'Create Room'}
                </button>
              </div>

              {/* Join Room Card */}
              <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-white/15 bg-[#121d31] p-3.5">
                <div className="space-y-2">
                  <div className="font-display text-sm font-extrabold uppercase tracking-wider text-[#fde047]">
                    Join a Friend
                  </div>
                  <p className="text-xs text-slate-300">
                    Enter your friend&apos;s 6-character code to race together.
                  </p>
                  <input
                    type="text"
                    value={joinCode}
                    maxLength={6}
                    placeholder="ABC123"
                    aria-label="Room code"
                    onChange={(e) => onJoinCodeChange(normalizeRoomCode(e.target.value))}
                    className="w-full rounded-lg border border-white/20 bg-[#0b111e] px-3 py-2 text-center font-mono-num text-lg font-extrabold tracking-[0.28em] text-white placeholder:text-slate-600 focus:border-sky-400 focus:outline-none uppercase"
                  />
                </div>
                <button
                  type="button"
                  disabled={roomBusy || normalizeRoomCode(joinCode).length !== 6}
                  onClick={onJoinRoom}
                  className="flex items-center justify-center gap-2 rounded-xl border-2 border-[#0f172a] bg-gradient-to-b from-[#fbbf24] to-[#f59e0b] px-4 py-2.5 font-display text-sm font-extrabold uppercase tracking-wider text-[#0f172a] shadow-[0_4px_0_#78350f] hover:from-[#fde047] hover:to-[#fbbf24] disabled:opacity-50 transition"
                >
                  <Users className="h-4 w-4" />
                  {roomBusy ? 'Joining...' : 'Join Room'}
                </button>
              </div>

              {roomError && (
                <div className="sm:col-span-2 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200">
                  {roomError}
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {/* Code + Share Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-sky-400/30 bg-[#121d31] px-4 py-2.5">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    Room Code · {mapDef.name}
                  </div>
                  <div className="font-mono-num text-2xl sm:text-3xl font-extrabold tracking-[0.22em] text-[#fde047] select-all leading-tight">
                    {room.roomCode}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopy('code')}
                    className="flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-3 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10 transition"
                  >
                    {copiedWhat === 'code' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedWhat === 'code' ? 'Copied' : 'Copy Code'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopy('link')}
                    className="flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-2 text-xs font-bold uppercase tracking-wider text-sky-200 hover:bg-sky-500/25 transition"
                  >
                    {copiedWhat === 'link' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Link2 className="h-3.5 w-3.5" />}
                    {copiedWhat === 'link' ? 'Link Copied' : 'Copy Link'}
                  </button>
                  <button
                    type="button"
                    disabled={voiceBusy}
                    aria-pressed={micOn}
                    aria-label={micOn ? 'Turn microphone off' : 'Turn microphone on'}
                    onClick={onToggleMic}
                    className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold uppercase tracking-wider transition disabled:opacity-60 ${
                      micOn
                        ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                        : 'border-white/20 bg-white/5 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {micOn ? (
                      <>
                        <Mic className="h-3.5 w-3.5 text-emerald-300" />
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      </>
                    ) : (
                      <MicOff className="h-3.5 w-3.5 text-slate-400" />
                    )}
                    <span>{deriveVoiceLabel(micOn, voiceStatus, guestJoined)}</span>
                  </button>
                </div>
              </div>

              {voiceError && (
                <div className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200">
                  {voiceError}
                </div>
              )}

              {/* Racers Grid with FULL Vehicle + Hero Character previews */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-emerald-400/30 bg-[#101c2d] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-300 flex items-center gap-1">
                      Host {roomRole === 'host' ? '(You)' : ''}
                      {(roomRole === 'host' ? micOn : rivalMicOn) && (
                        <Mic className="h-3 w-3 text-emerald-400" aria-label="Host mic on" />
                      )}
                    </span>
                    <span className="text-[10px] font-bold uppercase text-emerald-400">
                      {room.hostStatus}
                    </span>
                  </div>
                  <div className="mt-0.5 font-display text-base font-extrabold text-white truncate">
                    {room.hostName}
                  </div>
                  <div className="text-[11px] text-slate-300 truncate">
                    {hostCar.name} · <span style={{ color: hostHero.powerColor }}>{hostHero.name}</span>
                  </div>
                  <RacerShowcase car={hostCar} hero={hostHero} />
                </div>

                <div className={`rounded-xl border p-3 ${guestJoined ? 'border-sky-400/35 bg-[#101c2d]' : 'border-dashed border-white/20 bg-[#0b111e]/70'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-sky-300 flex items-center gap-1">
                      Friend {roomRole === 'guest' ? '(You)' : ''}
                      {guestJoined && (roomRole === 'guest' ? micOn : rivalMicOn) && (
                        <Mic className="h-3 w-3 text-emerald-400" aria-label="Friend mic on" />
                      )}
                    </span>
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      {guestJoined ? room.guestStatus : 'waiting'}
                    </span>
                  </div>
                  {guestJoined ? (
                    <>
                      <div className="mt-0.5 font-display text-base font-extrabold text-white truncate">
                        {room.guestName}
                      </div>
                      <div className="text-[11px] text-slate-300 truncate">
                        {guestCar.name} · <span style={{ color: guestHero.powerColor }}>{guestHero.name}</span>
                      </div>
                      <RacerShowcase car={guestCar} hero={guestHero} />
                    </>
                  ) : (
                    <div className="flex h-24 items-center justify-center text-center text-xs text-slate-400">
                      Waiting for friend to enter code <span className="ml-1 font-mono-num font-bold text-slate-200">{room.roomCode}</span>...
                    </div>
                  )}
                </div>
              </div>

              {roomError && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200">
                  {roomError}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2 font-display text-xs font-extrabold uppercase tracking-wider text-rose-200 hover:bg-rose-500/20 transition"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {roomRole === 'host' ? 'Close & Expire Room' : 'Leave Room'}
                </button>
                <button
                  type="button"
                  disabled={roomBusy}
                  onClick={onStartTogether}
                  className="flex items-center gap-2 rounded-xl border-2 border-[#0f172a] bg-gradient-to-b from-[#fbbf24] to-[#f59e0b] px-5 py-2.5 font-display text-base font-extrabold uppercase tracking-wider text-[#0f172a] shadow-[0_4px_0_#78350f] hover:from-[#fde047] hover:to-[#fbbf24] disabled:opacity-60 transition"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {guestJoined ? 'Race Together' : 'Start While Waiting'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Cloud, LogIn, Map as MapIcon, Play, Settings, Skull, Trophy, UserPlus, Users, Volume2, VolumeX, Wrench } from 'lucide-react';
import { CHARACTER_ORDER, CHARACTERS, CharacterId } from './game/characters';
import {
  type CloudUser,
  createDebouncedCloudSaver,
  type DebouncedCloudSaver,
  loadCloudSave,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
} from './game/cloudSave';
import { CHALLENGES, MAP_ORDER, MAPS, VEHICLE_ORDER, VEHICLES } from './game/data';
import { GameEngine } from './game/engine';
import {
  clearInviteCodeFromUrl,
  closeRaceRoom,
  createRaceRoom,
  detectRoomPresenceEvent,
  extractRivalState,
  joinRaceRoom,
  pushRacerProgress,
  type RaceRoomData,
  readInviteCodeFromUrl,
  startRoomRace,
  subscribeRaceRoom,
  syncMemberLoadout,
  updateRoomMap,
} from './game/multiplayer';
import {
  canAffordAnyUpgrade,
  countClaimableChallenges,
  createDefaultSave,
  getChallengeProgress,
  getUpgradeCost,
  getXpProgress,
  loadSave,
  mergeSaves,
  persistSave,
} from './game/progression';
import {
  GameMode,
  GameScreen,
  GameSettings,
  HudSnapshot,
  MapId,
  PowerType,
  RunSnapshot,
  SaveData,
  UpgradeKey,
  VehicleId,
} from './game/types';
import { ChallengesModal } from './components/ChallengesModal';
import { CharactersModal } from './components/CharactersModal';
import { GarageModal } from './components/GarageModal';
import { BrandEmblem, CoinIcon } from './components/Icons';
import { InviteFriendModal } from './components/InviteFriendModal';
import { MapsModal } from './components/MapsModal';
import { PlayingHud } from './components/PlayingHud';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsModal } from './components/SettingsModal';
import { GameOverModal, PauseModal } from './components/StatusModals';
import { useRoomVoice } from './hooks/useRoomVoice';

const INITIAL_HUD: HudSnapshot = {
  coinsTotal: 0,
  coinsRun: 0,
  distance: 0,
  bestDistance: 0,
  fuelRatio: 1,
  nitroRatio: 1,
  nitroActive: false,
  energyRatio: 1,
  selectedPower: 'laser',
  selectedCharacter: 'classic',
  activePowerSlot: 'vehicle',
  powerReady: true,
  speedKmh: 0,
  rpm: 0.14,
  flips: 0,
  kills: 0,
  healthRatio: 1,
  vehicleLevel: 1,
  vehicleXpRatio: 0,
  calloutText: '',
  calloutSub: '',
  calloutColor: '#fde047',
  calloutKey: 0,
  lowFuel: false,
  airborne: false,
  coinCombo: 0,
  mapProgressToNextMilestone: 0,
  nextMilestoneDist: 250,
  magnetRatio: 0,
  shieldRatio: 0,
  comboMultiplier: 1,
  fps: 60,
  gameMode: 'race',
  zombiesKilled: 0,
  zombieWave: 1,
  zombiesAlive: 0,
  zombieThreatRatio: 0,
  closestChaserDist: null,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const threeMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [screen, setScreen] = useState<GameScreen>('title');
  const [garageTab, setGarageTab] = useState<VehicleId>(() => loadSave().selectedVehicle);
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    coinsTotal: loadSave().coins,
  }));
  const [runSnapshot, setRunSnapshot] = useState<RunSnapshot | null>(null);

  const [cloudUser, setCloudUser] = useState<CloudUser | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<'idle' | 'saving' | 'synced' | 'error'>('idle');
  const [authError, setAuthError] = useState<string | null>(null);

  const [roomCodeActive, setRoomCodeActive] = useState<string | null>(null);
  const [room, setRoom] = useState<RaceRoomData | null>(null);
  const [roomRole, setRoomRole] = useState<'host' | 'guest' | null>(null);
  const [roomBusy, setRoomBusy] = useState(false);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [roomNotice, setRoomNotice] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState<string>(() => readInviteCodeFromUrl() ?? '');

  const [gasPressed, setGasPressed] = useState(false);
  const [brakePressed, setBrakePressed] = useState(false);
  const [nitroPressed, setNitroPressed] = useState(false);
  const [firePressed, setFirePressed] = useState(false);

  const [gameMode, setGameMode] = useState<GameMode>('race');
  const gameModeRef = useRef<GameMode>(gameMode);
  gameModeRef.current = gameMode;
  const screenRef = useRef<GameScreen>(screen);
  screenRef.current = screen;
  const settingsReturnRef = useRef<'title' | 'paused'>('title');
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;
  const cloudUserRef = useRef<CloudUser | null>(cloudUser);
  cloudUserRef.current = cloudUser;
  const roomRef = useRef<RaceRoomData | null>(room);
  roomRef.current = room;
  const roomRoleRef = useRef<'host' | 'guest' | null>(roomRole);
  roomRoleRef.current = roomRole;
  const lastPushRef = useRef<{ dist: number; status: string }>({ dist: -1, status: '' });
  const lastSeenRaceSeqRef = useRef<number>(0);
  const cloudDocExistsRef = useRef(false);
  const cloudSaverRef = useRef<DebouncedCloudSaver | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const guestInRoom = Boolean(room && room.guestUid && room.guestStatus !== 'empty');
  const voice = useRoomVoice({
    roomCode: roomCodeActive,
    role: roomRole,
    myUid: cloudUser?.uid ?? null,
    rivalPresent: guestInRoom,
  });
  const stopVoiceRef = useRef(voice.stopVoice);
  stopVoiceRef.current = voice.stopVoice;

  const commitSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      saveRef.current = next;
      persistSave(next);
      engineRef.current?.updateSave(next);
      cloudSaverRef.current?.schedule(next);
      return next;
    });
  }, []);

  // Subscribe to Firebase Google Auth and auto-merge/sync cloud saves
  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeAuth((user) => {
      if (!active) return;
      setCloudUser(user);
      setAuthError(null);
      cloudSaverRef.current?.cancel();
      cloudSaverRef.current = null;
      if (!user) {
        cloudDocExistsRef.current = false;
        setCloudStatus('idle');
        return;
      }

      setCloudStatus('saving');
      void loadCloudSave(user.uid)
        .then(({ save: remote, exists }) => {
          if (!active) return;
          cloudDocExistsRef.current = exists;
          const merged = remote ? mergeSaves(saveRef.current, remote) : saveRef.current;
          saveRef.current = merged;
          setSave(merged);
          persistSave(merged);
          engineRef.current?.updateSave(merged);
          const saver = createDebouncedCloudSaver(user.uid, exists, 1500, (st) => {
            if (active) setCloudStatus(st);
          });
          cloudSaverRef.current = saver;
          saver.schedule(merged);
          void saver.flush();
        })
        .catch(() => {
          if (!active) return;
          setCloudStatus('error');
          setAuthError('Could not load cloud save. Local progress is safe.');
        });
    });
    return () => {
      active = false;
      cloudSaverRef.current?.cancel();
      unsubscribe();
    };
  }, []);

  const handleSignIn = useCallback(() => {
    if (authBusy) return;
    setAuthBusy(true);
    setAuthError(null);
    engineRef.current?.sound.unlock();
    engineRef.current?.sound.playUiClick();
    void signInWithGoogle()
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : 'Sign-in cancelled or blocked.';
        setAuthError(msg.includes('popup-closed') ? 'Sign-in popup was closed.' : 'Google sign-in failed. Allow popups and try again.');
      })
      .finally(() => setAuthBusy(false));
  }, [authBusy]);

  const handleSignOut = useCallback(() => {
    if (authBusy) return;
    setAuthBusy(true);
    setAuthError(null);
    void cloudSaverRef.current
      ?.flush()
      .catch(() => {})
      .finally(() => {
        void signOutUser()
          .catch(() => {
            setAuthError('Failed to sign out.');
          })
          .finally(() => setAuthBusy(false));
      });
  }, [authBusy]);

  // Mirror state machine to document.body.dataset.state for testability & focus hygiene
  useEffect(() => {
    const bodyState =
      screen === 'playing'
        ? 'playing'
        : screen === 'paused'
        ? 'paused'
        : screen === 'gameover'
        ? 'gameover'
        : 'title';
    document.body.dataset.state = bodyState;
  }, [screen]);

  const tryLockLandscape = useCallback(() => {
    try {
      const isTouch = window.matchMedia?.('(pointer: coarse)').matches || window.innerHeight > window.innerWidth;
      if (!isTouch) return;
      const docEl = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
      const req = docEl.requestFullscreen?.bind(docEl) ?? docEl.webkitRequestFullscreen?.bind(docEl);
      const orient = (window.screen?.orientation as (ScreenOrientation & { lock?: (o: string) => Promise<void> }) | undefined);
      if (req && !document.fullscreenElement) {
        void req()
          .then(() => orient?.lock?.('landscape').catch(() => {}))
          .catch(() => orient?.lock?.('landscape').catch(() => {}));
      } else {
        void orient?.lock?.('landscape').catch(() => {});
      }
    } catch {
      // Orientation lock not supported on all browsers (CSS rotation handles fallback seamlessly)
    }
  }, []);

  const toggleGameMode = useCallback(() => {
    engineRef.current?.sound.unlock();
    engineRef.current?.sound.playUiClick();
    setGameMode((prev) => {
      const next: GameMode = prev === 'race' ? 'zombies' : 'race';
      gameModeRef.current = next;
      engineRef.current?.setGameMode(next);
      return next;
    });
  }, []);

  const startRace = useCallback((mapOverride?: MapId, modeOverride?: GameMode) => {
    const el = document.activeElement as HTMLElement | null;
    el?.blur();
    tryLockLandscape();
    document.body.dataset.state = 'playing';
    setGasPressed(false);
    setBrakePressed(false);
    setNitroPressed(false);
    setFirePressed(false);
    setRunSnapshot(null);
    lastPushRef.current = { dist: -1, status: '' };
    const effectiveMode = modeOverride ?? gameModeRef.current;
    setScreen('playing');
    engineRef.current?.startRun(mapOverride, false, effectiveMode);
  }, [tryLockLandscape]);

  // If user opened an invite link (?room=CODE), open the invite modal automatically
  useEffect(() => {
    const code = readInviteCodeFromUrl();
    if (code) {
      setJoinCode(code);
      setScreen('invite');
    }
  }, []);

  // Subscribe to active multiplayer race room & feed smooth rival state to engine
  useEffect(() => {
    if (!roomCodeActive) {
      engineRef.current?.setRival(null);
      return;
    }
    const unsub = subscribeRaceRoom(
      roomCodeActive,
      (nextRoom, expiredReason) => {
        const uid = cloudUserRef.current?.uid ?? null;
        const prevRoom = roomRef.current;
        const presence = detectRoomPresenceEvent(prevRoom, nextRoom, uid);
        if (presence) {
          setRoomNotice(presence.message);
          if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
          noticeTimerRef.current = window.setTimeout(() => setRoomNotice(null), 6500);
        }
        if (!nextRoom) {
          stopVoiceRef.current();
          clearInviteCodeFromUrl();
          setRoom(null);
          setRoomCodeActive(null);
          setRoomRole(null);
          lastSeenRaceSeqRef.current = 0;
          const msg = presence?.message ?? expiredReason ?? 'The host removed this room — it has expired.';
          setRoomError(msg);
          setRoomNotice(msg);
          engineRef.current?.setRival(null);
          if (screenRef.current === 'invite') {
            setScreen('invite');
          }
          return;
        }
        setRoom(nextRoom);
        engineRef.current?.setRival(extractRivalState(nextRoom, uid));
        const nextSeq = typeof nextRoom.raceSeq === 'number' ? nextRoom.raceSeq : 0;
        const seqAdvanced = nextSeq > lastSeenRaceSeqRef.current;
        if (seqAdvanced) {
          lastSeenRaceSeqRef.current = nextSeq;
        }
        // Auto-launch both players together on the EXACT SAME map when a new raceSeq starts or friend launches while in lobby
        if (
          nextRoom.status === 'racing' &&
          (seqAdvanced || screenRef.current === 'invite') &&
          (screenRef.current === 'invite' || screenRef.current === 'title' || screenRef.current === 'gameover')
        ) {
          startRace(nextRoom.mapId);
        }
      },
      () => {
        setRoomError('Lost connection to the room. Please try again.');
      }
    );
    return () => unsub();
  }, [roomCodeActive, startRace]);

  // Throttled live telemetry sync during an active multiplayer race (~450ms)
  useEffect(() => {
    if (screen !== 'playing' || !roomCodeActive || !roomRole) return;
    // Push immediate starting frame so rival sees your full car right at the starting line
    void pushRacerProgress({
      roomCode: roomCodeActive,
      role: roomRole,
      vehicleId: saveRef.current.selectedVehicle,
      characterId: saveRef.current.selectedCharacter ?? 'classic',
      distance: 0,
      y: 2,
      angle: 0,
      speedKmh: 0,
      status: 'racing',
    });
    const timer = window.setInterval(() => {
      const eng = engineRef.current;
      if (!eng) return;
      const t = eng.getRacerTelemetry();
      if (Math.abs(t.distance - lastPushRef.current.dist) < 0.35 && t.status === lastPushRef.current.status) {
        return;
      }
      lastPushRef.current = { dist: t.distance, status: t.status };
      void pushRacerProgress({
        roomCode: roomCodeActive,
        role: roomRole,
        vehicleId: saveRef.current.selectedVehicle,
        characterId: saveRef.current.selectedCharacter ?? 'classic',
        distance: t.distance,
        y: t.y,
        angle: t.angle,
        speedKmh: t.speedKmh,
        status: t.status,
      });
    }, 450);
    return () => window.clearInterval(timer);
  }, [roomCodeActive, roomRole, screen]);

  const handleCreateRoom = useCallback(() => {
    const user = cloudUserRef.current;
    if (!user || roomBusy) return;
    setRoomBusy(true);
    setRoomError(null);
    engineRef.current?.sound.unlock();
    engineRef.current?.sound.playUiClick();
    void createRaceRoom({
      hostUid: user.uid,
      hostName: user.displayName || 'Host',
      vehicleId: saveRef.current.selectedVehicle,
      characterId: saveRef.current.selectedCharacter ?? 'classic',
      mapId: saveRef.current.selectedMap,
    })
      .then((created) => {
        lastSeenRaceSeqRef.current = created.raceSeq ?? 0;
        setRoom(created);
        setRoomRole('host');
        setRoomCodeActive(created.roomCode);
      })
      .catch((err: unknown) => {
        setRoomError(err instanceof Error ? err.message : 'Could not create room.');
      })
      .finally(() => setRoomBusy(false));
  }, [roomBusy]);

  const handleJoinRoom = useCallback(() => {
    const user = cloudUserRef.current;
    if (!user || roomBusy) return;
    setRoomBusy(true);
    setRoomError(null);
    engineRef.current?.sound.unlock();
    engineRef.current?.sound.playUiClick();
    void joinRaceRoom({
      roomCode: joinCode,
      guestUid: user.uid,
      guestName: user.displayName || 'Friend',
      vehicleId: saveRef.current.selectedVehicle,
      characterId: saveRef.current.selectedCharacter ?? 'classic',
    })
      .then((joined) => {
        const role: 'host' | 'guest' = joined.hostUid === user.uid ? 'host' : 'guest';
        lastSeenRaceSeqRef.current = joined.raceSeq ?? 0;
        setRoom(joined);
        setRoomRole(role);
        setRoomCodeActive(joined.roomCode);
        engineRef.current?.setRival(extractRivalState(joined, user.uid));
      })
      .catch((err: unknown) => {
        setRoomError(err instanceof Error ? err.message : 'Could not join room.');
      })
      .finally(() => setRoomBusy(false));
  }, [joinCode, roomBusy]);

  const handleStartTogether = useCallback(() => {
    const r = roomRef.current;
    const role = roomRoleRef.current;
    if (!r || !role) {
      startRace();
      return;
    }
    setRoomBusy(true);
    setRoomError(null);
    void startRoomRace(r.roomCode, role)
      .then(() => {
        lastSeenRaceSeqRef.current = Math.max(lastSeenRaceSeqRef.current, (r.raceSeq ?? 0) + 1);
        startRace(r.mapId);
      })
      .catch((err: unknown) => {
        setRoomError(err instanceof Error ? err.message : 'Could not start race room.');
      })
      .finally(() => setRoomBusy(false));
  }, [startRace]);

  const handleLeaveRoom = useCallback(() => {
    const r = roomRef.current;
    const role = roomRoleRef.current;
    stopVoiceRef.current();
    clearInviteCodeFromUrl();
    setRoom(null);
    setRoomCodeActive(null);
    setRoomRole(null);
    setRoomError(null);
    setRoomNotice(
      role === 'host'
        ? 'You closed the room — it was automatically deleted.'
        : 'You exited the room.'
    );
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setRoomNotice(null), 5000);
    lastSeenRaceSeqRef.current = 0;
    engineRef.current?.setRival(null);
    if (r && role) {
      void closeRaceRoom(r.roomCode, role);
    }
  }, []);

  const togglePause = useCallback(() => {
    setScreen((curr) => {
      if (curr === 'playing') {
        document.body.dataset.state = 'paused';
        engineRef.current?.clearInput();
        setGasPressed(false);
        setBrakePressed(false);
        setNitroPressed(false);
        setFirePressed(false);
        engineRef.current?.setMode('paused');
        return 'paused';
      }
      if (curr === 'paused') {
        document.body.dataset.state = 'playing';
        engineRef.current?.setMode('playing');
        return 'playing';
      }
      return curr;
    });
  }, []);

  const handleOpenSettingsFromGame = useCallback(() => {
    settingsReturnRef.current = 'paused';
    document.body.dataset.state = 'paused';
    engineRef.current?.clearInput();
    setGasPressed(false);
    setBrakePressed(false);
    setNitroPressed(false);
    setFirePressed(false);
    engineRef.current?.setMode('paused');
    setScreen('settings');
  }, []);

  const handleEndGame = useCallback(() => {
    settingsReturnRef.current = 'title';
    engineRef.current?.endRunNow();
  }, []);

  const returnToTitle = useCallback(() => {
    settingsReturnRef.current = 'title';
    document.body.dataset.state = 'title';
    engineRef.current?.clearInput();
    setGasPressed(false);
    setBrakePressed(false);
    setNitroPressed(false);
    setFirePressed(false);
    setRunSnapshot(null);
    engineRef.current?.setMode('title');
    setScreen('title');
  }, []);

  const handleCloseSettings = useCallback(() => {
    if (settingsReturnRef.current === 'paused') {
      document.body.dataset.state = 'paused';
      setScreen('paused');
      return;
    }
    returnToTitle();
  }, [returnToTitle]);

  const toggleMute = useCallback(() => {
    commitSave((prev) => {
      const next = { ...prev, muted: !prev.muted };
      engineRef.current?.sound.setMuted(next.muted);
      return next;
    });
  }, [commitSave]);

  // Mount isolated Canvas GameEngine ONCE
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const initialSave = loadSave();
    const engine = new GameEngine(canvas, initialSave, {
      onHudUpdate: (snap) => setHud(snap),
      onRunEnd: (snap, updatedSave) => {
        saveRef.current = updatedSave;
        setSave(updatedSave);
        cloudSaverRef.current?.schedule(updatedSave);
        setRunSnapshot(snap);
        setGasPressed(false);
        setBrakePressed(false);
        setNitroPressed(false);
        setFirePressed(false);
        const r = roomRef.current;
        const role = roomRoleRef.current;
        if (r && role) {
          void pushRacerProgress({
            roomCode: r.roomCode,
            role,
            vehicleId: snap.vehicleId,
            characterId: updatedSave.selectedCharacter ?? 'classic',
            distance: snap.distance,
            y: 2,
            angle: 0,
            speedKmh: 0,
            status: 'crashed',
          });
        }
        setScreen('gameover');
      },
    }, threeMountRef.current);
    engineRef.current = engine;
    engine.startLoop();

    // Support ?autostart=1 to jump directly into active gameplay
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      setScreen('playing');
      engine.startRun();
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Unified Keyboard Input Handling (Arrow keys, A/D, Space/Shift for Nitro, P/Esc Pause, R Restart, M Mute)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat && (e.code === 'KeyP' || e.code === 'Escape' || e.code === 'KeyM' || e.code === 'KeyR')) {
        return;
      }

      if (e.code === 'KeyM') {
        toggleMute();
        return;
      }

      const curr = screenRef.current;
      if (curr === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        startRace();
        return;
      }

      if (curr === 'gameover' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        startRace();
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (curr === 'playing' || curr === 'paused') {
          e.preventDefault();
          togglePause();
        } else if (curr === 'garage' || curr === 'maps' || curr === 'challenges' || curr === 'settings' || curr === 'characters' || curr === 'invite') {
          e.preventDefault();
          returnToTitle();
        }
        return;
      }

      if (e.code === 'KeyR' && (curr === 'playing' || curr === 'paused' || curr === 'gameover')) {
        e.preventDefault();
        startRace();
        return;
      }

      if (curr === 'playing') {
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          engineRef.current?.sound.unlock();
          engineRef.current?.setInput({ gas: true, right: true });
          setGasPressed(true);
        } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          engineRef.current?.sound.unlock();
          engineRef.current?.setInput({ gas: true, jump: true });
          setGasPressed(true);
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          engineRef.current?.sound.unlock();
          engineRef.current?.setInput({ brake: true, left: true });
          setBrakePressed(true);
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          e.preventDefault();
          engineRef.current?.sound.unlock();
          engineRef.current?.setInput({ brake: true });
          setBrakePressed(true);
        } else if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
          e.preventDefault();
          engineRef.current?.sound.unlock();
          engineRef.current?.skipCrashSequence();
          engineRef.current?.setInput({ nitro: true, jump: true });
          setNitroPressed(true);
        } else if (e.code === 'KeyF' || e.code === 'KeyX' || e.code === 'KeyE') {
          e.preventDefault();
          engineRef.current?.sound.unlock();
          engineRef.current?.setInput({ fire: true });
          setFirePressed(true);
        } else if (e.code === 'KeyQ' || e.code === 'Tab') {
          e.preventDefault();
          const order: PowerType[] = ['laser', 'fire', 'plasma', 'nova'];
          commitSave((prev) => {
            const idx = (order.indexOf(prev.selectedPower) + 1) % order.length;
            const nextPower = order[idx];
            engineRef.current?.sound.unlock();
            engineRef.current?.sound.playUiClick();
            engineRef.current?.setSelectedPower(nextPower);
            engineRef.current?.setActivePowerSlot('vehicle');
            return { ...prev, selectedPower: nextPower, activePowerSlot: 'vehicle' };
          });
        } else if (e.code === 'KeyC' || e.code === 'Digit5') {
          const curChar = CHARACTERS[saveRef.current.selectedCharacter ?? 'classic'];
          if (!curChar?.hasPower) return;
          e.preventDefault();
          engineRef.current?.sound.unlock();
          engineRef.current?.sound.playUiClick();
          engineRef.current?.setActivePowerSlot('character');
          commitSave((prev) => ({ ...prev, activePowerSlot: 'character' }));
        } else if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3' || e.code === 'Digit4') {
          const mapPower: Record<string, PowerType> = {
            Digit1: 'laser',
            Digit2: 'fire',
            Digit3: 'plasma',
            Digit4: 'nova',
          };
          const chosen = mapPower[e.code];
          if (chosen) {
            e.preventDefault();
            engineRef.current?.sound.unlock();
            engineRef.current?.sound.playUiClick();
            engineRef.current?.setSelectedPower(chosen);
            engineRef.current?.setActivePowerSlot('vehicle');
            commitSave((prev) => ({ ...prev, selectedPower: chosen, activePowerSlot: 'vehicle' }));
          }
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        engineRef.current?.setInput({ gas: false, right: false });
        setGasPressed(false);
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        engineRef.current?.setInput({ gas: false, jump: false });
        setGasPressed(false);
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        engineRef.current?.setInput({ brake: false, left: false });
        setBrakePressed(false);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        engineRef.current?.setInput({ brake: false });
        setBrakePressed(false);
      } else if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        engineRef.current?.setInput({ nitro: false, jump: false });
        setNitroPressed(false);
      } else if (e.code === 'KeyF' || e.code === 'KeyX' || e.code === 'KeyE') {
        engineRef.current?.setInput({ fire: false });
        setFirePressed(false);
      }
    };

    const releaseAll = () => {
      engineRef.current?.clearInput();
      setGasPressed(false);
      setBrakePressed(false);
      setNitroPressed(false);
      setFirePressed(false);
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', releaseAll);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', releaseAll);
      document.removeEventListener('visibilitychange', releaseAll);
    };
  }, [commitSave, returnToTitle, startRace, toggleMute, togglePause]);

  // Reset held input flags when boss phases unmount/swap control buttons (prevents stuck auto-fire or movement)
  useEffect(() => {
    const phase = hud.bossPhase;
    if (
      phase === 'car_destroy_fx' ||
      phase === 'finisher_cine' ||
      phase === 'car_repair_cine' ||
      phase === 'inactive'
    ) {
      engineRef.current?.clearInput();
      setFirePressed(false);
      setGasPressed(false);
      setBrakePressed(false);
      setNitroPressed(false);
    }
  }, [hud.bossPhase]);

  // Garage / Map / Challenge Handlers
  const handleUnlockVehicle = (id: VehicleId) => {
    const def = VEHICLES[id];
    commitSave((prev) => {
      if (prev.vehicles[id].unlocked || prev.coins < def.unlockCost) return prev;
      engineRef.current?.sound.unlock();
      engineRef.current?.sound.playUpgrade();
      return {
        ...prev,
        coins: prev.coins - def.unlockCost,
        selectedVehicle: id,
        vehicles: {
          ...prev.vehicles,
          [id]: { ...prev.vehicles[id], unlocked: true },
        },
      };
    });
  };

  const handleEquipVehicle = (id: VehicleId) => {
    commitSave((prev) => {
      if (!prev.vehicles[id].unlocked) return prev;
      engineRef.current?.sound.unlock();
      engineRef.current?.sound.playUiClick();
      if (roomRef.current && roomRoleRef.current) {
        void syncMemberLoadout({
          roomCode: roomRef.current.roomCode,
          role: roomRoleRef.current,
          vehicleId: id,
          characterId: prev.selectedCharacter ?? 'classic',
        });
      }
      return { ...prev, selectedVehicle: id };
    });
  };

  const handleUpgrade = (vehicleId: VehicleId, key: UpgradeKey) => {
    const def = VEHICLES[vehicleId];
    commitSave((prev) => {
      const vp = prev.vehicles[vehicleId];
      const curLv = vp.upgrades[key];
      if (!vp.unlocked || curLv >= def.maxUpgradeLevel) return prev;
      const cost = getUpgradeCost(def, key, curLv);
      if (prev.coins < cost) return prev;
      engineRef.current?.sound.unlock();
      engineRef.current?.sound.playUpgrade();
      return {
        ...prev,
        coins: prev.coins - cost,
        vehicles: {
          ...prev.vehicles,
          [vehicleId]: {
            ...vp,
            upgrades: { ...vp.upgrades, [key]: curLv + 1 },
          },
        },
      };
    });
  };

  const handleUnlockMap = (id: MapId) => {
    const def = MAPS[id];
    commitSave((prev) => {
      if (prev.unlockedMaps[id] || prev.coins < def.unlockCost) return prev;
      engineRef.current?.sound.unlock();
      engineRef.current?.sound.playUpgrade();
      return {
        ...prev,
        coins: prev.coins - def.unlockCost,
        selectedMap: id,
        unlockedMaps: { ...prev.unlockedMaps, [id]: true },
      };
    });
  };

  const handleSelectMap = (id: MapId) => {
    commitSave((prev) => {
      if (!prev.unlockedMaps[id]) return prev;
      engineRef.current?.sound.unlock();
      engineRef.current?.sound.playUiClick();
      if (roomRef.current && roomRoleRef.current === 'host') {
        void updateRoomMap(roomRef.current.roomCode, id).catch(() => {});
      }
      return { ...prev, selectedMap: id };
    });
  };

  const handleSelectPower = (power: PowerType) => {
    engineRef.current?.sound.unlock();
    engineRef.current?.sound.playUiClick();
    engineRef.current?.setSelectedPower(power);
    engineRef.current?.setActivePowerSlot('vehicle');
    commitSave((prev) => ({ ...prev, selectedPower: power, activePowerSlot: 'vehicle' }));
  };

  const handleSelectPowerSlot = (slot: 'vehicle' | 'character') => {
    const ch = CHARACTERS[saveRef.current.selectedCharacter ?? 'classic'];
    if (slot === 'character' && !ch?.hasPower) return;
    engineRef.current?.sound.unlock();
    engineRef.current?.sound.playUiClick();
    engineRef.current?.setActivePowerSlot(slot);
    commitSave((prev) => ({ ...prev, activePowerSlot: slot }));
  };

  const handleUnlockCharacter = (id: CharacterId) => {
    const def = CHARACTERS[id];
    if (!def) return;
    commitSave((prev) => {
      if (id === 'classic' || prev.unlockedCharacters[id] || prev.coins < def.unlockCost) return prev;
      const nextSlot: 'vehicle' | 'character' = def.hasPower ? 'character' : 'vehicle';
      engineRef.current?.sound.unlock();
      engineRef.current?.sound.playUpgrade();
      engineRef.current?.setSelectedCharacter(id);
      engineRef.current?.setActivePowerSlot(nextSlot);
      return {
        ...prev,
        coins: prev.coins - def.unlockCost,
        selectedCharacter: id,
        activePowerSlot: nextSlot,
        unlockedCharacters: { ...prev.unlockedCharacters, [id]: true },
      };
    });
  };

  const handleSelectCharacter = (id: CharacterId) => {
    commitSave((prev) => {
      if (id !== 'classic' && !prev.unlockedCharacters[id]) return prev;
      const def = CHARACTERS[id] ?? CHARACTERS.classic;
      const nextSlot: 'vehicle' | 'character' = def.hasPower ? 'character' : 'vehicle';
      engineRef.current?.sound.unlock();
      engineRef.current?.sound.playUiClick();
      engineRef.current?.setSelectedCharacter(id);
      engineRef.current?.setActivePowerSlot(nextSlot);
      if (roomRef.current && roomRoleRef.current) {
        void syncMemberLoadout({
          roomCode: roomRef.current.roomCode,
          role: roomRoleRef.current,
          vehicleId: prev.selectedVehicle,
          characterId: id,
        });
      }
      return { ...prev, selectedCharacter: id, activePowerSlot: nextSlot };
    });
  };

  const handleClaimChallenge = (challengeId: string) => {
    const ch = CHALLENGES.find((c) => c.id === challengeId);
    if (!ch) return;
    commitSave((prev) => {
      const prog = getChallengeProgress(ch, prev);
      if (!prog.completed || prog.claimed) return prev;
      engineRef.current?.sound.unlock();
      engineRef.current?.sound.playLevelUp();
      const targetV = prev.selectedVehicle;
      return {
        ...prev,
        coins: prev.coins + ch.rewardCoins,
        claimedChallenges: { ...prev.claimedChallenges, [ch.id]: true },
        vehicles: {
          ...prev.vehicles,
          [targetV]: {
            ...prev.vehicles[targetV],
            xp: prev.vehicles[targetV].xp + ch.rewardXp,
          },
        },
      };
    });
  };

  const handleUpdateSettings = useCallback(
    (partial: Partial<GameSettings>) => {
      commitSave((prev) => {
        const nextSettings = { ...prev.settings, ...partial };
        if (partial.sfxVolume !== undefined) {
          engineRef.current?.sound.setVolume(partial.sfxVolume);
        }
        return { ...prev, settings: nextSettings };
      });
    },
    [commitSave]
  );

  const handleResetSave = useCallback(() => {
    const fresh = createDefaultSave();
    saveRef.current = fresh;
    persistSave(fresh);
    setSave(fresh);
    engineRef.current?.updateSave(fresh);
    engineRef.current?.sound.setMuted(fresh.muted);
    engineRef.current?.sound.setVolume(fresh.settings.sfxVolume);
    cloudSaverRef.current?.schedule(fresh);
    returnToTitle();
  }, [returnToTitle]);

  const unlockedVehicles = VEHICLE_ORDER.filter((id) => save.vehicles[id].unlocked);
  const unlockedMaps = MAP_ORDER.filter((id) => save.unlockedMaps[id]);
  const unlockedCharacters = CHARACTER_ORDER.filter(
    (id) => id === 'classic' || Boolean(save.unlockedCharacters[id])
  );

  const cycleVehicle = (dir: -1 | 1) => {
    if (unlockedVehicles.length <= 1) {
      setGarageTab(save.selectedVehicle);
      setScreen('garage');
      return;
    }
    const idx = unlockedVehicles.indexOf(save.selectedVehicle);
    const next = unlockedVehicles[(idx + dir + unlockedVehicles.length) % unlockedVehicles.length];
    handleEquipVehicle(next);
  };

  const cycleMap = (dir: -1 | 1) => {
    if (unlockedMaps.length <= 1) {
      setScreen('maps');
      return;
    }
    const idx = unlockedMaps.indexOf(save.selectedMap);
    const next = unlockedMaps[(idx + dir + unlockedMaps.length) % unlockedMaps.length];
    handleSelectMap(next);
  };

  const cycleCharacter = (dir: -1 | 1) => {
    if (unlockedCharacters.length <= 1) {
      setScreen('characters');
      return;
    }
    const idx = unlockedCharacters.indexOf(save.selectedCharacter ?? 'classic');
    const next = unlockedCharacters[(idx + dir + unlockedCharacters.length) % unlockedCharacters.length];
    handleSelectCharacter(next);
  };

  const activeVehicle = VEHICLES[save.selectedVehicle];
  const activeMap = MAPS[save.selectedMap];
  const activeCharacter = CHARACTERS[save.selectedCharacter ?? 'classic'] ?? CHARACTERS.classic;
  const activeXp = getXpProgress(save.vehicles[save.selectedVehicle].xp);
  const claimableCount = countClaimableChallenges(save);
  const hasAffordableUpgrade = canAffordAnyUpgrade(save, save.selectedVehicle);

  return (
    <div className="landscape-stage" data-testid="landscape-stage">
      {/* Isolated Full-Bleed Live 2D Fallback Canvas + Three.js Real-Time 3D WebGL Viewport */}
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        className="block h-full w-full touch-none"
      />
      <div
        ref={threeMountRef}
        data-testid="three-canvas-mount"
        className="pointer-events-none absolute inset-0 h-full w-full touch-none"
      />

      {/* Persistent hidden remote voice audio element (stays live across lobby -> race -> gameover) */}
      <audio ref={voice.remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* TITLE SCREEN OVERLAY — Clean perimeter game shell leaving center 100% open for hero & vehicle */}
      {screen === 'title' && (
        <div className="mobile-landscape-tight pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-5 md:p-6 overflow-hidden">
          {/* TOP PERIMETER: Slim Brand Lockup (left) + Utility Icons (right) */}
          <div className="flex items-center justify-between gap-2 w-full shrink-0">
            <div className="pointer-events-auto min-w-0 shrink">
              <BrandEmblem className="mobile-landscape-logo w-[160px] sm:w-[230px] md:w-[280px]" />
            </div>

            <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 shrink-0">
              <PWAInstallButton variant="compact" />
              <button
                type="button"
                aria-label={cloudUser ? 'Cloud save account' : 'Sign in with Google'}
                onClick={() => {
                  if (cloudUser) {
                    engineRef.current?.sound.unlock();
                    engineRef.current?.sound.playUiClick();
                    setScreen('settings');
                  } else {
                    handleSignIn();
                  }
                }}
                disabled={authBusy}
                className="flex h-8 sm:h-9 items-center gap-1.5 rounded-lg border border-sky-400/35 bg-[#0b1220]/88 px-2 sm:px-2.5 text-xs font-display font-extrabold uppercase tracking-wider text-sky-200 hover:bg-[#1a263b] disabled:opacity-60 transition"
              >
                {cloudUser?.photoURL ? (
                  <img
                    src={cloudUser.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-5 w-5 rounded-full object-cover"
                  />
                ) : cloudUser ? (
                  <Cloud className={`h-4 w-4 ${cloudStatus === 'synced' ? 'text-emerald-400' : cloudStatus === 'error' ? 'text-rose-400' : 'text-sky-300'}`} />
                ) : (
                  <LogIn className="h-4 w-4 text-[#fbbf24]" />
                )}
                <span className="hidden md:inline max-w-[88px] truncate">
                  {cloudUser ? cloudUser.displayName?.split(' ')[0] || 'Synced' : authBusy ? 'Signing...' : 'Sign In'}
                </span>
              </button>
              <div className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#0b1220]/88 px-2 py-1 sm:px-2.5">
                <CoinIcon className="h-4 w-4" />
                <span className="font-mono-num text-sm sm:text-base font-extrabold text-[#fde047]">
                  {save.coins.toLocaleString()}
                </span>
              </div>
              <button
                type="button"
                aria-label="Open settings"
                onClick={() => {
                  engineRef.current?.sound.unlock();
                  engineRef.current?.sound.playUiClick();
                  setScreen('settings');
                }}
                className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-white/15 bg-[#0b1220]/88 text-white hover:bg-[#1a263b] transition"
              >
                <Settings className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label={save.muted ? 'Unmute audio' : 'Mute audio'}
                onClick={toggleMute}
                className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-white/15 bg-[#0b1220]/88 text-white hover:bg-[#1a263b] transition"
              >
                {save.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* OPEN CENTER STAGE: intentionally empty so car, superhero, sky & terrain shine 100% unobstructed */}

          {/* BOTTOM PERIMETER DOCK: Slim quick-switch row + compact single-row action bar + Primary Race CTA */}
          <div className="pointer-events-auto flex flex-col gap-1.5 sm:gap-2 w-full shrink-0">
            {/* Slim Inline Vehicle / Stage / Hero Switcher Strip */}
            <div className="flex items-center justify-between gap-2 w-full">
              <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar min-w-0">
                <div className="mobile-landscape-chip flex shrink-0 items-center gap-0.5 rounded-lg border border-white/15 bg-[#0b1220]/84 px-1 py-0.5 sm:px-1.5">
                  <button
                    type="button"
                    aria-label="Previous vehicle"
                    onClick={() => cycleVehicle(-1)}
                    className="rounded p-0.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      engineRef.current?.sound.unlock();
                      engineRef.current?.sound.playUiClick();
                      setGarageTab(save.selectedVehicle);
                      setScreen('garage');
                    }}
                    className="px-1 font-display text-xs sm:text-sm font-extrabold uppercase tracking-wide text-[#fde047] whitespace-nowrap"
                  >
                    {activeVehicle.name} LV {activeXp.level}
                  </button>
                  <button
                    type="button"
                    aria-label="Next vehicle"
                    onClick={() => cycleVehicle(1)}
                    className="rounded p-0.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mobile-landscape-chip flex shrink-0 items-center gap-0.5 rounded-lg border border-white/15 bg-[#0b1220]/84 px-1 py-0.5 sm:px-1.5">
                  <button
                    type="button"
                    aria-label="Previous stage"
                    onClick={() => cycleMap(-1)}
                    className="rounded p-0.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      engineRef.current?.sound.unlock();
                      engineRef.current?.sound.playUiClick();
                      setScreen('maps');
                    }}
                    className="px-1 font-display text-xs sm:text-sm font-extrabold uppercase tracking-wide text-sky-300 whitespace-nowrap"
                  >
                    {activeMap.name}
                  </button>
                  <button
                    type="button"
                    aria-label="Next stage"
                    onClick={() => cycleMap(1)}
                    className="rounded p-0.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mobile-landscape-chip flex shrink-0 items-center gap-0.5 rounded-lg border border-white/15 bg-[#0b1220]/84 px-1 py-0.5 sm:px-1.5">
                  <button
                    type="button"
                    aria-label="Previous hero"
                    onClick={() => cycleCharacter(-1)}
                    className="rounded p-0.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      engineRef.current?.sound.unlock();
                      engineRef.current?.sound.playUiClick();
                      setScreen('characters');
                    }}
                    className="px-1 font-display text-xs sm:text-sm font-extrabold uppercase tracking-wide whitespace-nowrap"
                    style={{ color: activeCharacter.powerColor }}
                  >
                    {activeCharacter.name}
                  </button>
                  <button
                    type="button"
                    aria-label="Next hero"
                    onClick={() => cycleCharacter(1)}
                    className="rounded p-0.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <span className="shrink-0 font-mono-num text-[11px] font-bold text-white/95 hud-text-stroke-sm">
                  Best {save.bestByMap[save.selectedMap] ?? 0}m
                </span>
              </div>

              <span className="hidden lg:inline shrink-0 text-[11px] font-bold tracking-wide text-[#fde047] hud-text-stroke-sm">
                {unlockedCharacters.length}/{CHARACTER_ORDER.length} Heroes · {unlockedVehicles.length}/{VEHICLE_ORDER.length} Cars · {unlockedMaps.length}/{MAP_ORDER.length} Stages
              </span>
            </div>

            {/* Unified Bottom Action Dock: Nav Buttons (left) + Race Now CTA (right) */}
            <div className="flex items-center justify-between gap-2 w-full">
              <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.sound.unlock();
                    engineRef.current?.sound.playUiClick();
                    setGarageTab(save.selectedVehicle);
                    setScreen('garage');
                  }}
                  className="mobile-landscape-menu-btn relative flex shrink-0 items-center gap-1 sm:gap-1.5 rounded-lg border border-white/20 bg-[#0b1220]/90 px-2.5 py-2 sm:px-3.5 sm:py-2.5 font-display text-sm sm:text-base font-extrabold uppercase tracking-wider text-white hover:bg-[#1a263b] transition whitespace-nowrap"
                >
                  <Wrench className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#fbbf24]" />
                  <span>Garage</span>
                  {hasAffordableUpgrade && (
                    <span className="font-mono-num text-xs font-extrabold text-emerald-300">+</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.sound.unlock();
                    engineRef.current?.sound.playUiClick();
                    setScreen('maps');
                  }}
                  className="mobile-landscape-menu-btn flex shrink-0 items-center gap-1 sm:gap-1.5 rounded-lg border border-white/20 bg-[#0b1220]/90 px-2.5 py-2 sm:px-3.5 sm:py-2.5 font-display text-sm sm:text-base font-extrabold uppercase tracking-wider text-white hover:bg-[#1a263b] transition whitespace-nowrap"
                >
                  <MapIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-sky-400" />
                  <span>Maps</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.sound.unlock();
                    engineRef.current?.sound.playUiClick();
                    setScreen('characters');
                  }}
                  className="mobile-landscape-menu-btn flex shrink-0 items-center gap-1 sm:gap-1.5 rounded-lg border border-white/20 bg-[#0b1220]/90 px-2.5 py-2 sm:px-3.5 sm:py-2.5 font-display text-sm sm:text-base font-extrabold uppercase tracking-wider text-white hover:bg-[#1a263b] transition whitespace-nowrap"
                >
                  <Users className="h-3.5 w-3.5 sm:h-4 sm:w-4" style={{ color: activeCharacter.powerColor }} />
                  <span>Heroes</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.sound.unlock();
                    engineRef.current?.sound.playUiClick();
                    setScreen('challenges');
                  }}
                  className="mobile-landscape-menu-btn relative flex shrink-0 items-center gap-1 sm:gap-1.5 rounded-lg border border-white/20 bg-[#0b1220]/90 px-2.5 py-2 sm:px-3.5 sm:py-2.5 font-display text-sm sm:text-base font-extrabold uppercase tracking-wider text-white hover:bg-[#1a263b] transition whitespace-nowrap"
                >
                  <Trophy className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-300" />
                  <span>Tasks</span>
                  {claimableCount > 0 && (
                    <span className="font-mono-num text-xs font-extrabold text-[#fde047]">
                      ({claimableCount})
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  data-invite-btn="true"
                  onClick={() => {
                    engineRef.current?.sound.unlock();
                    engineRef.current?.sound.playUiClick();
                    setRoomError(null);
                    setScreen('invite');
                  }}
                  className="mobile-landscape-menu-btn relative flex shrink-0 items-center gap-1 sm:gap-1.5 rounded-lg border border-sky-400/50 bg-[#0e1d33]/94 px-2.5 py-2 sm:px-3.5 sm:py-2.5 font-display text-sm sm:text-base font-extrabold uppercase tracking-wider text-sky-200 hover:bg-[#172a45] transition whitespace-nowrap"
                >
                  <UserPlus className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-sky-300" />
                  <span>Invite</span>
                  {room && (
                    <span className="h-2 w-2 rounded-full bg-emerald-400" aria-label="Room active" />
                  )}
                </button>
                <button
                  type="button"
                  data-mode-toggle="true"
                  aria-pressed={gameMode === 'zombies'}
                  onClick={toggleGameMode}
                  className={`mobile-landscape-menu-btn relative flex shrink-0 items-center gap-1 sm:gap-1.5 rounded-lg border px-2.5 py-2 sm:px-3.5 sm:py-2.5 font-display text-sm sm:text-base font-extrabold uppercase tracking-wider transition whitespace-nowrap ${
                    gameMode === 'zombies'
                      ? 'border-rose-400/80 bg-rose-950/90 text-rose-200 shadow-[0_0_16px_rgba(225,29,72,0.35)] hover:bg-rose-900/90'
                      : 'border-white/20 bg-[#0b1220]/90 text-slate-200 hover:bg-[#1a263b]'
                  }`}
                >
                  <Skull
                    className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${
                      gameMode === 'zombies' ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  />
                  <span>{gameMode === 'zombies' ? 'Zombies' : 'Race'}</span>
                </button>
              </div>

              <button
                type="button"
                data-start="true"
                onClick={() => startRace()}
                className={`mobile-landscape-cta flex shrink-0 items-center justify-center gap-1.5 sm:gap-2 rounded-xl border-2 border-[#0f172a] px-4 py-2 sm:px-8 sm:py-2.5 font-display text-lg sm:text-2xl font-extrabold uppercase italic tracking-wider transition whitespace-nowrap active:translate-y-0.5 ${
                  gameMode === 'zombies'
                    ? 'bg-gradient-to-b from-rose-500 to-red-700 text-white shadow-[0_4px_0_#4c0519,0_8px_20px_rgba(0,0,0,0.45)] hover:from-rose-400 hover:to-red-600'
                    : 'bg-gradient-to-b from-[#fbbf24] to-[#f59e0b] text-[#0f172a] shadow-[0_4px_0_#78350f,0_8px_20px_rgba(0,0,0,0.42)] hover:from-[#fde047] hover:to-[#fbbf24]'
                }`}
              >
                {gameMode === 'zombies' ? (
                  <>
                    <Skull className="h-4 w-4 sm:h-5 sm:w-5" /> Hunt
                    <span className="hidden sm:inline">Zombies</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 sm:h-5 sm:w-5 fill-current" /> Race
                    <span className="hidden sm:inline">Now</span>
                  </>
                )}
              </button>
            </div>

            {/* Desktop-only whisper control hint */}
            <div className="desktop-keyboard-hints flex items-center justify-center text-[11px] font-bold tracking-wide text-white/85 hud-text-stroke-sm">
              A/D Drive · Space Nitro · F Fire · C Hero Power · 1-4 Car Powers · P Pause
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE PLAYING HUD */}
      {screen === 'playing' && (
        <PlayingHud
          hud={hud}
          muted={save.muted}
          settings={save.settings}
          gasPressed={gasPressed}
          brakePressed={brakePressed}
          nitroPressed={nitroPressed}
          firePressed={firePressed}
          onGasChange={(pressed) => {
            if (pressed) engineRef.current?.sound.unlock();
            engineRef.current?.setInput({ gas: pressed });
            setGasPressed(pressed);
          }}
          onBrakeChange={(pressed) => {
            if (pressed) engineRef.current?.sound.unlock();
            engineRef.current?.setInput({ brake: pressed });
            setBrakePressed(pressed);
          }}
          onNitroChange={(pressed) => {
            if (pressed) engineRef.current?.sound.unlock();
            engineRef.current?.setInput({ nitro: pressed });
            setNitroPressed(pressed);
          }}
          onFireChange={(pressed) => {
            if (pressed) engineRef.current?.sound.unlock();
            engineRef.current?.setInput({ fire: pressed });
            setFirePressed(pressed);
          }}
          onLeftChange={(pressed) => {
            if (pressed) engineRef.current?.sound.unlock();
            engineRef.current?.setInput({ left: pressed });
            setBrakePressed(pressed);
          }}
          onRightChange={(pressed) => {
            if (pressed) engineRef.current?.sound.unlock();
            engineRef.current?.setInput({ right: pressed });
            setGasPressed(pressed);
          }}
          onJumpChange={(pressed) => {
            if (pressed) engineRef.current?.sound.unlock();
            engineRef.current?.setInput({ jump: pressed });
            setNitroPressed(pressed);
          }}
          onSelectPower={handleSelectPower}
          onSelectPowerSlot={handleSelectPowerSlot}
          onToggleMute={toggleMute}
          onPause={togglePause}
          onRestart={() => startRace(roomRef.current?.mapId)}
          onOpenSettings={handleOpenSettingsFromGame}
          onEndGame={handleEndGame}
          onSkipCrash={() => engineRef.current?.skipCrashSequence()}
          inRoom={Boolean(roomCodeActive && roomRole)}
          onLeaveRoom={handleLeaveRoom}
          roomNotice={roomNotice}
          onDismissRoomNotice={() => setRoomNotice(null)}
          micOn={voice.micOn}
          rivalMicOn={voice.rivalMicOn}
          voiceStatus={voice.voiceStatus}
          voiceError={voice.voiceError}
          voiceBusy={voice.voiceBusy}
          onToggleMic={voice.toggleMic}
        />
      )}

      {/* GARAGE & TUNING MODAL */}
      {screen === 'garage' && (
        <GarageModal
          save={save}
          activeTabVehicle={garageTab}
          onSelectTab={setGarageTab}
          onEquipVehicle={handleEquipVehicle}
          onUnlockVehicle={handleUnlockVehicle}
          onUpgrade={handleUpgrade}
          onRace={() => startRace()}
          onClose={returnToTitle}
        />
      )}

      {/* MAPS MODAL */}
      {screen === 'maps' && (
        <MapsModal
          save={save}
          onSelectMap={handleSelectMap}
          onUnlockMap={handleUnlockMap}
          onRace={() => startRace()}
          onClose={returnToTitle}
        />
      )}

      {/* CHALLENGES MODAL */}
      {screen === 'challenges' && (
        <ChallengesModal
          save={save}
          onClaim={handleClaimChallenge}
          onClose={returnToTitle}
        />
      )}

      {/* CHARACTERS / HEROES MODAL */}
      {screen === 'characters' && (
        <CharactersModal
          coins={save.coins}
          selectedCharacter={save.selectedCharacter ?? 'classic'}
          unlockedCharacters={save.unlockedCharacters}
          rendererMode={save.settings?.rendererMode ?? '2d'}
          onSelectCharacter={handleSelectCharacter}
          onUnlockCharacter={handleUnlockCharacter}
          onRace={() => startRace()}
          onClose={returnToTitle}
        />
      )}

      {/* SETTINGS MODAL */}
      {screen === 'settings' && (
        <SettingsModal
          settings={save.settings}
          muted={save.muted}
          user={cloudUser}
          authBusy={authBusy}
          cloudStatus={cloudStatus}
          authError={authError}
          inGame={settingsReturnRef.current === 'paused'}
          returnLabel={settingsReturnRef.current === 'paused' ? 'Back to pause' : 'Back to menu'}
          onEndGame={handleEndGame}
          inRoom={Boolean(roomCodeActive && roomRole)}
          onLeaveRoom={handleLeaveRoom}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onUpdateSettings={handleUpdateSettings}
          onToggleMute={toggleMute}
          onTestSound={() => {
            engineRef.current?.sound.unlock();
            engineRef.current?.sound.playUiClick();
          }}
          onResetSave={handleResetSave}
          onClose={handleCloseSettings}
        />
      )}

      {/* INVITE FRIEND / MULTIPLAYER MODAL */}
      {screen === 'invite' && (
        <InviteFriendModal
          user={cloudUser}
          authBusy={authBusy}
          authError={authError}
          room={room}
          roomRole={roomRole}
          roomBusy={roomBusy}
          roomError={roomError}
          roomNotice={roomNotice}
          onDismissRoomNotice={() => setRoomNotice(null)}
          joinCode={joinCode}
          selectedMap={save.selectedMap}
          selectedVehicle={save.selectedVehicle}
          selectedCharacter={save.selectedCharacter ?? 'classic'}
          micOn={voice.micOn}
          rivalMicOn={voice.rivalMicOn}
          voiceStatus={voice.voiceStatus}
          voiceError={voice.voiceError}
          voiceBusy={voice.voiceBusy}
          onToggleMic={voice.toggleMic}
          onJoinCodeChange={setJoinCode}
          onSignIn={handleSignIn}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onStartTogether={handleStartTogether}
          onLeaveRoom={handleLeaveRoom}
          onClose={returnToTitle}
        />
      )}

      {/* PAUSE MODAL */}
      {screen === 'paused' && (
        <PauseModal
          onResume={togglePause}
          onRestart={() => startRace(roomRef.current?.mapId)}
          onSettings={handleOpenSettingsFromGame}
          onEndGame={handleEndGame}
          inRoom={Boolean(roomCodeActive && roomRole)}
          onLeaveRoom={handleLeaveRoom}
          onGarage={() => {
            setGarageTab(save.selectedVehicle);
            engineRef.current?.setMode('title');
            setScreen('garage');
          }}
          onTitle={returnToTitle}
        />
      )}

      {/* RUN SUMMARY / GAME OVER MODAL */}
      {screen === 'gameover' && runSnapshot && (
        <GameOverModal
          snapshot={runSnapshot}
          onPlayAgain={() => startRace(roomRef.current?.mapId)}
          onGarage={() => {
            setGarageTab(save.selectedVehicle);
            engineRef.current?.setMode('title');
            setScreen('garage');
          }}
          onChallenges={() => {
            engineRef.current?.setMode('title');
            setScreen('challenges');
          }}
          onTitle={returnToTitle}
        />
      )}
    </div>
  );
}

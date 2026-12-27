import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type { CharacterId } from './characters';
import type { MapId, RivalRacerState, VehicleId } from './types';

export type RacerStatus = 'waiting' | 'racing' | 'crashed';
export type GuestStatus = 'empty' | RacerStatus;
export type RoomStatus = 'lobby' | 'racing' | 'finished' | 'expired';

export const ROOM_TTL_MS = 30 * 60 * 1000;

export interface RaceRoomData {
  roomCode: string;
  hostUid: string;
  hostName: string;
  hostVehicle: VehicleId;
  hostCharacter: CharacterId;
  hostDistance: number;
  hostY: number;
  hostAngle: number;
  hostSpeed: number;
  hostStatus: RacerStatus;
  guestUid: string;
  guestName: string;
  guestVehicle: string;
  guestCharacter: string;
  guestDistance: number;
  guestY: number;
  guestAngle: number;
  guestSpeed: number;
  guestStatus: GuestStatus;
  mapId: MapId;
  status: RoomStatus;
  raceSeq: number;
  expiresAtMs: number;
}

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function sanitizeDisplayName(name: string | null | undefined): string {
  const clean = (name ?? 'Racer').trim().replace(/\s+/g, ' ').slice(0, 32);
  return clean.length > 0 ? clean : 'Racer';
}

export function isRoomExpired(room: RaceRoomData | null, nowMs = Date.now()): boolean {
  if (!room) return true;
  if (room.status === 'expired') return true;
  if (typeof room.expiresAtMs === 'number' && room.expiresAtMs > 0 && nowMs > room.expiresAtMs) {
    return true;
  }
  return false;
}

export function buildInviteUrl(roomCode: string): string {
  const url = new URL(window.location.href);
  url.searchParams.set('room', roomCode);
  return url.toString();
}

export function readInviteCodeFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('room');
    if (!raw) return null;
    const code = normalizeRoomCode(raw);
    return code.length === 6 ? code : null;
  } catch {
    return null;
  }
}

export function clearInviteCodeFromUrl(): void {
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('room')) return;
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());
  } catch {
    // Ignore history API restrictions in embedded sandboxes
  }
}

export function extractRivalState(
  room: RaceRoomData | null,
  myUid: string | null
): RivalRacerState | null {
  if (!room || !myUid || isRoomExpired(room)) return null;
  const amHost = room.hostUid === myUid;
  if (amHost) {
    if (!room.guestUid || room.guestStatus === 'empty') return null;
    return {
      name: room.guestName || 'Friend',
      vehicleId: (room.guestVehicle || 'trail_buggy') as VehicleId,
      characterId: (room.guestCharacter || 'classic') as CharacterId,
      distance: room.guestDistance || 0,
      y: room.guestY || 2,
      angle: room.guestAngle || 0,
      speedKmh: room.guestSpeed || 0,
      status: room.guestStatus === 'crashed' ? 'crashed' : room.guestStatus === 'racing' ? 'racing' : 'waiting',
    };
  }
  return {
    name: room.hostName || 'Friend',
    vehicleId: (room.hostVehicle || 'trail_buggy') as VehicleId,
    characterId: (room.hostCharacter || 'classic') as CharacterId,
    distance: room.hostDistance || 0,
    y: room.hostY || 2,
    angle: room.hostAngle || 0,
    speedKmh: room.hostSpeed || 0,
    status: room.hostStatus === 'crashed' ? 'crashed' : room.hostStatus === 'racing' ? 'racing' : 'waiting',
  };
}

export interface RoomPresenceEvent {
  kind: 'guest_left' | 'guest_joined' | 'host_closed';
  message: string;
}

export function detectRoomPresenceEvent(
  prevRoom: RaceRoomData | null,
  nextRoom: RaceRoomData | null,
  myUid: string | null
): RoomPresenceEvent | null {
  if (!myUid) return null;
  if (!nextRoom) {
    if (prevRoom && prevRoom.hostUid !== myUid) {
      return {
        kind: 'host_closed',
        message: `${prevRoom.hostName || 'Host'} exited — room was closed and deleted.`,
      };
    }
    return null;
  }
  const amHost = nextRoom.hostUid === myUid;
  if (!amHost) return null;

  const prevHadGuest = Boolean(prevRoom && prevRoom.guestUid && prevRoom.guestStatus !== 'empty');
  const nextHasGuest = Boolean(nextRoom.guestUid && nextRoom.guestStatus !== 'empty');

  if (prevHadGuest && !nextHasGuest) {
    return {
      kind: 'guest_left',
      message: `${prevRoom?.guestName || 'Your friend'} left the room (offline).`,
    };
  }
  if (!prevHadGuest && nextHasGuest) {
    return {
      kind: 'guest_joined',
      message: `${nextRoom.guestName || 'A friend'} joined the room!`,
    };
  }
  return null;
}

function clampNum(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

export async function createRaceRoom(opts: {
  hostUid: string;
  hostName: string;
  vehicleId: VehicleId;
  characterId: CharacterId;
  mapId: MapId;
}): Promise<RaceRoomData> {
  if (!auth.currentUser || auth.currentUser.uid !== opts.hostUid) {
    throw new Error('Sign in with Google first to create a room.');
  }
  const roomCode = generateRoomCode();
  const path = `raceRooms/${roomCode}`;
  const room: RaceRoomData = {
    roomCode,
    hostUid: opts.hostUid,
    hostName: sanitizeDisplayName(opts.hostName),
    hostVehicle: opts.vehicleId,
    hostCharacter: opts.characterId,
    hostDistance: 0,
    hostY: 2,
    hostAngle: 0,
    hostSpeed: 0,
    hostStatus: 'waiting',
    guestUid: '',
    guestName: '',
    guestVehicle: '',
    guestCharacter: '',
    guestDistance: 0,
    guestY: 2,
    guestAngle: 0,
    guestSpeed: 0,
    guestStatus: 'empty',
    mapId: opts.mapId,
    status: 'lobby',
    raceSeq: 0,
    expiresAtMs: Date.now() + ROOM_TTL_MS,
  };
  try {
    await setDoc(doc(db, 'raceRooms', roomCode), {
      ...room,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return room;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function joinRaceRoom(opts: {
  roomCode: string;
  guestUid: string;
  guestName: string;
  vehicleId: VehicleId;
  characterId: CharacterId;
}): Promise<RaceRoomData> {
  const code = normalizeRoomCode(opts.roomCode);
  if (code.length !== 6) {
    throw new Error('Enter a valid 6-character room code.');
  }
  if (!auth.currentUser || auth.currentUser.uid !== opts.guestUid) {
    throw new Error('Sign in with Google first to join a room.');
  }
  const path = `raceRooms/${code}`;
  const ref = doc(db, 'raceRooms', code);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error('Room expired or not found. Ask your friend for a new code.');
    }
    const existing = snap.data() as RaceRoomData;
    if (isRoomExpired(existing)) {
      throw new Error('This room has expired. Ask the host to create a new room.');
    }
    if (existing.hostUid === opts.guestUid) {
      return existing;
    }
    if (existing.guestUid && existing.guestUid !== opts.guestUid) {
      throw new Error('That room is already full.');
    }
    await updateDoc(ref, {
      guestUid: opts.guestUid,
      guestName: sanitizeDisplayName(opts.guestName),
      guestVehicle: opts.vehicleId,
      guestCharacter: opts.characterId,
      guestDistance: 0,
      guestY: 2,
      guestAngle: 0,
      guestSpeed: 0,
      guestStatus: 'waiting',
      updatedAt: serverTimestamp(),
    });
    return {
      ...existing,
      guestUid: opts.guestUid,
      guestName: sanitizeDisplayName(opts.guestName),
      guestVehicle: opts.vehicleId,
      guestCharacter: opts.characterId,
      guestStatus: 'waiting',
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Room expired') ||
        error.message.includes('has expired') ||
        error.message.includes('full'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeRaceRoom(
  roomCode: string,
  onUpdate: (room: RaceRoomData | null, expiredReason?: string) => void,
  onError?: (err: unknown) => void
): () => void {
  const code = normalizeRoomCode(roomCode);
  const path = `raceRooms/${code}`;
  return onSnapshot(
    doc(db, 'raceRooms', code),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null, 'The host removed this room — it has expired.');
        return;
      }
      const data = snap.data() as RaceRoomData;
      if (isRoomExpired(data)) {
        onUpdate(null, 'This room has expired.');
        return;
      }
      onUpdate(data);
    },
    (error) => {
      if (onError) onError(error);
      else console.error('Room listener error:', path, error);
    }
  );
}

export async function updateRoomMap(roomCode: string, mapId: MapId): Promise<void> {
  const code = normalizeRoomCode(roomCode);
  const path = `raceRooms/${code}`;
  try {
    await updateDoc(doc(db, 'raceRooms', code), {
      mapId,
      expiresAtMs: Date.now() + ROOM_TTL_MS,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncMemberLoadout(opts: {
  roomCode: string;
  role: 'host' | 'guest';
  vehicleId: VehicleId;
  characterId: CharacterId;
}): Promise<void> {
  const code = normalizeRoomCode(opts.roomCode);
  const patch =
    opts.role === 'host'
      ? {
          hostVehicle: opts.vehicleId,
          hostCharacter: opts.characterId,
          expiresAtMs: Date.now() + ROOM_TTL_MS,
          updatedAt: serverTimestamp(),
        }
      : {
          guestVehicle: opts.vehicleId,
          guestCharacter: opts.characterId,
          updatedAt: serverTimestamp(),
        };
  try {
    await updateDoc(doc(db, 'raceRooms', code), patch);
  } catch {
    // Best-effort loadout preview refresh
  }
}

export async function startRoomRace(roomCode: string, role: 'host' | 'guest'): Promise<void> {
  const code = normalizeRoomCode(roomCode);
  const path = `raceRooms/${code}`;
  try {
    const patch =
      role === 'host'
        ? {
            status: 'racing',
            raceSeq: increment(1),
            hostStatus: 'racing',
            hostDistance: 0,
            hostY: 2,
            hostAngle: 0,
            hostSpeed: 0,
            expiresAtMs: Date.now() + ROOM_TTL_MS,
            updatedAt: serverTimestamp(),
          }
        : {
            status: 'racing',
            raceSeq: increment(1),
            guestStatus: 'racing',
            guestDistance: 0,
            guestY: 2,
            guestAngle: 0,
            guestSpeed: 0,
            updatedAt: serverTimestamp(),
          };
    await updateDoc(doc(db, 'raceRooms', code), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function pushRacerProgress(opts: {
  roomCode: string;
  role: 'host' | 'guest';
  vehicleId: VehicleId;
  characterId: CharacterId;
  distance: number;
  y: number;
  angle: number;
  speedKmh: number;
  status: RacerStatus;
}): Promise<void> {
  const code = normalizeRoomCode(opts.roomCode);
  const dist = Math.round(clampNum(opts.distance, 0, 1_000_000) * 10) / 10;
  const py = Math.round(clampNum(opts.y, -100, 10_000) * 100) / 100;
  const ang = Math.round(clampNum(opts.angle, -10_000, 10_000) * 100) / 100;
  const spd = Math.round(clampNum(opts.speedKmh, 0, 500));
  const patch =
    opts.role === 'host'
      ? {
          hostVehicle: opts.vehicleId,
          hostCharacter: opts.characterId,
          hostDistance: dist,
          hostY: py,
          hostAngle: ang,
          hostSpeed: spd,
          hostStatus: opts.status,
          expiresAtMs: Date.now() + ROOM_TTL_MS,
          updatedAt: serverTimestamp(),
        }
      : {
          guestVehicle: opts.vehicleId,
          guestCharacter: opts.characterId,
          guestDistance: dist,
          guestY: py,
          guestAngle: ang,
          guestSpeed: spd,
          guestStatus: opts.status,
          updatedAt: serverTimestamp(),
        };
  try {
    await updateDoc(doc(db, 'raceRooms', code), patch);
  } catch {
    // Non-fatal transient telemetry drop during live race; next throttled sync catches up
  }
}

export async function closeRaceRoom(roomCode: string, role: 'host' | 'guest'): Promise<void> {
  const code = normalizeRoomCode(roomCode);
  const ref = doc(db, 'raceRooms', code);
  try {
    if (role === 'host') {
      // Remove ephemeral voice signals while room doc still exists for rule membership checks
      try {
        const sigSnap = await getDocs(
          query(collection(db, 'raceRooms', code, 'signals'), limit(100))
        );
        await Promise.all(sigSnap.docs.map((d) => deleteDoc(d.ref).catch(() => {})));
      } catch {
        // Ignore signal cleanup failure
      }
      // Mark expired immediately so any connected listener sees instant expiry, then delete doc
      await updateDoc(ref, {
        status: 'expired',
        expiresAtMs: 0,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
      await deleteDoc(ref);
    } else {
      // Clear guest slot completely so another friend can join the room cleanly
      await updateDoc(ref, {
        guestUid: '',
        guestName: '',
        guestVehicle: '',
        guestCharacter: '',
        guestDistance: 0,
        guestY: 2,
        guestAngle: 0,
        guestSpeed: 0,
        guestStatus: 'empty',
        status: 'lobby',
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Best-effort cleanup
  }
}

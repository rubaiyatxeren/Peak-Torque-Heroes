import assert from 'node:assert/strict';
import test from 'node:test';
import {
  detectRoomPresenceEvent,
  extractRivalState,
  generateRoomCode,
  isRoomExpired,
  normalizeRoomCode,
  sanitizeDisplayName,
  type RaceRoomData,
} from './multiplayer';

function makeRoom(overrides: Partial<RaceRoomData> = {}): RaceRoomData {
  return {
    roomCode: 'AB12CD',
    hostUid: 'host-1',
    hostName: 'Alex',
    hostVehicle: 'trail_buggy',
    hostCharacter: 'iron_man',
    hostDistance: 140,
    hostY: 3.5,
    hostAngle: 0.12,
    hostSpeed: 74,
    hostStatus: 'racing',
    guestUid: 'guest-2',
    guestName: 'Maya',
    guestVehicle: 'cyber_gt',
    guestCharacter: 'scarlet_witch',
    guestDistance: 158,
    guestY: 4.1,
    guestAngle: -0.05,
    guestSpeed: 82,
    guestStatus: 'racing',
    mapId: 'countryside',
    status: 'racing',
    raceSeq: 1,
    expiresAtMs: Date.now() + 60_000,
    ...overrides,
  };
}

test('generateRoomCode returns 6 uppercase safe alphanumeric chars', () => {
  for (let i = 0; i < 20; i++) {
    const code = generateRoomCode();
    assert.equal(code.length, 6);
    assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/);
  }
});

test('normalizeRoomCode strips punctuation and uppercases', () => {
  assert.equal(normalizeRoomCode(' ab-12_cd99 '), 'AB12CD');
  assert.equal(normalizeRoomCode(''), '');
});

test('sanitizeDisplayName trims, collapses spaces, and caps length', () => {
  assert.equal(sanitizeDisplayName('  Tony   Stark  '), 'Tony Stark');
  assert.equal(sanitizeDisplayName('   '), 'Racer');
  assert.equal(sanitizeDisplayName(null), 'Racer');
  assert.equal(sanitizeDisplayName('A'.repeat(50)).length, 32);
});

test('extractRivalState returns guest for host and host for guest', () => {
  const room = makeRoom();
  const rivalForHost = extractRivalState(room, 'host-1');
  assert.ok(rivalForHost);
  assert.equal(rivalForHost.name, 'Maya');
  assert.equal(rivalForHost.vehicleId, 'cyber_gt');
  assert.equal(rivalForHost.characterId, 'scarlet_witch');
  assert.equal(rivalForHost.distance, 158);
  assert.equal(rivalForHost.status, 'racing');

  const rivalForGuest = extractRivalState(room, 'guest-2');
  assert.ok(rivalForGuest);
  assert.equal(rivalForGuest.name, 'Alex');
  assert.equal(rivalForGuest.vehicleId, 'trail_buggy');
  assert.equal(rivalForGuest.characterId, 'iron_man');
  assert.equal(rivalForGuest.distance, 140);
});

test('extractRivalState returns null when guest slot is empty, signed out, or room expired', () => {
  const emptyRoom = makeRoom({ guestUid: '', guestStatus: 'empty' });
  assert.equal(extractRivalState(emptyRoom, 'host-1'), null);
  assert.equal(extractRivalState(emptyRoom, null), null);
  const expiredRoom = makeRoom({ status: 'expired' });
  assert.equal(extractRivalState(expiredRoom, 'guest-2'), null);
  assert.equal(isRoomExpired(expiredRoom), true);
  assert.equal(isRoomExpired(makeRoom({ expiresAtMs: Date.now() - 1000 })), true);
  assert.equal(isRoomExpired(makeRoom({ expiresAtMs: Date.now() + 60_000 })), false);
});

test('detectRoomPresenceEvent reports guest leaving, guest joining, and host closing room', () => {
  const withGuest = makeRoom();
  const emptyLobby = makeRoom({ guestUid: '', guestName: '', guestStatus: 'empty', status: 'lobby' });

  const leftEvt = detectRoomPresenceEvent(withGuest, emptyLobby, 'host-1');
  assert.ok(leftEvt);
  assert.equal(leftEvt.kind, 'guest_left');
  assert.match(leftEvt.message, /Maya/);
  assert.match(leftEvt.message, /offline/i);

  const joinEvt = detectRoomPresenceEvent(emptyLobby, withGuest, 'host-1');
  assert.ok(joinEvt);
  assert.equal(joinEvt.kind, 'guest_joined');
  assert.match(joinEvt.message, /Maya/);

  const hostClosed = detectRoomPresenceEvent(withGuest, null, 'guest-2');
  assert.ok(hostClosed);
  assert.equal(hostClosed.kind, 'host_closed');
  assert.match(hostClosed.message, /deleted/i);

  assert.equal(detectRoomPresenceEvent(withGuest, null, 'host-1'), null);
  assert.equal(detectRoomPresenceEvent(withGuest, withGuest, 'host-1'), null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createVoiceSessionId,
  deriveVoiceLabel,
  formatVoiceError,
  isRemoteSignal,
  MAX_SIGNAL_PAYLOAD_LEN,
  parseSignalPayload,
  serializeSignalPayload,
} from './voiceSignals';

test('createVoiceSessionId creates compact unique ids under 64 chars', () => {
  const a = createVoiceSessionId();
  const b = createVoiceSessionId();
  assert.ok(a.length >= 6 && a.length <= 64);
  assert.notEqual(a, b);
});

test('serializeSignalPayload enforces max byte limit', () => {
  const s = serializeSignalPayload({ type: 'offer', sdp: 'v=0' });
  assert.equal(s, '{"type":"offer","sdp":"v=0"}');
  assert.throws(() => serializeSignalPayload('x'.repeat(MAX_SIGNAL_PAYLOAD_LEN + 1)));
});

test('parseSignalPayload handles valid and malformed JSON safely', () => {
  assert.deepEqual(parseSignalPayload<{ muted: boolean }>('{"muted":false}'), { muted: false });
  assert.equal(parseSignalPayload('not-json'), null);
  assert.equal(parseSignalPayload(''), null);
});

test('isRemoteSignal ignores self and same-role messages', () => {
  assert.equal(isRemoteSignal({ senderUid: 'u1', role: 'host' }, 'u1', 'host'), false);
  assert.equal(isRemoteSignal({ senderUid: 'u2', role: 'host' }, 'u1', 'host'), false);
  assert.equal(isRemoteSignal({ senderUid: 'u2', role: 'guest' }, 'u1', 'host'), true);
  assert.equal(isRemoteSignal({ senderUid: 'u2', role: 'guest' }, null, 'host'), false);
});

test('formatVoiceError returns clear user-friendly messages', () => {
  assert.match(formatVoiceError(new Error('Permission denied')), /allow mic/i);
  assert.match(formatVoiceError(new Error('NotFoundError: Requested device not found')), /no microphone/i);
  assert.match(formatVoiceError(new Error('NotReadableError')), /busy/i);
});

test('deriveVoiceLabel reflects mic and connection states concisely', () => {
  assert.equal(deriveVoiceLabel(false, 'idle', false), 'Mic Off');
  assert.equal(deriveVoiceLabel(true, 'idle', false), 'Mic Ready');
  assert.equal(deriveVoiceLabel(true, 'connecting', true), 'Linking...');
  assert.equal(deriveVoiceLabel(true, 'connected', true), 'Mic Live');
  assert.equal(deriveVoiceLabel(false, 'connected', true), 'Muted');
  assert.equal(deriveVoiceLabel(true, 'error', true), 'Mic Err');
});

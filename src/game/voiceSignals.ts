export type SignalType = 'offer' | 'answer' | 'ice' | 'hangup' | 'mic';
export type VoiceRole = 'host' | 'guest';
export type VoiceConnectionState = 'idle' | 'connecting' | 'connected' | 'error';

export interface RoomSignalDoc {
  senderUid: string;
  role: VoiceRole;
  type: SignalType;
  payload: string;
  sessionId: string;
}

export const MAX_SIGNAL_PAYLOAD_LEN = 8192;

export function createVoiceSessionId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `v_${Date.now().toString(36)}_${rand}`.slice(0, 64);
}

export function serializeSignalPayload(data: unknown): string {
  const raw = typeof data === 'string' ? data : JSON.stringify(data);
  if (raw.length > MAX_SIGNAL_PAYLOAD_LEN) {
    throw new Error('Voice signal payload exceeded size limit.');
  }
  return raw;
}

export function parseSignalPayload<T>(raw: string): T | null {
  try {
    if (!raw || raw.length > MAX_SIGNAL_PAYLOAD_LEN) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function isRemoteSignal(
  signal: Pick<RoomSignalDoc, 'senderUid' | 'role'>,
  myUid: string | null,
  myRole: VoiceRole | null
): boolean {
  if (!myUid || !myRole) return false;
  if (signal.senderUid === myUid) return false;
  return signal.role !== myRole;
}

export function formatVoiceError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const lower = msg.toLowerCase();
  if (lower.includes('notallowed') || lower.includes('permission denied') || lower.includes('denied')) {
    return 'Microphone blocked. Allow mic permission in browser settings.';
  }
  if (lower.includes('notfound') || lower.includes('requested device not found')) {
    return 'No microphone detected on this device.';
  }
  if (lower.includes('notreadable') || lower.includes('could not start')) {
    return 'Microphone is busy in another app.';
  }
  if (lower.includes('unsupported') || lower.includes('getusermedia')) {
    return 'Open mic is not supported in this browser.';
  }
  return 'Could not start voice chat. Please retry.';
}

export function deriveVoiceLabel(
  micOn: boolean,
  status: VoiceConnectionState,
  rivalPresent: boolean
): string {
  if (status === 'error') return 'Mic Err';
  if (!rivalPresent) return micOn ? 'Mic Ready' : 'Mic Off';
  if (status === 'connecting') return micOn ? 'Linking...' : 'Mic Off';
  if (status === 'connected') return micOn ? 'Mic Live' : 'Muted';
  return micOn ? 'Mic On' : 'Mic Off';
}

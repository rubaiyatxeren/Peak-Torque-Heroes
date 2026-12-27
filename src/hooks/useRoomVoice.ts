import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import { normalizeRoomCode } from '../game/multiplayer';
import {
  createVoiceSessionId,
  formatVoiceError,
  isRemoteSignal,
  parseSignalPayload,
  serializeSignalPayload,
  type RoomSignalDoc,
  type SignalType,
  type VoiceConnectionState,
  type VoiceRole,
} from '../game/voiceSignals';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function makeSignalId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `s_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

interface UseRoomVoiceOptions {
  roomCode: string | null;
  role: VoiceRole | null;
  myUid: string | null;
  rivalPresent: boolean;
}

export interface RoomVoiceState {
  micOn: boolean;
  rivalMicOn: boolean;
  voiceStatus: VoiceConnectionState;
  voiceError: string | null;
  voiceBusy: boolean;
  remoteAudioRef: React.RefObject<HTMLAudioElement | null>;
  toggleMic: () => void;
  stopVoice: () => void;
  clearVoiceError: () => void;
}

export function useRoomVoice({
  roomCode,
  role,
  myUid,
  rivalPresent,
}: UseRoomVoiceOptions): RoomVoiceState {
  const [micOn, setMicOn] = useState(false);
  const [rivalMicOn, setRivalMicOn] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<VoiceConnectionState>('idle');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceBusy, setVoiceBusy] = useState(false);

  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const sessionIdRef = useRef<string>(createVoiceSessionId());
  const seenIdsRef = useRef<Set<string>>(new Set());
  const joinedAtRef = useRef<number>(Date.now());
  const micOnRef = useRef<boolean>(false);
  const rivalMicOnRef = useRef<boolean>(false);
  const roomCodeRef = useRef<string | null>(roomCode);
  const roleRef = useRef<VoiceRole | null>(role);
  const myUidRef = useRef<string | null>(myUid);
  const rivalPresentRef = useRef<boolean>(rivalPresent);

  micOnRef.current = micOn;
  rivalMicOnRef.current = rivalMicOn;
  roomCodeRef.current = roomCode;
  roleRef.current = role;
  myUidRef.current = myUid;
  rivalPresentRef.current = rivalPresent;

  const sendSignal = useCallback(
    async (type: SignalType, payloadObj: unknown, sessionId = sessionIdRef.current) => {
      const code = roomCodeRef.current;
      const r = roleRef.current;
      const uid = myUidRef.current;
      if (!code || !r || !uid) return;
      const normalized = normalizeRoomCode(code);
      if (normalized.length !== 6) return;
      const payload = serializeSignalPayload(payloadObj);
      const signalId = makeSignalId();
      const body: RoomSignalDoc = {
        senderUid: uid,
        role: r,
        type,
        payload,
        sessionId,
      };
      try {
        await setDoc(doc(db, 'raceRooms', normalized, 'signals', signalId), {
          ...body,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Non-fatal signal drop; next toggle/renegotiation recovers cleanly
      }
    },
    []
  );

  const closePeerConnection = useCallback(() => {
    pendingIceRef.current = [];
    const pc = pcRef.current;
    pcRef.current = null;
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      try {
        pc.close();
      } catch {
        // Ignore already closed PC
      }
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }
  }, []);

  const stopVoice = useCallback(() => {
    const hadSession = Boolean(pcRef.current || localStreamRef.current || micOnRef.current);
    if (hadSession && roomCodeRef.current && roleRef.current && myUidRef.current) {
      void sendSignal('hangup', { reason: 'left' });
    }
    closePeerConnection();
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      }
      localStreamRef.current = null;
    }
    setMicOn(false);
    setRivalMicOn(false);
    setVoiceStatus('idle');
    setVoiceError(null);
    setVoiceBusy(false);
  }, [closePeerConnection, sendSignal]);

  const flushPendingIce = useCallback(async (pc: RTCPeerConnection) => {
    const queued = pendingIceRef.current.splice(0, pendingIceRef.current.length);
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale ICE candidates from previous session
      }
    }
  }, []);

  const createPeerConnection = useCallback(
    (sessionId: string): RTCPeerConnection => {
      closePeerConnection();
      sessionIdRef.current = sessionId;
      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;

      pc.onicecandidate = (ev) => {
        if (ev.candidate && pcRef.current === pc) {
          void sendSignal('ice', ev.candidate.toJSON(), sessionId);
        }
      };

      pc.ontrack = (ev) => {
        const audioEl = remoteAudioRef.current;
        if (!audioEl) return;
        const stream = ev.streams[0] ?? new MediaStream([ev.track]);
        audioEl.srcObject = stream;
        audioEl.play().catch(() => {
          // Autoplay may wait for next tap gesture on some mobile browsers
        });
      };

      pc.onconnectionstatechange = () => {
        if (pcRef.current !== pc) return;
        const st = pc.connectionState;
        if (st === 'connected') {
          setVoiceStatus('connected');
          setVoiceError(null);
        } else if (st === 'connecting' || st === 'new') {
          setVoiceStatus('connecting');
        } else if (st === 'failed') {
          setVoiceStatus('error');
          setVoiceError('Voice connection dropped. Toggle mic to reconnect.');
        } else if (st === 'disconnected' || st === 'closed') {
          setVoiceStatus((curr) => (curr === 'connected' ? 'connecting' : 'idle'));
        }
      };

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      return pc;
    },
    [closePeerConnection, sendSignal]
  );

  const hostStartOffer = useCallback(async () => {
    if (roleRef.current !== 'host' || !rivalPresentRef.current) return;
    const sessionId = createVoiceSessionId();
    const pc = createPeerConnection(sessionId);
    setVoiceStatus('connecting');
    try {
      // Ensure audio m-line exists even if host is currently muted/receiving only
      if (pc.getSenders().length === 0) {
        pc.addTransceiver('audio', { direction: 'recvonly' });
      }
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      if (pcRef.current !== pc) return;
      await pc.setLocalDescription(offer);
      await sendSignal('offer', { type: offer.type, sdp: offer.sdp }, sessionId);
    } catch (err) {
      setVoiceStatus('error');
      setVoiceError(formatVoiceError(err));
    }
  }, [createPeerConnection, sendSignal]);

  const ensureLocalMic = useCallback(async (): Promise<MediaStream> => {
    if (localStreamRef.current) {
      const liveTrack = localStreamRef.current.getAudioTracks().find((t) => t.readyState === 'live');
      if (liveTrack) return localStreamRef.current;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('unsupported getUserMedia');
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: false,
    });
    localStreamRef.current = stream;
    return stream;
  }, []);

  const toggleMic = useCallback(() => {
    if (!roomCodeRef.current || !roleRef.current || !myUidRef.current) {
      setVoiceError('Join or create a room first to use open mic.');
      return;
    }
    if (voiceBusy) return;

    // Fast zero-latency mute when already open
    if (micOnRef.current) {
      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getAudioTracks()) {
          track.enabled = false;
        }
      }
      setMicOn(false);
      setVoiceError(null);
      void sendSignal('mic', { on: false });
      return;
    }

    setVoiceBusy(true);
    setVoiceError(null);
    void ensureLocalMic()
      .then(async (stream) => {
        for (const track of stream.getAudioTracks()) {
          track.enabled = true;
        }
        setMicOn(true);

        // Attempt to attach track cleanly if PC already exists, or renegotiate cleanly via host
        if (!rivalPresentRef.current) {
          setVoiceStatus('idle');
          void sendSignal('mic', { on: true, renegotiate: true });
          return;
        }

        const existingPc = pcRef.current;
        const hasAudioSender = existingPc?.getSenders().some((s) => s.track?.kind === 'audio');
        if (existingPc && existingPc.connectionState === 'connected' && hasAudioSender) {
          setVoiceStatus('connected');
          void sendSignal('mic', { on: true, renegotiate: false });
          return;
        }

        if (roleRef.current === 'host') {
          void sendSignal('mic', { on: true, renegotiate: false });
          await hostStartOffer();
        } else {
          setVoiceStatus('connecting');
          void sendSignal('mic', { on: true, renegotiate: true });
        }
      })
      .catch((err) => {
        setMicOn(false);
        setVoiceStatus('error');
        setVoiceError(formatVoiceError(err));
      })
      .finally(() => {
        setVoiceBusy(false);
      });
  }, [ensureLocalMic, hostStartOffer, sendSignal, voiceBusy]);

  // Subscribe to Firestore WebRTC signals while in an active room
  useEffect(() => {
    if (!roomCode || !role || !myUid) {
      stopVoice();
      return;
    }
    const normalized = normalizeRoomCode(roomCode);
    if (normalized.length !== 6) return;

    seenIdsRef.current = new Set();
    joinedAtRef.current = Date.now() - 4000;

    const q = query(
      collection(db, 'raceRooms', normalized, 'signals'),
      orderBy('createdAt', 'desc'),
      limit(60)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        // Process newly added docs oldest-first so SDP arrives before ICE
        const added = snap
          .docChanges()
          .filter((ch) => ch.type === 'added')
          .map((ch) => ch.doc)
          .reverse();

        for (const d of added) {
          if (seenIdsRef.current.has(d.id)) continue;
          seenIdsRef.current.add(d.id);

          const data = d.data() as RoomSignalDoc & { createdAt?: { toMillis?: () => number } };
          if (!isRemoteSignal(data, myUidRef.current, roleRef.current)) continue;
          const createdMs = data.createdAt?.toMillis?.() ?? Date.now();
          if (createdMs < joinedAtRef.current) continue;

          if (data.type === 'mic') {
            const parsed = parseSignalPayload<{ on?: boolean; renegotiate?: boolean }>(data.payload);
            if (!parsed) continue;
            setRivalMicOn(Boolean(parsed.on));
            if (parsed.renegotiate && roleRef.current === 'host' && rivalPresentRef.current) {
              void hostStartOffer();
            }
            continue;
          }

          if (data.type === 'hangup') {
            setRivalMicOn(false);
            closePeerConnection();
            setVoiceStatus('idle');
            continue;
          }

          if (data.type === 'offer' && roleRef.current === 'guest') {
            const desc = parseSignalPayload<RTCSessionDescriptionInit>(data.payload);
            if (!desc?.sdp) continue;
            const pc = createPeerConnection(data.sessionId);
            setVoiceStatus('connecting');
            void pc
              .setRemoteDescription(new RTCSessionDescription(desc))
              .then(async () => {
                if (pcRef.current !== pc) return;
                await flushPendingIce(pc);
                const answer = await pc.createAnswer();
                if (pcRef.current !== pc) return;
                await pc.setLocalDescription(answer);
                await sendSignal('answer', { type: answer.type, sdp: answer.sdp }, data.sessionId);
              })
              .catch(() => {
                setVoiceStatus('error');
                setVoiceError('Could not answer friend voice connection.');
              });
            continue;
          }

          if (data.type === 'answer' && roleRef.current === 'host') {
            const desc = parseSignalPayload<RTCSessionDescriptionInit>(data.payload);
            const pc = pcRef.current;
            if (!desc?.sdp || !pc || data.sessionId !== sessionIdRef.current) continue;
            void pc
              .setRemoteDescription(new RTCSessionDescription(desc))
              .then(() => flushPendingIce(pc))
              .catch(() => {
                // Ignore stale answer
              });
            continue;
          }

          if (data.type === 'ice') {
            const candidate = parseSignalPayload<RTCIceCandidateInit>(data.payload);
            if (!candidate?.candidate) continue;
            if (data.sessionId !== sessionIdRef.current) continue;
            const pc = pcRef.current;
            if (pc && pc.remoteDescription) {
              void pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
            } else {
              pendingIceRef.current.push(candidate);
            }
          }
        }
      },
      () => {
        // Ignore transient listener disconnects while leaving room
      }
    );

    return () => {
      unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomCode, role, myUid]);

  // Host automatically sends offer once friend joins if host already turned mic on
  useEffect(() => {
    if (rivalPresent && role === 'host' && micOnRef.current && !pcRef.current) {
      void hostStartOffer();
    }
    if (!rivalPresent && pcRef.current) {
      closePeerConnection();
      setRivalMicOn(false);
      setVoiceStatus('idle');
    }
  }, [closePeerConnection, hostStartOffer, rivalPresent, role]);

  // Ensure tracks and peer connections close cleanly on unmount
  useEffect(() => {
    return () => {
      closePeerConnection();
      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          try {
            track.stop();
          } catch {
            // Ignore cleanup error
          }
        }
        localStreamRef.current = null;
      }
    };
  }, [closePeerConnection]);

  return {
    micOn,
    rivalMicOn,
    voiceStatus,
    voiceError,
    voiceBusy,
    remoteAudioRef,
    toggleMic,
    stopVoice,
    clearVoiceError: () => setVoiceError(null),
  };
}

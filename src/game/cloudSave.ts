import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { normalizeSave } from './progression';
import type { SaveData } from './types';

export interface CloudUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  emailVerified: boolean;
}

export function toCloudUser(user: User | null): CloudUser | null {
  if (!user) return null;
  return {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
    emailVerified: user.emailVerified,
  };
}

export function subscribeAuth(cb: (user: CloudUser | null) => void): () => void {
  return onAuthStateChanged(auth, (fbUser) => {
    cb(toCloudUser(fbUser));
  });
}

export async function signInWithGoogle(): Promise<CloudUser> {
  const result = await signInWithPopup(auth, googleProvider);
  const cu = toCloudUser(result.user);
  if (!cu) throw new Error('Google sign-in did not return a user.');
  return cu;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function buildMutablePayload(save: SaveData) {
  return {
    version: Math.min(10, Math.max(1, Math.round(save.version || 4))),
    coins: Math.min(1_000_000_000, Math.max(0, Math.floor(save.coins || 0))),
    selectedVehicle: save.selectedVehicle,
    selectedMap: save.selectedMap,
    selectedPower: save.selectedPower,
    selectedCharacter: save.selectedCharacter,
    activePowerSlot: save.activePowerSlot,
    muted: Boolean(save.muted),
    settings: { ...save.settings },
    unlockedMaps: { ...save.unlockedMaps },
    unlockedCharacters: { ...save.unlockedCharacters },
    vehicles: structuredClone(save.vehicles),
    bestByMap: { ...save.bestByMap },
    stats: { ...save.stats },
    claimedChallenges: { ...save.claimedChallenges },
    bestSingleRun: { ...save.bestSingleRun },
  };
}

export async function loadCloudSave(
  uid: string
): Promise<{ save: SaveData | null; exists: boolean }> {
  const path = `playerSaves/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'playerSaves', uid));
    if (!snap.exists()) {
      return { save: null, exists: false };
    }
    const raw = snap.data() as Partial<SaveData>;
    return { save: normalizeSave(raw), exists: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudSave(
  uid: string,
  save: SaveData,
  docExists: boolean
): Promise<boolean> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return false;
  const path = `playerSaves/${uid}`;
  const ref = doc(db, 'playerSaves', uid);
  const mutable = buildMutablePayload(save);
  try {
    if (docExists) {
      await updateDoc(ref, {
        ...mutable,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...mutable,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, docExists ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export interface DebouncedCloudSaver {
  schedule: (save: SaveData) => void;
  flush: () => Promise<void>;
  cancel: () => void;
  setDocExists: (exists: boolean) => void;
}

export function createDebouncedCloudSaver(
  uid: string,
  initialExists: boolean,
  delayMs = 1500,
  onStatus?: (status: 'saving' | 'synced' | 'error') => void
): DebouncedCloudSaver {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pendingSave: SaveData | null = null;
  let docExists = initialExists;
  let inflight = false;

  const flush = async () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (!pendingSave || inflight) return;
    const toWrite = pendingSave;
    pendingSave = null;
    inflight = true;
    onStatus?.('saving');
    try {
      const ok = await saveCloudSave(uid, toWrite, docExists);
      if (ok) {
        docExists = true;
        onStatus?.('synced');
      }
    } catch {
      onStatus?.('error');
    } finally {
      inflight = false;
      if (pendingSave) {
        timer = setTimeout(() => {
          void flush();
        }, delayMs);
      }
    }
  };

  return {
    schedule(save: SaveData) {
      pendingSave = save;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void flush();
      }, delayMs);
    },
    flush,
    cancel() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      pendingSave = null;
    },
    setDocExists(exists: boolean) {
      docExists = exists;
    },
  };
}

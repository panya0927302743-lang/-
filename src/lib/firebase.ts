import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { Board, BoardCard, BrandKit, StudioProject } from '../types/studio';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return signOut(auth);
}

function stripUndefined<T>(obj: T): T {
  if (Array.isArray(obj)) {
    return obj.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (obj && typeof obj === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return obj;
}

export async function ensureUserProfile(user: User) {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: (user.displayName || 'NOVA Creator').slice(0, 120),
        email: (user.email || '').slice(0, 200),
        photoURL: (user.photoURL || '').slice(0, 500),
        language: 'th',
        defaultFps: 30,
        defaultAspectRatio: '16:9',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Studio Projects ---
export async function listUserProjects(uid: string): Promise<StudioProject[]> {
  const path = 'projects';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StudioProject);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveStudioProject(project: StudioProject, uid: string): Promise<void> {
  const safeId = project.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const path = `projects/${safeId}`;
  try {
    const ref = doc(db, 'projects', safeId);
    const existing = await getDoc(ref);
    const cleanScenes = stripUndefined(project.scenes.slice(0, 30));
    const cleanTracks = stripUndefined(project.tracks.slice(0, 20));

    if (!existing.exists()) {
      await setDoc(ref, {
        id: safeId,
        ownerId: uid,
        title: (project.title || 'Untitled Project').slice(0, 160),
        topic: (project.topic || '').slice(0, 300),
        category: (project.category || 'Documentary').slice(0, 64),
        aspectRatio: project.aspectRatio,
        fps: Math.min(60, Math.max(24, project.fps || 30)),
        version: Math.max(1, project.version || 1),
        brandKitId: (project.brandKitId || 'kit_nova_default').slice(0, 128),
        renderStatus: project.renderStatus || 'draft',
        lastRenderUrl: (project.lastRenderUrl || '').slice(0, 500),
        scenes: cleanScenes,
        tracks: cleanTracks,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: (project.title || 'Untitled Project').slice(0, 160),
        topic: (project.topic || '').slice(0, 300),
        category: (project.category || 'Documentary').slice(0, 64),
        aspectRatio: project.aspectRatio,
        fps: Math.min(60, Math.max(24, project.fps || 30)),
        version: Math.max(1, project.version || 1),
        brandKitId: (project.brandKitId || 'kit_nova_default').slice(0, 128),
        renderStatus: project.renderStatus || 'draft',
        lastRenderUrl: (project.lastRenderUrl || '').slice(0, 500),
        scenes: cleanScenes,
        tracks: cleanTracks,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteStudioProject(projectId: string): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'projects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Brand Kits ---
export async function listUserBrandKits(uid: string): Promise<BrandKit[]> {
  const path = 'brandKits';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as BrandKit);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveBrandKit(kit: BrandKit, uid: string): Promise<void> {
  const safeId = kit.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const path = `brandKits/${safeId}`;
  try {
    const ref = doc(db, 'brandKits', safeId);
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        id: safeId,
        ownerId: uid,
        name: kit.name.slice(0, 120),
        primaryColor: kit.primaryColor.slice(0, 32),
        accentColor: kit.accentColor.slice(0, 32),
        fontFamily: kit.fontFamily.slice(0, 80),
        subtitleStyle: kit.subtitleStyle,
        voicePreset: kit.voicePreset.slice(0, 64),
        introText: (kit.introText || '').slice(0, 160),
        outroText: (kit.outroText || '').slice(0, 160),
        logoText: (kit.logoText || 'NOVA').slice(0, 64),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: kit.name.slice(0, 120),
        primaryColor: kit.primaryColor.slice(0, 32),
        accentColor: kit.accentColor.slice(0, 32),
        fontFamily: kit.fontFamily.slice(0, 80),
        subtitleStyle: kit.subtitleStyle,
        voicePreset: kit.voicePreset.slice(0, 64),
        introText: (kit.introText || '').slice(0, 160),
        outroText: (kit.outroText || '').slice(0, 160),
        logoText: (kit.logoText || 'NOVA').slice(0, 64),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Collaborative Project Board ---
export async function getOrCreateBoard(boardId: string, uid: string, ownerName: string): Promise<Board> {
  const path = `boards/${boardId}`;
  try {
    const ref = doc(db, 'boards', boardId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as Board;
    }
    const newBoard: Board = {
      id: boardId,
      ownerId: uid,
      ownerName: ownerName.slice(0, 120),
      title: 'กระดานผลิตวิดีโอ NOVA Studio',
      isShared: true,
    };
    await setDoc(ref, {
      ...newBoard,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newBoard;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateBoardSharing(boardId: string, title: string, isShared: boolean): Promise<void> {
  const path = `boards/${boardId}`;
  try {
    await updateDoc(doc(db, 'boards', boardId), {
      title: title.slice(0, 160),
      isShared,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeBoardCards(
  boardId: string,
  onData: (cards: BoardCard[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `boards/${boardId}/cards`;
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const cards = snap.docs
        .map((d) => d.data() as BoardCard)
        .sort((a, b) => (a.order || 0) - (b.order || 0));
      onData(cards);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createBoardCard(boardId: string, card: BoardCard, uid: string): Promise<void> {
  const safeId = card.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const path = `boards/${boardId}/cards/${safeId}`;
  try {
    await setDoc(doc(db, `boards/${boardId}/cards`, safeId), {
      id: safeId,
      boardId,
      ownerId: uid,
      title: card.title.slice(0, 160),
      description: (card.description || '').slice(0, 600),
      column: card.column,
      priority: card.priority,
      aspectRatio: card.aspectRatio,
      assigneeName: (card.assigneeName || '').slice(0, 120),
      linkedProjectId: (card.linkedProjectId || '').slice(0, 128),
      order: card.order || 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function moveBoardCard(
  boardId: string,
  cardId: string,
  column: BoardCard['column'],
  order: number,
  assigneeName?: string
): Promise<void> {
  const path = `boards/${boardId}/cards/${cardId}`;
  try {
    const updates: Record<string, unknown> = {
      column,
      order,
      updatedAt: serverTimestamp(),
    };
    if (assigneeName !== undefined) {
      updates.assigneeName = assigneeName.slice(0, 120);
    }
    await updateDoc(doc(db, `boards/${boardId}/cards`, cardId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBoardCard(boardId: string, cardId: string): Promise<void> {
  const path = `boards/${boardId}/cards/${cardId}`;
  try {
    await deleteDoc(doc(db, `boards/${boardId}/cards`, cardId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

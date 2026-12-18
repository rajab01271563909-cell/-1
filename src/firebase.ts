import { initializeApp } from 'firebase/app';
import {
  deleteUser,
  getAuth,
  GoogleAuthProvider,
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
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { VALID_VOICE_IDS } from './constants/voices';
import type {
  AppSettings,
  AuthMethod,
  ChatMessage,
  Conversation,
  LeaderboardUserEntry,
  Project,
  SubscriptionTier,
  UserSessionProfile,
  VoiceName,
} from './types/chat';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
  path: string | null,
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

// testConnection removed to prevent false network warnings

export function deriveFirstName(
  displayName?: string | null,
  email?: string | null,
  phoneNumber?: string | null,
): string {
  const cleanedName = (displayName || '').trim();
  if (cleanedName) {
    return cleanedName.split(/\s+/)[0].slice(0, 40);
  }
  if (email) {
    const local = email.split('@')[0] || '';
    const alpha = local.replace(/[0-9._-]+/g, ' ').trim().split(/\s+/)[0];
    if (alpha) {
      if (alpha.toLowerCase() === 'rajab' || alpha.toLowerCase() === 'ragab') {
        return 'رجب';
      }
      return alpha.slice(0, 40);
    }
  }
  if (phoneNumber) {
    return 'صديقي';
  }
  return '';
}

export function userToSessionProfile(
  user: User,
  overrideMethod?: AuthMethod,
): UserSessionProfile {
  const providerId = user.providerData[0]?.providerId || '';
  const inferredMethod: AuthMethod =
    overrideMethod ||
    (providerId === 'google.com'
      ? 'google'
      : providerId === 'phone'
        ? 'phone'
        : 'email');

  const displayName =
    user.displayName?.trim() ||
    deriveFirstName(null, user.email, user.phoneNumber) ||
    'مستخدم YOU & ME';

  return {
    uid: user.uid,
    displayName,
    firstName: deriveFirstName(user.displayName, user.email, user.phoneNumber),
    email: user.email || undefined,
    phoneNumber: user.phoneNumber || undefined,
    authMethod: inferredMethod,
  };
}

const GUEST_UID_STORAGE_KEY = 'you_and_me_guest_uid_v1';

export function isGuestUid(uid?: string | null): uid is string {
  return Boolean(uid && /^guest_[a-zA-Z0-9_-]{8,80}$/.test(uid));
}

export function getOrCreateGuestUid(): string {
  try {
    const existing = (localStorage.getItem(GUEST_UID_STORAGE_KEY) || '').trim();
    if (isGuestUid(existing)) return existing;
  } catch {
    // Ignore storage read errors
  }

  let randomPart = '';
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    randomPart = crypto.randomUUID().replace(/-/g, '').slice(0, 20);
  } else {
    randomPart = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  }
  const created = `guest_${randomPart}`;
  try {
    localStorage.setItem(GUEST_UID_STORAGE_KEY, created);
  } catch {
    // Ignore storage write errors
  }
  return created;
}

export function setStoredGuestUid(uid?: string | null): boolean {
  if (!isGuestUid(uid)) return false;
  try {
    localStorage.setItem(GUEST_UID_STORAGE_KEY, uid);
    return true;
  } catch {
    return false;
  }
}

export function sanitizeLeaderboardDisplayName(
  displayName?: string | null,
): string {
  let raw = (displayName || '').trim();
  if (raw.includes('@')) {
    raw = raw.split('@')[0].trim();
  }
  const safe = raw.replace(/\s+/g, ' ').slice(0, 100);
  return safe || 'مستخدم YOU & ME';
}

export async function syncLeaderboardParticipant(
  profile: UserSessionProfile,
): Promise<void> {
  const uid =
    auth.currentUser && profile.authMethod !== 'guest'
      ? auth.currentUser.uid
      : isGuestUid(profile.uid)
        ? profile.uid
        : '';
  if (!uid) return;

  const leaderboardDocRef = doc(db, 'leaderboard', uid);
  const fallbackName = profile.authMethod === 'guest' ? 'ضيف' : 'مستخدم YOU & ME';
  const lbName = sanitizeLeaderboardDisplayName(profile.displayName || fallbackName);

  try {
    const existingLb = await getDocFromServer(leaderboardDocRef).catch(() =>
      getDoc(leaderboardDocRef).catch(() => null),
    );
    if (existingLb?.exists()) {
      const currentName =
        typeof existingLb.data()?.displayName === 'string'
          ? existingLb.data().displayName
          : '';
      if (currentName !== lbName) {
        await updateDoc(leaderboardDocRef, {
          displayName: lbName,
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      await setDoc(leaderboardDocRef, {
        uid,
        displayName: lbName,
        inviteCount: 0,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    console.warn('Leaderboard participant sync skipped:', error);
  }
}

export async function syncUserProfileToFirestore(
  profile: UserSessionProfile,
): Promise<void> {
  if (!auth.currentUser || profile.authMethod === 'guest') return;
  const uid = auth.currentUser.uid;
  const userDocRef = doc(db, 'users', uid);
  const privateDocRef = doc(db, 'users', uid, 'private', 'info');
  const leaderboardDocRef = doc(db, 'leaderboard', uid);

  let resolvedSafeDisplayName = (profile.displayName || 'مستخدم YOU & ME')
    .trim()
    .slice(0, 100);

  try {
    const existing = await getDocFromServer(userDocRef).catch(() => null);
    const incomingName = (profile.displayName || '').trim();
    const isGenericIncoming =
      !incomingName ||
      incomingName === 'مستخدم YOU & ME' ||
      incomingName === 'مستخدم';
    const existingName =
      existing?.exists() && typeof existing.data()?.displayName === 'string'
        ? existing.data().displayName.trim()
        : '';
    const safeDisplayName = (
      isGenericIncoming && existingName
        ? existingName
        : incomingName || existingName || 'مستخدم'
    ).slice(0, 100);
    resolvedSafeDisplayName = safeDisplayName;
    if (existing?.exists()) {
      await updateDoc(userDocRef, {
        displayName: safeDisplayName,
        authMethod: profile.authMethod,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(userDocRef, {
        uid,
        displayName: safeDisplayName,
        authMethod: profile.authMethod,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    console.warn('Profile sync skipped:', error);
  }

  try {
    const lbName = sanitizeLeaderboardDisplayName(resolvedSafeDisplayName);
    const existingLb = await getDocFromServer(leaderboardDocRef).catch(() =>
      getDoc(leaderboardDocRef).catch(() => null),
    );
    if (existingLb?.exists()) {
      const currentName =
        typeof existingLb.data()?.displayName === 'string'
          ? existingLb.data().displayName
          : '';
      if (currentName !== lbName) {
        await updateDoc(leaderboardDocRef, {
          displayName: lbName,
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      await setDoc(leaderboardDocRef, {
        uid,
        displayName: lbName,
        inviteCount: 0,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    console.warn('Leaderboard sync skipped:', error);
  }

  try {
    const privatePayload: Record<string, unknown> = {
      uid,
      updatedAt: serverTimestamp(),
    };
    if (profile.email) {
      privatePayload.email = profile.email.slice(0, 200);
    }
    if (profile.phoneNumber) {
      privatePayload.phoneNumber = profile.phoneNumber.slice(0, 40);
    }
    await setDoc(privateDocRef, privatePayload, { merge: true });
  } catch (error) {
    console.warn('Private info sync skipped:', error);
  }
}

export type ReferralClaimStatus =
  | 'credited'
  | 'already_claimed'
  | 'self'
  | 'not_ready'
  | 'invalid';

export async function claimReferralInvite(
  inviterUid: string,
  participantUid?: string,
): Promise<ReferralClaimStatus> {
  const currentUser = auth.currentUser;
  const isSignedUser = Boolean(currentUser);
  const uid = currentUser
    ? currentUser.uid
    : isGuestUid(participantUid)
      ? participantUid
      : '';
  if (!uid) return 'not_ready';

  const cleanInviter = (inviterUid || '').trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanInviter)) {
    return 'invalid';
  }
  if (cleanInviter === uid) {
    return 'self';
  }

  try {
    // Confirm the invited user genuinely entered the app and registered their leaderboard doc
    const [myUserSnap, myLbSnap, myReferralSnap, inviterLbSnap] =
      await Promise.all([
        isSignedUser
          ? getDocFromServer(doc(db, 'users', uid)).catch(() =>
              getDoc(doc(db, 'users', uid)).catch(() => null),
            )
          : Promise.resolve(null),
        getDocFromServer(doc(db, 'leaderboard', uid)).catch(() =>
          getDoc(doc(db, 'leaderboard', uid)).catch(() => null),
        ),
        getDocFromServer(doc(db, 'referrals', uid)).catch(() =>
          getDoc(doc(db, 'referrals', uid)).catch(() => null),
        ),
        getDocFromServer(doc(db, 'leaderboard', cleanInviter)).catch(() =>
          getDoc(doc(db, 'leaderboard', cleanInviter)).catch(() => null),
        ),
      ]);

    if (myReferralSnap?.exists()) {
      return 'already_claimed';
    }
    if ((isSignedUser && !myUserSnap?.exists()) || !myLbSnap?.exists()) {
      return 'not_ready';
    }
    if (!inviterLbSnap?.exists()) {
      return 'invalid';
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'referrals', uid), {
      referredUid: uid,
      inviterUid: cleanInviter,
      verifiedEntry: true,
      createdAt: serverTimestamp(),
    });
    if (isSignedUser) {
      batch.update(doc(db, 'leaderboard', cleanInviter), {
        inviteCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(doc(db, 'leaderboard', cleanInviter), {
        inviteCount: increment(1),
        lastReferredUid: uid,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return 'credited';
  } catch (error) {
    console.warn('Referral claim skipped:', error);
    return 'not_ready';
  }
}

export async function fetchFirstUsersLeaderboard(): Promise<
  LeaderboardUserEntry[]
> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('joinedAt', '>=', Timestamp.fromMillis(Date.UTC(2020, 0, 1))),
      orderBy('joinedAt', 'asc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          uid: typeof data.uid === 'string' ? data.uid : d.id,
          displayName: sanitizeLeaderboardDisplayName(
            typeof data.displayName === 'string' ? data.displayName : '',
          ),
          photoUrl:
            typeof data.photoUrl === 'string' && data.photoUrl
              ? data.photoUrl.slice(0, 30000)
              : undefined,
          inviteCount:
            typeof data.inviteCount === 'number' && data.inviteCount >= 0
              ? Math.floor(data.inviteCount)
              : 0,
          joinedAt: data.joinedAt?.toMillis?.() ?? Date.now(),
        };
      })
      .slice(0, 100);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchTopInvitersLeaderboard(): Promise<
  LeaderboardUserEntry[]
> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('inviteCount', '>', 0),
      orderBy('inviteCount', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          uid: typeof data.uid === 'string' ? data.uid : d.id,
          displayName: sanitizeLeaderboardDisplayName(
            typeof data.displayName === 'string' ? data.displayName : '',
          ),
          photoUrl:
            typeof data.photoUrl === 'string' && data.photoUrl
              ? data.photoUrl.slice(0, 30000)
              : undefined,
          inviteCount:
            typeof data.inviteCount === 'number' && data.inviteCount >= 0
              ? Math.floor(data.inviteCount)
              : 0,
          joinedAt: data.joinedAt?.toMillis?.() ?? Date.now(),
        };
      })
      .filter((entry) => entry.inviteCount > 0)
      .sort((a, b) => b.inviteCount - a.inviteCount || a.joinedAt - b.joinedAt)
      .slice(0, 100);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function canActAsParticipant(uid: string): boolean {
  if (auth.currentUser) {
    return auth.currentUser.uid === uid;
  }
  return isGuestUid(uid);
}

function isValidUidString(uid?: string | null): uid is string {
  return Boolean(uid && /^[a-zA-Z0-9_-]{4,128}$/.test(uid));
}

export async function fetchMyLeaderboardEntry(
  uid: string,
): Promise<LeaderboardUserEntry | null> {
  if (!isValidUidString(uid)) return null;
  const path = `leaderboard/${uid}`;
  try {
    const snap = await getDocFromServer(doc(db, 'leaderboard', uid)).catch(() =>
      getDoc(doc(db, 'leaderboard', uid)),
    );
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: typeof data.uid === 'string' ? data.uid : snap.id,
      displayName: sanitizeLeaderboardDisplayName(
        typeof data.displayName === 'string' ? data.displayName : '',
      ),
      photoUrl:
        typeof data.photoUrl === 'string' && data.photoUrl
          ? data.photoUrl.slice(0, 30000)
          : undefined,
      inviteCount:
        typeof data.inviteCount === 'number' && data.inviteCount >= 0
          ? Math.floor(data.inviteCount)
          : 0,
      joinedAt: data.joinedAt?.toMillis?.() ?? Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function checkUserTop100Status(uid: string): Promise<{
  isTop100: boolean;
  firstUsersRank: number | null;
  topInvitersRank: number | null;
}> {
  if (!isValidUidString(uid)) {
    return { isTop100: false, firstUsersRank: null, topInvitersRank: null };
  }
  try {
    const [firstUsers, topInviters] = await Promise.all([
      fetchFirstUsersLeaderboard(),
      fetchTopInvitersLeaderboard(),
    ]);
    const firstIdx = firstUsers.slice(0, 100).findIndex((e) => e.uid === uid);
    const invIdx = topInviters.slice(0, 100).findIndex((e) => e.uid === uid);
    const firstUsersRank = firstIdx >= 0 ? firstIdx + 1 : null;
    const topInvitersRank = invIdx >= 0 ? invIdx + 1 : null;
    return {
      isTop100: firstUsersRank !== null || topInvitersRank !== null,
      firstUsersRank,
      topInvitersRank,
    };
  } catch {
    return { isTop100: false, firstUsersRank: null, topInvitersRank: null };
  }
}

export interface CircularCropSelection {
  centerX: number;
  centerY: number;
  radiusRatio: number;
}

export function compressCircularProfileImage(
  file: File,
  crop?: CircularCropSelection,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const minSide = Math.max(1, Math.min(img.width, img.height));
        let sx: number;
        let sy: number;
        let sSize: number;

        if (crop) {
          const radiusPx = Math.max(
            12,
            Math.min(minSide / 2, crop.radiusRatio * minSide),
          );
          const rawCx = crop.centerX * img.width;
          const rawCy = crop.centerY * img.height;
          const cx = Math.max(radiusPx, Math.min(img.width - radiusPx, rawCx));
          const cy = Math.max(radiusPx, Math.min(img.height - radiusPx, rawCy));
          sSize = Math.max(24, Math.round(radiusPx * 2));
          sx = Math.max(0, Math.min(img.width - sSize, Math.round(cx - radiusPx)));
          sy = Math.max(0, Math.min(img.height - sSize, Math.round(cy - radiusPx)));
        } else {
          sSize = minSide;
          sx = Math.floor((img.width - minSide) / 2);
          sy = Math.floor((img.height - minSide) / 2);
        }

        const attempts: Array<{ size: number; quality: number }> = [
          { size: 120, quality: 0.78 },
          { size: 104, quality: 0.68 },
          { size: 88, quality: 0.56 },
          { size: 72, quality: 0.48 },
        ];
        for (const attempt of attempts) {
          const canvas = document.createElement('canvas');
          canvas.width = attempt.size;
          canvas.height = attempt.size;
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          ctx.drawImage(
            img,
            sx,
            sy,
            sSize,
            sSize,
            0,
            0,
            attempt.size,
            attempt.size,
          );
          const dataUrl = canvas.toDataURL('image/jpeg', attempt.quality);
          if (dataUrl.length <= 28000) {
            URL.revokeObjectURL(objectUrl);
            resolve(dataUrl);
            return;
          }
        }
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Image exceeds maximum compressed avatar size'));
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err instanceof Error ? err : new Error('Failed to process image'));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to load selected image'));
    };
    img.src = objectUrl;
  });
}

export async function updateTop100ProfilePhoto(
  uid: string,
  photoDataUrl: string | null,
): Promise<{
  ok: boolean;
  reason?: 'not_top_100' | 'too_large' | 'error';
  photoUrl?: string;
}> {
  if (!canActAsParticipant(uid)) {
    return { ok: false, reason: 'error' };
  }
  if (photoDataUrl !== null && photoDataUrl.length > 30000) {
    return { ok: false, reason: 'too_large' };
  }

  const eligibility = await checkUserTop100Status(uid);
  if (!eligibility.isTop100) {
    return { ok: false, reason: 'not_top_100' };
  }

  try {
    if (auth.currentUser && auth.currentUser.uid === uid) {
      await updateDoc(doc(db, 'users', uid), {
        photoUrl: photoDataUrl,
        updatedAt: serverTimestamp(),
      });
    }
    await updateDoc(doc(db, 'leaderboard', uid), {
      photoUrl: photoDataUrl,
      updatedAt: serverTimestamp(),
    });
    return { ok: true, photoUrl: photoDataUrl ?? undefined };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leaderboard/${uid}`);
  }
}

export async function loadUserAccountStateFromFirestore(uid: string): Promise<{
  displayName?: string;
  photoUrl?: string;
  settingsPatch: Partial<AppSettings>;
  activeConversationId?: string | null;
  activeProjectId?: string | null;
  longTermMemory?: string;
} | null> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return null;
  try {
    const snap = await getDocFromServer(doc(db, 'users', uid)).catch(() =>
      getDoc(doc(db, 'users', uid)),
    );
    if (!snap.exists()) return null;
    const data = snap.data();
    const settingsPatch: Partial<AppSettings> = {};
    if (
      data.theme === 'system' ||
      data.theme === 'light' ||
      data.theme === 'dark'
    ) {
      settingsPatch.theme = data.theme;
    }
    if (typeof data.appLanguage === 'string' && data.appLanguage.trim()) {
      settingsPatch.appLanguage = data.appLanguage.trim().slice(0, 20);
    }
    if (
      typeof data.voiceName === 'string' &&
      VALID_VOICE_IDS.has(data.voiceName)
    ) {
      settingsPatch.voiceName = data.voiceName as VoiceName;
    }
    if (
      data.tone === 'friendly' ||
      data.tone === 'concise' ||
      data.tone === 'detailed'
    ) {
      settingsPatch.tone = data.tone;
    }
    if (typeof data.autoSpeakReplies === 'boolean') {
      settingsPatch.autoSpeakReplies = data.autoSpeakReplies;
    }
    if (typeof data.notificationsEnabled === 'boolean') {
      settingsPatch.notificationsEnabled = data.notificationsEnabled;
    }
    if (typeof data.customInstruction === 'string') {
      settingsPatch.customInstruction = data.customInstruction.slice(0, 2000);
    }
    if (
      typeof data.volumeBoost === 'number' &&
      Number.isFinite(data.volumeBoost) &&
      data.volumeBoost >= 0.2 &&
      data.volumeBoost <= 2.5
    ) {
      settingsPatch.volumeBoost = Number(data.volumeBoost.toFixed(2));
    }
    if (
      data.subscriptionTier === 'free' ||
      data.subscriptionTier === 'plus' ||
      data.subscriptionTier === 'pro'
    ) {
      settingsPatch.subscriptionTier = data.subscriptionTier as SubscriptionTier;
    }
    const activeConversationId =
      typeof data.activeConversationId === 'string' && data.activeConversationId
        ? data.activeConversationId
        : null;
    const activeProjectId =
      typeof data.activeProjectId === 'string' && data.activeProjectId
        ? data.activeProjectId
        : null;
    const longTermMemory =
      typeof data.longTermMemory === 'string'
        ? data.longTermMemory.slice(0, 6000)
        : '';
    const displayName =
      typeof data.displayName === 'string' && data.displayName.trim()
        ? data.displayName.trim().slice(0, 100)
        : undefined;
    const photoUrl =
      typeof data.photoUrl === 'string' && data.photoUrl
        ? data.photoUrl.slice(0, 30000)
        : undefined;
    return {
      displayName,
      photoUrl,
      settingsPatch,
      activeConversationId,
      activeProjectId,
      longTermMemory,
    };
  } catch (error) {
    console.warn('Failed to load user account settings:', error);
    return null;
  }
}

export async function saveUserAccountSettingsToFirestore(
  uid: string,
  profile: UserSessionProfile,
  settings: AppSettings,
  activeConversationId: string | null,
  activeProjectId: string | null = null,
  longTermMemory: string = '',
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  if (profile.authMethod === 'guest') return;
  const userDocRef = doc(db, 'users', uid);
  const safeVolume = Math.max(
    0.2,
    Math.min(2.5, Number((settings.volumeBoost || 1).toFixed(2))),
  );
  const payload = {
    theme: settings.theme,
    appLanguage: (settings.appLanguage || 'ar').slice(0, 20),
    voiceName: (settings.voiceName || 'Adam').slice(0, 40),
    tone: settings.tone,
    autoSpeakReplies: Boolean(settings.autoSpeakReplies),
    notificationsEnabled: Boolean(settings.notificationsEnabled),
    customInstruction: (settings.customInstruction || '').slice(0, 2000),
    volumeBoost: safeVolume,
    subscriptionTier: settings.subscriptionTier || 'free',
    activeConversationId: activeConversationId
      ? activeConversationId.slice(0, 128)
      : null,
    activeProjectId: activeProjectId ? activeProjectId.slice(0, 128) : null,
    longTermMemory: (longTermMemory || '').slice(0, 6000),
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDocFromServer(userDocRef).catch(() =>
      getDoc(userDocRef),
    );
    if (existing.exists()) {
      await updateDoc(userDocRef, payload);
    } else {
      await setDoc(userDocRef, {
        uid,
        displayName: (profile.displayName || 'مستخدم').slice(0, 100),
        authMethod: profile.authMethod,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    console.warn('Failed to save user settings:', error);
  }
}

export async function saveProjectToFirestore(
  uid: string,
  project: Project,
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const safeId = project.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const projRef = doc(db, 'users', uid, 'projects', safeId);
  try {
    const existingSnap = await getDoc(projRef).catch(() => null);
    if (existingSnap?.exists()) {
      await updateDoc(projRef, {
        name: (project.name || 'مشروع').slice(0, 120),
        instruction: (project.instruction || '').slice(0, 2000),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(projRef, {
        id: safeId,
        ownerId: uid,
        name: (project.name || 'مشروع').slice(0, 120),
        instruction: (project.instruction || '').slice(0, 2000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `users/${uid}/projects/${safeId}`,
    );
  }
}

export async function deleteProjectFromFirestore(
  uid: string,
  projectId: string,
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const safeId = projectId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${uid}/projects/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'projects', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadProjectsFromFirestore(
  uid: string,
): Promise<Project[]> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return [];
  try {
    const q = query(
      collection(db, 'users', uid, 'projects'),
      where('ownerId', '==', uid),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: data.id || d.id,
          name: typeof data.name === 'string' ? data.name : 'مشروع',
          instruction:
            typeof data.instruction === 'string' ? data.instruction : '',
          createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
        };
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    console.warn('Failed to load Firestore projects:', error);
    return [];
  }
}

export async function saveConversationToFirestore(
  uid: string,
  conv: Conversation,
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const safeId = conv.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const convRef = doc(db, 'users', uid, 'conversations', safeId);
  const safeProjectId = conv.projectId
    ? conv.projectId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128)
    : null;
  try {
    const existingSnap = await getDocFromServer(convRef).catch(() => null);
    if (existingSnap?.exists()) {
      await updateDoc(convRef, {
        title: (conv.title || 'محادثة').slice(0, 200),
        pinned: Boolean(conv.pinned),
        lockedPin: conv.lockedPin ? conv.lockedPin.slice(0, 32) : null,
        projectId: safeProjectId,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(convRef, {
        id: safeId,
        ownerId: uid,
        title: (conv.title || 'محادثة').slice(0, 200),
        pinned: Boolean(conv.pinned),
        lockedPin: conv.lockedPin ? conv.lockedPin.slice(0, 32) : null,
        projectId: safeProjectId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `users/${uid}/conversations/${safeId}`,
    );
  }
}

export async function saveMessageToFirestore(
  uid: string,
  conversationId: string,
  msg: ChatMessage,
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const fallbackAttachmentText =
    msg.attachments && msg.attachments.length > 0
      ? msg.attachments.map((a) => `[${a.name}]`).join(' ')
      : '';
  const safeText = (msg.text?.trim() ? msg.text : fallbackAttachmentText).slice(
    0,
    50000,
  );
  if (!safeText) return;
  const safeConvId = conversationId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const safeMsgId = msg.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const msgRef = doc(
    db,
    'users',
    uid,
    'conversations',
    safeConvId,
    'messages',
    safeMsgId,
  );
  const feedbackVal =
    msg.feedback === 'up' || msg.feedback === 'down' ? msg.feedback : null;
  try {
    const existingSnap = await getDocFromServer(msgRef).catch(() => null);
    if (existingSnap?.exists()) {
      await updateDoc(msgRef, {
        text: safeText,
        feedback: feedbackVal,
      });
    } else {
      await setDoc(msgRef, {
        id: safeMsgId,
        ownerId: uid,
        role: msg.role,
        text: safeText,
        ...(feedbackVal ? { feedback: feedbackVal } : {}),
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `users/${uid}/conversations/${safeConvId}/messages/${safeMsgId}`,
    );
  }
}

export async function deleteConversationFromFirestore(
  uid: string,
  conversationId: string,
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const safeConvId = conversationId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const convPath = `users/${uid}/conversations/${safeConvId}`;
  try {
    const msgsQuery = query(
      collection(db, convPath, 'messages'),
      where('ownerId', '==', uid),
      limit(300),
    );
    const msgsSnap = await getDocs(msgsQuery);
    if (!msgsSnap.empty) {
      const batch = writeBatch(db);
      msgsSnap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    await deleteDoc(doc(db, 'users', uid, 'conversations', safeConvId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, convPath);
  }
}

export async function loadConversationsFromFirestore(
  uid: string,
): Promise<Conversation[]> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return [];
  const convsPath = `users/${uid}/conversations`;
  try {
    const q = query(
      collection(db, convsPath),
      where('ownerId', '==', uid),
      limit(150),
    );
    const snap = await getDocs(q);
    const results: Conversation[] = [];
    for (const docSnap of snap.docs) {
      const data = docSnap.data();
      const msgsSnap = await getDocs(
        query(
          collection(db, convsPath, docSnap.id, 'messages'),
          where('ownerId', '==', uid),
          limit(300),
        ),
      );
      const messages: ChatMessage[] = msgsSnap.docs
        .map((m) => {
          const md = m.data();
          const feedback: 'up' | 'down' | undefined =
            md.feedback === 'up' || md.feedback === 'down'
              ? md.feedback
              : undefined;
          return {
            id: md.id || m.id,
            role: md.role === 'assistant' ? ('assistant' as const) : ('user' as const),
            text: typeof md.text === 'string' ? md.text : '',
            createdAt: md.createdAt?.toMillis?.() ?? Date.now(),
            ...(feedback ? { feedback } : {}),
          };
        })
        .sort((a, b) => a.createdAt - b.createdAt);
      results.push({
        id: data.id || docSnap.id,
        title: typeof data.title === 'string' ? data.title : 'محادثة',
        pinned: Boolean(data.pinned),
        lockedPin: typeof data.lockedPin === 'string' ? data.lockedPin : null,
        projectId: typeof data.projectId === 'string' ? data.projectId : null,
        createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
        updatedAt: data.updatedAt?.toMillis?.() ?? Date.now(),
        messages,
      });
    }
    return results.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (error) {
    console.warn('Failed to load Firestore conversations:', error);
    return [];
  }
}

export async function deleteAccountAndData(): Promise<{
  ok: boolean;
  requiresRecentLogin?: boolean;
  message?: string;
}> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return { ok: false, message: 'لا يوجد حساب مسجل حالياً.' };
  }
  const uid = currentUser.uid;
  try {
    const convsSnap = await getDocs(
      query(
        collection(db, 'users', uid, 'conversations'),
        where('ownerId', '==', uid),
        limit(150),
      ),
    );
    for (const convDoc of convsSnap.docs) {
      const msgsSnap = await getDocs(
        query(
          collection(db, 'users', uid, 'conversations', convDoc.id, 'messages'),
          where('ownerId', '==', uid),
          limit(300),
        ),
      );
      if (!msgsSnap.empty) {
        const batch = writeBatch(db);
        msgsSnap.docs.forEach((m) => batch.delete(m.ref));
        await batch.commit();
      }
      await deleteDoc(doc(db, 'users', uid, 'conversations', convDoc.id));
    }
    const projsSnap = await getDocs(
      query(
        collection(db, 'users', uid, 'projects'),
        where('ownerId', '==', uid),
        limit(100),
      ),
    );
    if (!projsSnap.empty) {
      const pBatch = writeBatch(db);
      projsSnap.docs.forEach((p) => pBatch.delete(p.ref));
      await pBatch.commit();
    }
    await deleteDoc(doc(db, 'leaderboard', uid)).catch(() => {});
    await deleteDoc(doc(db, 'users', uid, 'private', 'info')).catch(() => {});
    await deleteDoc(doc(db, 'users', uid)).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }

  try {
    await deleteUser(currentUser);
    return { ok: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('auth/requires-recent-login')) {
      return {
        ok: false,
        requiresRecentLogin: true,
        message:
          'لأسباب أمنية، يرجى تسجيل الخروج ثم تسجيل الدخول مجدداً قبل حذف الحساب.',
      };
    }
    return {
      ok: false,
      message: 'تعذر حذف الحساب حالياً. حاول مرة أخرى بعد إعادة تسجيل الدخول.',
    };
  }
}

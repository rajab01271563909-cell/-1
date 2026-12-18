import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import { onAuthStateChanged, signOut, updateProfile } from 'firebase/auth';
import {
  AlertCircle,
  ArrowUp,
  AudioLines,
  Brain,
  Camera,
  Check,
  Copy,
  FileText,
  Image,
  Lightbulb,
  Loader2,
  Lock,
  Menu,
  Mic,
  MoreVertical,
  Pin,
  Plus,
  RefreshCcw,
  RotateCcw,
  Search,
  Share2,
  Square,
  SquarePen,
  ThumbsDown,
  ThumbsUp,
  Unlock,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  claimAudioChannel,
  registerAudioChannel,
  releaseAudioChannel,
} from './utils/audioLock';
import {
  auth,
  claimReferralInvite,
  deleteAccountAndData,
  deleteConversationFromFirestore,
  deleteProjectFromFirestore,
  deriveFirstName,
  fetchMyLeaderboardEntry,
  getOrCreateGuestUid,
  isGuestUid,
  loadConversationsFromFirestore,
  loadProjectsFromFirestore,
  loadUserAccountStateFromFirestore,
  saveConversationToFirestore,
  saveMessageToFirestore,
  saveProjectToFirestore,
  saveUserAccountSettingsToFirestore,
  setStoredGuestUid,
  syncLeaderboardParticipant,
  syncUserProfileToFirestore,
  userToSessionProfile,
} from './firebase';
import AccountModal from './components/AccountModal';
import AuthScreen from './components/AuthScreen';
import DrawerMenu from './components/DrawerMenu';
import LiveVoiceModal from './components/LiveVoiceModal';
import LockChatModal from './components/LockChatModal';
import MarkdownMessage from './components/MarkdownMessage';
import { fetchTransferBundleByTarget } from './components/QrTransferView';
import SplashScreen from './components/SplashScreen';
import SubscriptionModal from './components/SubscriptionModal';
import {
  ensureLanguageLoaded,
  getAppCopy,
  subscribeI18nUpdates,
} from './constants/i18n';
import { getLanguageByCode } from './constants/languages';
import { VALID_VOICE_IDS } from './constants/voices';
import type {
  AppSettings,
  AppTransferBundle,
  ChatAttachment,
  ChatMessage,
  Conversation,
  Project,
  UserSessionProfile,
  VoiceName,
} from './types/chat';

const CONVERSATIONS_STORAGE_KEY = 'you_and_me_conversations_v1';
const PROJECTS_STORAGE_KEY = 'you_and_me_projects_v1';
const SETTINGS_STORAGE_KEY = 'you_and_me_settings_v1';
const LONG_TERM_MEMORY_STORAGE_KEY = 'you_and_me_long_term_memory_v1';
const THEME_STORAGE_KEY = 'you_and_me_theme';
const AUTH_SKIPPED_STORAGE_KEY = 'you_and_me_auth_skipped_v1';
const GUEST_NAME_STORAGE_KEY = 'you_and_me_guest_name_v1';
const KNOWN_EMAILS_STORAGE_KEY = 'you_and_me_known_emails_v1';
const PENDING_INVITER_STORAGE_KEY = 'you_and_me_pending_inviter_v1';

function loadKnownEmails(): string[] {
  try {
    const raw = localStorage.getItem(KNOWN_EMAILS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => String(item || '').trim())
      .filter((e) => e.includes('@'))
      .slice(0, 6);
  } catch {
    return [];
  }
}

function saveKnownEmail(email?: string | null): string[] {
  const clean = (email || '').trim();
  const existing = loadKnownEmails();
  if (!clean || !clean.includes('@')) return existing;
  const next = [
    clean,
    ...existing.filter((e) => e.toLowerCase() !== clean.toLowerCase()),
  ].slice(0, 6);
  try {
    localStorage.setItem(KNOWN_EMAILS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage error
  }
  return next;
}

function getScopedStorageKey(baseKey: string, scopeUid = 'guest'): string {
  return scopeUid && scopeUid !== 'guest' ? `${baseKey}_${scopeUid}` : baseKey;
}

const GUEST_PHOTO_STORAGE_KEY = 'you_and_me_guest_photo_v1';

function getGuestProfileTemplate(): UserSessionProfile {
  return {
    uid: getOrCreateGuestUid(),
    displayName: 'ضيف',
    firstName: '',
    authMethod: 'guest',
  };
}

function loadStoredGuestProfile(): UserSessionProfile {
  const guestUid = getOrCreateGuestUid();
  let savedPhoto: string | undefined;
  try {
    const rawPhoto = localStorage.getItem(GUEST_PHOTO_STORAGE_KEY) || '';
    if (rawPhoto) savedPhoto = rawPhoto;
  } catch {
    // Ignore storage errors
  }
  try {
    const saved = (localStorage.getItem(GUEST_NAME_STORAGE_KEY) || '').trim();
    if (saved && saved !== 'ضيف' && saved.toLowerCase() !== 'guest') {
      return {
        uid: guestUid,
        displayName: saved,
        firstName: deriveFirstName(saved) || saved,
        authMethod: 'guest',
        ...(savedPhoto ? { photoUrl: savedPhoto } : {}),
      };
    }
  } catch {
    // Ignore storage errors
  }
  return {
    uid: guestUid,
    displayName: 'ضيف',
    firstName: '',
    authMethod: 'guest',
    ...(savedPhoto ? { photoUrl: savedPhoto } : {}),
  };
}

const TRANSFERRED_SESSION_STORAGE_KEY = 'you_and_me_transferred_session_v1';

function loadTransferredSessionProfile(): UserSessionProfile | null {
  try {
    const raw = localStorage.getItem(TRANSFERRED_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserSessionProfile>;
    if (
      parsed &&
      typeof parsed.uid === 'string' &&
      parsed.uid &&
      (parsed.authMethod === 'email' ||
        parsed.authMethod === 'google' ||
        parsed.authMethod === 'phone')
    ) {
      return {
        uid: parsed.uid,
        displayName:
          typeof parsed.displayName === 'string' && parsed.displayName.trim()
            ? parsed.displayName.trim()
            : 'مستخدم YOU & ME',
        firstName:
          typeof parsed.firstName === 'string' ? parsed.firstName : '',
        email: typeof parsed.email === 'string' ? parsed.email : undefined,
        phoneNumber:
          typeof parsed.phoneNumber === 'string'
            ? parsed.phoneNumber
            : undefined,
        photoUrl:
          typeof parsed.photoUrl === 'string' ? parsed.photoUrl : undefined,
        authMethod: parsed.authMethod,
      };
    }
  } catch {
    // Ignore storage error
  }
  return null;
}

function saveTransferredSessionProfile(profile: UserSessionProfile): void {
  try {
    localStorage.setItem(
      TRANSFERRED_SESSION_STORAGE_KEY,
      JSON.stringify(profile),
    );
  } catch {
    // Ignore storage error
  }
}

function clearTransferredSessionProfile(): void {
  try {
    localStorage.removeItem(TRANSFERRED_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage error
  }
}

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  appLanguage: 'ar',
  tone: 'concise',
  voiceName: 'Adam',
  autoSpeakReplies: false,
  notificationsEnabled: false,
  customInstruction: '',
  userEmail: '',
  volumeBoost: 1,
  subscriptionTier: 'free',
};

const TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'csv',
  'json',
  'js',
  'jsx',
  'ts',
  'tsx',
  'py',
  'html',
  'css',
  'xml',
  'yaml',
  'yml',
  'sql',
  'log',
  'dart',
  'java',
  'c',
  'cpp',
  'h',
  'sh',
]);

function getOrbAccentClass(): string {
  try {
    const raw = localStorage.getItem('you_and_me_orb_state_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      const idx = parsed?.idx ?? 0;
      if (idx === 0) return 'bg-amber-400 text-neutral-950 hover:bg-amber-500';
      if (idx === 1) return 'bg-orange-500 text-white hover:bg-orange-600';
      if (idx === 2) return 'bg-purple-600 text-white hover:bg-purple-700';
      if (idx === 3) return 'bg-emerald-600 text-white hover:bg-emerald-700';
      if (idx === 4) return 'bg-blue-600 text-white hover:bg-blue-700';
    }
  } catch {}
  return 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950';
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function loadStoredConversations(scopeUid = 'guest'): Conversation[] {
  try {
    const raw = localStorage.getItem(
      getScopedStorageKey(CONVERSATIONS_STORAGE_KEY, scopeUid),
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadStoredProjects(scopeUid = 'guest'): Project[] {
  try {
    const raw = localStorage.getItem(
      getScopedStorageKey(PROJECTS_STORAGE_KEY, scopeUid),
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveProjectsSafely(projects: Project[], scopeUid = 'guest') {
  try {
    localStorage.setItem(
      getScopedStorageKey(PROJECTS_STORAGE_KEY, scopeUid),
      JSON.stringify(projects),
    );
  } catch {
    // Ignore storage errors
  }
}

function loadStoredLongTermMemory(scopeUid = 'guest'): string {
  try {
    return (
      localStorage.getItem(
        getScopedStorageKey(LONG_TERM_MEMORY_STORAGE_KEY, scopeUid),
      ) || ''
    );
  } catch {
    return '';
  }
}

function saveLongTermMemorySafely(memory: string, scopeUid = 'guest') {
  try {
    localStorage.setItem(
      getScopedStorageKey(LONG_TERM_MEMORY_STORAGE_KEY, scopeUid),
      memory,
    );
  } catch {
    // Ignore storage errors
  }
}

function saveConversationsSafely(
  conversations: Conversation[],
  scopeUid = 'guest',
) {
  const storageKey = getScopedStorageKey(CONVERSATIONS_STORAGE_KEY, scopeUid);
  try {
    localStorage.setItem(storageKey, JSON.stringify(conversations));
  } catch {
    try {
      const compact = conversations.map((c) => ({
        ...c,
        messages: c.messages.map((m) => ({
          ...m,
          attachments: m.attachments?.map((a) => ({
            id: a.id,
            name: a.name,
            mimeType: a.mimeType,
            size: a.size,
            kind: a.kind,
          })),
        })),
      }));
      localStorage.setItem(storageKey, JSON.stringify(compact));
    } catch {
      // Ignore unrecoverable storage limit
    }
  }
}

function loadStoredSettings(scopeUid = 'guest'): AppSettings {
  try {
    const raw = localStorage.getItem(
      getScopedStorageKey(SETTINGS_STORAGE_KEY, scopeUid),
    );
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    const boost = Number(parsed?.volumeBoost);
    return {
      theme:
        parsed?.theme === 'light' ||
        parsed?.theme === 'dark' ||
        parsed?.theme === 'system'
          ? parsed.theme
          : 'system',
      appLanguage:
        typeof parsed?.appLanguage === 'string' && parsed.appLanguage.trim()
          ? parsed.appLanguage.trim()
          : 'ar',
      tone:
        parsed?.tone === 'concise' ||
        parsed?.tone === 'detailed' ||
        parsed?.tone === 'friendly'
          ? parsed.tone
          : 'friendly',
      voiceName:
        typeof parsed?.voiceName === 'string' &&
        VALID_VOICE_IDS.has(parsed.voiceName)
          ? (parsed.voiceName as VoiceName)
          : 'Adam',
      autoSpeakReplies: Boolean(parsed?.autoSpeakReplies),
      notificationsEnabled: Boolean(parsed?.notificationsEnabled),
      customInstruction:
        typeof parsed?.customInstruction === 'string'
          ? parsed.customInstruction
          : '',
      userEmail:
        typeof parsed?.userEmail === 'string' ? parsed.userEmail : '',
      volumeBoost:
        Number.isFinite(boost) && boost >= 0.2 && boost <= 2.5
          ? Number(boost.toFixed(2))
          : 1,
      subscriptionTier:
        parsed?.subscriptionTier === 'free' ||
        parsed?.subscriptionTier === 'plus' ||
        parsed?.subscriptionTier === 'pro'
          ? parsed.subscriptionTier
          : 'free',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function deriveTitle(text: string, firstAttachmentName?: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return firstAttachmentName
      ? `ملف: ${firstAttachmentName.slice(0, 32)}`
      : 'محادثة جديدة';
  }
  return cleaned.length > 42 ? `${cleaned.slice(0, 42)}...` : cleaned;
}

async function fileToAttachment(file: File): Promise<ChatAttachment> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const isImage = file.type.startsWith('image/');
  const isPdf = file.type === 'application/pdf' || ext === 'pdf';
  const isText =
    file.type.startsWith('text/') ||
    file.type === 'application/json' ||
    file.type === 'application/xml' ||
    TEXT_EXTENSIONS.has(ext);

  if (isImage) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const commaIdx = result.indexOf(',');
        const data = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
        resolve({
          id: createId(),
          name: file.name,
          mimeType: file.type || 'image/png',
          size: file.size,
          kind: 'image',
          data,
          previewUrl: result,
        });
      };
      reader.onerror = () => reject(new Error('تعذر قراءة الصورة المرفقة.'));
      reader.readAsDataURL(file);
    });
  }

  if (isPdf) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const commaIdx = result.indexOf(',');
        const data = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
        resolve({
          id: createId(),
          name: file.name,
          mimeType: 'application/pdf',
          size: file.size,
          kind: 'pdf',
          data,
        });
      };
      reader.onerror = () => reject(new Error('تعذر قراءة ملف PDF.'));
      reader.readAsDataURL(file);
    });
  }

  if (isText) {
    const textContent = await file.text();
    return {
      id: createId(),
      name: file.name,
      mimeType: file.type || 'text/plain',
      size: file.size,
      kind: 'text',
      textContent,
    };
  }

  throw new Error(
    `صيغة الملف "${file.name}" غير مدعومة. الصيغ المدعومة: الصور، PDF، والملفات النصية والبرمجية.`,
  );
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('تعذر قراءة التسجيل الصوتي.'));
    reader.readAsDataURL(blob);
  });
}

const DOT_HEIGHT_CLASSES = [
  'h-1',
  'h-1.5',
  'h-2',
  'h-2.5',
  'h-3',
  'h-3.5',
  'h-4',
  'h-5',
  'h-6',
  'h-7',
] as const;

function levelToDotHeightClass(level: number): string {
  const clamped = Math.max(0, Math.min(1, level));
  const idx = Math.round(clamped * (DOT_HEIGHT_CLASSES.length - 1));
  return DOT_HEIGHT_CLASSES[idx];
}

function mergeTranscriptSegments(segments: string[]): string {
  let acc = '';
  for (const raw of segments) {
    const seg = raw.replace(/\s+/g, ' ').trim();
    if (!seg) continue;
    if (!acc) {
      acc = seg;
      continue;
    }
    if (seg === acc || acc.endsWith(` ${seg}`)) continue;
    if (seg.startsWith(acc)) {
      acc = seg;
      continue;
    }
    const accWords = acc.split(' ');
    const segWords = seg.split(' ');
    let overlap = 0;
    const maxOverlap = Math.min(accWords.length, segWords.length);
    for (let k = maxOverlap; k >= 1; k--) {
      if (
        accWords.slice(-k).join(' ') === segWords.slice(0, k).join(' ')
      ) {
        overlap = k;
        break;
      }
    }
    acc =
      overlap > 0
        ? [...accWords, ...segWords.slice(overlap)].join(' ')
        : `${acc} ${seg}`;
  }
  return acc;
}

function pcmBase64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768;
  }
  return float32;
}

function cleanTextForTts(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*_`#>~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitTextForFastTts(text: string): string[] {
  const cleaned = text.trim();
  if (cleaned.length <= 160) return cleaned ? [cleaned] : [];

  const chunks: string[] = [];
  let cursor = 0;

  while (cursor < cleaned.length) {
    const remaining = cleaned.length - cursor;
    const isFirst = chunks.length === 0;
    const minCut = isFirst ? 45 : 160;
    const maxCut = isFirst ? 145 : 420;

    if (remaining <= maxCut) {
      const tail = cleaned.slice(cursor).trim();
      if (tail) chunks.push(tail);
      break;
    }

    const windowStr = cleaned.slice(cursor, cursor + maxCut);
    let cutIdx = -1;

    // 1. Prefer sentence boundary
    for (let i = Math.min(windowStr.length - 1, maxCut); i >= minCut; i--) {
      if (/[.!؟?\n]/.test(windowStr[i])) {
        cutIdx = i + 1;
        break;
      }
    }

    // 2. Fallback to comma/clause boundary
    if (cutIdx === -1) {
      for (let i = Math.min(windowStr.length - 1, maxCut); i >= minCut; i--) {
        if (/[،,;:]/.test(windowStr[i])) {
          cutIdx = i + 1;
          break;
        }
      }
    }

    // 3. Fallback to nearest whitespace
    if (cutIdx === -1) {
      for (let i = Math.min(windowStr.length - 1, maxCut); i >= minCut; i--) {
        if (/\s/.test(windowStr[i])) {
          cutIdx = i + 1;
          break;
        }
      }
    }

    if (cutIdx === -1) {
      cutIdx = maxCut;
    }

    const piece = cleaned.slice(cursor, cursor + cutIdx).trim();
    if (piece) chunks.push(piece);
    cursor += cutIdx;
    while (cursor < cleaned.length && /\s/.test(cleaned[cursor])) {
      cursor += 1;
    }
  }

  return chunks;
}

export default function App() {
  // 3-second pure white splash screen on app launch
  const [showSplash, setShowSplash] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserSessionProfile>(() =>
    loadStoredGuestProfile(),
  );
  const [authSkipped, setAuthSkipped] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AUTH_SKIPPED_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [knownEmails, setKnownEmails] = useState<string[]>(() =>
    loadKnownEmails(),
  );

  const [conversations, setConversations] = useState<Conversation[]>(() =>
    loadStoredConversations(),
  );
  const [projects, setProjects] = useState<Project[]>(() =>
    loadStoredProjects(),
  );
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(() => {
    const loaded = loadStoredConversations('guest');
    return loaded.length > 0 ? loaded[0].id : null;
  });
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [longTermMemory, setLongTermMemory] = useState<string>(() =>
    loadStoredLongTermMemory('guest'),
  );
  const longTermMemoryRef = useRef(longTermMemory);
  longTermMemoryRef.current = longTermMemory;

  const [settings, setSettings] = useState<AppSettings>(() =>
    loadStoredSettings('guest'),
  );
  const [translationVersion, setTranslationVersion] = useState(0);
  const copy = useMemo(
    () => getAppCopy(settings.appLanguage),
    [settings.appLanguage, translationVersion],
  );
  const appLangDir = useMemo(
    () => getLanguageByCode(settings.appLanguage).dir,
    [settings.appLanguage],
  );

  useEffect(() => {
    const langObj = getLanguageByCode(settings.appLanguage);
    document.documentElement.lang = langObj.code;
    document.documentElement.dir = langObj.dir;
    ensureLanguageLoaded(settings.appLanguage);
  }, [settings.appLanguage]);

  useEffect(() => {
    return subscribeI18nUpdates(() => {
      setTranslationVersion((v) => v + 1);
    });
  }, []);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [subscriptionModalOpen, setSubscriptionModalOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [liveVoiceOpen, setLiveVoiceOpen] = useState(false);
  const [liveVoiceMinimized, setLiveVoiceMinimized] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);

  // In-chat search
  const [inChatSearchOpen, setInChatSearchOpen] = useState(false);
  const [inChatSearchQuery, setInChatSearchQuery] = useState('');

  // Lock state
  const [unlockedChatIds, setUnlockedChatIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [lockModalTarget, setLockModalTarget] = useState<{
    conv: Conversation;
    mode: 'lock' | 'unlock';
  } | null>(null);

  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);

  // Voice dictation & transcription state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [composerNotice, setComposerNotice] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const plusMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!plusMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (plusMenuRef.current && !plusMenuRef.current.contains(e.target as Node)) {
        setPlusMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [plusMenuOpen]);

  // TTS playback state
  const [ttsMessageId, setTtsMessageId] = useState<string | null>(null);
  const [ttsLoadingId, setTtsLoadingId] = useState<string | null>(null);
  const [ttsCurrentTime, setTtsCurrentTime] = useState(0);
  const [ttsDuration, setTtsDuration] = useState(0);
  const [ttsIsPlaying, setTtsIsPlaying] = useState(false);
  const [stoppedMessageIds, setStoppedMessageIds] = useState<Set<string>>(new Set());

  const [micDotLevels, setMicDotLevels] = useState<number[]>(() =>
    Array(12).fill(0),
  );
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ttsCtxRef = useRef<AudioContext | null>(null);
  const ttsGainRef = useRef<GainNode | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const ttsActiveSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const ttsCacheRef = useRef<Map<string, Float32Array[]>>(new Map());
  const ttsTokenRef = useRef(0);
  const micRequestTokenRef = useRef(0);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micAnalyserCtxRef = useRef<AudioContext | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const micVisualizerTimerRef = useRef<number | null>(null);
  const micSpeechPulseRef = useRef(0);
  const micSpeechActiveUntilRef = useRef(0);
  const micWavePhaseRef = useRef(0);
  const preDictationTextRef = useRef('');
  const liveTranscribeTimerRef = useRef<number | null>(null);
  const liveTranscribeBusyRef = useRef(false);

  const handleSeekTts = (val: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = val;
      setTtsCurrentTime(val);
    }
  };

  const togglePlayPauseTts = () => {
    if (!audioRef.current) return;
    if (audioRef.current.paused) {
      audioRef.current.play().catch(() => {});
    } else {
      audioRef.current.pause();
    }
  };

  const playBeep = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 580;
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch {}
  };

  const playMicSound = (starting: boolean) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const now = ctx.currentTime;
      osc.frequency.setValueAtTime(starting ? 520 : 660, now);
      osc.frequency.exponentialRampToValueAtTime(
        starting ? 780 : 420,
        now + 0.09,
      );
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
      osc.onended = () => {
        ctx.close().catch(() => {});
      };
    } catch {}
  };

  const abortControllerRef = useRef<AbortController | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const cloudHydratedUidRef = useRef<string | null>(null);
  const activeHydratedScopeRef = useRef<string>('guest');

  // Firebase Auth listener + strict account-scoped cloud state hydration
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        cloudHydratedUidRef.current = null;
        activeHydratedScopeRef.current = '__loading__';
        const profile = userToSessionProfile(fbUser);
        if (profile.email) {
          setKnownEmails(saveKnownEmail(profile.email));
        }
        setUserProfile(profile);
        setShowAuthModal(false);
        setUnlockedChatIds(new Set());
        await syncUserProfileToFirestore(profile);

        const [accountState, cloudProjects, cloudConvs] = await Promise.all([
          loadUserAccountStateFromFirestore(fbUser.uid),
          loadProjectsFromFirestore(fbUser.uid),
          loadConversationsFromFirestore(fbUser.uid),
        ]);

        const resolvedDisplayName =
          accountState?.displayName?.trim() || profile.displayName;
        const resolvedProfile: UserSessionProfile = {
          ...profile,
          displayName: resolvedDisplayName,
          firstName: deriveFirstName(
            resolvedDisplayName,
            profile.email,
            profile.phoneNumber,
          ),
          ...(accountState?.photoUrl ? { photoUrl: accountState.photoUrl } : {}),
        };
        setUserProfile(resolvedProfile);

        const localCachedSettings = loadStoredSettings(fbUser.uid);
        const nextSettings: AppSettings = {
          ...DEFAULT_SETTINGS,
          ...localCachedSettings,
          ...(accountState?.settingsPatch || {}),
          userEmail:
            fbUser.email ||
            accountState?.settingsPatch?.userEmail ||
            localCachedSettings.userEmail ||
            '',
        };
        setSettings(nextSettings);

        // Hydrate projects strictly for this signed-in account (cloud + own scoped cache)
        const scopedLocalProjects = loadStoredProjects(fbUser.uid);
        const projById = new Map<string, Project>();
        for (const p of scopedLocalProjects) projById.set(p.id, p);
        for (const p of cloudProjects) projById.set(p.id, p);
        const mergedProjects = Array.from(projById.values()).sort(
          (a, b) => b.createdAt - a.createdAt,
        );
        setProjects(mergedProjects);

        // Push any offline projects created under this uid immediately
        const cloudProjIds = new Set(cloudProjects.map((p) => p.id));
        for (const p of mergedProjects) {
          if (!cloudProjIds.has(p.id)) {
            saveProjectToFirestore(fbUser.uid, p).catch(() => {});
          }
        }

        // Hydrate conversations strictly for this signed-in account (preserve local attachments if matched by message ID)
        const scopedLocalConvs = loadStoredConversations(fbUser.uid);
        const localConvMap = new Map<string, Conversation>();
        for (const lc of scopedLocalConvs) localConvMap.set(lc.id, lc);

        const convById = new Map<string, Conversation>();
        for (const lc of scopedLocalConvs) convById.set(lc.id, lc);
        for (const cc of cloudConvs) {
          const local = localConvMap.get(cc.id);
          if (!local) {
            convById.set(cc.id, cc);
          } else {
            const localMsgById = new Map(local.messages.map((m) => [m.id, m]));
            const mergedCloudMsgs = cc.messages.map((cm) => {
              const lm = localMsgById.get(cm.id);
              return lm?.attachments && lm.attachments.length > 0
                ? { ...cm, attachments: lm.attachments }
                : cm;
            });
            convById.set(
              cc.id,
              mergedCloudMsgs.length >= local.messages.length
                ? { ...cc, messages: mergedCloudMsgs }
                : local,
            );
          }
        }
        const mergedConvs = Array.from(convById.values()).sort(
          (a, b) => b.updatedAt - a.updatedAt,
        );
        setConversations(mergedConvs);

        const cloudConvIds = new Set(cloudConvs.map((c) => c.id));
        for (const c of mergedConvs) {
          if (!cloudConvIds.has(c.id)) {
            saveConversationToFirestore(fbUser.uid, c)
              .then(() =>
                Promise.all(
                  c.messages
                    .filter(
                      (m) =>
                        !m.error &&
                        (m.text.trim() ||
                          (m.attachments && m.attachments.length > 0)),
                    )
                    .map((m) => saveMessageToFirestore(fbUser.uid, c.id, m)),
                ),
              )
              .catch(() => {});
          }
        }

        const nextMemory =
          accountState?.longTermMemory ||
          loadStoredLongTermMemory(fbUser.uid) ||
          '';
        setLongTermMemory(nextMemory);

        const nextActiveProjId =
          accountState?.activeProjectId &&
          mergedProjects.some((p) => p.id === accountState.activeProjectId)
            ? accountState.activeProjectId
            : null;
        setActiveProjectId(nextActiveProjId);

        const nextActiveConvId =
          accountState?.activeConversationId &&
          mergedConvs.some((c) => c.id === accountState.activeConversationId)
            ? accountState.activeConversationId
            : mergedConvs[0]?.id ?? null;
        setActiveConversationId(nextActiveConvId);

        activeHydratedScopeRef.current = fbUser.uid;
        cloudHydratedUidRef.current = fbUser.uid;

        saveUserAccountSettingsToFirestore(
          fbUser.uid,
          resolvedProfile,
          nextSettings,
          nextActiveConvId,
          nextActiveProjId,
          nextMemory,
        ).catch(() => {});
      } else {
        cloudHydratedUidRef.current = null;
        const transferredProfile = loadTransferredSessionProfile();
        if (transferredProfile) {
          const scopeUid = transferredProfile.uid || 'guest';
          activeHydratedScopeRef.current = scopeUid;
          setUnlockedChatIds(new Set());
          setUserProfile(transferredProfile);
          setProjects(loadStoredProjects(scopeUid));
          const transferredConvs = loadStoredConversations(scopeUid);
          setConversations(transferredConvs);
          setSettings(loadStoredSettings(scopeUid));
          setLongTermMemory(loadStoredLongTermMemory(scopeUid));
          setActiveProjectId(null);
          setActiveConversationId(transferredConvs[0]?.id ?? null);
        } else {
          activeHydratedScopeRef.current = 'guest';
          setUnlockedChatIds(new Set());
          setUserProfile(loadStoredGuestProfile());
          setProjects(loadStoredProjects('guest'));
          const guestConvs = loadStoredConversations('guest');
          setConversations(guestConvs);
          setSettings(loadStoredSettings('guest'));
          setLongTermMemory(loadStoredLongTermMemory('guest'));
          setActiveProjectId(null);
          setActiveConversationId(guestConvs[0]?.id ?? null);
        }
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Save full user settings, subscription tier, active project/chat, and long-term memory directly to Firestore
  useEffect(() => {
    if (
      userProfile.authMethod === 'guest' ||
      !userProfile.uid ||
      cloudHydratedUidRef.current !== userProfile.uid
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      saveUserAccountSettingsToFirestore(
        userProfile.uid,
        userProfile,
        settings,
        activeConversationId,
        activeProjectId,
        longTermMemory,
      ).catch(() => {});
    }, 250);
    return () => window.clearTimeout(timer);
  }, [
    settings,
    activeConversationId,
    activeProjectId,
    longTermMemory,
    userProfile,
  ]);

  // Keep TTS gain synced live with volumeBoost
  useEffect(() => {
    if (ttsGainRef.current && ttsCtxRef.current) {
      try {
        ttsGainRef.current.gain.setTargetAtTime(
          settings.volumeBoost,
          ttsCtxRef.current.currentTime,
          0.04,
        );
      } catch {
        ttsGainRef.current.gain.value = settings.volumeBoost;
      }
    }
  }, [settings.volumeBoost]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId],
  );

  const isActiveChatLocked = Boolean(
    activeConversation?.lockedPin &&
      !unlockedChatIds.has(activeConversation.id),
  );

  const messages = activeConversation?.messages ?? [];

  const filteredInChatMessages = useMemo(() => {
    const q = inChatSearchQuery.trim().toLowerCase();
    if (!inChatSearchOpen || !q) return messages;
    return messages.filter((m) => m.text.toLowerCase().includes(q));
  }, [inChatSearchOpen, inChatSearchQuery, messages]);

  const liveHistoryContext = useMemo(() => {
    const unlockedFallback = conversations.find(
      (c) =>
        c.messages.length > 0 &&
        (!c.lockedPin || unlockedChatIds.has(c.id)),
    );
    const sourceMessages =
      activeConversation &&
      activeConversation.messages.length > 0 &&
      !isActiveChatLocked
        ? activeConversation.messages.slice(-18)
        : (unlockedFallback?.messages.slice(-10) ?? []);

    const formatted = sourceMessages
      .filter((m) => !m.error && m.text)
      .map((m) => `${m.role === 'user' ? 'المستخدم' : 'YOU & ME'}: ${m.text}`)
      .join('\n');

    if (!formatted) return '';
    return activeConversation &&
      activeConversation.messages.length > 0 &&
      !isActiveChatLocked
      ? `[سياق المحادثة الحالية — تذكّر آخر ما كنتما تتحدثان فيه:]\n${formatted}`
      : `[آخر حديث بينكما من الجلسة السابقة — تذكّر ما تكلمتما فيه:]\n${formatted}`;
  }, [activeConversation, conversations, isActiveChatLocked, unlockedChatIds]);

  const crossSessionMemory = useMemo(() => {
    const sections: string[] = [];
    if (longTermMemory.trim()) {
      sections.push(
        `[الذاكرة طويلة المدى عن المستخدم وأفكاره وقراراته واهتماماته:]\n${longTermMemory.trim().slice(0, 3200)}`,
      );
    }

    const otherUnlocked = conversations
      .filter(
        (c) =>
          c.id !== activeConversationId &&
          c.messages.length > 0 &&
          (!c.lockedPin || unlockedChatIds.has(c.id)),
      )
      .slice(0, 6);

    if (otherUnlocked.length > 0) {
      const chatSnippets = otherUnlocked
        .map((c) => {
          const msgs = c.messages
            .slice(-4)
            .filter((m) => !m.error && m.text)
            .map(
              (m) =>
                `  ${m.role === 'user' ? 'المستخدم' : 'YOU & ME'}: ${m.text.slice(0, 180)}`,
            )
            .join('\n');
          return msgs ? `- محادثة "${c.title}":\n${msgs}` : '';
        })
        .filter(Boolean)
        .join('\n');
      if (chatSnippets) {
        sections.push(
          `[ملخص عام لأحدث المحادثات السابقة للاستمرارية الدقيقة:]\n${chatSnippets.slice(0, 2200)}`,
        );
      }
    }

    return sections.join('\n\n');
  }, [activeConversationId, conversations, longTermMemory, unlockedChatIds]);

  const appContextSummary = useMemo(() => {
    const activeProject = projects.find((p) => p.id === activeProjectId);
    const unlockedConvs = conversations.filter(
      (c) => !c.lockedPin || unlockedChatIds.has(c.id),
    );
    const recentTitles = unlockedConvs
      .slice(0, 6)
      .map((c) => `"${c.title}"`)
      .join('، ');
    const projectNames = projects
      .slice(0, 6)
      .map((p) => `"${p.name}"`)
      .join('، ');
    const themeLabel =
      settings.theme === 'dark'
        ? 'داكن'
        : settings.theme === 'light'
          ? 'فاتح'
          : 'تلقائي حسب النظام';

    return [
      `- نوع الحساب: ${userProfile.authMethod === 'guest' ? 'ضيف (بدون تسجيل دخول)' : userProfile.authMethod} | اسم المستخدم الحالي: "${userProfile.displayName || 'ضيف'}"`,
      `- الصوت المختار حالياً: ${settings.voiceName} | النبرة: ${settings.tone} | لغة التطبيق: ${settings.appLanguage} | المظهر: ${themeLabel}`,
      `- القراءة التلقائية للردود: ${settings.autoSpeakReplies ? 'مفعلة' : 'معطلة'} | باقة الاشتراك: ${settings.subscriptionTier || 'free'}`,
      activeConversation
        ? `- المحادثة المفتوحة حالياً: "${activeConversation.title}" (عدد الرسائل: ${activeConversation.messages.length}، مثبتة: ${activeConversation.pinned ? 'نعم' : 'لا'}، مقفلة: ${activeConversation.lockedPin ? 'نعم' : 'لا'})`
        : '- المحادثة المفتوحة حالياً: شاشة البداية (محادثة جديدة)',
      activeProject
        ? `- المشروع المحدد حالياً: "${activeProject.name}"`
        : '',
      `- إجمالي المحادثات: ${conversations.length}${recentTitles ? ` (أحدثها: ${recentTitles})` : ''}`,
      `- إجمالي المشاريع: ${projects.length}${projectNames ? ` (${projectNames})` : ''}`,
      '- ميزات التطبيق المتوفرة: الدردشة النصية المتصلة بالإنترنت لحظة بلحظة، المحادثة الصوتية والمرئية المباشرة (مع الكاميرا وإرسال الصور)، مكتبة 13 أغنية، ميزة البوسة بصوت كل شخصية، الإملاء الصوتي بالميكروفون، الاستماع الصوتي السريع للرسائل، إنشاء الصور، وتعديل اسم الحساب/الضيف من قائمة الحساب.',
    ]
      .filter(Boolean)
      .join('\n');
  }, [
    activeConversation,
    activeProjectId,
    conversations,
    projects,
    settings.appLanguage,
    settings.autoSpeakReplies,
    settings.subscriptionTier,
    settings.theme,
    settings.tone,
    settings.voiceName,
    unlockedChatIds,
    userProfile.authMethod,
    userProfile.displayName,
  ]);

  // Sync theme + language direction to <html> and account-scoped localStorage
  useEffect(() => {
    const scopeUid =
      userProfile.authMethod !== 'guest' && userProfile.uid
        ? userProfile.uid
        : 'guest';
    if (activeHydratedScopeRef.current === scopeUid) {
      try {
        localStorage.setItem(
          getScopedStorageKey(SETTINGS_STORAGE_KEY, scopeUid),
          JSON.stringify(settings),
        );
        localStorage.setItem(THEME_STORAGE_KEY, settings.theme);
      } catch {
        // Ignore storage errors
      }
    }

    const currentLang = getLanguageByCode(settings.appLanguage);
    document.documentElement.lang = currentLang.code;
    document.documentElement.dir = currentLang.dir;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const shouldBeDark =
        settings.theme === 'dark' ||
        (settings.theme === 'system' && mediaQuery.matches);
      document.documentElement.classList.toggle('dark', shouldBeDark);
    };

    applyTheme();
    mediaQuery.addEventListener('change', applyTheme);
    return () => mediaQuery.removeEventListener('change', applyTheme);
  }, [settings, userProfile.authMethod, userProfile.uid]);

  // Prevent pinch-to-zoom, multi-touch zoom, and Ctrl+wheel zoom
  useEffect(() => {
    const preventMultiTouch = (e: TouchEvent) => {
      if (e.touches.length > 1) {
        e.preventDefault();
      }
    };
    const preventGesture = (e: Event) => {
      e.preventDefault();
    };
    const preventWheelZoom = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
      }
    };

    document.addEventListener('touchstart', preventMultiTouch, {
      passive: false,
    });
    document.addEventListener('touchmove', preventMultiTouch, {
      passive: false,
    });
    document.addEventListener('gesturestart', preventGesture, {
      passive: false,
    });
    document.addEventListener('gesturechange', preventGesture, {
      passive: false,
    });
    document.addEventListener('gestureend', preventGesture, {
      passive: false,
    });
    window.addEventListener('wheel', preventWheelZoom, { passive: false });

    return () => {
      document.removeEventListener('touchstart', preventMultiTouch);
      document.removeEventListener('touchmove', preventMultiTouch);
      document.removeEventListener('gesturestart', preventGesture);
      document.removeEventListener('gesturechange', preventGesture);
      document.removeEventListener('gestureend', preventGesture);
      window.removeEventListener('wheel', preventWheelZoom);
    };
  }, []);

  useEffect(() => {
    const scopeUid =
      userProfile.authMethod !== 'guest' && userProfile.uid
        ? userProfile.uid
        : 'guest';
    if (activeHydratedScopeRef.current !== scopeUid) return;
    saveConversationsSafely(conversations, scopeUid);
  }, [conversations, userProfile.authMethod, userProfile.uid]);

  useEffect(() => {
    const scopeUid =
      userProfile.authMethod !== 'guest' && userProfile.uid
        ? userProfile.uid
        : 'guest';
    if (activeHydratedScopeRef.current !== scopeUid) return;
    saveProjectsSafely(projects, scopeUid);
  }, [projects, userProfile.authMethod, userProfile.uid]);

  useEffect(() => {
    const scopeUid =
      userProfile.authMethod !== 'guest' && userProfile.uid
        ? userProfile.uid
        : 'guest';
    if (activeHydratedScopeRef.current !== scopeUid) return;
    saveLongTermMemorySafely(longTermMemory, scopeUid);
  }, [longTermMemory, userProfile.authMethod, userProfile.uid]);

  useEffect(() => {
    if (!moreMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        moreMenuRef.current &&
        !moreMenuRef.current.contains(e.target as Node)
      ) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [moreMenuOpen]);



  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [inputText]);

  useEffect(() => {
    if (!inChatSearchOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, isStreaming, inChatSearchOpen]);

  useEffect(() => {
    if (!isRecording) {
      setRecordingSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  const stopAudioPlayback = useCallback(() => {
    ttsTokenRef.current += 1;
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // Ignore
    }
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    ttsActiveSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // Already stopped
      }
    });
    ttsActiveSourcesRef.current.clear();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current = null;
    }
    if (ttsCtxRef.current) {
      ttsCtxRef.current.close().catch(() => {});
      ttsCtxRef.current = null;
      ttsGainRef.current = null;
    }
    setTtsLoadingId(null);
    setTtsMessageId(null);
    releaseAudioChannel('chat-tts');
  }, []);

  const stopMicVisualizer = useCallback(() => {
    if (micVisualizerTimerRef.current !== null) {
      window.clearInterval(micVisualizerTimerRef.current);
      micVisualizerTimerRef.current = null;
    }
    if (liveTranscribeTimerRef.current !== null) {
      window.clearInterval(liveTranscribeTimerRef.current);
      liveTranscribeTimerRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (micAnalyserCtxRef.current) {
      micAnalyserCtxRef.current.close().catch(() => {});
      micAnalyserCtxRef.current = null;
    }
    micAnalyserRef.current = null;
    micSpeechPulseRef.current = 0;
    micSpeechActiveUntilRef.current = 0;
    setMicDotLevels(Array(12).fill(0));
  }, []);

  const stopVoiceDictation = useCallback(() => {
    micRequestTokenRef.current += 1;
    try {
      const activeRec = (window as any).__activeSpeechRecognition;
      if (activeRec) {
        activeRec.onresult = null;
        activeRec.onerror = null;
        activeRec.onend = null;
        activeRec.onsoundstart = null;
        activeRec.onspeechstart = null;
        activeRec.onspeechend = null;
        activeRec.stop();
        (window as any).__activeSpeechRecognition = null;
      }
    } catch {
      // Ignore
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    stopMicVisualizer();
    setIsRecording(false);
    releaseAudioChannel('chat-mic');
  }, [stopMicVisualizer]);

  useEffect(() => {
    const unregisterTts = registerAudioChannel('chat-tts', stopAudioPlayback);
    const unregisterMic = registerAudioChannel('chat-mic', stopVoiceDictation);
    return () => {
      unregisterTts();
      unregisterMic();
    };
  }, [stopAudioPlayback, stopVoiceDictation]);

  useEffect(() => {
    if (!isRecording) return;
    const timer = window.setTimeout(() => {
      stopVoiceDictation();
    }, 30000);
    return () => window.clearTimeout(timer);
  }, [isRecording, stopVoiceDictation]);

  const playTtsForText = useCallback(
    async (messageId: string, text: string) => {
      const cleaned = cleanTextForTts(text);
      if (!cleaned) return;
      stopAudioPlayback();
      claimAudioChannel('chat-tts');
      const token = ++ttsTokenRef.current;
      setTtsLoadingId(messageId);

      const textToSynthesize = cleaned.slice(0, 2500);
      const cacheKey = `${settings.voiceName}:${textToSynthesize}`;
      const controller = new AbortController();
      ttsAbortRef.current = controller;

      // Pre-warm AudioContext immediately during the click gesture for 0ms startup overhead
      const AudioCtx =
        window.AudioContext ||
        (
          window as unknown as {
            webkitAudioContext: typeof AudioContext;
          }
        ).webkitAudioContext;
      const streamCtx = new AudioCtx({ sampleRate: 24000 });
      ttsCtxRef.current = streamCtx;
      if (streamCtx.state === 'suspended') {
        streamCtx.resume().catch(() => {});
      }
      const comp = streamCtx.createDynamicsCompressor();
      const streamGain = streamCtx.createGain();
      streamGain.gain.value = settings.volumeBoost;
      ttsGainRef.current = streamGain;
      streamGain.connect(comp);
      comp.connect(streamCtx.destination);

      let nextStartTime = 0;
      let startedPlaying = false;
      let activeChunks = 0;
      let allStreamingFinished = false;
      let resolvePlayback!: () => void;
      const playbackDonePromise = new Promise<void>((res) => {
        resolvePlayback = res;
      });
      const collectedPcm: Float32Array[] = [];

      const scheduleAudioBuffer = (audioBuffer: AudioBuffer) => {
        if (token !== ttsTokenRef.current || controller.signal.aborted) return;
        const src = streamCtx.createBufferSource();
        src.buffer = audioBuffer;
        src.connect(streamGain);

        const now = streamCtx.currentTime;
        const startAt = Math.max(now + 0.004, nextStartTime);
        nextStartTime = startAt + audioBuffer.duration;

        if (!startedPlaying) {
          startedPlaying = true;
          setTtsLoadingId(null);
          setTtsMessageId(messageId);
          setTtsIsPlaying(true);
        }

        activeChunks += 1;
        ttsActiveSourcesRef.current.add(src);
        src.onended = () => {
          ttsActiveSourcesRef.current.delete(src);
          activeChunks = Math.max(0, activeChunks - 1);
          if (activeChunks === 0 && allStreamingFinished) {
            resolvePlayback();
          }
        };
        src.start(startAt);
      };

      const schedulePcmFloat32 = (float32: Float32Array, storeInCache: boolean) => {
        if (float32.length === 0) return;
        if (storeInCache) {
          collectedPcm.push(float32);
        }
        const audioBuffer = streamCtx.createBuffer(1, float32.length, 24000);
        audioBuffer.copyToChannel(new Float32Array(float32), 0);
        scheduleAudioBuffer(audioBuffer);
      };

      try {
        // Instant 0ms playback if already cached in memory
        const cached = ttsCacheRef.current.get(cacheKey);
        if (cached && cached.length > 0) {
          for (const slice of cached) {
            if (token !== ttsTokenRef.current) break;
            schedulePcmFloat32(slice, false);
          }
          allStreamingFinished = true;
          if (activeChunks > 0 && token === ttsTokenRef.current) {
            await playbackDonePromise;
          }
          if (token === ttsTokenRef.current) {
            if (ttsCtxRef.current === streamCtx) {
              streamCtx.close().catch(() => {});
              ttsCtxRef.current = null;
              ttsGainRef.current = null;
            }
            setTtsIsPlaying(false);
            setTtsMessageId(null);
            releaseAudioChannel('chat-tts');
          }
          return;
        }

        const chunks = splitTextForFastTts(textToSynthesize);
        const startChunkFetch = (chunkText: string) =>
          fetch('/api/tts/stream', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: chunkText,
              voiceName: settings.voiceName,
            }),
            signal: controller.signal,
          });

        // Pipeline up to 2 chunks ahead so Chunk 1 (~100 chars) plays right away
        // while Chunk 2 is already synthesizing in parallel.
        const inflight = new Map<number, Promise<Response>>();
        if (chunks.length > 0) inflight.set(0, startChunkFetch(chunks[0]));
        if (chunks.length > 1) inflight.set(1, startChunkFetch(chunks[1]));

        for (let idx = 0; idx < chunks.length; idx++) {
          if (token !== ttsTokenRef.current || controller.signal.aborted) break;

          if (idx + 1 < chunks.length && !inflight.has(idx + 1)) {
            inflight.set(idx + 1, startChunkFetch(chunks[idx + 1]));
          }

          const resp = await (inflight.get(idx) ?? startChunkFetch(chunks[idx]));
          inflight.delete(idx);

          if (!resp.ok || !resp.body) {
            if (idx === 0) throw new Error('تعذر بدء البث الصوتي.');
            break;
          }

          if (idx + 2 < chunks.length && !inflight.has(idx + 2)) {
            inflight.set(idx + 2, startChunkFetch(chunks[idx + 2]));
          }

          const reader = resp.body.getReader();
          const decoder = new TextDecoder('utf-8');
          let sseBuffer = '';

          while (true) {
            if (token !== ttsTokenRef.current || controller.signal.aborted) break;
            const { done, value } = await reader.read();
            if (done) break;

            sseBuffer += decoder.decode(value, { stream: true });
            const events = sseBuffer.split('\n\n');
            sseBuffer = events.pop() || '';

            for (const ev of events) {
              const lines = ev.split('\n');
              for (const line of lines) {
                if (!line.startsWith('data: ')) continue;
                const rawJson = line.slice(6).trim();
                if (!rawJson) continue;
                let parsed: {
                  audio?: string;
                  wav?: string;
                  done?: boolean;
                  error?: string;
                };
                try {
                  parsed = JSON.parse(rawJson);
                } catch {
                  continue;
                }

                if (parsed.error) {
                  throw new Error(parsed.error);
                }

                if (parsed.wav && token === ttsTokenRef.current) {
                  const bin = atob(parsed.wav);
                  const bytes = new Uint8Array(bin.length);
                  for (let i = 0; i < bin.length; i++) {
                    bytes[i] = bin.charCodeAt(i);
                  }
                  const decodedBuf = await streamCtx.decodeAudioData(
                    bytes.buffer.slice(0),
                  );
                  scheduleAudioBuffer(decodedBuf);
                  continue;
                }

                if (parsed.audio && token === ttsTokenRef.current) {
                  const float32 = pcmBase64ToFloat32(parsed.audio);
                  schedulePcmFloat32(float32, true);
                }
              }
            }
          }
        }

        allStreamingFinished = true;
        if (!startedPlaying && token === ttsTokenRef.current) {
          throw new Error('تعذر تشغيل الصوت.');
        }

        if (collectedPcm.length > 0 && token === ttsTokenRef.current) {
          if (ttsCacheRef.current.size >= 16) {
            const firstKey = ttsCacheRef.current.keys().next().value;
            if (firstKey) ttsCacheRef.current.delete(firstKey);
          }
          ttsCacheRef.current.set(cacheKey, collectedPcm);
        }

        if (activeChunks > 0 && token === ttsTokenRef.current) {
          await playbackDonePromise;
        }

        if (token === ttsTokenRef.current) {
          if (ttsCtxRef.current === streamCtx) {
            streamCtx.close().catch(() => {});
            ttsCtxRef.current = null;
            ttsGainRef.current = null;
          }
          setTtsIsPlaying(false);
          setTtsMessageId(null);
          releaseAudioChannel('chat-tts');
        }
      } catch (err) {
        if (ttsCtxRef.current === streamCtx) {
          streamCtx.close().catch(() => {});
          ttsCtxRef.current = null;
          ttsGainRef.current = null;
        }
        if (
          token === ttsTokenRef.current &&
          !(err instanceof DOMException && err.name === 'AbortError')
        ) {
          // Fast instant browser speech fallback if server TTS is rate-limited/unavailable
          const canUseBrowserTts =
            typeof window !== 'undefined' &&
            'speechSynthesis' in window &&
            typeof SpeechSynthesisUtterance !== 'undefined';
          if (canUseBrowserTts && !startedPlaying) {
            try {
              window.speechSynthesis.cancel();
              const utter = new SpeechSynthesisUtterance(textToSynthesize);
              const isArabicText = /[\u0600-\u06FF]/.test(textToSynthesize);
              utter.lang = isArabicText ? 'ar-EG' : settings.appLanguage || 'en-US';
              utter.rate = 1.05;
              setTtsLoadingId(null);
              setTtsMessageId(messageId);
              setTtsIsPlaying(true);
              await new Promise<void>((resolve) => {
                utter.onend = () => resolve();
                utter.onerror = () => resolve();
                window.speechSynthesis.speak(utter);
              });
              if (token === ttsTokenRef.current) {
                setTtsIsPlaying(false);
                setTtsMessageId(null);
                releaseAudioChannel('chat-tts');
              }
              return;
            } catch {
              // Fall through to error notice
            }
          }
          setComposerNotice(
            err instanceof Error ? err.message : 'تعذر تشغيل القراءة الصوتية.',
          );
          setTtsIsPlaying(false);
          setTtsMessageId(null);
          releaseAudioChannel('chat-tts');
        }
      } finally {
        if (ttsAbortRef.current === controller) {
          ttsAbortRef.current = null;
        }
        if (token === ttsTokenRef.current) {
          setTtsLoadingId(null);
        }
      }
    },
    [settings.voiceName, settings.volumeBoost, settings.appLanguage, stopAudioPlayback],
  );

  const handleNewChat = useCallback(() => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
    }
    stopAudioPlayback();
    setLiveVoiceOpen(false);
    setLiveVoiceMinimized(false);
    setActiveConversationId(null);
    setInChatSearchOpen(false);
    setInChatSearchQuery('');
    setInputText('');
    setAttachments([]);
    setComposerNotice(null);
    textareaRef.current?.focus();
  }, [isStreaming, stopAudioPlayback]);

  const refreshLongTermMemory = useCallback(
    async (userText?: string, assistantText?: string, convTitle?: string) => {
      const u = (userText || '').trim();
      const a = (assistantText || '').trim();
      if (!u && !a) return;
      try {
        const resp = await fetch('/api/memory/summarize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            existingMemory: longTermMemoryRef.current,
            userName: userProfile.displayName,
            conversationTitle: convTitle,
            userText: u,
            assistantText: a,
          }),
        });
        if (!resp.ok) return;
        const data = (await resp.json()) as { memory?: string };
        const nextMem = (data?.memory || '').trim();
        if (nextMem && nextMem !== longTermMemoryRef.current) {
          setLongTermMemory(nextMem);
        }
      } catch {
        // Non-blocking background memory update
      }
    },
    [userProfile.displayName],
  );

  const syncTurnToCloud = useCallback(
    async (
      conv: Conversation,
      userMsg?: ChatMessage,
      assistantMsg?: ChatMessage,
    ) => {
      if (userProfile.authMethod === 'guest' || !auth.currentUser) return;
      const uid = auth.currentUser.uid;
      try {
        await saveConversationToFirestore(uid, conv);
        if (userMsg) {
          await saveMessageToFirestore(uid, conv.id, userMsg);
        }
        if (assistantMsg && assistantMsg.text.trim()) {
          await saveMessageToFirestore(uid, conv.id, assistantMsg);
        }
      } catch {
        // Error handler already logged context if permission failure
      }
    },
    [userProfile.authMethod],
  );

  const streamAssistantReply = useCallback(
    async (
      conversationId: string,
      historyForApi: ChatMessage[],
      assistantMessageId: string,
      convSnapshot?: Conversation,
      latestUserMsg?: ChatMessage,
    ) => {
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsStreaming(true);

      let finalAssistantText = '';
      let hadError = false;

      try {
        const payloadMessages = historyForApi.map((m) => ({
          role: m.role,
          text: m.text,
          attachments: m.attachments?.map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
            kind: a.kind,
            data: a.data,
            textContent: a.textContent,
          })),
        }));

        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: payloadMessages,
            tone: settings.tone,
            voiceName: settings.voiceName,
            appLanguage: settings.appLanguage,
            customInstruction: settings.customInstruction,
            memoryContext: crossSessionMemory,
            appContext: appContextSummary,
            userProfile,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          let errMsg =
            response.status === 429
              ? 'لقد تجاوزت الحد الاقصى'
              : 'تعذر الحصول على رد من الخادم.';
          try {
            const errJson = await response.json();
            if (errJson?.error) {
              errMsg =
                errJson.error.includes('429') ||
                errJson.error.includes('quota') ||
                errJson.error.includes('limit')
                  ? 'لقد تجاوزت الحد الاقصى'
                  : errJson.error;
            }
          } catch {
            // Keep default error
          }
          throw new Error(errMsg);
        }

        const reader = response.body?.getReader();
        if (!reader) {
          throw new Error('لم يتم استلام بث البيانات من الخادم.');
        }

        const decoder = new TextDecoder('utf-8');
        let buffer = '';

        while (true) {
          if (controller.signal.aborted) break;
          const { done, value } = await reader.read();
          if (done || controller.signal.aborted) break;

          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split('\n\n');
          buffer = parts.pop() || '';

          for (const part of parts) {
            const lines = part.split('\n');
            for (const line of lines) {
              if (!line.startsWith('data: ')) continue;
              const rawJson = line.slice(6).trim();
              if (!rawJson) continue;

              let parsed: { text?: string; done?: boolean; error?: string };
              try {
                parsed = JSON.parse(rawJson);
              } catch {
                continue;
              }

              if (parsed.error) {
                throw new Error(parsed.error);
              }

              if (parsed.text) {
                finalAssistantText += parsed.text;
                setConversations((prev) =>
                  prev.map((conv) => {
                    if (conv.id !== conversationId) return conv;
                    return {
                      ...conv,
                      updatedAt: Date.now(),
                      messages: conv.messages.map((m) =>
                        m.id === assistantMessageId
                          ? { ...m, text: m.text + parsed.text }
                          : m,
                      ),
                    };
                  }),
                );
              }
            }
          }
        }
      } catch (err) {
        hadError = true;
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : 'حدث خطأ أثناء توليد الإجابة. يرجى المحاولة مرة أخرى.';
        setConversations((prev) =>
          prev.map((conv) => {
            if (conv.id !== conversationId) return conv;
            return {
              ...conv,
              messages: conv.messages.map((m) =>
                m.id === assistantMessageId ? { ...m, error: message } : m,
              ),
            };
          }),
        );
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setIsStreaming(false);
        if (!hadError && finalAssistantText.trim()) {
          if (convSnapshot) {
            syncTurnToCloud(convSnapshot, latestUserMsg, {
              id: assistantMessageId,
              role: 'assistant',
              text: finalAssistantText,
              createdAt: Date.now(),
            });
          }
          refreshLongTermMemory(
            latestUserMsg?.text ||
              historyForApi[historyForApi.length - 1]?.text,
            finalAssistantText,
            convSnapshot?.title,
          );
          if (settings.autoSpeakReplies) {
            playTtsForText(assistantMessageId, finalAssistantText);
          }
          if (
            settings.notificationsEnabled &&
            typeof document !== 'undefined' &&
            document.hidden &&
            typeof window !== 'undefined' &&
            'Notification' in window &&
            Notification.permission === 'granted'
          ) {
            try {
              new Notification('YOU & ME', {
                body: finalAssistantText.trim().slice(0, 120),
              });
            } catch {
              // Ignore browser notification errors
            }
          }
        }
      }
    },
    [
      appContextSummary,
      crossSessionMemory,
      playTtsForText,
      refreshLongTermMemory,
      settings.appLanguage,
      settings.autoSpeakReplies,
      settings.customInstruction,
      settings.notificationsEnabled,
      settings.tone,
      settings.voiceName,
      syncTurnToCloud,
      userProfile,
    ],
  );

  const sendMessage = useCallback(async () => {
    if (isStreaming || isActiveChatLocked) return;
    const textToSend = inputText.trim();
    const queuedAttachments = attachments;

    if (!textToSend && queuedAttachments.length === 0) return;

    setComposerNotice(null);
    setInputText('');
    setAttachments([]);

    const now = Date.now();
    const userMessage: ChatMessage = {
      id: createId(),
      role: 'user',
      text: textToSend,
      createdAt: now,
      attachments:
        queuedAttachments.length > 0 ? queuedAttachments : undefined,
    };
    const assistantMessage: ChatMessage = {
      id: createId(),
      role: 'assistant',
      text: '',
      createdAt: now + 1,
    };

    let targetConvId = activeConversationId;
    let nextHistory: ChatMessage[] = [];
    let convSnapshot: Conversation | undefined;

    if (!targetConvId) {
      targetConvId = createId();
      const newConv: Conversation = {
        id: targetConvId,
        title: deriveTitle(textToSend, queuedAttachments[0]?.name),
        createdAt: now,
        updatedAt: now,
        projectId: activeProjectId,
        messages: [userMessage, assistantMessage],
      };
      convSnapshot = newConv;
      nextHistory = [userMessage];
      setConversations((prev) => [newConv, ...prev]);
      setActiveConversationId(targetConvId);
    } else {
      const existing = conversations.find((c) => c.id === targetConvId);
      const priorMessages = (existing?.messages ?? []).filter(
        (m) =>
          !m.error &&
          (m.text.trim().length > 0 || (m.attachments?.length ?? 0) > 0),
      );
      nextHistory = [...priorMessages, userMessage];
      const nextTitle =
        existing && existing.messages.length === 0
          ? deriveTitle(textToSend, queuedAttachments[0]?.name)
          : existing?.title || deriveTitle(textToSend);
      if (existing) {
        convSnapshot = {
          ...existing,
          title: nextTitle,
          updatedAt: now,
        };
      }
      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== targetConvId) return conv;
          return {
            ...conv,
            title:
              conv.messages.length === 0
                ? deriveTitle(textToSend, queuedAttachments[0]?.name)
                : conv.title,
            updatedAt: now,
            messages: [...conv.messages, userMessage, assistantMessage],
          };
        }),
      );
    }

    const imgPromptMatch = textToSend.match(/^(انشئ|صمم|رسم|توليد|اصنع|توضيح|تعديل)\s+(صورة|صوره)\s*(عن|لـ|للـ)?\s*(.+)?/i);
    if (imgPromptMatch) {
      setIsStreaming(true);
      const waitingPhrases = [
        'جاري الإنشاء... جاري رسم التفاصيل الدقيقة...',
        'جاري الإنشاء... تنسيق الألوان والإضاءة...',
        'جاري الإنشاء... إضافة اللمسات الإبداعية...',
        'جاري الإنشاء... تحسين الدقة والتوضيح...',
        'جاري الإنشاء... لحظات إبداعية...',
      ];
      let phraseIdx = 0;
      const interval = setInterval(() => {
        phraseIdx = (phraseIdx + 1) % waitingPhrases.length;
        setConversations((prev) =>
          prev.map((conv) => {
            if (conv.id !== targetConvId) return conv;
            return {
              ...conv,
              messages: conv.messages.map((m) =>
                m.id === assistantMessage.id ? { ...m, text: waitingPhrases[phraseIdx] } : m,
              ),
            };
          }),
        );
      }, 1200);

      try {
        const resp = await fetch('/api/generate-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: textToSend }),
        });
        const data = await resp.json();
        clearInterval(interval);

        if (!resp.ok || !data?.imageBase64) {
          throw new Error(data?.error || 'تعذر توليد الصورة.');
        }

        setConversations((prev) =>
          prev.map((conv) => {
            if (conv.id !== targetConvId) return conv;
            return {
              ...conv,
              messages: conv.messages.map((m) =>
                m.id === assistantMessage.id ? { ...m, text: 'تم الانتهاء' } : m,
              ),
            };
          }),
        );

        await new Promise((r) => setTimeout(r, 2500));

        const generatedAtt: ChatAttachment = {
          id: createId(),
          name: 'generated_image.jpg',
          mimeType: 'image/jpeg',
          size: data.imageBase64.length,
          kind: 'image',
          data: data.imageBase64,
          previewUrl: `data:image/jpeg;base64,${data.imageBase64}`,
        };

        setConversations((prev) =>
          prev.map((conv) => {
            if (conv.id !== targetConvId) return conv;
            return {
              ...conv,
              messages: conv.messages.map((m) =>
                m.id === assistantMessage.id
                  ? {
                      ...m,
                      text: 'تم الإنشاء بنجاح ✨',
                      attachments: [generatedAtt],
                    }
                  : m,
              ),
            };
          }),
        );

        if (convSnapshot) {
          syncTurnToCloud(convSnapshot, userMessage, {
            ...assistantMessage,
            text: `تم إنشاء صورة: ${textToSend.slice(0, 180)} ✨`,
          });
        }
        refreshLongTermMemory(
          textToSend,
          `تم إنشاء صورة المطلوبة: ${textToSend}`,
          convSnapshot?.title,
        );
      } catch (err) {
        clearInterval(interval);
        setConversations((prev) =>
          prev.map((conv) => {
            if (conv.id !== targetConvId) return conv;
            return {
              ...conv,
              messages: conv.messages.map((m) =>
                m.id === assistantMessage.id
                  ? { ...m, error: err instanceof Error ? err.message : 'تعذر توليد الصورة.' }
                  : m,
              ),
            };
          }),
        );
      } finally {
        setIsStreaming(false);
      }
      return;
    }

    await streamAssistantReply(
      targetConvId,
      nextHistory,
      assistantMessage.id,
      convSnapshot,
      userMessage,
    );
  }, [
    activeConversationId,
    activeProjectId,
    attachments,
    conversations,
    inputText,
    isActiveChatLocked,
    isStreaming,
    refreshLongTermMemory,
    streamAssistantReply,
    syncTurnToCloud,
  ]);

  const handleVoiceTurnRecorded = useCallback(
    (userText: string, assistantText: string) => {
      if (!userText && !assistantText) return;
      const now = Date.now();
      const newMsgs: ChatMessage[] = [];
      let uMsg: ChatMessage | undefined;
      let aMsg: ChatMessage | undefined;
      if (userText) {
        uMsg = {
          id: createId(),
          role: 'user',
          text: userText,
          createdAt: now,
        };
        newMsgs.push(uMsg);
      }
      if (assistantText) {
        aMsg = {
          id: createId(),
          role: 'assistant',
          text: assistantText,
          createdAt: now + 1,
        };
        newMsgs.push(aMsg);
      }

      if (!activeConversationId) {
        const newId = createId();
        const conv: Conversation = {
          id: newId,
          title: deriveTitle(userText || assistantText),
          createdAt: now,
          updatedAt: now,
          projectId: activeProjectId,
          messages: newMsgs,
        };
        setConversations((prev) => [conv, ...prev]);
        setActiveConversationId(newId);
        syncTurnToCloud(conv, uMsg, aMsg);
      } else {
        const existing = conversations.find(
          (c) => c.id === activeConversationId,
        );
        if (existing) {
          syncTurnToCloud(
            {
              ...existing,
              title:
                existing.messages.length === 0
                  ? deriveTitle(userText || assistantText)
                  : existing.title,
              updatedAt: now,
            },
            uMsg,
            aMsg,
          );
        }
        setConversations((prev) =>
          prev.map((conv) => {
            if (conv.id !== activeConversationId) return conv;
            return {
              ...conv,
              title:
                conv.messages.length === 0
                  ? deriveTitle(userText || assistantText)
                  : conv.title,
              updatedAt: now,
              messages: [...conv.messages, ...newMsgs],
            };
          }),
        );
      }
      refreshLongTermMemory(userText, assistantText);
    },
    [
      activeConversationId,
      activeProjectId,
      conversations,
      refreshLongTermMemory,
      syncTurnToCloud,
    ],
  );

  const handleRegenerate = useCallback(
    async (assistantMsgId: string) => {
      if (isStreaming || !activeConversation) return;
      const idx = activeConversation.messages.findIndex(
        (m) => m.id === assistantMsgId,
      );
      if (idx <= 0) return;

      const historyUpToUser = activeConversation.messages
        .slice(0, idx)
        .filter((m) => !m.error);

      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== activeConversation.id) return conv;
          return {
            ...conv,
            updatedAt: Date.now(),
            messages: conv.messages.map((m) =>
              m.id === assistantMsgId
                ? { ...m, text: '', error: undefined }
                : m,
            ),
          };
        }),
      );

      await streamAssistantReply(
        activeConversation.id,
        historyUpToUser,
        assistantMsgId,
        activeConversation,
      );
    },
    [activeConversation, isStreaming, streamAssistantReply],
  );

  const handleStopStreaming = useCallback(() => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
    if (activeConversation) {
      const lastMsg = activeConversation.messages[activeConversation.messages.length - 1];
      if (lastMsg && lastMsg.role === 'assistant') {
        setStoppedMessageIds((prev) => new Set(prev).add(lastMsg.id));
      }
    }
  }, [activeConversation]);

  const handleTogglePinConversation = useCallback(
    (id: string) => {
      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== id) return conv;
          const updated = { ...conv, pinned: !conv.pinned };
          if (userProfile.authMethod !== 'guest' && auth.currentUser) {
            saveConversationToFirestore(auth.currentUser.uid, updated).catch(
              () => {},
            );
          }
          return updated;
        }),
      );
    },
    [userProfile.authMethod],
  );

  const handleRenameConversation = useCallback(
    (id: string, nextTitle: string) => {
      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== id) return conv;
          const updated = { ...conv, title: nextTitle };
          if (userProfile.authMethod !== 'guest' && auth.currentUser) {
            saveConversationToFirestore(auth.currentUser.uid, updated).catch(
              () => {},
            );
          }
          return updated;
        }),
      );
    },
    [userProfile.authMethod],
  );

  const handleDeleteConversation = useCallback(
    (id: string) => {
      if (userProfile.authMethod !== 'guest' && auth.currentUser) {
        deleteConversationFromFirestore(auth.currentUser.uid, id).catch(
          () => {},
        );
      }
      setConversations((prev) => {
        const remaining = prev.filter((c) => c.id !== id);
        if (activeConversationId === id) {
          setActiveConversationId(remaining[0]?.id ?? null);
        }
        return remaining;
      });
    },
    [activeConversationId, userProfile.authMethod],
  );

  const handleCreateProject = useCallback(
    (name: string) => {
      const newProj: Project = {
        id: createId(),
        name,
        instruction: '',
        createdAt: Date.now(),
      };
      setProjects((prev) => [newProj, ...prev]);
      setActiveProjectId(newProj.id);
      if (userProfile.authMethod !== 'guest' && auth.currentUser) {
        saveProjectToFirestore(auth.currentUser.uid, newProj).catch(() => {});
      }
    },
    [userProfile.authMethod],
  );

  const handleDeleteProject = useCallback(
    (projectId: string) => {
      if (userProfile.authMethod !== 'guest' && auth.currentUser) {
        deleteProjectFromFirestore(auth.currentUser.uid, projectId).catch(
          () => {},
        );
      }
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      setConversations((prev) =>
        prev.map((c) => {
          if (c.projectId !== projectId) return c;
          const updated = { ...c, projectId: null };
          if (userProfile.authMethod !== 'guest' && auth.currentUser) {
            saveConversationToFirestore(auth.currentUser.uid, updated).catch(
              () => {},
            );
          }
          return updated;
        }),
      );
      if (activeProjectId === projectId) {
        setActiveProjectId(null);
      }
    },
    [activeProjectId, userProfile.authMethod],
  );

  const handleRequestLockToggle = useCallback((conv: Conversation) => {
    if (conv.lockedPin) {
      setLockModalTarget({ conv, mode: 'unlock' });
    } else {
      setLockModalTarget({ conv, mode: 'lock' });
    }
  }, []);

  const handleShareConversation = async () => {
    setMoreMenuOpen(false);
    if (!activeConversation || activeConversation.messages.length === 0) {
      setComposerNotice('لا توجد رسائل لمشاركتها بعد.');
      return;
    }

    const formatted = activeConversation.messages
      .filter((m) => !m.error && m.text)
      .map((m) => `${m.role === 'user' ? 'أنت' : 'YOU & ME'}:\n${m.text}`)
      .join('\n\n');

    try {
      if (navigator.share) {
        await navigator.share({
          title: activeConversation.title,
          text: formatted,
        });
      } else {
        await navigator.clipboard.writeText(formatted);
        setComposerNotice('تم نسخ المحادثة للمشاركة.');
      }
    } catch {
      // User cancelled share or clipboard blocked
    }
  };

  const handleAdjustVolume = (delta: number) => {
    setSettings((prev) => {
      const next = Math.max(
        0.2,
        Math.min(2.5, Number((prev.volumeBoost + delta).toFixed(2))),
      );
      return { ...prev, volumeBoost: next };
    });
  };

  const queueFiles = async (files: File[]) => {
    if (files.length === 0) return;
    const errors: string[] = [];
    const added: ChatAttachment[] = [];

    for (const file of files.slice(0, 5)) {
      if (file.size > 15 * 1024 * 1024) {
        errors.push(`حجم الملف "${file.name}" يتجاوز 15 ميجابايت.`);
        continue;
      }
      try {
        const att = await fileToAttachment(file);
        added.push(att);
      } catch (err) {
        errors.push(
          err instanceof Error ? err.message : `تعذر إرفاق "${file.name}".`,
        );
      }
    }

    if (added.length > 0) {
      setAttachments((prev) => [...prev, ...added].slice(0, 5));
    }
    setComposerNotice(errors.length > 0 ? errors[0] : null);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    await queueFiles(files);
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFiles(false);
    const files = Array.from(e.dataTransfer?.files || []);
    await queueFiles(files);
  };

  const handlePaste = async (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imageItems = items.filter((item) => item.type.startsWith('image/'));
    if (imageItems.length === 0) return;

    e.preventDefault();
    const files = imageItems
      .map((item) => item.getAsFile())
      .filter((f): f is File => Boolean(f));
    await queueFiles(files);
  };

  const startMicVisualizer = useCallback((existingStream?: MediaStream) => {
    const setupAnalyser = (stream: MediaStream) => {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        const ctx = new AudioCtx();
        micAnalyserCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        src.connect(analyser);
        micAnalyserRef.current = analyser;
      } catch {
        // Fallback to pulse ref
      }
    };

    if (existingStream) {
      setupAnalyser(existingStream);
    }

    if (micVisualizerTimerRef.current !== null) {
      window.clearInterval(micVisualizerTimerRef.current);
    }
    const bins = new Uint8Array(32);
    micVisualizerTimerRef.current = window.setInterval(() => {
      let level = 0;
      if (micAnalyserRef.current) {
        micAnalyserRef.current.getByteFrequencyData(bins);
        let sum = 0;
        const count = Math.min(bins.length, micAnalyserRef.current.frequencyBinCount);
        for (let i = 0; i < count; i++) sum += bins[i];
        level = Math.min(1, (sum / Math.max(1, count * 255)) * 2.8);
      } else {
        micWavePhaseRef.current += 0.45;
        const isActivelySpeaking = Date.now() < micSpeechActiveUntilRef.current;
        if (isActivelySpeaking) {
          const wave =
            0.38 +
            0.58 *
              Math.abs(Math.sin(micWavePhaseRef.current)) *
              (0.65 + 0.35 * Math.cos(micWavePhaseRef.current * 1.7));
          micSpeechPulseRef.current = Math.max(micSpeechPulseRef.current * 0.78, wave);
        } else {
          micSpeechPulseRef.current = Math.max(0.05, micSpeechPulseRef.current * 0.72);
        }
        level = micSpeechPulseRef.current;
      }
      // Shift dots rightward: new level enters on the left, older dots slide right
      setMicDotLevels((prev) => [level, ...prev.slice(0, prev.length - 1)]);
    }, 75);
  }, []);

  const handleToggleVoiceDictation = async () => {
    if (isRecording) {
      playMicSound(false);
      stopVoiceDictation();
      return;
    }
    playMicSound(true);

    const transcribeBlob = async (blob: Blob, isFinal: boolean, sessionToken: number) => {
      if (blob.size < 350) return;
      if (!isFinal && (liveTranscribeBusyRef.current || sessionToken !== micRequestTokenRef.current)) return;
      liveTranscribeBusyRef.current = true;
      if (isFinal) setIsTranscribing(true);
      try {
        const audioBase64 = await blobToBase64(blob);
        const resp = await fetch('/api/transcribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            audioBase64,
            mimeType: blob.type || 'audio/webm',
            language: settings.appLanguage,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          if (isFinal) {
            throw new Error(data?.error || 'تعذر تحويل الصوت إلى نص.');
          }
          return;
        }
        if (!isFinal && sessionToken !== micRequestTokenRef.current) return;
        if (data?.text && String(data.text).trim()) {
          const cleanText = String(data.text).trim();
          const base = preDictationTextRef.current;
          setInputText(base ? mergeTranscriptSegments([base, cleanText]) : cleanText);
          textareaRef.current?.focus();
        }
      } catch (err) {
        if (isFinal) {
          setComposerNotice(
            err instanceof Error ? err.message : 'فشل تحويل الصوت إلى نص.',
          );
        }
      } finally {
        liveTranscribeBusyRef.current = false;
        if (isFinal) setIsTranscribing(false);
      }
    };

    const startMediaRecorderFallback = async (existingToken?: number) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setComposerNotice('المتصفح الحالي لا يدعم التسجيل الصوتي.');
        return;
      }
      claimAudioChannel('chat-mic');
      const token = existingToken ?? ++micRequestTokenRef.current;

      try {
        setComposerNotice(null);
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        if (token !== micRequestTokenRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        micStreamRef.current = stream;
        startMicVisualizer(stream);
        const mimeType =
          typeof MediaRecorder !== 'undefined' &&
          MediaRecorder.isTypeSupported('audio/webm')
            ? 'audio/webm'
            : 'audio/mp4';
        const recorder = new MediaRecorder(stream, { mimeType });
        audioChunksRef.current = [];
        liveTranscribeBusyRef.current = false;

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };

        if (liveTranscribeTimerRef.current !== null) {
          window.clearInterval(liveTranscribeTimerRef.current);
        }
        liveTranscribeTimerRef.current = window.setInterval(() => {
          if (token !== micRequestTokenRef.current) return;
          if (audioChunksRef.current.length === 0) return;
          const partialBlob = new Blob(audioChunksRef.current, { type: mimeType });
          transcribeBlob(partialBlob, false, token).catch(() => {});
        }, 2300);

        recorder.onstop = async () => {
          if (liveTranscribeTimerRef.current !== null) {
            window.clearInterval(liveTranscribeTimerRef.current);
            liveTranscribeTimerRef.current = null;
          }
          stream.getTracks().forEach((t) => t.stop());
          micStreamRef.current = null;
          stopMicVisualizer();
          releaseAudioChannel('chat-mic');
          const fullBlob = new Blob(audioChunksRef.current, { type: mimeType });
          await transcribeBlob(fullBlob, true, token);
        };

        mediaRecorderRef.current = recorder;
        recorder.start(1800);
        setIsRecording(true);
      } catch {
        stopMicVisualizer();
        releaseAudioChannel('chat-mic');
        setComposerNotice(
          'يرجى السماح بالوصول إلى الميكروفون لاستخدام الإملاء الصوتي.',
        );
      }
    };

    preDictationTextRef.current = inputText.trim();

    const SpeechRecognitionAPI =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (SpeechRecognitionAPI) {
      const token = ++micRequestTokenRef.current;
      claimAudioChannel('chat-mic');

      let receivedResult = false;
      let switchedToFallback = false;
      let watchdogTimer: number | null = null;

      const clearWatchdog = () => {
        if (watchdogTimer !== null) {
          window.clearTimeout(watchdogTimer);
          watchdogTimer = null;
        }
      };

      const switchToServerFallback = () => {
        if (switchedToFallback || token !== micRequestTokenRef.current) return;
        switchedToFallback = true;
        clearWatchdog();
        try {
          const activeRec = (window as any).__activeSpeechRecognition;
          if (activeRec) {
            activeRec.onresult = null;
            activeRec.onerror = null;
            activeRec.onend = null;
            activeRec.stop();
            (window as any).__activeSpeechRecognition = null;
          }
        } catch {
          // Ignore
        }
        startMediaRecorderFallback(token).catch(() => {});
      };

      try {
        const recognition = new SpeechRecognitionAPI();
        recognition.lang =
          settings.appLanguage === 'ar'
            ? 'ar-EG'
            : settings.appLanguage === 'en'
              ? 'en-US'
              : settings.appLanguage;
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        recognition.onaudiostart = () => {
          micSpeechActiveUntilRef.current = Date.now() + 450;
        };
        recognition.onsoundstart = () => {
          micSpeechActiveUntilRef.current = Date.now() + 850;
          micSpeechPulseRef.current = Math.max(micSpeechPulseRef.current, 0.72);
        };
        recognition.onspeechstart = () => {
          micSpeechActiveUntilRef.current = Date.now() + 1100;
          micSpeechPulseRef.current = Math.max(micSpeechPulseRef.current, 0.92);
        };
        recognition.onspeechend = () => {
          micSpeechActiveUntilRef.current = Date.now() + 150;
        };

        recognition.onresult = (event: any) => {
          if (token !== micRequestTokenRef.current || switchedToFallback) return;
          receivedResult = true;
          clearWatchdog();
          micSpeechActiveUntilRef.current = Date.now() + 1000;
          micSpeechPulseRef.current = 0.96;

          const finalSegments: string[] = [];
          const interimSegments: string[] = [];
          for (let i = 0; i < event.results.length; ++i) {
            const resItem = event.results[i];
            const transcript = String(resItem?.[0]?.transcript || '').trim();
            if (!transcript) continue;
            if (resItem.isFinal) {
              finalSegments.push(transcript);
            } else {
              interimSegments.push(transcript);
            }
          }
          const mergedFinal = mergeTranscriptSegments(finalSegments);
          const mergedInterim = mergeTranscriptSegments(interimSegments);
          const spoken = mergeTranscriptSegments(
            [preDictationTextRef.current, mergedFinal, mergedInterim].filter(
              Boolean,
            ),
          );
          if (spoken) {
            setInputText(spoken);
            textareaRef.current?.focus();
          }
        };

        recognition.onerror = (ev: any) => {
          if (token !== micRequestTokenRef.current || switchedToFallback) return;
          clearWatchdog();
          const errCode = ev?.error || '';
          if (errCode === 'not-allowed') {
            stopMicVisualizer();
            setIsRecording(false);
            releaseAudioChannel('chat-mic');
            setComposerNotice(
              'يرجى السماح بالوصول إلى الميكروفون لاستخدام الإملاء الصوتي.',
            );
            return;
          }
          if (!receivedResult || errCode === 'network' || errCode === 'audio-capture' || errCode === 'service-not-allowed' || errCode === 'language-not-supported') {
            switchToServerFallback();
            return;
          }
          stopMicVisualizer();
          setIsRecording(false);
          releaseAudioChannel('chat-mic');
        };

        recognition.onend = () => {
          if (switchedToFallback || token !== micRequestTokenRef.current) return;
          clearWatchdog();
          stopMicVisualizer();
          setIsRecording(false);
          releaseAudioChannel('chat-mic');
        };

        (window as any).__activeSpeechRecognition = recognition;
        // Do NOT open competing getUserMedia stream here — keeps SpeechRecognition unobstructed on Android/desktop!
        startMicVisualizer(undefined);
        recognition.start();
        setIsRecording(true);
        setComposerNotice(null);

        // If browser SpeechRecognition silently captures zero words after 4.5s, auto-switch to MediaRecorder + /api/transcribe
        watchdogTimer = window.setTimeout(() => {
          if (!receivedResult && token === micRequestTokenRef.current) {
            switchToServerFallback();
          }
        }, 4500);
        return;
      } catch {
        clearWatchdog();
        stopMicVisualizer();
      }
    }

    await startMediaRecorderFallback();
  };

  const handleCopyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopiedMessageId(msg.id);
      setTimeout(() => setCopiedMessageId(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleToggleMessageFeedback = (
    messageId: string,
    value: 'up' | 'down',
  ) => {
    if (!activeConversation) return;
    let updatedMsg: ChatMessage | null = null;
    setConversations((prev) =>
      prev.map((conv) => {
        if (conv.id !== activeConversation.id) return conv;
        return {
          ...conv,
          messages: conv.messages.map((m) => {
            if (m.id !== messageId) return m;
            updatedMsg = {
              ...m,
              feedback: m.feedback === value ? undefined : value,
            };
            return updatedMsg;
          }),
        };
      }),
    );
    if (
      updatedMsg &&
      userProfile.authMethod !== 'guest' &&
      auth.currentUser
    ) {
      saveMessageToFirestore(
        auth.currentUser.uid,
        activeConversation.id,
        updatedMsg,
      ).catch(() => {});
    }
  };

  const handleShareSingleMessage = async (msg: ChatMessage) => {
    if (!msg.text.trim()) return;
    try {
      if (navigator.share) {
        await navigator.share({
          title: activeConversation?.title || 'YOU & ME',
          text: msg.text,
        });
      } else {
        await navigator.clipboard.writeText(msg.text);
        setComposerNotice(copy.messageShareCopied);
      }
    } catch {
      // Ignore share cancellation
    }
  };

  const handleToggleTts = (msg: ChatMessage) => {
    if (ttsMessageId === msg.id) {
      stopAudioPlayback();
      return;
    }
    playTtsForText(msg.id, msg.text);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleUpdateProfileName = useCallback(
    async (nextName: string) => {
      const trimmed = nextName.trim().slice(0, 40);
      if (!trimmed) return;
      const updatedProfile: UserSessionProfile = {
        ...userProfile,
        displayName: trimmed,
        firstName:
          deriveFirstName(trimmed, userProfile.email, userProfile.phoneNumber) ||
          trimmed,
      };
      setUserProfile(updatedProfile);
      if (userProfile.authMethod === 'guest') {
        try {
          localStorage.setItem(GUEST_NAME_STORAGE_KEY, trimmed);
        } catch {
          // Ignore storage error
        }
        syncLeaderboardParticipant(updatedProfile).catch(() => {});
      } else if (auth.currentUser) {
        await updateProfile(auth.currentUser, { displayName: trimmed }).catch(
          () => {},
        );
        await syncUserProfileToFirestore(updatedProfile);
      } else {
        saveTransferredSessionProfile(updatedProfile);
      }
    },
    [userProfile],
  );

  const handleSignOut = async () => {
    const previousMethod = userProfile.authMethod;
    cloudHydratedUidRef.current = null;
    activeHydratedScopeRef.current = 'guest';
    clearTransferredSessionProfile();
    try {
      await signOut(auth);
    } catch {
      // Ignore
    }
    try {
      localStorage.removeItem(AUTH_SKIPPED_STORAGE_KEY);
      localStorage.removeItem(GUEST_NAME_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setUnlockedChatIds(new Set());
    setUserProfile(getGuestProfileTemplate());
    const guestConvs = previousMethod !== 'guest' ? loadStoredConversations('guest') : [];
    setConversations(guestConvs);
    setProjects(previousMethod !== 'guest' ? loadStoredProjects('guest') : []);
    setSettings(previousMethod !== 'guest' ? loadStoredSettings('guest') : DEFAULT_SETTINGS);
    setLongTermMemory(previousMethod !== 'guest' ? loadStoredLongTermMemory('guest') : '');
    setActiveProjectId(null);
    setActiveConversationId(guestConvs[0]?.id ?? null);
    setAuthSkipped(false);
    setShowAuthModal(true);
  };

  const handleDeleteAccount = async () => {
    if (userProfile.authMethod === 'guest' || !auth.currentUser) {
      const deletedTransferredUid = userProfile.uid;
      cloudHydratedUidRef.current = null;
      activeHydratedScopeRef.current = 'guest';
      clearTransferredSessionProfile();
      try {
        localStorage.removeItem(AUTH_SKIPPED_STORAGE_KEY);
        localStorage.removeItem(GUEST_NAME_STORAGE_KEY);
        localStorage.removeItem(GUEST_PHOTO_STORAGE_KEY);
        localStorage.removeItem(CONVERSATIONS_STORAGE_KEY);
        localStorage.removeItem(PROJECTS_STORAGE_KEY);
        localStorage.removeItem(SETTINGS_STORAGE_KEY);
        localStorage.removeItem(LONG_TERM_MEMORY_STORAGE_KEY);
        if (deletedTransferredUid && deletedTransferredUid !== 'guest') {
          localStorage.removeItem(getScopedStorageKey(CONVERSATIONS_STORAGE_KEY, deletedTransferredUid));
          localStorage.removeItem(getScopedStorageKey(PROJECTS_STORAGE_KEY, deletedTransferredUid));
          localStorage.removeItem(getScopedStorageKey(SETTINGS_STORAGE_KEY, deletedTransferredUid));
          localStorage.removeItem(getScopedStorageKey(LONG_TERM_MEMORY_STORAGE_KEY, deletedTransferredUid));
        }
      } catch {
        // Ignore
      }
      setUnlockedChatIds(new Set());
      setUserProfile(getGuestProfileTemplate());
      setConversations([]);
      setProjects([]);
      setSettings(DEFAULT_SETTINGS);
      setLongTermMemory('');
      setActiveProjectId(null);
      setActiveConversationId(null);
      setAuthSkipped(false);
      setShowAuthModal(true);
      return { ok: true };
    }

    const deletedUid = userProfile.uid;
    const res = await deleteAccountAndData();
    if (res.ok) {
      cloudHydratedUidRef.current = null;
      activeHydratedScopeRef.current = 'guest';
      try {
        localStorage.removeItem(AUTH_SKIPPED_STORAGE_KEY);
        localStorage.removeItem(GUEST_NAME_STORAGE_KEY);
        if (deletedUid && deletedUid !== 'guest') {
          localStorage.removeItem(getScopedStorageKey(CONVERSATIONS_STORAGE_KEY, deletedUid));
          localStorage.removeItem(getScopedStorageKey(PROJECTS_STORAGE_KEY, deletedUid));
          localStorage.removeItem(getScopedStorageKey(SETTINGS_STORAGE_KEY, deletedUid));
          localStorage.removeItem(getScopedStorageKey(LONG_TERM_MEMORY_STORAGE_KEY, deletedUid));
        }
      } catch {
        // Ignore
      }
      setUnlockedChatIds(new Set());
      setUserProfile(getGuestProfileTemplate());
      const guestConvs = loadStoredConversations('guest');
      setConversations(guestConvs);
      setProjects(loadStoredProjects('guest'));
      setSettings(loadStoredSettings('guest'));
      setLongTermMemory(loadStoredLongTermMemory('guest'));
      setActiveProjectId(null);
      setActiveConversationId(guestConvs[0]?.id ?? null);
      setAuthSkipped(false);
      setShowAuthModal(true);
    }
    return res;
  };

  const handleBuildTransferBundle = useCallback(
    (transferKind: 'app' | 'account' = 'app'): AppTransferBundle => {
      return {
        version: 1,
        createdAt: Date.now(),
        transferKind,
        senderProfile: {
          uid: userProfile.uid,
          displayName: userProfile.displayName,
          firstName: userProfile.firstName,
          email: userProfile.email,
          phoneNumber: userProfile.phoneNumber,
          photoUrl: userProfile.photoUrl,
          authMethod: userProfile.authMethod,
        },
        settings: { ...settings },
        conversations: conversations.map((c) => ({
          ...c,
          messages: c.messages.filter((m) => !m.error),
        })),
        projects: [...projects],
        longTermMemory,
        activeConversationId,
        activeProjectId,
        knownEmails: [...knownEmails],
        draftText: inputText,
      };
    },
    [
      activeConversationId,
      activeProjectId,
      conversations,
      inputText,
      knownEmails,
      longTermMemory,
      projects,
      settings,
      userProfile,
    ],
  );

  const handleImportTransferBundle = useCallback(
    async (bundle: AppTransferBundle) => {
      if (!bundle || typeof bundle !== 'object') return;

      const incomingSettings = bundle.settings || DEFAULT_SETTINGS;
      const boostNum = Number(incomingSettings.volumeBoost);
      const nextSettings: AppSettings = {
        theme:
          incomingSettings.theme === 'light' ||
          incomingSettings.theme === 'dark' ||
          incomingSettings.theme === 'system'
            ? incomingSettings.theme
            : settings.theme,
        appLanguage:
          typeof incomingSettings.appLanguage === 'string' &&
          incomingSettings.appLanguage.trim()
            ? incomingSettings.appLanguage.trim()
            : settings.appLanguage,
        tone:
          incomingSettings.tone === 'friendly' ||
          incomingSettings.tone === 'concise' ||
          incomingSettings.tone === 'detailed'
            ? incomingSettings.tone
            : settings.tone,
        voiceName:
          typeof incomingSettings.voiceName === 'string' &&
          VALID_VOICE_IDS.has(incomingSettings.voiceName)
            ? incomingSettings.voiceName
            : settings.voiceName,
        autoSpeakReplies: Boolean(incomingSettings.autoSpeakReplies),
        notificationsEnabled: Boolean(incomingSettings.notificationsEnabled),
        customInstruction:
          typeof incomingSettings.customInstruction === 'string'
            ? incomingSettings.customInstruction.slice(0, 2000)
            : '',
        userEmail:
          typeof incomingSettings.userEmail === 'string'
            ? incomingSettings.userEmail
            : settings.userEmail,
        volumeBoost:
          Number.isFinite(boostNum) && boostNum >= 0.2 && boostNum <= 2.5
            ? Number(boostNum.toFixed(2))
            : 1,
        subscriptionTier:
          incomingSettings.subscriptionTier === 'plus' ||
          incomingSettings.subscriptionTier === 'pro' ||
          incomingSettings.subscriptionTier === 'free'
            ? incomingSettings.subscriptionTier
            : 'free',
        selectedApps: Array.isArray(incomingSettings.selectedApps)
          ? incomingSettings.selectedApps
          : settings.selectedApps,
      };

      const incomingProjects = Array.isArray(bundle.projects)
        ? bundle.projects
        : [];
      const projMap = new Map<string, Project>();
      for (const p of projects) projMap.set(p.id, p);
      for (const p of incomingProjects) {
        if (p && p.id) projMap.set(p.id, p);
      }
      const nextProjects = Array.from(projMap.values()).sort(
        (a, b) => b.createdAt - a.createdAt,
      );

      const incomingConvs = Array.isArray(bundle.conversations)
        ? bundle.conversations
        : [];
      const convMap = new Map<string, Conversation>();
      for (const c of conversations) convMap.set(c.id, c);
      for (const c of incomingConvs) {
        if (c && c.id) convMap.set(c.id, c);
      }
      const nextConversations = Array.from(convMap.values()).sort(
        (a, b) => b.updatedAt - a.updatedAt,
      );

      const incomingMemory =
        typeof bundle.longTermMemory === 'string'
          ? bundle.longTermMemory.trim()
          : '';
      const nextMemory = incomingMemory || longTermMemory;

      const nextActiveProjId =
        bundle.activeProjectId &&
        nextProjects.some((p) => p.id === bundle.activeProjectId)
          ? bundle.activeProjectId
          : activeProjectId;

      const nextActiveConvId =
        bundle.activeConversationId &&
        nextConversations.some((c) => c.id === bundle.activeConversationId)
          ? bundle.activeConversationId
          : (nextConversations[0]?.id ?? activeConversationId);

      const senderName = (bundle.senderProfile?.displayName || '').trim();
      const hasCustomSenderName =
        Boolean(senderName) &&
        senderName !== 'ضيف' &&
        senderName.toLowerCase() !== 'guest';

      const senderUid = (bundle.senderProfile?.uid || '').trim();
      const senderPhoto = (bundle.senderProfile?.photoUrl || '').trim();
      const senderEmail = (
        bundle.senderProfile?.email ||
        nextSettings.userEmail ||
        ''
      ).trim();
      const senderPhone = (bundle.senderProfile?.phoneNumber || '').trim();
      const senderMethod = bundle.senderProfile?.authMethod;
      const isAccountTransfer =
        bundle.transferKind === 'account' ||
        (senderMethod && senderMethod !== 'guest');

      let nextProfile: UserSessionProfile = {
        ...userProfile,
        ...(senderEmail ? { email: senderEmail } : {}),
        ...(senderPhone ? { phoneNumber: senderPhone } : {}),
        ...(senderPhoto ? { photoUrl: senderPhoto } : {}),
      };

      // Adopt full signed-in account state onto the receiving device when transferring account
      if (isAccountTransfer && senderMethod && senderMethod !== 'guest' && !auth.currentUser) {
        nextProfile = {
          ...nextProfile,
          uid: senderUid || nextProfile.uid,
          authMethod: senderMethod,
          ...(senderPhoto ? { photoUrl: senderPhoto } : {}),
        };
      } else if (
        userProfile.authMethod === 'guest' &&
        senderMethod === 'guest' &&
        isGuestUid(senderUid)
      ) {
        setStoredGuestUid(senderUid);
        nextProfile = {
          ...nextProfile,
          uid: senderUid,
          ...(senderPhoto ? { photoUrl: senderPhoto } : {}),
        };
      }

      if (hasCustomSenderName) {
        nextProfile = {
          ...nextProfile,
          displayName: senderName.slice(0, 40),
          firstName:
            deriveFirstName(
              senderName,
              nextProfile.email || senderEmail,
              nextProfile.phoneNumber || senderPhone,
            ) || senderName.slice(0, 40),
        };
      }

      const targetScopeUid =
        auth.currentUser
          ? auth.currentUser.uid
          : nextProfile.authMethod !== 'guest' && nextProfile.uid
            ? nextProfile.uid
            : 'guest';
      activeHydratedScopeRef.current = targetScopeUid;

      setUserProfile(nextProfile);

      if (nextProfile.authMethod === 'guest') {
        clearTransferredSessionProfile();
        try {
          if (hasCustomSenderName) {
            localStorage.setItem(GUEST_NAME_STORAGE_KEY, nextProfile.displayName);
          }
          if (nextProfile.photoUrl) {
            localStorage.setItem(GUEST_PHOTO_STORAGE_KEY, nextProfile.photoUrl);
          }
        } catch {
          // Ignore
        }
        syncLeaderboardParticipant(nextProfile).catch(() => {});
      } else if (auth.currentUser) {
        if (hasCustomSenderName) {
          await updateProfile(auth.currentUser, {
            displayName: nextProfile.displayName,
          }).catch(() => {});
        }
        await syncUserProfileToFirestore(nextProfile);
      } else {
        saveTransferredSessionProfile(nextProfile);
      }

      if (Array.isArray(bundle.knownEmails)) {
        for (const em of bundle.knownEmails) {
          if (typeof em === 'string' && em.trim()) {
            setKnownEmails(saveKnownEmail(em));
          }
        }
      }
      if (senderEmail) {
        setKnownEmails(saveKnownEmail(senderEmail));
      }
      if (typeof bundle.draftText === 'string' && bundle.draftText.trim() && !inputText.trim()) {
        setInputText(bundle.draftText);
      }

      setSettings(nextSettings);
      ensureLanguageLoaded(nextSettings.appLanguage);
      setProjects(nextProjects);
      setConversations(nextConversations);
      setLongTermMemory(nextMemory);
      setActiveProjectId(nextActiveProjId ?? null);
      setActiveConversationId(nextActiveConvId ?? null);
      setAuthSkipped(true);
      setShowAuthModal(false);

      // Persist immediately to scoped localStorage
      try {
        localStorage.setItem(AUTH_SKIPPED_STORAGE_KEY, 'true');
        localStorage.setItem(
          getScopedStorageKey(SETTINGS_STORAGE_KEY, targetScopeUid),
          JSON.stringify(nextSettings),
        );
        localStorage.setItem(THEME_STORAGE_KEY, nextSettings.theme);
      } catch {
        // Ignore storage errors
      }
      saveProjectsSafely(nextProjects, targetScopeUid);
      saveConversationsSafely(nextConversations, targetScopeUid);
      saveLongTermMemorySafely(nextMemory, targetScopeUid);

      // If signed into Firebase Auth on the receiving phone, sync everything to Firestore immediately
      if (nextProfile.authMethod !== 'guest' && auth.currentUser) {
        const uid = auth.currentUser.uid;
        saveUserAccountSettingsToFirestore(
          uid,
          nextProfile,
          nextSettings,
          nextActiveConvId ?? null,
          nextActiveProjId ?? null,
          nextMemory,
        ).catch(() => {});
        for (const p of incomingProjects) {
          saveProjectToFirestore(uid, p).catch(() => {});
        }
        for (const c of incomingConvs) {
          saveConversationToFirestore(uid, c)
            .then(() =>
              Promise.all(
                c.messages
                  .filter(
                    (m) =>
                      !m.error &&
                      (m.text.trim() ||
                        (m.attachments && m.attachments.length > 0)),
                  )
                  .map((m) => saveMessageToFirestore(uid, c.id, m)),
              ),
            )
            .catch(() => {});
        }
      }

      setComposerNotice(getAppCopy(nextSettings.appLanguage).qrTransferredSuccess);
    },
    [
      activeConversationId,
      activeProjectId,
      conversations,
      inputText,
      longTermMemory,
      projects,
      settings,
      userProfile,
    ],
  );

  // Capture referral invite parameter (?invite=<uid> or ?ref=<uid>) immediately on mount
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const rawInviter = (
        params.get('invite') ||
        params.get('ref') ||
        ''
      ).trim();
      if (!rawInviter || !/^[a-zA-Z0-9_-]{1,128}$/.test(rawInviter)) return;
      localStorage.setItem(PENDING_INVITER_STORAGE_KEY, rawInviter);
      params.delete('invite');
      params.delete('ref');
      const remainingSearch = params.toString();
      const cleanUrl = `${window.location.pathname}${remainingSearch ? `?${remainingSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', cleanUrl || '/');
    } catch {
      // Ignore URL parse issues
    }
  }, []);

  // Auto-claim transfer when opened directly via scanned ?transfer=<token> or ?account_transfer=<token> link
  const urlTransferHandledRef = useRef(false);
  useEffect(() => {
    if (!authReady || urlTransferHandledRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const token = (
      params.get('account_transfer') ||
      params.get('transfer') ||
      ''
    ).trim();
    if (!token || !/^[A-Za-z0-9_-]{20,64}$/.test(token)) return;

    urlTransferHandledRef.current = true;
    const cleanUrl = `${window.location.pathname}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl || '/');

    fetchTransferBundleByTarget({ token })
      .then((bundle) => handleImportTransferBundle(bundle))
      .catch(() => {});
  }, [authReady, handleImportTransferBundle]);

  const shouldShowAuthScreen =
    !showSplash &&
    authReady &&
    (showAuthModal || (userProfile.authMethod === 'guest' && !authSkipped));

  // Sync leaderboard participation and claim referral invite (works for both signed-in accounts and guests)
  const guestLeaderboardSyncedUidRef = useRef<string | null>(null);
  const referralAttemptedUidRef = useRef<string | null>(null);
  useEffect(() => {
    if (showSplash || !authReady || shouldShowAuthScreen) {
      return;
    }
    const isSigned = userProfile.authMethod !== 'guest' && Boolean(auth.currentUser);
    const uid = isSigned ? auth.currentUser!.uid : userProfile.uid;
    if (!uid) return;

    const runParticipantSyncAndReferral = async () => {
      if (!isSigned && guestLeaderboardSyncedUidRef.current !== uid) {
        guestLeaderboardSyncedUidRef.current = uid;
        await syncLeaderboardParticipant(userProfile).catch(() => {});
        const myLb = await fetchMyLeaderboardEntry(uid).catch(() => null);
        if (myLb?.photoUrl) {
          setUserProfile((prev) =>
            prev.uid === uid ? { ...prev, photoUrl: myLb.photoUrl } : prev,
          );
        }
      }

      if (referralAttemptedUidRef.current === uid) return;
      let pendingInviter = '';
      try {
        pendingInviter = (
          localStorage.getItem(PENDING_INVITER_STORAGE_KEY) || ''
        ).trim();
      } catch {
        return;
      }
      if (!pendingInviter) return;

      referralAttemptedUidRef.current = uid;
      try {
        const status = await claimReferralInvite(pendingInviter, uid);
        if (
          status === 'credited' ||
          status === 'already_claimed' ||
          status === 'self' ||
          status === 'invalid'
        ) {
          try {
            localStorage.removeItem(PENDING_INVITER_STORAGE_KEY);
          } catch {
            // Ignore
          }
        } else {
          referralAttemptedUidRef.current = null;
        }
      } catch {
        referralAttemptedUidRef.current = null;
      }
    };

    runParticipantSyncAndReferral();
  }, [
    authReady,
    shouldShowAuthScreen,
    showSplash,
    userProfile,
  ]);

  const canSend =
    (inputText.trim().length > 0 || attachments.length > 0) &&
    !isTranscribing &&
    !isActiveChatLocked &&
    !isStreaming;

  return (
    <div
      dir={appLangDir}
      className="relative flex h-dvh w-full flex-col overflow-hidden touch-manipulation bg-white dark:bg-[#212121] text-neutral-900 dark:text-neutral-100"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFiles(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingFiles(false);
      }}
      onDrop={handleDrop}
    >
      {/* 3-second pure white splash screen */}
      {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}

      {/* Auth Gate after splash */}
      {shouldShowAuthScreen && (
        <AuthScreen
          appLanguage={settings.appLanguage}
          knownEmails={knownEmails}
          onChangeLanguage={(code) =>
            setSettings((prev) => ({ ...prev, appLanguage: code }))
          }
          onAuthenticated={(profile) => {
            if (profile.email) {
              setKnownEmails(saveKnownEmail(profile.email));
            }
            setUserProfile(profile);
            setShowAuthModal(false);
            setAuthSkipped(true);
            try {
              localStorage.setItem(AUTH_SKIPPED_STORAGE_KEY, 'true');
            } catch {
              // Ignore
            }
          }}
          onSkip={() => {
            setAuthSkipped(true);
            setShowAuthModal(false);
            try {
              localStorage.setItem(AUTH_SKIPPED_STORAGE_KEY, 'true');
            } catch {
              // Ignore
            }
          }}
        />
      )}

      {isDraggingFiles && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs">
          <div className="rounded-3xl border-2 border-dashed border-[#2563EB] bg-white dark:bg-[#242424] px-8 py-6 text-center shadow-2xl">
            <FileText className="mx-auto h-10 w-10 text-[#2563EB]" />
            <div className="mt-2 text-base font-bold">
              {copy.dropFilesHere}
            </div>
          </div>
        </div>
      )}

      {/* Top Bar */}
      <header className="relative z-20 flex h-14 shrink-0 items-center justify-between px-3 sm:px-5 bg-white/90 dark:bg-[#212121]/90 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex items-center justify-center rounded-full h-11 w-11 bg-white dark:bg-[#2A2A2A] text-neutral-800 dark:text-neutral-100 border border-neutral-200/90 dark:border-neutral-700 shadow-sm hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors shrink-0"
            aria-label={copy.openMenu}
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => setSubscriptionModalOpen(true)}
            className="inline-flex items-center justify-center rounded-2xl border-[1.5px] border-[#2563EB]/85 bg-gradient-to-l from-[#2563EB]/12 via-[#38BDF8]/10 to-[#2563EB]/14 dark:from-[#2563EB]/22 dark:to-[#38BDF8]/16 px-5 py-2.5 text-sm sm:text-base font-extrabold tracking-tight text-[#2563EB] dark:text-blue-400 shadow-xs hover:bg-[#2563EB]/20 transition-all active:scale-[0.98] min-h-[46px] shrink-0"
            aria-label={copy.subscription}
            title={copy.subscription}
          >
            <span>{copy.subscription}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleNewChat}
            className="flex items-center justify-center rounded-full h-11 w-11 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            aria-label={copy.newChatTooltip}
            title={copy.newChatTooltip}
          >
            <SquarePen className="h-5 w-5" />
          </button>

          <div ref={moreMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setMoreMenuOpen((prev) => !prev)}
              className="flex items-center justify-center rounded-full h-11 w-11 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              aria-label={copy.moreOptions}
              aria-expanded={moreMenuOpen}
            >
              <MoreVertical className="h-5 w-5" />
            </button>

            {moreMenuOpen && (
              <div
                className="absolute end-0 top-12 z-30 w-64 rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#262626] p-2 shadow-2xl space-y-1 text-neutral-900 dark:text-neutral-100"
                role="menu"
              >
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    if (!activeConversation) {
                      setComposerNotice(copy.pinChatFirst);
                      return;
                    }
                    handleTogglePinConversation(activeConversation.id);
                  }}
                  className="flex w-full items-center gap-3.5 rounded-xl px-3.5 py-3 text-base font-semibold text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors min-h-[48px]"
                >
                  <Pin className="h-5 w-5 text-black dark:text-white shrink-0" />
                  <span className="text-neutral-900 dark:text-neutral-100">
                    {activeConversation?.pinned ? copy.unpinChat : copy.pinChat}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    if (!activeConversation) {
                      setComposerNotice(copy.lockChatFirst);
                      return;
                    }
                    handleRequestLockToggle(activeConversation);
                  }}
                  className="flex w-full items-center gap-3.5 rounded-xl px-3.5 py-3 text-base font-semibold text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors min-h-[48px]"
                >
                  {activeConversation?.lockedPin ? (
                    <>
                      <Unlock className="h-5 w-5 text-black dark:text-white shrink-0" />
                      <span>{copy.unlockChat}</span>
                    </>
                  ) : (
                    <>
                      <Lock className="h-5 w-5 text-black dark:text-white shrink-0" />
                      <span>{copy.lockChat}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setInChatSearchOpen((prev) => !prev);
                  }}
                  className="flex w-full items-center gap-3.5 rounded-xl px-3.5 py-3 text-base font-semibold text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors min-h-[48px]"
                >
                  <Search className="h-5 w-5 text-black dark:text-white shrink-0" />
                  <span>{copy.searchInChat}</span>
                </button>

                <button
                  type="button"
                  onClick={handleShareConversation}
                  className="flex w-full items-center gap-3.5 rounded-xl px-3.5 py-3 text-base font-semibold text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors min-h-[48px]"
                >
                  <Share2 className="h-5 w-5 text-black dark:text-white shrink-0" />
                  <span className="text-neutral-900 dark:text-neutral-100">{copy.shareChat}</span>
                </button>


              </div>
            )}
          </div>
        </div>
      </header>



      {/* In-chat Search Bar */}
      {inChatSearchOpen && (
        <div className="shrink-0 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#1B1B1B] px-4 py-2">
          <div className="mx-auto flex max-w-2xl items-center gap-2">
            <Search className="h-4 w-4 text-neutral-400 shrink-0" />
            <input
              type="search"
              autoFocus
              value={inChatSearchQuery}
              onChange={(e) => setInChatSearchQuery(e.target.value)}
              placeholder={copy.searchInChatPlaceholder}
              className="flex-1 bg-transparent text-sm py-1.5 focus:outline-none"
            />
            {inChatSearchQuery.trim() && (
              <span className="text-xs text-neutral-500 tabular-nums whitespace-nowrap">
                {filteredInChatMessages.length} {copy.searchResultsLabel}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setInChatSearchOpen(false);
                setInChatSearchQuery('');
              }}
              className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-200 dark:hover:bg-neutral-800"
              aria-label={copy.closeSearchLabel}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Chat Viewport */}
      <main className="flex-1 overflow-y-auto touch-pan-y px-4 sm:px-6">
        {!isOnline && (
          <div className="mx-auto my-3 max-w-xl flex items-center justify-between gap-3 rounded-2xl bg-amber-500/15 border border-amber-500/40 px-4 py-3 text-xs sm:text-sm font-bold text-amber-800 dark:text-amber-200">
            <span>{copy.offlineBanner}</span>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 text-white px-3.5 py-2 hover:bg-amber-600 transition-colors"
            >
              <RefreshCcw className="h-4 w-4" />
              <span>{copy.refreshApp}</span>
            </button>
          </div>
        )}
        {isActiveChatLocked && activeConversation ? (
          <div className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center py-12 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2563EB]/12 text-[#2563EB]">
              <Lock className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-bold">{copy.lockedChatTitle}</h2>
            <p className="mt-1.5 text-sm text-neutral-500 dark:text-neutral-400">
              {copy.lockedChatDesc}
            </p>
            <button
              type="button"
              onClick={() =>
                setLockModalTarget({ conv: activeConversation, mode: 'unlock' })
              }
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#2563EB] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] transition-colors min-h-[44px]"
            >
              <Unlock className="h-4 w-4" />
              <span>{copy.unlockChatBtn}</span>
            </button>
          </div>
        ) : filteredInChatMessages.length > 0 ? (
          <div className="mx-auto max-w-3xl py-6 space-y-6">
            {filteredInChatMessages.map((msg, index) => {
              const isUser = msg.role === 'user';
              const isLastAssistant =
                !isUser && index === filteredInChatMessages.length - 1;

              if (isUser) {
                return (
                  <div key={msg.id} className="flex justify-start">
                    <div className="max-w-[85%] sm:max-w-[75%] space-y-2">
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {msg.attachments.map((att) =>
                            att.kind === 'image' && att.previewUrl ? (
                              <img
                                key={att.id}
                                src={att.previewUrl}
                                alt={att.name}
                                className="h-32 w-32 rounded-2xl object-cover border border-neutral-200 dark:border-neutral-700"
                              />
                            ) : (
                              <div
                                key={att.id}
                                className="flex items-center gap-2.5 rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-neutral-100 dark:bg-[#2A2A2A] px-3 py-2 text-xs"
                              >
                                <FileText className="h-4 w-4 text-[#2563EB] shrink-0" />
                                <div className="min-w-0 max-w-[180px]">
                                  <div className="truncate font-medium">
                                    {att.name}
                                  </div>
                                  <div className="text-[11px] text-neutral-500 tabular-nums">
                                    {formatFileSize(att.size)}
                                  </div>
                                </div>
                              </div>
                            ),
                          )}
                        </div>
                      )}
                      {msg.text && (
                        <div
                          dir="auto"
                          className="rounded-[20px] bg-[#2563EB] px-4 py-3 text-[15px] leading-relaxed text-white whitespace-pre-wrap break-words"
                        >
                          {msg.text}
                        </div>
                      )}
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="flex justify-start">
                  <div className="min-w-0 w-full space-y-2">
                    {msg.error ? (
                      <div className="rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-4 text-sm text-red-700 dark:text-red-300 space-y-3">
                        <div className="flex items-start gap-2.5">
                          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                          <span>{msg.error}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRegenerate(msg.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] transition-colors min-h-[36px]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>{copy.retryBtn}</span>
                        </button>
                      </div>
                    ) : msg.text ? (
                      <div className="rounded-[20px] bg-[#F1F1F1] dark:bg-[#303030] px-4 py-3 text-neutral-900 dark:text-neutral-100">
                        <MarkdownMessage content={msg.text} />
                        {isStreaming && isLastAssistant && (
                          <div className="mt-3 flex items-center justify-end">
                            <button
                              type="button"
                              onClick={handleStopStreaming}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-900 dark:bg-white px-3 py-1.5 text-xs font-extrabold text-white dark:text-neutral-900 shadow-sm hover:opacity-90 transition-opacity min-h-[36px]"
                              aria-label={copy.stopGenerationLabel}
                            >
                              <Square className="h-3.5 w-3.5 fill-current" />
                              <span>{copy.stopBtn}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    ) : stoppedMessageIds.has(msg.id) ? (
                      <button
                        type="button"
                        onClick={() => {
                          setStoppedMessageIds((prev) => {
                            const next = new Set(prev);
                            next.delete(msg.id);
                            return next;
                          });
                          handleRegenerate(msg.id);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] transition-colors min-h-[36px]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{copy.retryBtn}</span>
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-2 rounded-[20px] bg-[#F1F1F1] dark:bg-[#303030] px-3.5 py-2.5">
                        <div className="orbit-dot-container">
                          <span className="orbit-dot" />
                          <span className="orbit-dot" />
                          <span className="orbit-dot" />
                        </div>
                      </div>
                    )}

                    {msg.text &&
                      !msg.error &&
                      !(isStreaming && isLastAssistant) && (
                        <div
                          dir="rtl"
                          className="flex items-center justify-start gap-2 pt-1.5 px-1 text-neutral-500 dark:text-neutral-400"
                        >
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(msg)}
                            aria-label={copy.copyLabel}
                            title={copy.copyLabel}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors"
                          >
                            {copiedMessageId === msg.id ? (
                              <Check className="h-[18px] w-[18px] text-[#2563EB]" />
                            ) : (
                              <Copy className="h-[18px] w-[18px]" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleTts(msg)}
                            disabled={ttsLoadingId === msg.id}
                            aria-label={
                              ttsMessageId === msg.id
                                ? copy.stopAudioLabel
                                : copy.listenLabel
                            }
                            title={
                              ttsMessageId === msg.id
                                ? copy.stopAudioLabel
                                : copy.listenLabel
                            }
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors"
                          >
                            {ttsLoadingId === msg.id ? (
                              <Loader2 className="h-[18px] w-[18px] animate-spin text-[#2563EB]" />
                            ) : ttsMessageId === msg.id ? (
                              <VolumeX className="h-[18px] w-[18px] text-[#2563EB]" />
                            ) : (
                              <Volume2 className="h-[18px] w-[18px]" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleShareSingleMessage(msg)}
                            aria-label={copy.shareLabel}
                            title={copy.shareLabel}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors"
                          >
                            <Share2 className="h-[18px] w-[18px]" />
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleToggleMessageFeedback(msg.id, 'up')
                            }
                            aria-label={copy.likeLabel}
                            title={copy.likeLabel}
                            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors ${
                              msg.feedback === 'up'
                                ? 'text-neutral-900 dark:text-white'
                                : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
                            }`}
                          >
                            <ThumbsUp
                              className={`h-[18px] w-[18px] ${msg.feedback === 'up' ? 'fill-current' : ''}`}
                            />
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleToggleMessageFeedback(msg.id, 'down')
                            }
                            aria-label={copy.dislikeLabel}
                            title={copy.dislikeLabel}
                            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors ${
                              msg.feedback === 'down'
                                ? 'text-neutral-900 dark:text-white'
                                : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
                            }`}
                          >
                            <ThumbsDown
                              className={`h-[18px] w-[18px] ${msg.feedback === 'down' ? 'fill-current' : ''}`}
                            />
                          </button>
                        </div>
                      )}
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        ) : (
          inChatSearchOpen &&
          inChatSearchQuery.trim() && (
            <div className="mx-auto flex min-h-full max-w-md items-center justify-center text-sm text-neutral-500">
              {copy.noMatchingMessages}
            </div>
          )
        )}
      </main>

      {/* Bottom Compact Composer */}
      <footer
        className={`shrink-0 px-3 sm:px-6 pt-2 bg-white dark:bg-[#212121] ${
          liveVoiceOpen && liveVoiceMinimized ? 'pb-20' : 'pb-4'
        }`}
      >
        <div className="mx-auto max-w-xl">
          {ttsMessageId && (
            <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-[#2563EB]/30 bg-[#2563EB]/10 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] dark:text-blue-300">
              <div className="flex items-center gap-2">
                <Volume2 className="h-4 w-4 shrink-0" />
                <span>{copy.speakingNow}</span>
              </div>
              <button
                type="button"
                onClick={stopAudioPlayback}
                className="rounded-lg px-2 py-1 text-xs font-semibold hover:bg-[#2563EB]/15"
              >
                {copy.stopBtn}
              </button>
            </div>
          )}

          {composerNotice && (
            <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-amber-300/70 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 px-3 py-1.5 text-xs text-amber-800 dark:text-amber-200">
              <span>{composerNotice}</span>
              <button
                type="button"
                onClick={() => setComposerNotice(null)}
                className="rounded-md p-1 hover:bg-amber-200/50 dark:hover:bg-amber-900/50"
                aria-label={copy.closeNoticeLabel}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center justify-center">
            <div className="w-full rounded-[24px] border border-neutral-200 dark:border-neutral-700/80 bg-[#F4F4F4] dark:bg-[#303030] px-1.5 py-1 transition-colors focus-within:border-[#2563EB]">
              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-2 px-2 pt-1.5 pb-1.5">
                  {attachments.map((att) =>
                    att.kind === 'image' && att.previewUrl ? (
                      <div
                        key={att.id}
                        className="relative h-14 w-14 rounded-xl overflow-hidden border border-neutral-300 dark:border-neutral-600"
                      >
                        <img
                          src={att.previewUrl}
                          alt={att.name}
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setAttachments((prev) =>
                              prev.filter((item) => item.id !== att.id),
                            )
                          }
                          className="absolute top-0.5 end-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-white hover:bg-black"
                          aria-label={copy.removeAttachmentLabel}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <div
                        key={att.id}
                        className="relative flex items-center gap-2 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-[#242424] ps-2.5 pe-7 py-1.5 text-xs"
                      >
                        <FileText className="h-3.5 w-3.5 text-[#2563EB] shrink-0" />
                        <div className="max-w-[110px]">
                          <div className="truncate font-medium">{att.name}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setAttachments((prev) =>
                              prev.filter((item) => item.id !== att.id),
                            )
                          }
                          className="absolute top-1 end-1 flex h-5 w-5 items-center justify-center rounded-full bg-neutral-200 dark:bg-neutral-700 hover:bg-neutral-300 dark:hover:bg-neutral-600"
                          aria-label={copy.removeAttachmentLabel}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ),
                  )}
                </div>
              )}

              <div className="flex items-center gap-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf,.txt,.md,.csv,.json,.js,.jsx,.ts,.tsx,.py,.html,.css,.xml,.yaml,.yml,.sql,.log"
                  multiple
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div ref={plusMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setPlusMenuOpen((prev) => !prev)}
                    disabled={isStreaming || isActiveChatLocked}
                    className="flex items-center justify-center rounded-full min-h-[48px] min-w-[48px] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/80 dark:hover:bg-neutral-700/80 disabled:opacity-40 transition-colors shrink-0"
                    aria-label={copy.attachFileLabel}
                    title={copy.attachFileLabel}
                  >
                    <Plus className="h-6 w-6" />
                  </button>

                  {plusMenuOpen && (
                    <div className="absolute bottom-14 start-0 z-40 flex flex-col gap-2 rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#262626] p-3 shadow-2xl">
                      <button
                        type="button"
                        onClick={() => {
                          setPlusMenuOpen(false);
                          const input = document.createElement('input');
                          input.type = 'file';
                          input.accept = 'image/*';
                          input.capture = 'environment';
                          input.onchange = async (e) => {
                            const files = Array.from((e.target as HTMLInputElement).files || []);
                            await queueFiles(files);
                          };
                          input.click();
                        }}
                        className="flex items-center justify-center h-12 w-12 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 hover:bg-[#2563EB]/15 hover:text-[#2563EB] transition-colors"
                        aria-label={copy.cameraLabel}
                        title={copy.cameraLabel}
                      >
                        <Camera className="h-6 w-6" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPlusMenuOpen(false);
                          const input = document.createElement('input');
                          input.type = 'file';
                          input.accept = 'image/*';
                          input.multiple = true;
                          input.onchange = async (e) => {
                            const files = Array.from((e.target as HTMLInputElement).files || []);
                            await queueFiles(files);
                          };
                          input.click();
                        }}
                        className="flex items-center justify-center h-12 w-12 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 hover:bg-[#2563EB]/15 hover:text-[#2563EB] transition-colors"
                        aria-label={copy.photosLabel}
                        title={copy.photosLabel}
                      >
                        <Image className="h-6 w-6" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPlusMenuOpen(false);
                          fileInputRef.current?.click();
                        }}
                        className="flex items-center justify-center h-12 w-12 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 hover:bg-[#2563EB]/15 hover:text-[#2563EB] transition-colors"
                        aria-label={copy.uploadFilesLabel}
                        title={copy.uploadFilesLabel}
                      >
                        <FileText className="h-6 w-6" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPlusMenuOpen(false);
                          setInputText('اقترح عليّ أفكاراً ومشاريع إبداعية ومبتكرة لتطويرها.');
                          setTimeout(() => sendMessage(), 100);
                        }}
                        className="flex items-center justify-center h-12 w-12 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 hover:bg-amber-500/15 hover:text-amber-500 transition-colors"
                        aria-label={copy.ideasToolLabel}
                        title={copy.ideasToolLabel}
                      >
                        <Lightbulb className="h-6 w-6" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPlusMenuOpen(false);
                          setInputText('فعل وضع الفهم الذكي المتقدم: حلل كلامي بدقة متناهية وفهم عميق وواضح جداً.');
                          setTimeout(() => sendMessage(), 100);
                        }}
                        className="flex items-center justify-center h-12 w-12 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 hover:bg-emerald-500/15 hover:text-emerald-500 transition-colors"
                        aria-label={copy.geniusModeLabel}
                        title={copy.geniusModeLabel}
                      >
                        <Brain className="h-6 w-6" />
                      </button>
                    </div>
                  )}
                </div>

                <textarea
                  ref={textareaRef}
                  rows={1}
                  dir={inputText ? 'auto' : appLangDir}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onPaste={handlePaste}
                  placeholder={
                    isRecording
                      ? `${copy.listeningPlaceholder} (${recordingSeconds})`
                      : isTranscribing
                        ? copy.transcribingPlaceholder
                        : copy.askPlaceholder
                  }
                  disabled={isTranscribing || isActiveChatLocked}
                  className="flex-1 min-w-0 resize-none bg-transparent py-2 px-2 text-sm leading-relaxed text-neutral-900 dark:text-neutral-100 placeholder:text-start placeholder:font-semibold placeholder:text-[14.5px] placeholder:text-neutral-900/42 dark:placeholder:text-white/42 focus:outline-none max-h-[120px]"
                />

                {isRecording && (
                  <div
                    dir="ltr"
                    className="flex h-7 items-end gap-1 px-1.5 shrink-0"
                    aria-hidden="true"
                  >
                    {micDotLevels.map((lvl, idx) => (
                      <span
                        key={idx}
                        className={`w-1 rounded-full bg-[#2563EB] transition-all duration-75 ${levelToDotHeightClass(lvl)}`}
                      />
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleToggleVoiceDictation}
                  disabled={isStreaming || isTranscribing || isActiveChatLocked}
                  className={`flex items-center justify-center rounded-full min-h-[48px] min-w-[48px] transition-colors shrink-0 ${
                    isRecording
                      ? 'bg-[#2563EB] text-white shadow-sm'
                      : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/80 dark:hover:bg-neutral-700/80'
                  } disabled:opacity-40`}
                  aria-label={isRecording ? copy.stopVoiceDictationLabel : copy.voiceDictationLabel}
                  title={isRecording ? copy.stopVoiceDictationLabel : copy.voiceDictationLabel}
                >
                  {isTranscribing ? (
                    <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" />
                  ) : (
                    <Mic className={`h-6 w-6 ${isRecording ? 'animate-pulse' : ''}`} />
                  )}
                </button>

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={handleStopStreaming}
                    className="flex items-center justify-center rounded-full min-h-[40px] min-w-[40px] bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:opacity-90 transition-opacity shrink-0"
                    aria-label={copy.stopGenerationLabel}
                    title={copy.stopGenerationLabel}
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                  </button>
                ) : canSend ? (
                  <button
                    type="button"
                    onClick={sendMessage}
                    className="flex items-center justify-center rounded-full min-h-[40px] min-w-[40px] bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors shrink-0"
                    aria-label={copy.sendBtn}
                    title={copy.sendBtn}
                  >
                    <ArrowUp className="h-4.5 w-4.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      playBeep();
                      stopAudioPlayback();
                      stopVoiceDictation();
                      setLiveVoiceMinimized(false);
                      setLiveVoiceOpen(true);
                    }}
                    disabled={isTranscribing || isActiveChatLocked}
                    className="flex items-center justify-center rounded-full min-h-[40px] min-w-[40px] bg-[#2563EB] text-white hover:bg-[#1D4ED8] disabled:opacity-40 transition-colors shrink-0"
                    aria-label={copy.liveVoiceLabel}
                    title={copy.liveVoiceLabel}
                  >
                    <AudioLines className="h-4.5 w-4.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </footer>

      <DrawerMenu
        open={drawerOpen}
        appLanguage={settings.appLanguage}
        conversations={conversations}
        projects={projects}
        activeConversationId={activeConversationId}
        activeProjectId={activeProjectId}
        userProfile={userProfile}
        onOpenAccount={() => setAccountModalOpen(true)}
        onClose={() => setDrawerOpen(false)}
        onSelectConversation={(id) => {
          if (isStreaming) handleStopStreaming();
          stopAudioPlayback();
          setLiveVoiceOpen(false);
          setLiveVoiceMinimized(false);
          setActiveConversationId(id);
          setInChatSearchOpen(false);
          setInChatSearchQuery('');
        }}
        onNewChat={handleNewChat}
        onSelectProject={(projectId) => setActiveProjectId(projectId)}
        onCreateProject={handleCreateProject}
        onDeleteProject={handleDeleteProject}
        onTogglePinConversation={handleTogglePinConversation}
        onRenameConversation={handleRenameConversation}
        onRequestLockToggle={handleRequestLockToggle}
        onDeleteConversation={handleDeleteConversation}
      />

      <LockChatModal
        open={Boolean(lockModalTarget)}
        appLanguage={settings.appLanguage}
        mode={lockModalTarget?.mode ?? 'lock'}
        chatTitle={lockModalTarget?.conv.title ?? ''}
        expectedPin={lockModalTarget?.conv.lockedPin}
        onClose={() => setLockModalTarget(null)}
        onConfirmLock={(pin) => {
          if (!lockModalTarget) return;
          const targetId = lockModalTarget.conv.id;
          setConversations((prev) =>
            prev.map((c) => {
              if (c.id !== targetId) return c;
              const updated = { ...c, lockedPin: pin };
              if (userProfile.authMethod !== 'guest' && auth.currentUser) {
                saveConversationToFirestore(auth.currentUser.uid, updated).catch(
                  () => {},
                );
              }
              return updated;
            }),
          );
          setUnlockedChatIds((prev) => {
            const next = new Set(prev);
            next.delete(targetId);
            return next;
          });
          setLockModalTarget(null);
        }}
        onConfirmUnlock={() => {
          if (!lockModalTarget) return;
          const targetId = lockModalTarget.conv.id;
          if (isActiveChatLocked && activeConversationId === targetId) {
            setUnlockedChatIds((prev) => {
              const next = new Set(prev);
              next.add(targetId);
              return next;
            });
          } else {
            setConversations((prev) =>
              prev.map((c) => {
                if (c.id !== targetId) return c;
                const updated = { ...c, lockedPin: null };
                if (userProfile.authMethod !== 'guest' && auth.currentUser) {
                  saveConversationToFirestore(
                    auth.currentUser.uid,
                    updated,
                  ).catch(() => {});
                }
                return updated;
              }),
            );
          }
          setLockModalTarget(null);
        }}
      />

      <LiveVoiceModal
        open={liveVoiceOpen}
        minimized={liveVoiceMinimized}
        appLanguage={settings.appLanguage}
        tone={settings.tone}
        voiceName={settings.voiceName}
        volumeBoost={settings.volumeBoost}
        customInstruction={settings.customInstruction}
        historyContext={liveHistoryContext}
        memoryContext={crossSessionMemory}
        appContextSummary={appContextSummary}
        userProfile={userProfile}
        onMinimizeChange={setLiveVoiceMinimized}
        onOpenDrawer={() => setDrawerOpen(true)}
        onChangeVoice={(voice) =>
          setSettings((prev) => ({ ...prev, voiceName: voice }))
        }
        onClose={() => {
          setLiveVoiceOpen(false);
          setLiveVoiceMinimized(false);
        }}
        onTurnRecorded={handleVoiceTurnRecorded}
      />

      <AccountModal
        open={accountModalOpen}
        userProfile={userProfile}
        settings={settings}
        longTermMemory={longTermMemory}
        conversationsCount={conversations.length}
        projectsCount={projects.length}
        onUpdateSettings={(patch) =>
          setSettings((prev) => ({ ...prev, ...patch }))
        }
        onUpdateProfileName={handleUpdateProfileName}
        onUpdateProfilePhoto={(nextPhotoUrl) => {
          if (userProfile.authMethod === 'guest') {
            try {
              if (nextPhotoUrl) {
                localStorage.setItem(GUEST_PHOTO_STORAGE_KEY, nextPhotoUrl);
              } else {
                localStorage.removeItem(GUEST_PHOTO_STORAGE_KEY);
              }
            } catch {
              // Ignore storage error
            }
          } else if (!auth.currentUser) {
            saveTransferredSessionProfile({
              ...userProfile,
              photoUrl: nextPhotoUrl ?? undefined,
            });
          }
          setUserProfile((prev) => ({
            ...prev,
            photoUrl: nextPhotoUrl ?? undefined,
          }));
        }}
        onClearLongTermMemory={() => setLongTermMemory('')}
        onOpenSubscription={() => setSubscriptionModalOpen(true)}
        onClose={() => setAccountModalOpen(false)}
        onOpenAuth={() => setShowAuthModal(true)}
        onSignOut={handleSignOut}
        onDeleteAccount={handleDeleteAccount}
        onBuildTransferBundle={handleBuildTransferBundle}
        onImportTransferBundle={handleImportTransferBundle}
      />

      <SubscriptionModal
        open={subscriptionModalOpen}
        appLanguage={settings.appLanguage}
        currentTier={settings.subscriptionTier || 'free'}
        onSelectTier={(tier) =>
          setSettings((prev) => ({ ...prev, subscriptionTier: tier }))
        }
        onClose={() => setSubscriptionModalOpen(false)}
      />
    </div>
  );
}

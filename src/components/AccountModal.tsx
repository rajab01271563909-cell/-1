import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  AudioLines,
  Award,
  Bell,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Clock,
  Globe,
  LayoutGrid,
  Loader2,
  LogIn,
  LogOut,
  MonitorSmartphone,
  Moon,
  Music,
  Pause,
  Pencil,
  Play,
  ScanLine,
  Share2,
  Sparkles,
  Trash2,
  Trophy,
  User,
  UserCheck,
  UserPlus,
  WandSparkles,
} from 'lucide-react';
import { getAppCopy } from '../constants/i18n';
import { getLanguageByCode } from '../constants/languages';
import { APP_SONGS } from '../constants/songs';
import { VOICE_OPTIONS, getLocalizedVoiceName } from '../constants/voices';
import {
  checkUserTop100Status,
  compressCircularProfileImage,
  updateTop100ProfilePhoto,
  type CircularCropSelection,
} from '../firebase';
import CircularPhotoCropModal from './CircularPhotoCropModal';
import LanguageModal from './LanguageModal';
import LeaderboardInviteView from './LeaderboardInviteView';
import QrTransferView from './QrTransferView';
import type {
  AppSettings,
  AppTransferBundle,
  AssistantTone,
  ThemeMode,
  UserSessionProfile,
  VoiceName,
} from '../types/chat';

interface AccountModalProps {
  open: boolean;
  userProfile: UserSessionProfile;
  settings: AppSettings;
  longTermMemory?: string;
  conversationsCount?: number;
  projectsCount?: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUpdateProfileName: (nextName: string) => Promise<void>;
  onUpdateProfilePhoto?: (nextPhotoUrl: string | null) => void;
  onClearLongTermMemory?: () => void;
  onOpenSubscription?: () => void;
  onClose: () => void;
  onOpenAuth: () => void;
  onSignOut: () => Promise<void>;
  onDeleteAccount: () => Promise<{ ok: boolean; message?: string }>;
  onBuildTransferBundle: (kind?: 'app' | 'account') => AppTransferBundle;
  onImportTransferBundle: (bundle: AppTransferBundle) => Promise<void>;
}

type SettingsSection =
  | 'main'
  | 'account'
  | 'usage'
  | 'notifications'
  | 'customAi'
  | 'tasks'
  | 'voice'
  | 'media'
  | 'firstUsers'
  | 'inviteFriends'
  | 'topInviters'
  | 'useOnOtherDevice'
  | 'qrScan'
  | 'more';

export function getEmailOrAccountInitial(profile: UserSessionProfile): string {
  const emailFirst = (profile.email || '').trim().charAt(0);
  if (emailFirst) return emailFirst.toUpperCase();
  const nameFirst = (profile.displayName || '').trim().charAt(0);
  if (nameFirst) return nameFirst.toUpperCase();
  return 'U';
}

export default function AccountModal({
  open,
  userProfile,
  settings,
  longTermMemory = '',
  conversationsCount = 0,
  projectsCount = 0,
  onUpdateSettings,
  onUpdateProfileName,
  onUpdateProfilePhoto,
  onClearLongTermMemory,
  onOpenSubscription,
  onClose,
  onOpenAuth,
  onSignOut,
  onDeleteAccount,
  onBuildTransferBundle,
  onImportTransferBundle,
}: AccountModalProps) {
  const [section, setSection] = useState<SettingsSection>('main');
  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busyAction, setBusyAction] = useState<
    'signout' | 'delete' | 'rename' | 'photo' | null
  >(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [photoFeedback, setPhotoFeedback] = useState<string | null>(null);
  const [pendingCropFile, setPendingCropFile] = useState<File | null>(null);
  const [isTop100Eligible, setIsTop100Eligible] = useState<boolean>(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [languageModalOpen, setLanguageModalOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const [playingSongId, setPlayingSongId] = useState<string | null>(null);
  const mediaAudioRef = useRef<HTMLAudioElement | null>(null);
  const accountPhotoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setSection('main');
      setThemeDropdownOpen(false);
      setEditingName(false);
      setNameInput(userProfile.displayName || '');
      setActionError(null);
      setPhotoFeedback(null);
      setNotifFeedback(null);
    } else if (mediaAudioRef.current) {
      mediaAudioRef.current.pause();
      mediaAudioRef.current.src = '';
      mediaAudioRef.current = null;
      setPlayingSongId(null);
    }
  }, [open, userProfile.displayName]);

  useEffect(() => {
    if (!open || section !== 'account' || !userProfile.uid) {
      setIsTop100Eligible(false);
      return;
    }
    let cancelled = false;
    checkUserTop100Status(userProfile.uid)
      .then((res) => {
        if (!cancelled) {
          setIsTop100Eligible(res.isTop100);
        }
      })
      .catch(() => {
        if (!cancelled) setIsTop100Eligible(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, section, userProfile.uid]);

  useEffect(() => {
    return () => {
      if (mediaAudioRef.current) {
        mediaAudioRef.current.pause();
        mediaAudioRef.current.src = '';
        mediaAudioRef.current = null;
      }
    };
  }, []);

  if (!open) return null;

  const isGuest = userProfile.authMethod === 'guest';
  const initial = getEmailOrAccountInitial(userProfile);
  const copy = getAppCopy(settings.appLanguage);
  const currentLangObj = getLanguageByCode(settings.appLanguage);
  const isRtl = currentLangObj.dir === 'rtl';
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const RowChevronIcon = isRtl ? ChevronLeft : ChevronRight;

  const themeLabelMap: Record<ThemeMode, string> = {
    system: copy.themeSystem,
    light: copy.themeLight,
    dark: copy.themeDark,
  };

  const sectionTitles: Record<SettingsSection, string> = {
    main: copy.settingsTitle,
    account: copy.manageAccount,
    usage: copy.usageLimit,
    notifications: copy.notifications,
    customAi: copy.customAi,
    tasks: copy.taskSettings,
    voice: copy.voiceTitle,
    media: copy.mediaTitle,
    firstUsers: copy.firstUsersRankTitle,
    inviteFriends: copy.inviteFriendsTitle,
    topInviters: copy.topInvitersRankTitle,
    useOnOtherDevice: copy.useOnAnotherDeviceTitle,
    qrScan: copy.qrScanTab,
    more: copy.moreSectionTitle,
  };

  const handleSaveName = async () => {
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setActionError(copy.invalidNameError);
      return;
    }
    setActionError(null);
    setBusyAction('rename');
    try {
      await onUpdateProfileName(trimmed);
      setEditingName(false);
    } catch {
      setActionError(copy.renameFailedError);
    } finally {
      setBusyAction(null);
    }
  };

  const handleShareApp = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'YOU & ME',
          text: 'YOU & ME',
          url: window.location.href,
        });
      } catch {
        // Cancelled
      }
    } else {
      try {
        await navigator.clipboard.writeText(window.location.href);
        setShareCopied(true);
        window.setTimeout(() => setShareCopied(false), 2200);
      } catch {
        // Ignore clipboard failure
      }
    }
  };

  const handleConfirmDelete = async () => {
    setActionError(null);
    setBusyAction('delete');
    try {
      const res = await onDeleteAccount();
      if (!res.ok) {
        setActionError(res.message || copy.deleteAccountFailedError);
      } else {
        setConfirmDelete(false);
        onClose();
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleSignOutClick = async () => {
    setActionError(null);
    setBusyAction('signout');
    try {
      await onSignOut();
      onClose();
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleNotifications = async () => {
    const nextEnabled = !settings.notificationsEnabled;
    onUpdateSettings({ notificationsEnabled: nextEnabled });
    if (!nextEnabled) {
      setNotifFeedback(copy.notifDisabled);
      return;
    }

    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const perm =
          Notification.permission === 'granted'
            ? 'granted'
            : await Notification.requestPermission();
        if (perm === 'granted') {
          new Notification('YOU & ME', {
            body: copy.notifEnabled,
          });
          setNotifFeedback(copy.notifEnabled);
        } else {
          setNotifFeedback(copy.notifInAppEnabled);
        }
      } catch {
        setNotifFeedback(copy.notifInAppEnabled);
      }
    } else {
      setNotifFeedback(copy.notifInAppEnabled);
    }
  };

  const handleSendTestNotification = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const perm =
          Notification.permission === 'granted'
            ? 'granted'
            : await Notification.requestPermission();
        if (perm === 'granted') {
          new Notification('YOU & ME', {
            body: `${copy.notifTestSent} ✨`,
          });
          setNotifFeedback(copy.notifTestSent);
          return;
        }
      } catch {
        // Fallback below
      }
    }
    setNotifFeedback(copy.notifInAppReady);
  };

  const toggleMediaPreviewSong = (songId: string, url: string) => {
    if (playingSongId === songId && mediaAudioRef.current) {
      mediaAudioRef.current.pause();
      mediaAudioRef.current.src = '';
      mediaAudioRef.current = null;
      setPlayingSongId(null);
      return;
    }

    if (mediaAudioRef.current) {
      mediaAudioRef.current.pause();
      mediaAudioRef.current.src = '';
      mediaAudioRef.current = null;
    }

    const audio = new Audio(url);
    audio.volume = Math.min(1, Math.max(0.25, settings.volumeBoost * 0.7));
    audio.onended = () => {
      if (mediaAudioRef.current === audio) {
        mediaAudioRef.current = null;
        setPlayingSongId(null);
      }
    };
    audio.onerror = () => {
      if (mediaAudioRef.current === audio) {
        mediaAudioRef.current = null;
        setPlayingSongId(null);
      }
    };
    mediaAudioRef.current = audio;
    setPlayingSongId(songId);
    audio.play().catch(() => {
      setPlayingSongId(null);
    });
  };

  return (
    <>
      <div
        dir={currentLangObj.dir}
        className="fixed inset-0 z-50 flex flex-col bg-[#F5F6F8] dark:bg-[#141414] text-neutral-900 dark:text-neutral-100"
        role="dialog"
        aria-modal="true"
        aria-label={sectionTitles[section]}
      >
        {/* Top Header matching screenshot */}
        <header className="relative flex h-16 shrink-0 items-center justify-center px-4">
          <button
            type="button"
            onClick={() => {
              if (section !== 'main') {
                setSection('main');
                setActionError(null);
              } else {
                onClose();
              }
            }}
            className="absolute start-4 flex h-11 w-11 items-center justify-center rounded-full text-neutral-900 dark:text-neutral-100 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            aria-label={section !== 'main' ? copy.backBtn : copy.closeBtn}
          >
            <BackIcon className="h-6 w-6" strokeWidth={1.9} />
          </button>

          <h2 className="text-lg font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
            {sectionTitles[section]}
          </h2>
        </header>

        {/* Scrollable Content */}
        <div className="mx-auto w-full max-w-lg flex-1 overflow-y-auto px-4 pb-10 pt-2">
          {section === 'main' && (
            <div>
              {/* Card 1: Manage Account + Usage Limits */}
              <div className="overflow-hidden rounded-[28px] bg-white dark:bg-[#202020] divide-y divide-neutral-100 dark:divide-neutral-800/80 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <button
                  type="button"
                  onClick={() => setSection('account')}
                  className="flex w-full items-center justify-between px-5 py-4 min-h-[60px] hover:bg-neutral-50/90 dark:hover:bg-white/5 transition-colors"
                >
                  <span className="flex items-center gap-4 text-[16px] font-normal text-neutral-900 dark:text-neutral-100">
                    <User
                      className="h-[22px] w-[22px] text-neutral-800 dark:text-neutral-200 shrink-0"
                      strokeWidth={1.75}
                    />
                    <span>{copy.manageAccount}</span>
                  </span>
                  <RowChevronIcon
                    className="h-4.5 w-4.5 text-neutral-500 dark:text-neutral-400 shrink-0"
                    strokeWidth={1.9}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => setSection('usage')}
                  className="flex w-full items-center justify-between px-5 py-4 min-h-[60px] hover:bg-neutral-50/90 dark:hover:bg-white/5 transition-colors"
                >
                  <span className="flex items-center gap-4 text-[16px] font-normal text-neutral-900 dark:text-neutral-100">
                    <Clock
                      className="h-[22px] w-[22px] text-neutral-800 dark:text-neutral-200 shrink-0"
                      strokeWidth={1.75}
                    />
                    <span>{copy.usageLimit}</span>
                  </span>
                  <RowChevronIcon
                    className="h-4.5 w-4.5 text-neutral-500 dark:text-neutral-400 shrink-0"
                    strokeWidth={1.9}
                  />
                </button>
              </div>

              {/* Section Label */}
              <div className="px-3 pb-2.5 pt-6 text-sm font-medium text-neutral-600 dark:text-neutral-400">
                {copy.preferredSettings}
              </div>

              {/* Paired 2-button Cards */}
              <div className="space-y-3">
                {/* Card 2: Notifications + Custom AI */}
                <div className="overflow-hidden rounded-[28px] bg-white dark:bg-[#202020] divide-y divide-neutral-100 dark:divide-neutral-800/80 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <button
                    type="button"
                    onClick={() => setSection('notifications')}
                    className="flex w-full items-center justify-between px-5 py-4 min-h-[60px] hover:bg-neutral-50/90 dark:hover:bg-white/5 transition-colors"
                  >
                    <span className="flex items-center gap-4 text-[16px] font-normal text-neutral-900 dark:text-neutral-100">
                      <Bell
                        className="h-[22px] w-[22px] text-neutral-800 dark:text-neutral-200 shrink-0"
                        strokeWidth={1.75}
                      />
                      <span>{copy.notifications}</span>
                    </span>
                    <RowChevronIcon
                      className="h-4.5 w-4.5 text-neutral-500 dark:text-neutral-400 shrink-0"
                      strokeWidth={1.9}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('customAi')}
                    className="flex w-full items-center justify-between px-5 py-4 min-h-[60px] hover:bg-neutral-50/90 dark:hover:bg-white/5 transition-colors"
                  >
                    <span className="flex items-center gap-4 text-[16px] font-normal text-neutral-900 dark:text-neutral-100">
                      <UserCheck
                        className="h-[22px] w-[22px] text-neutral-800 dark:text-neutral-200 shrink-0"
                        strokeWidth={1.75}
                      />
                      <span>{copy.customAi}</span>
                    </span>
                    <RowChevronIcon
                      className="h-4.5 w-4.5 text-neutral-500 dark:text-neutral-400 shrink-0"
                      strokeWidth={1.9}
                    />
                  </button>
                </div>

                {/* Card 3: Task Settings + Appearance */}
                <div className="overflow-hidden rounded-[28px] bg-white dark:bg-[#202020] divide-y divide-neutral-100 dark:divide-neutral-800/80 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <button
                    type="button"
                    onClick={() => setSection('tasks')}
                    className="flex w-full items-center justify-between px-5 py-4 min-h-[60px] hover:bg-neutral-50/90 dark:hover:bg-white/5 transition-colors"
                  >
                    <span className="flex items-center gap-4 text-[16px] font-normal text-neutral-900 dark:text-neutral-100">
                      <WandSparkles
                        className="h-[22px] w-[22px] text-neutral-800 dark:text-neutral-200 shrink-0"
                        strokeWidth={1.75}
                      />
                      <span>{copy.taskSettings}</span>
                    </span>
                    <RowChevronIcon
                      className="h-4.5 w-4.5 text-neutral-500 dark:text-neutral-400 shrink-0"
                      strokeWidth={1.9}
                    />
                  </button>

                  <div>
                    <button
                      type="button"
                      onClick={() => setThemeDropdownOpen((prev) => !prev)}
                      className="flex w-full items-center justify-between px-5 py-4 min-h-[60px] hover:bg-neutral-50/90 dark:hover:bg-white/5 transition-colors"
                    >
                      <span className="flex items-center gap-4 text-[16px] font-normal text-neutral-900 dark:text-neutral-100">
                        <Moon
                          className="h-[22px] w-[22px] text-neutral-800 dark:text-neutral-200 shrink-0"
                          strokeWidth={1.75}
                        />
                        <span>{copy.themeTitle}</span>
                      </span>
                      <span className="flex items-center gap-2 text-sm text-neutral-500 dark:text-neutral-400">
                        <span>{themeLabelMap[settings.theme]}</span>
                        <ChevronsUpDown
                          className="h-4 w-4 shrink-0"
                          strokeWidth={1.8}
                        />
                      </span>
                    </button>

                    {themeDropdownOpen && (
                      <div className="bg-neutral-50/90 dark:bg-[#1A1A1A] px-5 py-2.5 flex items-center justify-end gap-2">
                        {(['system', 'light', 'dark'] as ThemeMode[]).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => {
                              onUpdateSettings({ theme: mode });
                              setThemeDropdownOpen(false);
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors min-h-[38px] ${
                              settings.theme === mode
                                ? 'bg-[#2563EB] text-white'
                                : 'bg-white dark:bg-[#262626] text-neutral-700 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700'
                            }`}
                          >
                            {settings.theme === mode && (
                              <Check className="h-3.5 w-3.5" />
                            )}
                            <span>{themeLabelMap[mode]}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Card 4: Voice + Media */}
                <div className="overflow-hidden rounded-[28px] bg-white dark:bg-[#202020] divide-y divide-neutral-100 dark:divide-neutral-800/80 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <button
                    type="button"
                    onClick={() => setSection('voice')}
                    className="flex w-full items-center justify-between px-5 py-4 min-h-[60px] hover:bg-neutral-50/90 dark:hover:bg-white/5 transition-colors"
                  >
                    <span className="flex items-center gap-4 text-[16px] font-normal text-neutral-900 dark:text-neutral-100">
                      <AudioLines
                        className="h-[22px] w-[22px] text-neutral-800 dark:text-neutral-200 shrink-0"
                        strokeWidth={1.75}
                      />
                      <span>{copy.voiceTitle}</span>
                    </span>
                    <RowChevronIcon
                      className="h-4.5 w-4.5 text-neutral-500 dark:text-neutral-400 shrink-0"
                      strokeWidth={1.9}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('media')}
                    className="flex w-full items-center justify-between px-5 py-4 min-h-[60px] hover:bg-neutral-50/90 dark:hover:bg-white/5 transition-colors"
                  >
                    <span className="flex items-center gap-4 text-[16px] font-normal text-neutral-900 dark:text-neutral-100">
                      <Music
                        className="h-[22px] w-[22px] text-neutral-800 dark:text-neutral-200 shrink-0"
                        strokeWidth={1.75}
                      />
                      <span>{copy.mediaTitle}</span>
                    </span>
                    <RowChevronIcon
                      className="h-4.5 w-4.5 text-neutral-500 dark:text-neutral-400 shrink-0"
                      strokeWidth={1.9}
                    />
                  </button>
                </div>

                {/* Card 4.2: Use YOU & ME on another device (directly above First 100 Members) */}
                <div className="overflow-hidden rounded-[28px] bg-white dark:bg-[#202020] divide-y divide-neutral-100 dark:divide-neutral-800/80 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <button
                    type="button"
                    onClick={() => setSection('useOnOtherDevice')}
                    className="flex w-full items-center justify-between px-5 py-4 min-h-[60px] hover:bg-neutral-50/90 dark:hover:bg-white/5 transition-colors"
                  >
                    <span className="flex items-center gap-4 text-[16px] font-normal text-neutral-900 dark:text-neutral-100">
                      <MonitorSmartphone
                        className="h-[22px] w-[22px] text-black dark:text-white shrink-0"
                        strokeWidth={1.85}
                      />
                      <span>{copy.useOnAnotherDeviceTitle}</span>
                    </span>
                    <RowChevronIcon
                      className="h-4.5 w-4.5 text-neutral-500 dark:text-neutral-400 shrink-0"
                      strokeWidth={1.9}
                    />
                  </button>
                </div>

                {/* Card 4.3: First 100 Members + Invite Friends + Top 100 Inviters (directly above QR Code) */}
                <div className="overflow-hidden rounded-[28px] bg-white dark:bg-[#202020] divide-y divide-neutral-100 dark:divide-neutral-800/80 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <button
                    type="button"
                    onClick={() => setSection('firstUsers')}
                    className="flex w-full items-center justify-between px-5 py-4 min-h-[60px] hover:bg-neutral-50/90 dark:hover:bg-white/5 transition-colors"
                  >
                    <span className="flex items-center gap-4 text-[16px] font-normal text-neutral-900 dark:text-neutral-100">
                      <Trophy
                        className="h-[22px] w-[22px] text-black dark:text-white shrink-0"
                        strokeWidth={1.85}
                      />
                      <span>{copy.firstUsersRankTitle}</span>
                    </span>
                    <RowChevronIcon
                      className="h-4.5 w-4.5 text-neutral-500 dark:text-neutral-400 shrink-0"
                      strokeWidth={1.9}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('inviteFriends')}
                    className="flex w-full items-center justify-between px-5 py-4 min-h-[60px] hover:bg-neutral-50/90 dark:hover:bg-white/5 transition-colors"
                  >
                    <span className="flex items-center gap-4 text-[16px] font-normal text-neutral-900 dark:text-neutral-100">
                      <UserPlus
                        className="h-[22px] w-[22px] text-black dark:text-white shrink-0"
                        strokeWidth={1.85}
                      />
                      <span>{copy.inviteFriendsTitle}</span>
                    </span>
                    <RowChevronIcon
                      className="h-4.5 w-4.5 text-neutral-500 dark:text-neutral-400 shrink-0"
                      strokeWidth={1.9}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('topInviters')}
                    className="flex w-full items-center justify-between px-5 py-4 min-h-[60px] hover:bg-neutral-50/90 dark:hover:bg-white/5 transition-colors"
                  >
                    <span className="flex items-center gap-3.5 text-[16px] font-medium text-neutral-900 dark:text-neutral-100">
                      <Award
                        className="h-7 w-7 text-black dark:text-white shrink-0"
                        strokeWidth={2}
                      />
                      <span>{copy.topInvitersRankTitle}</span>
                    </span>
                    <RowChevronIcon
                      className="h-4.5 w-4.5 text-neutral-500 dark:text-neutral-400 shrink-0"
                      strokeWidth={1.9}
                    />
                  </button>
                </div>

                {/* Card 4.5: Scan QR Code (standalone button directly above App Language) */}
                <div className="overflow-hidden rounded-[28px] bg-white dark:bg-[#202020] divide-y divide-neutral-100 dark:divide-neutral-800/80 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <button
                    type="button"
                    onClick={() => setSection('qrScan')}
                    className="flex w-full items-center justify-between px-5 py-4 min-h-[60px] hover:bg-neutral-50/90 dark:hover:bg-white/5 transition-colors"
                  >
                    <span className="flex items-center gap-4 text-[16px] font-normal text-neutral-900 dark:text-neutral-100">
                      <ScanLine
                        className="h-[22px] w-[22px] text-black dark:text-white shrink-0"
                        strokeWidth={1.85}
                      />
                      <span>{copy.qrScanTab}</span>
                    </span>
                    <RowChevronIcon
                      className="h-4.5 w-4.5 text-neutral-500 dark:text-neutral-400 shrink-0"
                      strokeWidth={1.9}
                    />
                  </button>
                </div>

                {/* Card 4.8: More (standalone button directly above App Language) */}
                <div className="overflow-hidden rounded-[28px] bg-white dark:bg-[#202020] divide-y divide-neutral-100 dark:divide-neutral-800/80 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <button
                    type="button"
                    onClick={() => setSection('more')}
                    className="flex w-full items-center justify-between px-5 py-4 min-h-[60px] hover:bg-neutral-50/90 dark:hover:bg-white/5 transition-colors"
                  >
                    <span className="flex items-center gap-4 text-[16px] font-normal text-neutral-900 dark:text-neutral-100">
                      <LayoutGrid
                        className="h-[22px] w-[22px] text-black dark:text-white shrink-0"
                        strokeWidth={1.9}
                      />
                      <span>{copy.moreSectionTitle}</span>
                    </span>
                    <RowChevronIcon
                      className="h-4.5 w-4.5 text-neutral-500 dark:text-neutral-400 shrink-0"
                      strokeWidth={1.9}
                    />
                  </button>
                </div>

                {/* Card 5: App Language (above Share App) + Share App */}
                <div className="overflow-hidden rounded-[28px] bg-white dark:bg-[#202020] divide-y divide-neutral-100 dark:divide-neutral-800/80 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <button
                    type="button"
                    onClick={() => setLanguageModalOpen(true)}
                    className="flex w-full items-center justify-between px-5 py-4 min-h-[60px] hover:bg-neutral-50/90 dark:hover:bg-white/5 transition-colors"
                  >
                    <span className="flex items-center gap-4 text-[16px] font-normal text-neutral-900 dark:text-neutral-100">
                      <Globe
                        className="h-[22px] w-[22px] text-neutral-800 dark:text-neutral-200 shrink-0"
                        strokeWidth={1.75}
                      />
                      <span>{copy.appLanguageTitle}</span>
                    </span>
                    <span className="flex items-center gap-2 text-sm text-neutral-500 dark:text-neutral-400">
                      <span>{currentLangObj.nativeName}</span>
                      <RowChevronIcon
                        className="h-4.5 w-4.5 shrink-0"
                        strokeWidth={1.9}
                      />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleShareApp}
                    className="flex w-full items-center justify-between px-5 py-4 min-h-[60px] hover:bg-neutral-50/90 dark:hover:bg-white/5 transition-colors"
                  >
                    <span className="flex items-center gap-4 text-[16px] font-normal text-neutral-900 dark:text-neutral-100">
                      <Share2
                        className="h-[22px] w-[22px] text-neutral-800 dark:text-neutral-200 shrink-0"
                        strokeWidth={1.75}
                      />
                      <span>{shareCopied ? copy.shareAppCopied : copy.shareApp}</span>
                    </span>
                    <RowChevronIcon
                      className="h-4.5 w-4.5 text-neutral-500 dark:text-neutral-400 shrink-0"
                      strokeWidth={1.9}
                    />
                  </button>
                </div>

                {/* Card 6: Sign Out (or Sign In if guest) + Delete Account (very last item at bottom) */}
                <div className="overflow-hidden rounded-[28px] bg-white dark:bg-[#202020] divide-y divide-neutral-100 dark:divide-neutral-800/80 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  {isGuest ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAuth();
                      }}
                      className="flex w-full items-center justify-between px-5 py-4 min-h-[60px] hover:bg-neutral-50/90 dark:hover:bg-white/5 transition-colors"
                    >
                      <span className="flex items-center gap-4 text-[16px] font-normal text-neutral-900 dark:text-neutral-100">
                        <LogIn
                          className="h-[22px] w-[22px] text-black dark:text-white shrink-0"
                          strokeWidth={1.85}
                        />
                        <span>{copy.signInBtn}</span>
                      </span>
                      <RowChevronIcon
                        className="h-4.5 w-4.5 text-neutral-500 dark:text-neutral-400 shrink-0"
                        strokeWidth={1.9}
                      />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={handleSignOutClick}
                      className="flex w-full items-center justify-between px-5 py-4 min-h-[60px] hover:bg-neutral-50/90 dark:hover:bg-white/5 disabled:opacity-50 transition-colors"
                    >
                      <span className="flex items-center gap-4 text-[16px] font-normal text-neutral-900 dark:text-neutral-100">
                        {busyAction === 'signout' ? (
                          <Loader2 className="h-[22px] w-[22px] animate-spin shrink-0" />
                        ) : (
                          <LogOut
                            className="h-[22px] w-[22px] text-neutral-800 dark:text-neutral-200 shrink-0"
                            strokeWidth={1.75}
                          />
                        )}
                        <span>{copy.signOut}</span>
                      </span>
                      <RowChevronIcon
                        className="h-4.5 w-4.5 text-neutral-500 dark:text-neutral-400 shrink-0"
                        strokeWidth={1.9}
                      />
                    </button>
                  )}

                  {!confirmDelete ? (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => {
                        setConfirmDelete(true);
                        setActionError(null);
                      }}
                      className="flex w-full items-center justify-between px-5 py-4 min-h-[60px] hover:bg-red-50/70 dark:hover:bg-red-950/30 disabled:opacity-50 transition-colors"
                    >
                      <span className="flex items-center gap-4 text-[16px] font-normal text-red-600 dark:text-red-400">
                        <Trash2
                          className="h-[22px] w-[22px] shrink-0"
                          strokeWidth={1.75}
                        />
                        <span>{copy.deleteAccount}</span>
                      </span>
                      <RowChevronIcon
                        className="h-4.5 w-4.5 text-red-400 shrink-0"
                        strokeWidth={1.9}
                      />
                    </button>
                  ) : (
                    <div className="bg-red-50/90 dark:bg-red-950/40 p-4 space-y-3">
                      <div className="flex items-start gap-2 text-xs font-semibold text-red-700 dark:text-red-300">
                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>{copy.confirmDeleteMsg}</span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busyAction === 'delete'}
                          onClick={handleConfirmDelete}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 py-2.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50 min-h-[42px]"
                        >
                          {busyAction === 'delete' && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          )}
                          <span>{copy.confirmDeleteBtn}</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyAction === 'delete'}
                          onClick={() => setConfirmDelete(false)}
                          className="flex-1 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#262626] py-2.5 text-xs font-bold text-neutral-700 dark:text-neutral-200 min-h-[42px]"
                        >
                          {copy.cancel}
                        </button>
                      </div>
                    </div>
                  )}

                  {actionError && (
                    <div className="bg-red-50 dark:bg-red-950/35 px-4 py-3 text-xs text-red-700 dark:text-red-300">
                      {actionError}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Sub-section: Manage Account */}
          {section === 'account' && (
            <div className="space-y-4">
              <div className="rounded-[28px] bg-white dark:bg-[#202020] p-5 space-y-4">
                <input
                  ref={accountPhotoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file || !userProfile.uid || !isTop100Eligible) return;
                    setActionError(null);
                    setPhotoFeedback(null);
                    setPendingCropFile(file);
                  }}
                  className="hidden"
                />

                <div className="flex items-center gap-3.5">
                  {isTop100Eligible ? (
                    <button
                      type="button"
                      disabled={busyAction === 'photo'}
                      onClick={() => accountPhotoInputRef.current?.click()}
                      className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full overflow-hidden bg-[#2563EB] text-lg font-bold text-white ring-2 ring-[#2563EB]/25 hover:opacity-95 transition-opacity disabled:opacity-50"
                      aria-label={copy.chooseProfilePhotoBtn}
                      title={copy.chooseProfilePhotoBtn}
                    >
                      {userProfile.photoUrl ? (
                        <img
                          src={userProfile.photoUrl}
                          alt={userProfile.displayName || copy.defaultUserName}
                          className="h-full w-full rounded-full object-cover"
                        />
                      ) : (
                        <span>{initial}</span>
                      )}
                      <span className="absolute inset-x-0 bottom-0 flex h-5 items-center justify-center bg-black/55 text-white">
                        {busyAction === 'photo' ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Camera className="h-3 w-3" />
                        )}
                      </span>
                    </button>
                  ) : (
                    <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full overflow-hidden bg-[#2563EB] text-lg font-bold text-white">
                      <span>{initial}</span>
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <div className="text-base font-bold truncate">
                        {userProfile.displayName || copy.defaultUserName}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setNameInput(userProfile.displayName || '');
                          setEditingName((prev) => !prev);
                          setActionError(null);
                        }}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-100 dark:bg-[#2A2A2A] text-[#2563EB] hover:bg-neutral-200 dark:hover:bg-[#333333] transition-colors"
                        aria-label={copy.changeAccountName}
                        title={copy.changeAccountName}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                      {userProfile.email || (isGuest ? copy.guestAccount : '')}
                    </div>
                    {isTop100Eligible && (
                      <div className="flex items-center gap-2 pt-1.5">
                        <button
                          type="button"
                          disabled={busyAction === 'photo'}
                          onClick={() => accountPhotoInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#2563EB]/10 dark:bg-[#2563EB]/20 px-2.5 py-1 text-xs font-semibold text-[#2563EB] dark:text-blue-300 hover:bg-[#2563EB]/20 transition-colors disabled:opacity-50"
                        >
                          <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#2563EB] text-white">
                            <Camera className="h-2.5 w-2.5" />
                          </span>
                          <span>{copy.chooseProfilePhotoBtn}</span>
                        </button>

                        {userProfile.photoUrl && (
                          <button
                            type="button"
                            disabled={busyAction === 'photo'}
                            onClick={async () => {
                              if (!userProfile.uid) return;
                              setBusyAction('photo');
                              try {
                                const res = await updateTop100ProfilePhoto(
                                  userProfile.uid,
                                  null,
                                );
                                if (res.ok) {
                                  onUpdateProfilePhoto?.(null);
                                  setPhotoFeedback(null);
                                }
                              } finally {
                                setBusyAction(null);
                              }
                            }}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-red-50 dark:bg-red-950/40 text-red-500 hover:bg-red-100 dark:hover:bg-red-950/60 disabled:opacity-50 transition-colors"
                            aria-label={copy.removeProfilePhotoBtn}
                            title={copy.removeProfilePhotoBtn}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {photoFeedback && (
                  <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    {photoFeedback}
                  </div>
                )}

                {editingName && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      maxLength={40}
                      autoFocus
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSaveName();
                        }
                      }}
                      placeholder={copy.newNamePlaceholder}
                      className="flex-1 min-w-0 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#181818] px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none min-h-[42px]"
                    />
                    <button
                      type="button"
                      disabled={busyAction === 'rename'}
                      onClick={handleSaveName}
                      className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-50 min-h-[42px]"
                    >
                      {busyAction === 'rename' ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Check className="h-4 w-4" />
                      )}
                      <span>{copy.saveBtn}</span>
                    </button>
                  </div>
                )}

                {actionError && (
                  <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/35 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
                    {actionError}
                  </div>
                )}

                <div className="rounded-2xl bg-neutral-50 dark:bg-[#181818] px-4 py-3 text-xs text-neutral-600 dark:text-neutral-300 space-y-1">
                  <div>
                    {copy.authMethodLabel}:{' '}
                    <span className="font-semibold text-neutral-900 dark:text-white">
                      {userProfile.authMethod === 'google'
                        ? copy.authMethodGoogle
                        : userProfile.authMethod === 'phone'
                          ? copy.authMethodPhone
                          : userProfile.authMethod === 'email'
                            ? copy.authMethodEmail
                            : copy.authMethodGuest}
                    </span>
                  </div>
                  {!isGuest && (
                    <div className="text-emerald-600 dark:text-emerald-400 font-medium">
                      {copy.cloudSyncActive}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Sub-section: Usage Limits */}
          {section === 'usage' && (
            <div className="space-y-4">
              <div className="rounded-[28px] bg-white dark:bg-[#202020] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-neutral-500 dark:text-neutral-400">
                    {copy.currentPlanLabel}
                  </span>
                  <span className="text-base font-bold text-[#2563EB]">
                    {settings.subscriptionTier === 'pro'
                      ? 'Pro'
                      : settings.subscriptionTier === 'plus'
                        ? 'Plus'
                        : copy.freePlanLabel}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="rounded-2xl bg-neutral-50 dark:bg-[#181818] p-4">
                    <div className="text-xs text-neutral-500">{copy.savedChatsCount}</div>
                    <div className="mt-1 text-xl font-bold">{conversationsCount}</div>
                  </div>
                  <div className="rounded-2xl bg-neutral-50 dark:bg-[#181818] p-4">
                    <div className="text-xs text-neutral-500">{copy.projectsCountLabel}</div>
                    <div className="mt-1 text-xl font-bold">{projectsCount}</div>
                  </div>
                </div>
                {onOpenSubscription && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSubscription();
                    }}
                    className="flex w-full items-center justify-center rounded-2xl bg-[#2563EB] py-3 text-sm font-bold text-white hover:bg-[#1D4ED8] transition-colors min-h-[48px]"
                  >
                    {copy.managePlanBtn}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Sub-section: Notifications */}
          {section === 'notifications' && (
            <div className="space-y-4">
              <div className="rounded-[28px] bg-white dark:bg-[#202020] p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-base font-semibold">{copy.enableNotifications}</div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                      {copy.notificationsDesc}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(settings.notificationsEnabled)}
                    onClick={handleToggleNotifications}
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                      settings.notificationsEnabled
                        ? 'bg-[#2563EB]'
                        : 'bg-neutral-300 dark:bg-neutral-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-5.5 w-5.5 rounded-full bg-white shadow transition-transform ${
                        settings.notificationsEnabled
                          ? isRtl
                            ? '-translate-x-6'
                            : 'translate-x-6'
                          : isRtl
                            ? '-translate-x-0.5'
                            : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleSendTestNotification}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#262626] py-3 text-sm font-semibold hover:bg-neutral-100 dark:hover:bg-[#303030] transition-colors min-h-[48px]"
                >
                  <Bell className="h-4 w-4 text-[#2563EB]" />
                  <span>{copy.sendTestNotif}</span>
                </button>

                {notifFeedback && (
                  <div className="rounded-xl bg-[#2563EB]/10 px-3.5 py-2.5 text-xs font-medium text-[#2563EB] dark:text-blue-400">
                    {notifFeedback}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Sub-section: Custom AI (App Language moved out to main Settings) */}
          {section === 'customAi' && (
            <div className="space-y-4">
              <div className="rounded-[28px] bg-white dark:bg-[#202020] p-5 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                    {copy.customInstructionLabel}
                  </label>
                  <textarea
                    rows={4}
                    maxLength={2000}
                    value={settings.customInstruction}
                    onChange={(e) =>
                      onUpdateSettings({ customInstruction: e.target.value })
                    }
                    placeholder={copy.customInstructionPlaceholder}
                    className="w-full rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#181818] p-3.5 text-sm focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="mb-2 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                    {copy.toneLabel}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'friendly', label: copy.toneFriendly },
                        { id: 'concise', label: copy.toneConcise },
                        { id: 'detailed', label: copy.toneDetailed },
                      ] as Array<{ id: AssistantTone; label: string }>
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onUpdateSettings({ tone: t.id })}
                        className={`rounded-xl py-2.5 text-xs font-bold transition-colors min-h-[42px] ${
                          settings.tone === t.id
                            ? 'bg-[#2563EB] text-white'
                            : 'bg-neutral-100 dark:bg-[#2A2A2A] text-neutral-700 dark:text-neutral-200'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-[28px] bg-white dark:bg-[#202020] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{copy.longTermMemoryTitle}</span>
                  {onClearLongTermMemory && longTermMemory && (
                    <button
                      type="button"
                      onClick={onClearLongTermMemory}
                      className="text-xs font-semibold text-red-600 dark:text-red-400 hover:underline"
                    >
                      {copy.clearMemoryBtn}
                    </button>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400 whitespace-pre-wrap">
                  {longTermMemory
                    ? longTermMemory
                    : copy.longTermMemoryEmpty}
                </p>
              </div>
            </div>
          )}

          {/* Sub-section: Task Settings */}
          {section === 'tasks' && (
            <div className="space-y-4">
              <div className="rounded-[28px] bg-white dark:bg-[#202020] p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-base font-semibold">
                      {copy.autoSpeakTitle}
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                      {copy.autoSpeakDesc}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.autoSpeakReplies}
                    onClick={() =>
                      onUpdateSettings({
                        autoSpeakReplies: !settings.autoSpeakReplies,
                      })
                    }
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                      settings.autoSpeakReplies
                        ? 'bg-[#2563EB]'
                        : 'bg-neutral-300 dark:bg-neutral-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-5.5 w-5.5 rounded-full bg-white shadow transition-transform ${
                        settings.autoSpeakReplies
                          ? isRtl
                            ? '-translate-x-6'
                            : 'translate-x-6'
                          : isRtl
                            ? '-translate-x-0.5'
                            : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>

                <div className="rounded-2xl bg-neutral-50 dark:bg-[#181818] p-4 text-xs leading-relaxed text-neutral-600 dark:text-neutral-300 space-y-1.5">
                  <div className="flex items-center gap-2 font-semibold text-neutral-900 dark:text-white">
                    <Sparkles className="h-4 w-4 text-[#2563EB]" />
                    <span>{copy.liveSearchMemoryTitle}</span>
                  </div>
                  <p>
                    {copy.tasksLiveSearchDesc} ({projectsCount} / {conversationsCount})
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Sub-section: Voice */}
          {section === 'voice' && (
            <div className="rounded-[28px] bg-white dark:bg-[#202020] p-4 divide-y divide-neutral-100 dark:divide-neutral-800">
              {VOICE_OPTIONS.map((v) => {
                const selected = settings.voiceName === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ voiceName: v.id as VoiceName })
                    }
                    className="flex w-full items-center justify-between py-3.5 px-2 text-start hover:bg-neutral-50 dark:hover:bg-white/5 rounded-xl transition-colors"
                  >
                    <div>
                      <div className="text-sm font-semibold">
                        {getLocalizedVoiceName(v, settings.appLanguage)}
                      </div>
                      <div className="text-xs text-neutral-500 dark:text-neutral-400">
                        {v.gender === 'female' ? copy.femaleVoiceLabel : copy.maleVoiceLabel}
                      </div>
                    </div>
                    {selected && <Check className="h-4.5 w-4.5 text-[#2563EB]" />}
                  </button>
                );
              })}
            </div>
          )}

          {/* Sub-section: Media */}
          {section === 'media' && (
            <div className="rounded-[28px] bg-white dark:bg-[#202020] p-4 divide-y divide-neutral-100 dark:divide-neutral-800">
              {APP_SONGS.map((song) => {
                const isPlaying = playingSongId === song.id;
                return (
                  <div
                    key={song.id}
                    className="flex items-center justify-between gap-3 py-3 px-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold truncate">
                        {song.title}
                      </div>
                      <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                        {song.artist}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleMediaPreviewSong(song.id, song.url)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 dark:bg-[#2A2A2A] text-neutral-900 dark:text-white hover:bg-neutral-200 dark:hover:bg-[#353535] transition-colors"
                      aria-label={isPlaying ? copy.stopBtn : copy.playLabel}
                    >
                      {isPlaying ? (
                        <Pause className="h-4 w-4" />
                      ) : (
                        <Play className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Sub-section: First 100 Members / Invite Friends / Top 100 Inviters */}
          {(section === 'firstUsers' ||
            section === 'inviteFriends' ||
            section === 'topInviters') && (
            <LeaderboardInviteView
              mode={section}
              copy={copy}
              userProfile={userProfile}
              onOpenAuth={() => {
                onClose();
                onOpenAuth();
              }}
              onOpenTopInviters={() => setSection('topInviters')}
              onUpdateProfilePhoto={onUpdateProfilePhoto}
            />
          )}

          {/* Sub-section: Use on another device (Full account transfer + 1-min black QR + 7-char code + Scan toggle) */}
          {section === 'useOnOtherDevice' && (
            <QrTransferView
              mode="show"
              transferKind="account"
              allowModeSwitch
              isFullAccountTransfer
              copy={copy}
              userProfile={userProfile}
              conversationsCount={conversationsCount}
              projectsCount={projectsCount}
              onBuildBundle={onBuildTransferBundle}
              onImportBundle={onImportTransferBundle}
              onCompleteClose={onClose}
            />
          )}

          {/* Sub-section: Scan QR Code */}
          {section === 'qrScan' && (
            <QrTransferView
              mode="scan"
              transferKind="app"
              copy={copy}
              userProfile={userProfile}
              conversationsCount={conversationsCount}
              projectsCount={projectsCount}
              onBuildBundle={onBuildTransferBundle}
              onImportBundle={onImportTransferBundle}
              onCompleteClose={onClose}
            />
          )}

          {/* Sub-section: More (intentionally empty for future additions) */}
          {section === 'more' && <div className="py-2" />}
        </div>
      </div>

      <LanguageModal
        open={languageModalOpen}
        currentLanguage={settings.appLanguage}
        onSelectLanguage={(code) => onUpdateSettings({ appLanguage: code })}
        onClose={() => setLanguageModalOpen(false)}
      />

      <CircularPhotoCropModal
        file={pendingCropFile}
        copy={copy}
        dir={currentLangObj.dir}
        saving={busyAction === 'photo'}
        onCancel={() => {
          if (busyAction !== 'photo') {
            setPendingCropFile(null);
          }
        }}
        onConfirm={async (cropSelection: CircularCropSelection) => {
          if (!pendingCropFile || !userProfile.uid) return;
          setBusyAction('photo');
          setActionError(null);
          setPhotoFeedback(null);
          try {
            const compressed = await compressCircularProfileImage(
              pendingCropFile,
              cropSelection,
            );
            const res = await updateTop100ProfilePhoto(
              userProfile.uid,
              compressed,
            );
            if (res.ok) {
              onUpdateProfilePhoto?.(compressed);
              setPhotoFeedback(copy.profilePhotoUpdatedNotice);
              setPendingCropFile(null);
            } else {
              setActionError(copy.profilePhotoErrorNotice);
              setPendingCropFile(null);
            }
          } catch {
            setActionError(copy.profilePhotoErrorNotice);
            setPendingCropFile(null);
          } finally {
            setBusyAction(null);
          }
        }}
      />
    </>
  );
}

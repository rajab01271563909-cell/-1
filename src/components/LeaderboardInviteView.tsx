import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Award,
  Camera,
  Check,
  Copy,
  Loader2,
  LogIn,
  RefreshCw,
  Share2,
  Trash2,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  compressCircularProfileImage,
  fetchFirstUsersLeaderboard,
  fetchMyLeaderboardEntry,
  fetchTopInvitersLeaderboard,
  sanitizeLeaderboardDisplayName,
  syncLeaderboardParticipant,
  updateTop100ProfilePhoto,
  type CircularCropSelection,
} from '../firebase';
import CircularPhotoCropModal from './CircularPhotoCropModal';
import type { AppCopy } from '../constants/i18n';
import type { LeaderboardUserEntry, UserSessionProfile } from '../types/chat';

export type LeaderboardInviteMode = 'firstUsers' | 'inviteFriends' | 'topInviters';

interface LeaderboardInviteViewProps {
  mode: LeaderboardInviteMode;
  copy: AppCopy;
  userProfile: UserSessionProfile;
  onOpenAuth: () => void;
  onOpenTopInviters?: () => void;
  onUpdateProfilePhoto?: (nextPhotoUrl: string | null) => void;
}

function getRankBadgeClass(rank: number): string {
  if (rank === 1) {
    return 'bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500 text-amber-950 ring-2 ring-amber-400/70 shadow-sm';
  }
  if (rank === 2) {
    return 'bg-gradient-to-br from-red-500 to-rose-600 text-white ring-2 ring-red-400/60 shadow-sm';
  }
  if (rank === 3) {
    return 'bg-gradient-to-br from-sky-300 to-sky-400 text-sky-950 ring-2 ring-sky-300/70 shadow-sm';
  }
  return 'bg-neutral-100 dark:bg-[#2A2A2A] text-neutral-700 dark:text-neutral-300';
}

export default function LeaderboardInviteView({
  mode,
  copy,
  userProfile,
  onOpenAuth,
  onOpenTopInviters,
  onUpdateProfilePhoto,
}: LeaderboardInviteViewProps) {
  const [entries, setEntries] = useState<LeaderboardUserEntry[]>([]);
  const [myInviteCount, setMyInviteCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState<boolean>(false);
  const [savingPhoto, setSavingPhoto] = useState<boolean>(false);
  const [photoFeedback, setPhotoFeedback] = useState<string | null>(null);
  const [pendingCropFile, setPendingCropFile] = useState<File | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const hasParticipantUid = Boolean(userProfile.uid);

  const inviteLink =
    hasParticipantUid && typeof window !== 'undefined' && userProfile.uid
      ? `${window.location.origin}/?invite=${encodeURIComponent(userProfile.uid)}`
      : '';

  const loadData = useCallback(async () => {
    if (!hasParticipantUid) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      await syncLeaderboardParticipant(userProfile).catch(() => {});
      if (mode === 'firstUsers') {
        const list = await fetchFirstUsersLeaderboard();
        setEntries(list);
      } else if (mode === 'topInviters') {
        const list = await fetchTopInvitersLeaderboard();
        setEntries(list);
      } else if (mode === 'inviteFriends' && userProfile.uid) {
        const me = await fetchMyLeaderboardEntry(userProfile.uid);
        setMyInviteCount(me?.inviteCount ?? 0);
      }
    } catch {
      setErrorMsg(copy.offlineBanner);
    } finally {
      setLoading(false);
    }
  }, [copy.offlineBanner, hasParticipantUid, mode, userProfile]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCopyInviteLink = async () => {
    if (!inviteLink) return;
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2200);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleShareInviteLink = async () => {
    if (!inviteLink) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'YOU & ME',
          text: copy.inviteFriendsDesc,
          url: inviteLink,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopyInviteLink();
  };

  const handlePickCircularPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !userProfile.uid) return;
    setPhotoFeedback(null);
    setErrorMsg(null);
    setPendingCropFile(file);
  };

  const handleConfirmCroppedPhoto = async (cropSelection: CircularCropSelection) => {
    if (!pendingCropFile || !userProfile.uid) return;
    setSavingPhoto(true);
    setPhotoFeedback(null);
    setErrorMsg(null);
    try {
      const compressed = await compressCircularProfileImage(
        pendingCropFile,
        cropSelection,
      );
      const res = await updateTop100ProfilePhoto(userProfile.uid, compressed);
      if (res.ok) {
        onUpdateProfilePhoto?.(compressed);
        setEntries((prev) =>
          prev.map((item) =>
            item.uid === userProfile.uid
              ? { ...item, photoUrl: compressed }
              : item,
          ),
        );
        setPhotoFeedback(copy.profilePhotoUpdatedNotice);
        setPendingCropFile(null);
      } else {
        setErrorMsg(copy.profilePhotoErrorNotice);
        setPendingCropFile(null);
      }
    } catch {
      setErrorMsg(copy.profilePhotoErrorNotice);
      setPendingCropFile(null);
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleRemoveCircularPhoto = async () => {
    if (!userProfile.uid) return;
    setSavingPhoto(true);
    setPhotoFeedback(null);
    setErrorMsg(null);
    try {
      const res = await updateTop100ProfilePhoto(userProfile.uid, null);
      if (res.ok) {
        onUpdateProfilePhoto?.(null);
        setEntries((prev) =>
          prev.map((item) =>
            item.uid === userProfile.uid ? { ...item, photoUrl: undefined } : item,
          ),
        );
      }
    } catch {
      setErrorMsg(copy.profilePhotoErrorNotice);
    } finally {
      setSavingPhoto(false);
    }
  };

  if (!hasParticipantUid) {
    return (
      <div className="rounded-[28px] bg-white dark:bg-[#202020] p-6 text-center shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2563EB]/10 text-[#2563EB]">
          {mode === 'inviteFriends' ? (
            <UserPlus className="h-7 w-7" />
          ) : mode === 'topInviters' ? (
            <Award className="h-8 w-8 text-amber-500" />
          ) : (
            <Trophy className="h-7 w-7" />
          )}
        </div>
        <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
          {copy.signInForRankingMsg}
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2563EB] py-3 text-sm font-bold text-white hover:bg-[#1D4ED8] transition-colors min-h-[48px]"
        >
          <LogIn className="h-4.5 w-4.5" />
          <span>{copy.signInBtn}</span>
        </button>
      </div>
    );
  }

  if (mode === 'inviteFriends') {
    return (
      <div className="space-y-4">
        <div className="rounded-[28px] bg-white dark:bg-[#202020] p-5 sm:p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#2563EB]/12 text-[#2563EB]">
              <UserPlus className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-base font-bold text-neutral-900 dark:text-white">
                {copy.inviteFriendsTitle}
              </div>
              <p className="text-xs sm:text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
                {copy.inviteFriendsDesc}
              </p>
            </div>
          </div>

          {/* Live Invited Friends Counter */}
          <div className="flex items-center justify-between rounded-2xl bg-gradient-to-r from-[#2563EB]/10 via-sky-500/8 to-indigo-500/10 border border-[#2563EB]/20 px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <Users className="h-5 w-5 text-[#2563EB]" />
              <span className="text-sm font-semibold text-neutral-800 dark:text-neutral-100">
                {copy.yourInvitedCountLabel}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" />
              ) : (
                <span className="text-xl font-extrabold tabular-nums text-[#2563EB]">
                  {myInviteCount}
                </span>
              )}
              <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                {copy.invitedPersonUnit}
              </span>
            </div>
          </div>

          {/* Personal Invite Link */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 px-1">
              {copy.yourInviteLinkLabel}
            </div>
            <div
              dir="ltr"
              className="w-full overflow-x-auto rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#181818] px-3.5 py-3 text-xs font-mono text-neutral-800 dark:text-neutral-200 select-all whitespace-nowrap"
            >
              {inviteLink}
            </div>
          </div>

          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            {copy.inviteVerifiedNote}
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopyInviteLink}
              className="flex items-center justify-center gap-2 rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#262626] px-4 py-3 text-xs sm:text-sm font-bold text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#303030] transition-colors min-h-[48px]"
            >
              {copiedInvite ? (
                <Check className="h-4 w-4 text-emerald-600 shrink-0" />
              ) : (
                <Copy className="h-4 w-4 shrink-0" />
              )}
              <span className="truncate">
                {copiedInvite ? copy.inviteLinkCopied : copy.copyInviteLinkBtn}
              </span>
            </button>

            <button
              type="button"
              onClick={handleShareInviteLink}
              className="flex items-center justify-center gap-2 rounded-2xl bg-[#2563EB] px-4 py-3 text-xs sm:text-sm font-bold text-white hover:bg-[#1D4ED8] transition-colors min-h-[48px]"
            >
              <Share2 className="h-4 w-4 shrink-0" />
              <span className="truncate">{copy.shareInviteLinkBtn}</span>
            </button>
          </div>
        </div>

        {onOpenTopInviters && (
          <button
            type="button"
            onClick={onOpenTopInviters}
            className="flex w-full items-center justify-center gap-2.5 rounded-[24px] bg-white dark:bg-[#202020] px-5 py-4 text-sm font-semibold text-amber-600 dark:text-amber-400 hover:bg-neutral-50 dark:hover:bg-[#282828] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors min-h-[56px]"
          >
            <Award className="h-6 w-6 text-amber-500" />
            <span>{copy.topInvitersRankTitle}</span>
          </button>
        )}
      </div>
    );
  }

  const isTopInviters = mode === 'topInviters';
  const top100Entries = entries.slice(0, 100);
  const myTop100Entry = top100Entries.find((e) => e.uid === userProfile.uid);

  return (
    <div className="space-y-3.5">
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        onChange={handlePickCircularPhoto}
        className="hidden"
      />

      {/* Header Summary Card */}
      <div className="rounded-[28px] bg-white dark:bg-[#202020] p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`flex shrink-0 items-center justify-center rounded-2xl ${
                isTopInviters
                  ? 'h-12 w-12 bg-amber-500/15 text-amber-500'
                  : 'h-11 w-11 bg-[#2563EB]/12 text-[#2563EB]'
              }`}
            >
              {isTopInviters ? (
                <Award className="h-7 w-7 text-amber-500" />
              ) : (
                <Trophy className="h-6 w-6" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-neutral-900 dark:text-white truncate">
                {isTopInviters
                  ? copy.topInvitersRankTitle
                  : copy.firstUsersRankTitle}
              </div>
              <div className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                {copy.top100LimitBadge}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={loadData}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#262626] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#303030] disabled:opacity-50 transition-colors"
            aria-label={copy.refreshRankingBtn}
            title={copy.refreshRankingBtn}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-300">
          {isTopInviters ? copy.topInvitersRankDesc : copy.firstUsersRankDesc}
        </p>

        {/* Ranked-Only Profile Photo Bar (No 100-only text banner) */}
        {myTop100Entry && (
          <div className="flex items-center justify-between gap-2.5 pt-1">
            <button
              type="button"
              disabled={savingPhoto}
              onClick={() => photoInputRef.current?.click()}
              className="inline-flex items-center gap-2.5 rounded-full bg-neutral-100 dark:bg-[#2A2A2A] pe-3.5 ps-1 py-1 text-xs font-bold text-neutral-900 dark:text-neutral-100 hover:bg-neutral-200/80 dark:hover:bg-[#333333] disabled:opacity-50 transition-colors"
            >
              <span className="relative h-8 w-8 shrink-0 rounded-full overflow-hidden bg-[#2563EB] flex items-center justify-center text-xs font-bold text-white">
                {myTop100Entry.photoUrl || userProfile.photoUrl ? (
                  <img
                    src={myTop100Entry.photoUrl || userProfile.photoUrl}
                    alt={myTop100Entry.displayName}
                    className="h-full w-full rounded-full object-cover"
                  />
                ) : (
                  <span>
                    {sanitizeLeaderboardDisplayName(myTop100Entry.displayName)
                      .charAt(0)
                      .toUpperCase()}
                  </span>
                )}
                <span className="absolute inset-x-0 bottom-0 flex h-3.5 items-center justify-center bg-black/55 text-white">
                  {savingPhoto ? (
                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                  ) : (
                    <Camera className="h-2.5 w-2.5" />
                  )}
                </span>
              </span>
              <span>{copy.chooseProfilePhotoBtn}</span>
            </button>

            {(myTop100Entry.photoUrl || userProfile.photoUrl) && (
              <button
                type="button"
                disabled={savingPhoto}
                onClick={handleRemoveCircularPhoto}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#262626] text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50 transition-colors"
                aria-label={copy.removeProfilePhotoBtn}
                title={copy.removeProfilePhotoBtn}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {photoFeedback && (
          <div className="rounded-xl bg-emerald-500/12 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            {photoFeedback}
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-2xl bg-red-50 dark:bg-red-950/35 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Ranked List (Max 100 entries, Full Name ONLY + Circular Profile Avatar ONLY - Never Email) */}
      <div className="overflow-hidden rounded-[28px] bg-white dark:bg-[#202020] divide-y divide-neutral-100 dark:divide-neutral-800/80 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        {loading && top100Entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 gap-2 text-neutral-500">
            <Loader2 className="h-7 w-7 animate-spin text-[#2563EB]" />
          </div>
        ) : top100Entries.length === 0 ? (
          <div className="py-10 px-5 text-center text-xs text-neutral-500 dark:text-neutral-400">
            {copy.noRankingEntriesYet}
          </div>
        ) : (
          top100Entries.map((entry, idx) => {
            const rank = idx + 1;
            const isSelf = entry.uid === userProfile.uid;
            const safeFullName = sanitizeLeaderboardDisplayName(entry.displayName);
            const avatarSrc = isSelf
              ? entry.photoUrl || userProfile.photoUrl
              : entry.photoUrl;

            return (
              <div
                key={entry.uid}
                className={`flex items-center justify-between gap-3 px-4 py-3.5 transition-colors ${
                  isSelf ? 'bg-[#2563EB]/[0.06] dark:bg-[#2563EB]/15' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-black tabular-nums ${getRankBadgeClass(rank)}`}
                  >
                    {rank}
                  </div>

                  {/* Circular Profile Avatar (Circle only; small camera inside circle for self) */}
                  {isSelf ? (
                    <button
                      type="button"
                      disabled={savingPhoto}
                      onClick={() => photoInputRef.current?.click()}
                      className="relative h-10 w-10 shrink-0 rounded-full overflow-hidden bg-neutral-100 dark:bg-[#2A2A2A] flex items-center justify-center text-sm font-bold text-[#2563EB] ring-1 ring-[#2563EB]/40 hover:opacity-90 transition-opacity disabled:opacity-50"
                      aria-label={copy.chooseProfilePhotoBtn}
                      title={copy.chooseProfilePhotoBtn}
                    >
                      {avatarSrc ? (
                        <img
                          src={avatarSrc}
                          alt={safeFullName}
                          className="h-full w-full rounded-full object-cover"
                        />
                      ) : (
                        <span>{safeFullName.charAt(0).toUpperCase()}</span>
                      )}
                      <span className="absolute inset-x-0 bottom-0 flex h-3.5 items-center justify-center bg-black/55 text-white">
                        <Camera className="h-2.5 w-2.5" />
                      </span>
                    </button>
                  ) : (
                    <div className="h-10 w-10 shrink-0 rounded-full overflow-hidden bg-neutral-100 dark:bg-[#2A2A2A] flex items-center justify-center text-sm font-bold text-[#2563EB] ring-1 ring-neutral-200 dark:ring-neutral-700">
                      {avatarSrc ? (
                        <img
                          src={avatarSrc}
                          alt={safeFullName}
                          className="h-full w-full rounded-full object-cover"
                        />
                      ) : (
                        <span>{safeFullName.charAt(0).toUpperCase()}</span>
                      )}
                    </div>
                  )}

                  <div className="min-w-0 flex-1 flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                      {safeFullName}
                    </span>
                    {isSelf && (
                      <span className="shrink-0 rounded-lg bg-[#2563EB]/12 px-2 py-0.5 text-[11px] font-bold text-[#2563EB] dark:text-blue-400">
                        {copy.youBadgeLabel}
                      </span>
                    )}
                  </div>
                </div>

                {isTopInviters && (
                  <div className="shrink-0 flex items-center gap-1.5 rounded-xl bg-neutral-100 dark:bg-[#2A2A2A] px-3 py-1.5">
                    <span className="text-sm font-extrabold tabular-nums text-[#2563EB] dark:text-sky-400">
                      {entry.inviteCount}
                    </span>
                    <span className="text-[11px] font-medium text-neutral-600 dark:text-neutral-300">
                      {copy.invitedPersonUnit}
                    </span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <CircularPhotoCropModal
        file={pendingCropFile}
        copy={copy}
        saving={savingPhoto}
        onCancel={() => {
          if (!savingPhoto) {
            setPendingCropFile(null);
          }
        }}
        onConfirm={handleConfirmCroppedPhoto}
      />
    </div>
  );
}

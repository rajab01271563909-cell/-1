import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Lock,
  Pencil,
  Pin,
  Search,
  Settings,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { getAppCopy, type AppCopy } from '../constants/i18n';
import { getLanguageByCode } from '../constants/languages';
import type { Conversation, Project, UserSessionProfile } from '../types/chat';

interface DrawerMenuProps {
  open: boolean;
  appLanguage?: string;
  conversations: Conversation[];
  projects: Project[];
  activeConversationId: string | null;
  activeProjectId: string | null;
  userProfile: UserSessionProfile;
  onOpenAccount: () => void;
  onClose: () => void;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onSelectProject: (projectId: string | null) => void;
  onCreateProject: (name: string) => void;
  onDeleteProject: (projectId: string) => void;
  onTogglePinConversation: (id: string) => void;
  onRenameConversation: (id: string, nextTitle: string) => void;
  onRequestLockToggle: (conv: Conversation) => void;
  onDeleteConversation: (id: string) => void;
}

function formatRelativeDate(
  timestamp: number,
  appLanguage: string,
  copy: AppCopy,
): string {
  const diffMs = Date.now() - timestamp;
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return copy.nowLabel;
  if (diffMins < 60) return copy.relativeMinsAgo.replace('{n}', String(diffMins));
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return copy.relativeHoursAgo.replace('{n}', String(diffHours));
  try {
    return new Intl.DateTimeFormat(appLanguage || 'ar', {
      month: 'short',
      day: 'numeric',
    }).format(new Date(timestamp));
  } catch {
    return new Intl.DateTimeFormat('en', {
      month: 'short',
      day: 'numeric',
    }).format(new Date(timestamp));
  }
}

export default function DrawerMenu({
  open,
  appLanguage = 'ar',
  conversations,
  activeConversationId,
  userProfile,
  onOpenAccount,
  onClose,
  onSelectConversation,
  onNewChat,
  onTogglePinConversation,
  onRenameConversation,
  onRequestLockToggle,
  onDeleteConversation,
}: DrawerMenuProps) {
  const copy = getAppCopy(appLanguage);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const [contextConv, setContextConv] = useState<Conversation | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);

  const visibleConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = conversations.filter((c) => {
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.text.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) {
        return a.pinned ? -1 : 1;
      }
      return b.updatedAt - a.updatedAt;
    });
  }, [conversations, searchQuery]);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
  };

  const handlePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    conv: Conversation,
  ) => {
    clearLongPress();
    longPressTriggeredRef.current = false;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      setContextConv(conv);
    }, 900);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!pointerStartRef.current) return;
    const dx = Math.abs(e.clientX - pointerStartRef.current.x);
    const dy = Math.abs(e.clientY - pointerStartRef.current.y);
    if (dx > 8 || dy > 8) {
      clearLongPress();
    }
  };

  const startRename = (conv: Conversation) => {
    setEditingId(conv.id);
    setEditingTitle(conv.title);
    setContextConv(null);
  };

  const commitRename = (id: string) => {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      onRenameConversation(id, trimmed);
    }
    setEditingId(null);
  };

  if (!open) return null;

  const langDir = getLanguageByCode(appLanguage).dir;

  return (
    <div dir={langDir} className="fixed inset-0 z-40 flex">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className="relative z-10 flex h-full w-[300px] max-w-[86vw] flex-col bg-[#F9F9F9] dark:bg-[#171717] text-neutral-900 dark:text-neutral-100 border-e border-neutral-200 dark:border-neutral-800 shadow-2xl"
        aria-label={copy.openMenu}
      >
        <div className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-2.5 border-b border-neutral-200/80 dark:border-neutral-800/80">
          <span className="font-brand text-xl font-bold tracking-tight text-neutral-950 dark:text-white whitespace-nowrap">
            YOU &amp; ME
          </span>

          <button
            type="button"
            onClick={() => {
              setSearchOpen((prev) => !prev);
              if (searchOpen) setSearchQuery('');
            }}
            className={`flex items-center justify-center rounded-xl min-h-[42px] min-w-[42px] transition-colors ${
              searchOpen
                ? 'bg-[#2563EB]/12 text-[#2563EB]'
                : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800'
            }`}
            aria-label={copy.searchDrawerLabel}
            title={copy.searchDrawerLabel}
          >
            <Search className="h-5 w-5" />
          </button>
        </div>

        {searchOpen && (
          <div className="px-3 pt-2.5 pb-1">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute start-3 h-4 w-4 text-neutral-400" />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={copy.searchSidebarPlaceholder}
                className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#222222] py-2 ps-9 pe-3 text-base text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-3 py-3.5 space-y-2.5">
          <div className="px-1.5 text-base font-bold text-neutral-700 dark:text-neutral-200">
            {copy.chatLabel}
          </div>

          {visibleConversations.length === 0 ? (
            <div className="px-3 py-6 text-center text-base text-neutral-500 dark:text-neutral-400">
              {copy.noConversations}
            </div>
          ) : (
            <div className="space-y-2">
              {visibleConversations.map((conv) => {
                const isActive = conv.id === activeConversationId;
                const isEditing = editingId === conv.id;

                if (isEditing) {
                  return (
                    <div
                      key={conv.id}
                      className="flex items-center gap-1 rounded-xl bg-white dark:bg-[#262626] border border-[#2563EB] px-2.5 py-2"
                    >
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename(conv.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        autoFocus
                        className="flex-1 min-w-0 bg-transparent text-base px-1.5 py-1 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => commitRename(conv.id)}
                        className="flex items-center justify-center rounded-lg min-h-[36px] min-w-[36px] text-[#2563EB] hover:bg-[#2563EB]/10"
                        aria-label={copy.saveNameLabel}
                      >
                        <Check className="h-4.5 w-4.5" />
                      </button>
                    </div>
                  );
                }

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onPointerDown={(e) => handlePointerDown(e, conv)}
                    onPointerUp={clearLongPress}
                    onPointerCancel={clearLongPress}
                    onPointerLeave={clearLongPress}
                    onPointerMove={handlePointerMove}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setContextConv(conv);
                    }}
                    onClick={() => {
                      if (longPressTriggeredRef.current) {
                        longPressTriggeredRef.current = false;
                        return;
                      }
                      onSelectConversation(conv.id);
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-2xl px-4 py-3.5 text-start transition-colors select-none min-h-[56px] ${
                      isActive
                        ? 'bg-[#2563EB]/14 text-[#1D4ED8] dark:bg-[#2563EB]/25 dark:text-blue-200'
                        : 'text-neutral-900 dark:text-neutral-100 hover:bg-neutral-200/70 dark:hover:bg-[#232323]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[17px] font-semibold leading-snug">
                          {conv.title}
                        </span>
                        {conv.pinned && (
                          <Pin className="h-4 w-4 shrink-0 text-black dark:text-white" />
                        )}
                        {conv.lockedPin && (
                          <Lock className="h-4 w-4 shrink-0 text-black dark:text-white" />
                        )}
                      </div>
                      <div className="mt-1 text-sm text-neutral-500 dark:text-neutral-400 tabular-nums">
                        {formatRelativeDate(conv.updatedAt, appLanguage, copy)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom Footer: New Chat + Settings Button */}
        <div className="flex items-center gap-2.5 border-t border-neutral-200 dark:border-neutral-800 px-3.5 py-3 bg-white/85 dark:bg-[#1B1B1B]">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onClose();
            }}
            className="flex flex-1 items-center justify-center rounded-xl bg-[#2563EB] px-5 py-3 text-lg font-bold text-white hover:bg-[#1D4ED8] transition-colors min-h-[48px] whitespace-nowrap"
          >
            <span>{copy.newChatBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAccount();
            }}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-neutral-900 border border-neutral-200 dark:border-neutral-700 shadow-sm hover:bg-neutral-50 transition-colors"
            aria-label={copy.settingsTitle}
            title={copy.settingsTitle}
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>

        {contextConv && (
          <div className="absolute inset-0 z-20 flex items-end justify-center bg-black/45 p-3">
            <div
              className="w-full rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#252525] p-2 shadow-2xl space-y-1"
              role="menu"
            >
              <div className="flex items-center justify-between px-3 py-2 border-b border-neutral-200/70 dark:border-neutral-700/70">
                <span className="truncate text-sm font-bold text-neutral-500 dark:text-neutral-400">
                  {contextConv.title}
                </span>
                <button
                  type="button"
                  onClick={() => setContextConv(null)}
                  className="rounded-lg p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                  aria-label={copy.closeBtn}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  onTogglePinConversation(contextConv.id);
                  setContextConv(null);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-base font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors min-h-[46px]"
              >
                <Pin className="h-4.5 w-4.5 text-black dark:text-white" />
                <span>
                  {contextConv.pinned ? copy.unpinChat : copy.pinChat}
                </span>
              </button>

              <button
                type="button"
                onClick={() => startRename(contextConv)}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-base font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors min-h-[46px]"
              >
                <Pencil className="h-4.5 w-4.5 text-black dark:text-white" />
                <span>{copy.renameChat}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = contextConv;
                  setContextConv(null);
                  onRequestLockToggle(target);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-base font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors min-h-[46px]"
              >
                {contextConv.lockedPin ? (
                  <>
                    <Unlock className="h-4.5 w-4.5 text-black dark:text-white" />
                    <span>{copy.unlockChat}</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-4.5 w-4.5 text-black dark:text-white" />
                    <span>{copy.lockChat}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  onDeleteConversation(contextConv.id);
                  setContextConv(null);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-base font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors min-h-[46px]"
              >
                <Trash2 className="h-4.5 w-4.5" />
                <span>{copy.deleteChat}</span>
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}

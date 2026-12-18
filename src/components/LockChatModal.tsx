import { useState } from 'react';
import { Lock, Unlock, X } from 'lucide-react';
import { getAppCopy } from '../constants/i18n';
import { getLanguageByCode } from '../constants/languages';

interface LockChatModalProps {
  open: boolean;
  appLanguage?: string;
  mode: 'lock' | 'unlock';
  chatTitle: string;
  expectedPin?: string | null;
  onClose: () => void;
  onConfirmLock: (pin: string) => void;
  onConfirmUnlock: () => void;
}

export default function LockChatModal({
  open,
  appLanguage = 'ar',
  mode,
  chatTitle,
  expectedPin,
  onClose,
  onConfirmLock,
  onConfirmUnlock,
}: LockChatModalProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const copy = getAppCopy(appLanguage);
  const langDir = getLanguageByCode(appLanguage).dir;

  if (!open) return null;

  const normalizeDigits = (val: string) =>
    val
      .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
      .replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0))
      .replace(/[^0-9]/g, '')
      .slice(0, 6);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeDigits(pin);
    if (!/^\d{4,6}$/.test(cleaned)) {
      setError(copy.lockModalPinError);
      return;
    }

    if (mode === 'lock') {
      setPin('');
      setError(null);
      onConfirmLock(cleaned);
    } else {
      if (expectedPin && cleaned !== expectedPin) {
        setError(copy.lockModalWrongPinError);
        return;
      }
      setPin('');
      setError(null);
      onConfirmUnlock();
    }
  };

  return (
    <div
      dir={langDir}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lock-modal-title"
    >
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-sm rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#242424] text-neutral-900 dark:text-neutral-100 shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB]/12 text-[#2563EB]">
              {mode === 'lock' ? (
                <Lock className="h-4.5 w-4.5" />
              ) : (
                <Unlock className="h-4.5 w-4.5" />
              )}
            </div>
            <div>
              <h2 id="lock-modal-title" className="text-base font-bold">
                {mode === 'lock'
                  ? copy.lockModalLockTitle
                  : copy.lockModalUnlockTitle}
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate max-w-[200px]">
                {chatTitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex items-center justify-center rounded-xl min-h-[36px] min-w-[36px] text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            aria-label={copy.closeBtn}
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div>
          <label
            htmlFor="chat-lock-pin"
            className="block text-xs font-semibold mb-1.5 text-neutral-600 dark:text-neutral-300"
          >
            {mode === 'lock'
              ? copy.lockModalPinPrompt
              : copy.lockModalUnlockPrompt}
          </label>
          <input
            id="chat-lock-pin"
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            dir="ltr"
            autoFocus
            value={pin}
            onChange={(e) => {
              setPin(normalizeDigits(e.target.value));
              setError(null);
            }}
            placeholder="••••"
            className="w-full rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#1B1B1B] px-4 py-2.5 text-center text-lg tracking-[0.4em] focus:outline-none focus:border-[#2563EB] min-h-[44px]"
          />
          {error && (
            <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-neutral-200 dark:border-neutral-700 px-4 py-2 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 min-h-[40px]"
          >
            {copy.cancel}
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] min-h-[40px]"
          >
            {mode === 'lock'
              ? copy.lockModalLockBtn
              : copy.lockModalUnlockBtn}
          </button>
        </div>
      </form>
    </div>
  );
}

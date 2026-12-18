import { useMemo, useState } from 'react';
import { Check, Globe, Search, X } from 'lucide-react';
import { WORLD_LANGUAGES, getLanguageByCode } from '../constants/languages';
import { getAppCopy } from '../constants/i18n';

interface LanguageModalProps {
  open: boolean;
  currentLanguage: string;
  onSelectLanguage: (code: string) => void;
  onClose: () => void;
}

export default function LanguageModal({
  open,
  currentLanguage,
  onSelectLanguage,
  onClose,
}: LanguageModalProps) {
  const [queryText, setQueryText] = useState('');
  const copy = getAppCopy(currentLanguage);
  const langDir = getLanguageByCode(currentLanguage).dir;

  const filteredLanguages = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return WORLD_LANGUAGES;
    return WORLD_LANGUAGES.filter(
      (lang) =>
        lang.arabicName.toLowerCase().includes(q) ||
        lang.nativeName.toLowerCase().includes(q) ||
        lang.countryArabic.toLowerCase().includes(q) ||
        lang.countryNative.toLowerCase().includes(q) ||
        lang.code.toLowerCase().includes(q),
    );
  }, [queryText]);

  if (!open) return null;

  return (
    <div
      dir={langDir}
      className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={copy.languageTitle}
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex max-h-[85dvh] w-full max-w-md flex-col rounded-t-3xl sm:rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#202020] text-neutral-900 dark:text-neutral-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Globe className="h-5 w-5 text-[#2563EB]" />
            <h3 className="text-base font-bold">{copy.languageTitle}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            aria-label={copy.closeBtn}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search Input */}
        <div className="border-b border-neutral-200/80 dark:border-neutral-800 px-4 py-3">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute start-3.5 h-4 w-4 text-neutral-400" />
            <input
              type="search"
              autoFocus
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder={copy.searchLanguagePlaceholder}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#181818] py-2.5 ps-10 pe-3 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:border-[#2563EB] focus:outline-none min-h-[44px]"
            />
          </div>
        </div>

        {/* World Languages List — standalone names stacked vertically */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1.5">
          {filteredLanguages.length === 0 ? (
            <div className="py-10 text-center text-sm text-neutral-500 dark:text-neutral-400">
              {copy.noMatchingLanguages}
            </div>
          ) : (
            filteredLanguages.map((lang) => {
              const selected = lang.code === currentLanguage;
              const isArabicUi =
                currentLanguage === 'ar' || currentLanguage.startsWith('ar-');
              const label = isArabicUi ? lang.arabicName : lang.countryNative;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    onSelectLanguage(lang.code);
                    setQueryText('');
                    onClose();
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-start transition-colors min-h-[50px] ${
                    selected
                      ? 'border-[#2563EB] bg-[#2563EB]/10 text-neutral-950 dark:text-white'
                      : 'border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-[#262626] hover:bg-neutral-50 dark:hover:bg-[#2E2E2E]'
                  }`}
                >
                  <span className="truncate text-sm font-bold text-neutral-900 dark:text-neutral-100">
                    {label}
                  </span>

                  {selected && (
                    <Check className="h-5 w-5 shrink-0 text-[#2563EB]" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

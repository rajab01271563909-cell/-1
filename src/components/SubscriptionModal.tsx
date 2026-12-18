import { Check, Gem, ShieldCheck, X } from 'lucide-react';
import { getAppCopy } from '../constants/i18n';
import { getLanguageByCode } from '../constants/languages';
import type { SubscriptionTier } from '../types/chat';

interface SubscriptionModalProps {
  open: boolean;
  appLanguage: string;
  currentTier: SubscriptionTier;
  onSelectTier: (tier: SubscriptionTier) => void;
  onClose: () => void;
}

const PLANS: Array<{
  id: SubscriptionTier;
  titleAr: string;
  titleEn: string;
}> = [
  {
    id: 'free',
    titleAr: 'الباقة الأساسية',
    titleEn: 'Free',
  },
  {
    id: 'plus',
    titleAr: 'YOU & ME Plus',
    titleEn: 'YOU & ME Plus',
  },
  {
    id: 'pro',
    titleAr: 'YOU & ME Pro',
    titleEn: 'YOU & ME Pro',
  },
];

export default function SubscriptionModal({
  open,
  appLanguage,
  currentTier,
  onSelectTier,
  onClose,
}: SubscriptionModalProps) {
  if (!open) return null;

  const copy = getAppCopy(appLanguage);
  const langDir = getLanguageByCode(appLanguage).dir;

  const planTitles: Record<SubscriptionTier, string> = {
    free: copy.freePlanCard,
    plus: copy.plusPlanCard,
    pro: copy.proPlanCard,
  };

  return (
    <div
      dir={langDir}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={copy.subscription}
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex w-full max-w-sm flex-col overflow-hidden rounded-3xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#232323] text-neutral-900 dark:text-neutral-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-extrabold tracking-tight text-[#2563EB] dark:text-blue-400">
              {copy.subscription}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            aria-label={copy.cancel}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 space-y-2.5">
          {PLANS.map((plan) => {
            const active = currentTier === plan.id;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => {
                  onSelectTier(plan.id);
                  onClose();
                }}
                className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-4 text-start transition-colors min-h-[60px] ${
                  active
                    ? 'border-2 border-[#2563EB] bg-[#2563EB]/10'
                    : 'border-neutral-200 dark:border-neutral-700 bg-neutral-50/70 dark:bg-[#2A2A2A] hover:bg-neutral-100 dark:hover:bg-[#323232]'
                }`}
              >
                <div className="flex items-center gap-3">
                  {plan.id === 'pro' ? (
                    <ShieldCheck className="h-5 w-5 text-[#2563EB]" />
                  ) : plan.id === 'plus' ? (
                    <Gem className="h-5 w-5 text-[#2563EB]" />
                  ) : (
                    <Check className="h-5 w-5 text-[#2563EB]" />
                  )}
                  <span className="text-base font-bold">
                    {planTitles[plan.id]}
                  </span>
                </div>

                {active && <Check className="h-5 w-5 text-[#2563EB] shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

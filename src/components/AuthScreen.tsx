import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { ArrowLeft, Check, Globe, Loader2, Mail, User } from 'lucide-react';
import {
  auth,
  deriveFirstName,
  googleProvider,
  syncUserProfileToFirestore,
  userToSessionProfile,
} from '../firebase';
import { getAppCopy } from '../constants/i18n';
import { getLanguageByCode } from '../constants/languages';
import LanguageModal from './LanguageModal';
import type { UserSessionProfile } from '../types/chat';

interface AuthScreenProps {
  appLanguage: string;
  knownEmails?: string[];
  onChangeLanguage: (code: string) => void;
  onAuthenticated: (profile: UserSessionProfile) => void;
  onSkip: () => void;
}

type AuthTab = 'google' | 'email';

function mapFirebaseAuthError(err: unknown, isArabic: boolean): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('auth/popup-closed-by-user')) {
    return isArabic
      ? 'تم إغلاق نافذة تسجيل الدخول بجوجل قبل الإكمال.'
      : 'Google sign-in popup was closed before completing.';
  }
  if (msg.includes('auth/operation-not-allowed')) {
    return isArabic
      ? 'هذه الطريقة غير مفعّلة حالياً في إعدادات Firebase Console. يمكنك استخدام جوجل أو تخطي تسجيل الدخول.'
      : 'This sign-in method is currently disabled in Firebase settings.';
  }
  if (
    msg.includes('auth/invalid-credential') ||
    msg.includes('auth/wrong-password')
  ) {
    return isArabic
      ? 'البريد الإلكتروني أو كلمة السر غير صحيحة.'
      : 'Invalid email or password.';
  }
  if (msg.includes('auth/user-not-found')) {
    return isArabic
      ? 'لا يوجد حساب مسجل بهذا البريد الإلكتروني. جرّب إنشاء حساب جديد.'
      : 'No account found with this email. Try creating a new account.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return isArabic
      ? 'هذا البريد الإلكتروني مسجل بالفعل. اختر تسجيل الدخول.'
      : 'This email is already registered. Choose Sign In.';
  }
  if (msg.includes('auth/weak-password')) {
    return isArabic
      ? 'كلمة السر يجب أن تكون 6 أحرف على الأقل.'
      : 'Password must be at least 6 characters.';
  }
  if (msg.includes('auth/invalid-email')) {
    return isArabic
      ? 'صيغة البريد الإلكتروني غير صحيحة.'
      : 'Invalid email format.';
  }
  if (msg.includes('auth/too-many-requests')) {
    return isArabic
      ? 'تم إرسال محاولات كثيرة مؤقتاً. انتظر قليلاً ثم أعد المحاولة.'
      : 'Too many attempts. Please wait a moment and try again.';
  }
  return isArabic
    ? 'تعذر إتمام تسجيل الدخول. تأكد من البيانات وأعد المحاولة.'
    : 'Unable to sign in. Please check your details and try again.';
}

export default function AuthScreen({
  appLanguage,
  knownEmails = [],
  onChangeLanguage,
  onAuthenticated,
  onSkip,
}: AuthScreenProps) {
  const [activeTab, setActiveTab] = useState<AuthTab>('email');
  const [email, setEmail] = useState(() => knownEmails[0] || '');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [languageModalOpen, setLanguageModalOpen] = useState(false);

  const topBarRef = useRef<HTMLDivElement | null>(null);
  const credentialRequestedRef = useRef(false);
  const userEditedEmailRef = useRef(false);
  const initialEmailFilledRef = useRef(Boolean(knownEmails[0]));
  const currentLangObj = getLanguageByCode(appLanguage);
  const copy = getAppCopy(appLanguage);
  const isArabic = appLanguage === 'ar' || appLanguage.startsWith('ar-');

  useEffect(() => {
    if (
      !userEditedEmailRef.current &&
      !initialEmailFilledRef.current &&
      knownEmails.length > 0
    ) {
      initialEmailFilledRef.current = true;
      setEmail((prev) => prev || knownEmails[0]);
    }
  }, [knownEmails]);

  const tryAutofillFromBrowserCredentials = async () => {
    if (credentialRequestedRef.current || userEditedEmailRef.current) return;
    credentialRequestedRef.current = true;
    try {
      const credsApi = navigator.credentials as
        | {
            get?: (opts: Record<string, unknown>) => Promise<{
              id?: string;
              password?: string;
            } | null>;
          }
        | undefined;
      if (!credsApi?.get) return;
      const cred = await credsApi.get({
        password: true,
        mediation: 'optional',
      });
      if (cred?.id && cred.id.includes('@') && !userEditedEmailRef.current) {
        setEmail((prev) => prev || cred.id || '');
        if (cred.password) {
          setPassword((prev) => prev || cred.password || '');
        }
      }
    } catch {
      // Browser does not support or user dismissed credential prompt
    }
  };

  useEffect(() => {
    if (activeTab === 'email' && !userEditedEmailRef.current && !email) {
      tryAutofillFromBrowserCredentials().catch(() => {});
    }
  }, [activeTab]);

  const finishSignIn = async (profile: UserSessionProfile) => {
    try {
      await syncUserProfileToFirestore(profile);
    } catch {}
    onAuthenticated(profile);
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const profile = userToSessionProfile(cred.user, 'google');
      await finishSignIn(profile);
    } catch (err) {
      setError(mapFirebaseAuthError(err, isArabic));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedEmail = email.trim();
    const trimmedName = displayName.trim();

    if (isRegisterMode) {
      if (!trimmedName) {
        setError(copy.errEnterUsername);
        return;
      }
      if (trimmedName.length > 20) {
        setError(copy.errUsernameTooLong);
        return;
      }
    }

    if (!trimmedEmail || !password) {
      setError(copy.errEnterEmailPassword);
      return;
    }

    setLoading(true);
    try {
      if (isRegisterMode) {
        const cred = await createUserWithEmailAndPassword(
          auth,
          trimmedEmail,
          password,
        );
        await updateProfile(cred.user, { displayName: trimmedName }).catch(
          () => {},
        );
        const profile: UserSessionProfile = {
          uid: cred.user.uid,
          displayName: trimmedName,
          firstName: deriveFirstName(trimmedName, trimmedEmail),
          email: cred.user.email || trimmedEmail,
          authMethod: 'email',
        };
        await finishSignIn(profile);
      } else {
        const cred = await signInWithEmailAndPassword(
          auth,
          trimmedEmail,
          password,
        );
        const profile = userToSessionProfile(cred.user, 'email');
        await finishSignIn(profile);
      }
    } catch (err) {
      setError(mapFirebaseAuthError(err, isArabic));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      dir={currentLangObj.dir}
      className="fixed inset-0 z-[90] flex flex-col overflow-y-auto bg-white dark:bg-[#191919] text-neutral-900 dark:text-neutral-100"
    >
      {/* Top Bar: Skip Button (Top-Left) + Language Selector (Top-Right) */}
      <div
        ref={topBarRef}
        dir="ltr"
        className="relative z-10 flex items-center justify-between gap-2 px-4 pt-3.5"
      >
        <button
          type="button"
          dir={currentLangObj.dir}
          onClick={onSkip}
          className="inline-flex items-center gap-1 rounded-full bg-neutral-950 dark:bg-black px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-neutral-800 dark:border dark:border-neutral-700 transition-colors min-h-[34px]"
        >
          <span>{copy.skipLogin}</span>
          <ArrowLeft className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          dir={currentLangObj.dir}
          onClick={() => setLanguageModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-3 py-1.5 text-xs font-bold shadow-sm hover:from-blue-700 hover:to-indigo-700 transition-all min-h-[34px]"
          aria-label={copy.languageTitle}
        >
          <Globe className="h-3.5 w-3.5 text-white shrink-0" />
          <span>{currentLangObj.nativeName}</span>
        </button>
      </div>

      {/* Main Centered Container */}
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 pb-10 pt-8">
        {/* Auth Method Selector Tabs */}
        <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-2xl bg-neutral-100 dark:bg-[#242424] p-1.5">
          <button
            type="button"
            onClick={() => {
              setActiveTab('email');
              setError(null);
            }}
            className={`rounded-xl py-2.5 text-sm font-semibold transition-colors min-h-[44px] whitespace-nowrap ${
              activeTab === 'email'
                ? 'bg-white dark:bg-[#323232] text-neutral-950 dark:text-white shadow-sm'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
            }`}
          >
            {copy.emailTab}
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('google');
              setError(null);
            }}
            className={`rounded-xl py-2.5 text-sm font-semibold transition-colors min-h-[44px] whitespace-nowrap ${
              activeTab === 'google'
                ? 'bg-white dark:bg-[#323232] text-neutral-950 dark:text-white shadow-sm'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
            }`}
          >
            {copy.googleTab}
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/35 px-4 py-3 text-xs leading-relaxed text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Tab 1: Email & Password */}
        {activeTab === 'email' && (
          <form
            onSubmit={handleEmailSubmit}
            className="space-y-3.5 rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#222222] p-5"
          >
            {isRegisterMode && (
              <div>
                <div className="relative flex items-center">
                  <User className="pointer-events-none absolute start-3.5 h-4 w-4 text-neutral-400" />
                  <input
                    id="auth-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    maxLength={20}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={copy.yourNamePlaceholder}
                    className="w-full rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#191919] py-2.5 ps-10 pe-3 text-sm focus:border-[#2563EB] focus:outline-none min-h-[44px]"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-xs font-semibold text-neutral-600 dark:text-neutral-300"
              >
                {copy.emailLabel}
              </label>
              <div className="relative flex items-center">
                <Mail className="pointer-events-none absolute start-3.5 h-4 w-4 text-neutral-400" />
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  list="youme-known-emails"
                  dir="ltr"
                  value={email}
                  onFocus={() => {
                    if (!userEditedEmailRef.current && !email) {
                      tryAutofillFromBrowserCredentials().catch(() => {});
                    }
                  }}
                  onChange={(e) => {
                    userEditedEmailRef.current = true;
                    setEmail(e.target.value);
                  }}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#191919] py-2.5 ps-10 pe-3 text-sm focus:border-[#2563EB] focus:outline-none min-h-[44px]"
                />
                {knownEmails.length > 0 && (
                  <datalist id="youme-known-emails">
                    {knownEmails.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                )}
              </div>

              {knownEmails.length > 0 && (
                <div dir="ltr" className="mt-2 flex flex-wrap gap-1.5">
                  {knownEmails.map((savedEmail) => {
                    const isSelected =
                      email.trim().toLowerCase() === savedEmail.toLowerCase();
                    return (
                      <button
                        key={savedEmail}
                        type="button"
                        onClick={() => {
                          userEditedEmailRef.current = true;
                          setEmail(savedEmail);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          isSelected
                            ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#2563EB] dark:text-blue-400'
                            : 'border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#191919] text-neutral-700 dark:text-neutral-300 hover:border-[#2563EB]/60'
                        }`}
                      >
                        <Mail className="h-3 w-3 shrink-0" />
                        <span className="truncate max-w-[220px]">{savedEmail}</span>
                        {isSelected && <Check className="h-3 w-3 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1.5 block text-xs font-semibold text-neutral-600 dark:text-neutral-300"
              >
                {copy.passwordLabel}
              </label>
              <input
                id="auth-password"
                name="password"
                type="password"
                autoComplete={isRegisterMode ? 'new-password' : 'current-password'}
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#191919] px-3.5 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none min-h-[44px]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2563EB] px-5 py-3 text-sm font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-50 transition-colors min-h-[48px] shadow-md"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {isRegisterMode ? copy.createAccountBtn : copy.signInBtn}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsRegisterMode((prev) => !prev);
                setError(null);
              }}
              className="flex w-full items-center justify-center rounded-2xl bg-[#2563EB] px-5 py-3 text-sm font-bold text-white hover:bg-[#1D4ED8] transition-colors min-h-[48px] shadow-md"
            >
              {isRegisterMode ? copy.alreadyHaveAccount : copy.registerNewBtn}
            </button>
          </form>
        )}

        {/* Tab 2: Google */}
        {activeTab === 'google' && (
          <div className="rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#222222] p-5">
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleSignIn}
              className="flex w-full items-center justify-center gap-3 rounded-2xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#2A2A2A] px-5 py-3.5 text-sm font-bold text-neutral-900 dark:text-white shadow-xs hover:bg-neutral-50 dark:hover:bg-[#333333] disabled:opacity-50 transition-colors min-h-[52px]"
            >
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" />
              ) : (
                <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
              )}
              <span>{copy.continueGoogle}</span>
            </button>
          </div>
        )}

      </div>

      <LanguageModal
        open={languageModalOpen}
        currentLanguage={appLanguage}
        onSelectLanguage={onChangeLanguage}
        onClose={() => setLanguageModalOpen(false)}
      />
    </div>
  );
}

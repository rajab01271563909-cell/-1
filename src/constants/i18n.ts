import { getLanguageByCode } from './languages';

export interface AppCopy {
  skipLogin: string;
  googleTab: string;
  emailTab: string;
  continueGoogle: string;
  emailLabel: string;
  passwordLabel: string;
  signInBtn: string;
  createAccountBtn: string;
  registerNewBtn: string;
  alreadyHaveAccount: string;
  newUserCreate: string;
  yourNamePlaceholder: string;
  languageTitle: string;
  searchLanguagePlaceholder: string;
  accountAndSettings: string;
  settingsTitle: string;
  manageAccount: string;
  usageLimit: string;
  preferredSettings: string;
  notifications: string;
  customAi: string;
  taskSettings: string;
  themeTitle: string;
  themeSystem: string;
  themeLight: string;
  themeDark: string;
  voiceTitle: string;
  mediaTitle: string;
  moreSectionTitle: string;
  appLanguageTitle: string;
  shareApp: string;
  shareAppCopied: string;
  nightMode: string;
  lightMode: string;
  switchAccount: string;
  signOut: string;
  deleteAccount: string;
  confirmDeleteMsg: string;
  confirmDeleteBtn: string;
  cancel: string;
  chatLabel: string;
  newChatBtn: string;
  askPlaceholder: string;
  listeningPlaceholder: string;
  transcribingPlaceholder: string;
  volumeControl: string;
  pinChat: string;
  unpinChat: string;
  renameChat: string;
  lockChat: string;
  unlockChat: string;
  deleteChat: string;
  searchInChat: string;
  searchInChatPlaceholder: string;
  searchSidebarPlaceholder: string;
  shareChat: string;
  chooseVoice: string;
  noConversations: string;
  subscription: string;
  openMenu: string;
  newChatTooltip: string;
  moreOptions: string;
  lockedChatTitle: string;
  lockedChatDesc: string;
  unlockChatBtn: string;
  lockModalLockTitle: string;
  lockModalUnlockTitle: string;
  lockModalPinPrompt: string;
  lockModalUnlockPrompt: string;
  lockModalPinError: string;
  lockModalWrongPinError: string;
  lockModalLockBtn: string;
  lockModalUnlockBtn: string;
  offlineBanner: string;
  refreshApp: string;
  noMatchingMessages: string;
  speakingNow: string;
  stopBtn: string;
  closeBtn: string;
  retryBtn: string;
  sendBtn: string;
  voiceDictationLabel: string;
  stopVoiceDictationLabel: string;
  liveVoiceLabel: string;
  attachFileLabel: string;
  copyLabel: string;
  listenLabel: string;
  likeLabel: string;
  dislikeLabel: string;
  messageShareCopied: string;
  guestAccount: string;
  defaultUserName: string;
  changeAccountName: string;
  newNamePlaceholder: string;
  saveBtn: string;
  authMethodLabel: string;
  cloudSyncActive: string;
  currentPlanLabel: string;
  savedChatsCount: string;
  projectsCountLabel: string;
  managePlanBtn: string;
  freePlanLabel: string;
  enableNotifications: string;
  notificationsDesc: string;
  sendTestNotif: string;
  customInstructionLabel: string;
  customInstructionPlaceholder: string;
  toneLabel: string;
  toneFriendly: string;
  toneConcise: string;
  toneDetailed: string;
  longTermMemoryTitle: string;
  clearMemoryBtn: string;
  longTermMemoryEmpty: string;
  autoSpeakTitle: string;
  autoSpeakDesc: string;
  liveSearchMemoryTitle: string;
  femaleVoiceLabel: string;
  maleVoiceLabel: string;
  noAccountSignedIn: string;
  nowLabel: string;
  freePlanCard: string;
  plusPlanCard: string;
  proPlanCard: string;
  uploadDoneNotice: string;
  endCallLabel: string;
  muteMicLabel: string;
  unmuteMicLabel: string;
  uploadImageLiveLabel: string;
  backBtn: string;
  invalidNameError: string;
  renameFailedError: string;
  deleteAccountFailedError: string;
  authMethodGoogle: string;
  authMethodPhone: string;
  authMethodEmail: string;
  authMethodGuest: string;
  tasksLiveSearchDesc: string;
  notifDisabled: string;
  notifEnabled: string;
  notifInAppEnabled: string;
  notifTestSent: string;
  notifInAppReady: string;
  relativeMinsAgo: string;
  relativeHoursAgo: string;
  dropFilesHere: string;
  pinChatFirst: string;
  lockChatFirst: string;
  searchResultsLabel: string;
  closeSearchLabel: string;
  closeNoticeLabel: string;
  removeAttachmentLabel: string;
  cameraLabel: string;
  photosLabel: string;
  uploadFilesLabel: string;
  ideasToolLabel: string;
  geniusModeLabel: string;
  stopGenerationLabel: string;
  stopAudioLabel: string;
  shareLabel: string;
  errEnterUsername: string;
  errUsernameTooLong: string;
  errEnterEmailPassword: string;
  noMatchingLanguages: string;
  cameraPermError: string;
  switchCameraLabel: string;
  expandVoiceLabel: string;
  saveNameLabel: string;
  searchDrawerLabel: string;
  playLabel: string;
  qrTransferTitle: string;
  qrShowTab: string;
  qrScanTab: string;
  qrGenerateDesc: string;
  qrScanDesc: string;
  qrGenerating: string;
  qrRefreshBtn: string;
  qrExpiresIn: string;
  qrTransferredSuccess: string;
  qrSentSuccess: string;
  qrImporting: string;
  qrUploadPhotoBtn: string;
  qrInvalidImageError: string;
  qrInvalidCodeError: string;
  qrManualPlaceholder: string;
  qrApplyManualBtn: string;
  qrMemoryIncluded: string;
  qrReadyIncluded: string;
  firstUsersRankTitle: string;
  firstUsersRankDesc: string;
  inviteFriendsTitle: string;
  inviteFriendsDesc: string;
  topInvitersRankTitle: string;
  topInvitersRankDesc: string;
  yourInviteLinkLabel: string;
  copyInviteLinkBtn: string;
  inviteLinkCopied: string;
  shareInviteLinkBtn: string;
  yourInvitedCountLabel: string;
  invitedPersonUnit: string;
  noRankingEntriesYet: string;
  signInForRankingMsg: string;
  refreshRankingBtn: string;
  youBadgeLabel: string;
  top100LimitBadge: string;
  chooseProfilePhotoBtn: string;
  removeProfilePhotoBtn: string;
  top100PhotoOnlyHint: string;
  profilePhotoUpdatedNotice: string;
  profilePhotoErrorNotice: string;
  inviteVerifiedNote: string;
  cropPhotoTitle: string;
  cropCircleSizeLabel: string;
  cropDragHint: string;
  useOnAnotherDeviceTitle: string;
  useOnAnotherDeviceDesc: string;
  qrSevenCharCodeLabel: string;
  qrEnterSevenBoxesHint: string;
  qrCopyCodeBtn: string;
  qrCodeCopiedLabel: string;
  qrExpiredOneMinuteMsg: string;
}

const AR_COPY: AppCopy = {
  skipLogin: 'تخطي تسجيل الدخول',
  googleTab: 'جوجل',
  emailTab: 'البريد الإلكتروني',
  continueGoogle: 'المتابعة بحساب جوجل',
  emailLabel: 'البريد الإلكتروني',
  passwordLabel: 'كلمة السر',
  signInBtn: 'تسجيل الدخول',
  createAccountBtn: 'إنشاء حساب والمتابعة',
  registerNewBtn: 'إنشاء حساب جديد',
  alreadyHaveAccount: 'حساب بالفعل؟ تسجيل الدخول',
  newUserCreate: 'مستخدم جديد؟ أنشئ حساباً',
  yourNamePlaceholder: 'اسمك الكريم',
  languageTitle: 'اللغة',
  searchLanguagePlaceholder: 'ابحث عن اللغة أو الدولة...',
  accountAndSettings: 'الحساب والإعدادات',
  settingsTitle: 'الإعدادات',
  manageAccount: 'إدارة الحساب',
  usageLimit: 'سقف الاستخدام',
  preferredSettings: 'الإعدادات المفضّلة',
  notifications: 'الإشعارات',
  customAi: 'الذكاء المخصّص',
  taskSettings: 'إعدادات المهام',
  themeTitle: 'المظهر',
  themeSystem: 'النظام',
  themeLight: 'فاتح',
  themeDark: 'داكن',
  voiceTitle: 'الصوت',
  mediaTitle: 'الوسائط',
  moreSectionTitle: 'المزيد',
  appLanguageTitle: 'لغة التطبيق',
  shareApp: 'مشاركة التطبيق',
  shareAppCopied: 'تم نسخ رابط التطبيق',
  nightMode: 'الوضع الليلي',
  lightMode: 'الوضع الفاتح',
  switchAccount: 'تبديل الحساب',
  signOut: 'تسجيل الخروج',
  deleteAccount: 'حذف الحساب',
  confirmDeleteMsg: 'هل أنت متأكد من حذف الحساب وجميع بياناته نهائياً؟',
  confirmDeleteBtn: 'تأكيد حذف الحساب',
  cancel: 'إلغاء',
  chatLabel: 'الدردشة',
  newChatBtn: 'دردشة',
  askPlaceholder: 'اسأل YOU & ME',
  listeningPlaceholder: 'جاري الاستماع...',
  transcribingPlaceholder: 'جاري تحويل الصوت...',
  volumeControl: 'مستوى الصوت',
  pinChat: 'تثبيت الرسالة',
  unpinChat: 'إلغاء تثبيت الرسالة',
  renameChat: 'إعادة التسمية',
  lockChat: 'قفل الدردشة',
  unlockChat: 'إلغاء قفل الدردشة',
  deleteChat: 'حذف',
  searchInChat: 'البحث في الدردشة',
  searchInChatPlaceholder: 'ابحث داخل هذه الدردشة...',
  searchSidebarPlaceholder: 'ابحث عن دردشة...',
  shareChat: 'مشاركة المحادثة',
  chooseVoice: 'اختر الصوت',
  noConversations: 'لا توجد محادثات مطابقة',
  subscription: 'ترقية',
  openMenu: 'فتح القائمة',
  newChatTooltip: 'محادثة جديدة',
  moreOptions: 'خيارات المحادثة',
  lockedChatTitle: 'هذه الدردشة مقفلة',
  lockedChatDesc: 'أدخل رمز القفل لعرض الرسائل والمتابعة.',
  unlockChatBtn: 'فتح الدردشة',
  lockModalLockTitle: 'قفل الدردشة',
  lockModalUnlockTitle: 'فتح قفل الدردشة',
  lockModalPinPrompt: 'اختر رمز قفل (من 4 إلى 6 أرقام فقط)',
  lockModalUnlockPrompt: 'أدخل رمز القفل (من 4 إلى 6 أرقام)',
  lockModalPinError: 'أدخل رمزاً مكوناً من 4 إلى 6 أرقام فقط.',
  lockModalWrongPinError: 'الرمز غير صحيح. حاول مرة أخرى.',
  lockModalLockBtn: 'قفل الدردشة',
  lockModalUnlockBtn: 'فتح الدردشة',
  offlineBanner: 'تم انقطاع الاتصال بالانترنت',
  refreshApp: 'تنشيط التطبيق',
  noMatchingMessages: 'لا توجد رسائل مطابقة لبحثك.',
  speakingNow: 'YOU & ME يتحدث الآن...',
  stopBtn: 'إيقاف',
  closeBtn: 'إغلاق',
  retryBtn: 'إعادة المحاولة',
  sendBtn: 'إرسال',
  voiceDictationLabel: 'إملاء صوتي',
  stopVoiceDictationLabel: 'إيقاف الإملاء الصوتي',
  liveVoiceLabel: 'محادثة صوتية مباشرة',
  attachFileLabel: 'إرفاق ملف أو أدوات إضافية',
  copyLabel: 'نسخ',
  listenLabel: 'الاستماع',
  likeLabel: 'أعجبني',
  dislikeLabel: 'لم يعجبني',
  messageShareCopied: 'تم نسخ الرسالة للمشاركة.',
  guestAccount: 'حساب ضيف',
  defaultUserName: 'مستخدم YOU & ME',
  changeAccountName: 'تغيير اسم الحساب',
  newNamePlaceholder: 'اكتب الاسم الجديد...',
  saveBtn: 'حفظ',
  authMethodLabel: 'طريقة المصادقة',
  cloudSyncActive: 'الحفظ السحابي المباشر مفعّل على حسابك بالكامل',
  currentPlanLabel: 'الباقة الحالية',
  savedChatsCount: 'المحادثات المحفوظة',
  projectsCountLabel: 'المشاريع',
  managePlanBtn: 'إدارة باقة الاشتراك',
  freePlanLabel: 'المجانية',
  enableNotifications: 'تفعيل الإشعارات',
  notificationsDesc: 'استلام تنبيهات عند اكتمال الردود وتحديثات الذكاء الاصطناعي',
  sendTestNotif: 'إرسال إشعار تجريبي الآن',
  customInstructionLabel: 'تعليماتك الشخصية للمساعد',
  customInstructionPlaceholder: 'اكتب أسلوب الرد المفضل لديك أو أي تفاصيل تحب أن يلتزم بها الذكاء الاصطناعي...',
  toneLabel: 'أسلوب ونبرة الحوار',
  toneFriendly: 'ودود',
  toneConcise: 'مختصر',
  toneDetailed: 'مفصّل',
  longTermMemoryTitle: 'الذاكرة طويلة المدى',
  clearMemoryBtn: 'مسح الذاكرة',
  longTermMemoryEmpty: 'تتجمع معلوماتك وأفكارك وتفضيلاتك تلقائياً هنا أثناء المحادثات ليتذكرك التطبيق بدقة في كل جلسة.',
  autoSpeakTitle: 'نطق الردود تلقائياً',
  autoSpeakDesc: 'قراءة ردود الذكاء الاصطناعي صوتياً فور اكتمالها',
  liveSearchMemoryTitle: 'البحث المباشر والذاكرة الفورية',
  femaleVoiceLabel: 'صوت أنثوي',
  maleVoiceLabel: 'صوت ذكوري',
  noAccountSignedIn: 'لا يوجد حساب مسجل حالياً.',
  nowLabel: 'الآن',
  freePlanCard: 'الباقة الأساسية',
  plusPlanCard: 'YOU & ME Plus',
  proPlanCard: 'YOU & ME Pro',
  uploadDoneNotice: 'تم تحميل',
  endCallLabel: 'إنهاء المكالمة',
  muteMicLabel: 'كتم الميكروفون',
  unmuteMicLabel: 'إلغاء كتم الميكروفون',
  uploadImageLiveLabel: 'إرسال صور من الجهاز',
  backBtn: 'رجوع',
  invalidNameError: 'يرجى إدخال اسم صالح.',
  renameFailedError: 'تعذر تحديث الاسم حالياً.',
  deleteAccountFailedError: 'تعذر حذف الحساب حالياً.',
  authMethodGoogle: 'Google',
  authMethodPhone: 'رقم الهاتف',
  authMethodEmail: 'البريد الإلكتروني',
  authMethodGuest: 'ضيف',
  tasksLiveSearchDesc: 'الاتصال بالإنترنت لحظة بلحظة وحفظ المشاريع والمحادثات يعملان تلقائياً.',
  notifDisabled: 'تم إيقاف الإشعارات.',
  notifEnabled: 'تم تفعيل الإشعارات بنجاح.',
  notifInAppEnabled: 'تم تفعيل الإشعارات داخل التطبيق.',
  notifTestSent: 'تم إرسال الإشعار التجريبي.',
  notifInAppReady: 'التنبيهات الداخلية جاهزة وتعمل تلقائياً.',
  relativeMinsAgo: 'منذ {n} د',
  relativeHoursAgo: 'منذ {n} س',
  dropFilesHere: 'أفلت الصور أو الملفات هنا للإرفاق',
  pinChatFirst: 'ابدأ محادثة أولاً لتثبيتها.',
  lockChatFirst: 'ابدأ محادثة أولاً لقفلها.',
  searchResultsLabel: 'نتيجة',
  closeSearchLabel: 'إغلاق البحث',
  closeNoticeLabel: 'إغلاق التنبيه',
  removeAttachmentLabel: 'إزالة المرفق',
  cameraLabel: 'الكاميرا',
  photosLabel: 'الصور',
  uploadFilesLabel: 'تحميل ملفات',
  ideasToolLabel: 'جامع أفكار ومشاريع',
  geniusModeLabel: 'وضع الفهم الذكي العبقري',
  stopGenerationLabel: 'إيقاف التوليد',
  stopAudioLabel: 'إيقاف الصوت',
  shareLabel: 'مشاركة',
  errEnterUsername: 'يرجى إدخال اسم المستخدم.',
  errUsernameTooLong: 'الحد الأقصى لاسم المستخدم هو 20 حرفاً فقط.',
  errEnterEmailPassword: 'يرجى إدخال البريد الإلكتروني وكلمة السر.',
  noMatchingLanguages: 'لا توجد نتائج مطابقة',
  cameraPermError: 'تعذر فتح الكاميرا. تأكد من منح الإذن في المتصفح.',
  switchCameraLabel: 'تبديل الكاميرا',
  expandVoiceLabel: 'توسيع المساعد الصوتي',
  saveNameLabel: 'حفظ الاسم',
  searchDrawerLabel: 'بحث',
  playLabel: 'تشغيل',
  qrTransferTitle: 'الباركود ونقل التطبيق',
  qrShowTab: 'باركود الحساب',
  qrScanTab: 'تصوير الباركود',
  qrGenerateDesc: 'صوّر هذا الباركود من نفس التطبيق على التليفون الثاني لنقل كل محادثاتك وإعداداتك وبياناتك إليه في لحظات',
  qrScanDesc: 'وجّه الكاميرا نحو باركود التطبيق على الهاتف الأول لنقل كل شيء إلى هاتفك الآن',
  qrGenerating: 'جاري تجهيز باركود التطبيق...',
  qrRefreshBtn: 'تحديث الباركود',
  qrExpiresIn: 'صالح لمدة',
  qrTransferredSuccess: 'تم نقل جميع بيانات التطبيق إلى هاتفك بنجاح!',
  qrSentSuccess: 'تم تصوير الباركود ونقل بياناتك إلى الهاتف الثاني بنجاح!',
  qrImporting: 'جاري استلام ونقل كل بيانات التطبيق...',
  qrUploadPhotoBtn: 'اختيار صورة باركود',
  qrInvalidImageError: 'لم يتم العثور على باركود واضح في هذه الصورة.',
  qrInvalidCodeError: 'هذا الباركود غير صالح لنقل بيانات التطبيق.',
  qrManualPlaceholder: 'أو الصق رابط أو رمز النقل هنا...',
  qrApplyManualBtn: 'نقل الآن',
  qrMemoryIncluded: 'الذاكرة والإعدادات',
  qrReadyIncluded: 'مشمول',
  firstUsersRankTitle: 'تصنيف أوائل المسجلين',
  firstUsersRankDesc: 'أول 100 شخص سجّلوا الدخول على التطبيق حسب أسبقية الانضمام',
  inviteFriendsTitle: 'دعوة الأصدقاء إلى التطبيق',
  inviteFriendsDesc: 'شارك رابط دعوتك مع أصدقائك، وعند دخولهم التطبيق وتسجيل حسابهم يُحسبون تلقائياً ضمن دعواتك',
  topInvitersRankTitle: 'تصنيف الأكثر دعوة للأصدقاء',
  topInvitersRankDesc: 'أكثر 100 شخص دعوا الأصدقاء إلى التطبيق وعدد المدعوين لكل شخص',
  yourInviteLinkLabel: 'رابط الدعوة الخاص بك',
  copyInviteLinkBtn: 'نسخ رابط الدعوة',
  inviteLinkCopied: 'تم نسخ رابط الدعوة',
  shareInviteLinkBtn: 'مشاركة الدعوة',
  yourInvitedCountLabel: 'الأشخاص الذين دعوتهم',
  invitedPersonUnit: 'شخص',
  noRankingEntriesYet: 'لا يوجد متصنفون حالياً.',
  signInForRankingMsg: 'سجّل الدخول بحسابك لعرض التصنيف المباشر لأول 100 شخص والحصول على رابط دعوتك الخاص.',
  refreshRankingBtn: 'تحديث التصنيف',
  youBadgeLabel: 'أنت',
  top100LimitBadge: 'أقصى حد: 100',
  chooseProfilePhotoBtn: 'اختر صورة البروفايل',
  removeProfilePhotoBtn: 'إزالة الصورة',
  top100PhotoOnlyHint: 'اختيار صورة البروفايل',
  profilePhotoUpdatedNotice: 'تم تحديث صورة البروفايل الدائرية بنجاح',
  profilePhotoErrorNotice: 'تعذر تحميل هذه الصورة. جرّب صورة أخرى.',
  inviteVerifiedNote: 'تُحتسب الدعوة بعد دخول الصديق إلى التطبيق وإتمام تسجيل الدخول بحسابه',
  cropPhotoTitle: 'اختيار دائرة البروفايل',
  cropCircleSizeLabel: 'حجم الدائرة',
  cropDragHint: 'اسحب الدائرة أو اضغط على أي مكان في الصورة لتحديد موضع البروفايل',
  useOnAnotherDeviceTitle: 'استخدم على جهاز آخر',
  useOnAnotherDeviceDesc: 'انقل حسابك بالكامل بما فيه تسجيل الدخول والمحادثات والإعدادات إلى جهاز آخر عبر الباركود أو الرمز المكوّن من 7 خانات',
  qrSevenCharCodeLabel: 'رمز الباركود (7 خانات بالإنجليزية والأرقام)',
  qrEnterSevenBoxesHint: 'أو أدخل رمز الباركود المكوّن من 7 خانات بالأسفل',
  qrCopyCodeBtn: 'نسخ الرمز',
  qrCodeCopiedLabel: 'تم نسخ الرمز',
  qrExpiredOneMinuteMsg: 'انتهت صلاحية الباركود (دقيقة واحدة). اضغط تحديث الباركود لإنشاء رمز جديد',
};

export const EN_COPY: AppCopy = {
  skipLogin: 'Skip Login',
  googleTab: 'Google',
  emailTab: 'Email',
  continueGoogle: 'Continue with Google',
  emailLabel: 'Email',
  passwordLabel: 'Password',
  signInBtn: 'Sign In',
  createAccountBtn: 'Create Account & Continue',
  registerNewBtn: 'Create New Account',
  alreadyHaveAccount: 'Already have an account? Sign In',
  newUserCreate: 'New user? Create an account',
  yourNamePlaceholder: 'Your name',
  languageTitle: 'Language',
  searchLanguagePlaceholder: 'Search language or country...',
  accountAndSettings: 'Account & Settings',
  settingsTitle: 'Settings',
  manageAccount: 'Manage Account',
  usageLimit: 'Usage Limits',
  preferredSettings: 'Preferences',
  notifications: 'Notifications',
  customAi: 'Custom AI',
  taskSettings: 'Task Settings',
  themeTitle: 'Appearance',
  themeSystem: 'System',
  themeLight: 'Light',
  themeDark: 'Dark',
  voiceTitle: 'Voice',
  mediaTitle: 'Media',
  moreSectionTitle: 'More',
  appLanguageTitle: 'App Language',
  shareApp: 'Share App',
  shareAppCopied: 'App link copied',
  nightMode: 'Night Mode',
  lightMode: 'Light Mode',
  switchAccount: 'Switch Account',
  signOut: 'Sign Out',
  deleteAccount: 'Delete Account',
  confirmDeleteMsg: 'Are you sure you want to permanently delete your account and data?',
  confirmDeleteBtn: 'Confirm Delete',
  cancel: 'Cancel',
  chatLabel: 'Chats',
  newChatBtn: 'New Chat',
  askPlaceholder: 'Ask YOU & ME',
  listeningPlaceholder: 'Listening...',
  transcribingPlaceholder: 'Transcribing audio...',
  volumeControl: 'Volume',
  pinChat: 'Pin Chat',
  unpinChat: 'Unpin Chat',
  renameChat: 'Rename',
  lockChat: 'Lock Chat',
  unlockChat: 'Unlock Chat',
  deleteChat: 'Delete',
  searchInChat: 'Search in Chat',
  searchInChatPlaceholder: 'Search inside this chat...',
  searchSidebarPlaceholder: 'Search chats...',
  shareChat: 'Share Conversation',
  chooseVoice: 'Choose Voice',
  noConversations: 'No matching conversations',
  subscription: 'Upgrade',
  openMenu: 'Open menu',
  newChatTooltip: 'New chat',
  moreOptions: 'Chat options',
  lockedChatTitle: 'This chat is locked',
  lockedChatDesc: 'Enter the lock PIN to view messages and continue.',
  unlockChatBtn: 'Unlock Chat',
  lockModalLockTitle: 'Lock Chat',
  lockModalUnlockTitle: 'Unlock Chat',
  lockModalPinPrompt: 'Choose a PIN (4 to 6 digits only)',
  lockModalUnlockPrompt: 'Enter the 4–6 digit PIN to unlock this chat',
  lockModalPinError: 'Enter 4 to 6 digits only.',
  lockModalWrongPinError: 'Incorrect PIN. Try again.',
  lockModalLockBtn: 'Lock Chat',
  lockModalUnlockBtn: 'Unlock Chat',
  offlineBanner: 'Internet connection lost',
  refreshApp: 'Refresh App',
  noMatchingMessages: 'No messages match your search.',
  speakingNow: 'YOU & ME is speaking...',
  stopBtn: 'Stop',
  closeBtn: 'Close',
  retryBtn: 'Try Again',
  sendBtn: 'Send',
  voiceDictationLabel: 'Voice dictation',
  stopVoiceDictationLabel: 'Stop voice dictation',
  liveVoiceLabel: 'Live voice chat',
  attachFileLabel: 'Attach file or tools',
  copyLabel: 'Copy',
  listenLabel: 'Listen',
  likeLabel: 'Like',
  dislikeLabel: 'Dislike',
  messageShareCopied: 'Message copied to share.',
  guestAccount: 'Guest account',
  defaultUserName: 'YOU & ME User',
  changeAccountName: 'Change account name',
  newNamePlaceholder: 'Enter new name...',
  saveBtn: 'Save',
  authMethodLabel: 'Sign-in method',
  cloudSyncActive: 'Cloud backup is active on your account',
  currentPlanLabel: 'Current Plan',
  savedChatsCount: 'Saved Chats',
  projectsCountLabel: 'Projects',
  managePlanBtn: 'Manage Subscription',
  freePlanLabel: 'Free',
  enableNotifications: 'Enable Notifications',
  notificationsDesc: 'Receive alerts when AI replies and updates finish',
  sendTestNotif: 'Send test notification now',
  customInstructionLabel: 'Custom instructions for the assistant',
  customInstructionPlaceholder: 'Write your preferred reply style or details for the AI to follow...',
  toneLabel: 'Conversation Style & Tone',
  toneFriendly: 'Friendly',
  toneConcise: 'Concise',
  toneDetailed: 'Detailed',
  longTermMemoryTitle: 'Long-Term Memory',
  clearMemoryBtn: 'Clear Memory',
  longTermMemoryEmpty: 'Your ideas, preferences, and facts are saved here automatically across sessions.',
  autoSpeakTitle: 'Auto-speak Replies',
  autoSpeakDesc: 'Read AI responses aloud automatically when finished',
  liveSearchMemoryTitle: 'Live Search & Instant Memory',
  femaleVoiceLabel: 'Female voice',
  maleVoiceLabel: 'Male voice',
  noAccountSignedIn: 'No account is currently signed in.',
  nowLabel: 'Now',
  freePlanCard: 'Free Plan',
  plusPlanCard: 'YOU & ME Plus',
  proPlanCard: 'YOU & ME Pro',
  uploadDoneNotice: 'Uploaded',
  endCallLabel: 'End call',
  muteMicLabel: 'Mute microphone',
  unmuteMicLabel: 'Unmute microphone',
  uploadImageLiveLabel: 'Upload images',
  backBtn: 'Back',
  invalidNameError: 'Please enter a valid name.',
  renameFailedError: 'Could not update name right now.',
  deleteAccountFailedError: 'Could not delete account right now.',
  authMethodGoogle: 'Google',
  authMethodPhone: 'Phone',
  authMethodEmail: 'Email',
  authMethodGuest: 'Guest',
  tasksLiveSearchDesc: 'Live internet connection, projects, and chats sync automatically.',
  notifDisabled: 'Notifications turned off.',
  notifEnabled: 'Notifications enabled successfully.',
  notifInAppEnabled: 'In-app notifications enabled.',
  notifTestSent: 'Test notification sent.',
  notifInAppReady: 'In-app alerts are ready and active.',
  relativeMinsAgo: '{n}m ago',
  relativeHoursAgo: '{n}h ago',
  dropFilesHere: 'Drop images or files here to attach',
  pinChatFirst: 'Start a chat first to pin it.',
  lockChatFirst: 'Start a chat first to lock it.',
  searchResultsLabel: 'results',
  closeSearchLabel: 'Close search',
  closeNoticeLabel: 'Dismiss notice',
  removeAttachmentLabel: 'Remove attachment',
  cameraLabel: 'Camera',
  photosLabel: 'Photos',
  uploadFilesLabel: 'Upload files',
  ideasToolLabel: 'Ideas & Projects Generator',
  geniusModeLabel: 'Genius Deep Understanding',
  stopGenerationLabel: 'Stop generating',
  stopAudioLabel: 'Stop audio',
  shareLabel: 'Share',
  errEnterUsername: 'Please enter a username.',
  errUsernameTooLong: 'Username must be 20 characters or less.',
  errEnterEmailPassword: 'Please enter your email and password.',
  noMatchingLanguages: 'No matching languages',
  cameraPermError: 'Could not open camera. Please check browser permissions.',
  switchCameraLabel: 'Switch camera',
  expandVoiceLabel: 'Expand voice assistant',
  saveNameLabel: 'Save name',
  searchDrawerLabel: 'Search',
  playLabel: 'Play',
  qrTransferTitle: 'QR App Transfer',
  qrShowTab: 'Account QR Code',
  qrScanTab: 'Scan QR Code',
  qrGenerateDesc: 'Scan this QR code from the same app on another phone to transfer all your chats, memory, and settings in moments',
  qrScanDesc: 'Point your camera at the app QR code on the other phone to transfer everything onto this phone',
  qrGenerating: 'Preparing app QR code...',
  qrRefreshBtn: 'Refresh QR Code',
  qrExpiresIn: 'Valid for',
  qrTransferredSuccess: 'All app data has been transferred to your phone!',
  qrSentSuccess: 'QR code scanned! Everything was transferred to the second phone!',
  qrImporting: 'Receiving and importing all app data...',
  qrUploadPhotoBtn: 'Choose QR Image',
  qrInvalidImageError: 'No valid QR code found in this image.',
  qrInvalidCodeError: 'This QR code is not a valid app transfer code.',
  qrManualPlaceholder: 'Or paste transfer link/code here...',
  qrApplyManualBtn: 'Transfer Now',
  qrMemoryIncluded: 'Memory & Settings',
  qrReadyIncluded: 'Ready',
  firstUsersRankTitle: 'First 100 Members',
  firstUsersRankDesc: 'First 100 people who registered on the app by join order',
  inviteFriendsTitle: 'Invite Friends to App',
  inviteFriendsDesc: 'Share your personal invite link with friends; once they enter the app and sign in, your count updates automatically',
  topInvitersRankTitle: 'Most Friends Invited Ranking',
  topInvitersRankDesc: 'Top 100 people who invited the most friends and their invited counts',
  yourInviteLinkLabel: 'Your personal invite link',
  copyInviteLinkBtn: 'Copy Invite Link',
  inviteLinkCopied: 'Invite link copied',
  shareInviteLinkBtn: 'Share Invite',
  yourInvitedCountLabel: 'Friends you invited',
  invitedPersonUnit: 'invited',
  noRankingEntriesYet: 'No members in the ranking yet.',
  signInForRankingMsg: 'Sign in with your account to view the live Top 100 rankings and get your personal invite link.',
  refreshRankingBtn: 'Refresh Rankings',
  youBadgeLabel: 'You',
  top100LimitBadge: 'Max: 100',
  chooseProfilePhotoBtn: 'Choose Profile Photo',
  removeProfilePhotoBtn: 'Remove Photo',
  top100PhotoOnlyHint: 'Circular profile photos are available for the Top 100 ranked members only',
  profilePhotoUpdatedNotice: 'Circular profile photo updated',
  profilePhotoErrorNotice: 'Could not load this image. Please try another photo.',
  inviteVerifiedNote: 'Invites count once your friend enters the app and signs in',
  cropPhotoTitle: 'Position Profile Circle',
  cropCircleSizeLabel: 'Circle Size',
  cropDragHint: 'Drag the circle or tap anywhere on the photo to choose your profile crop',
  useOnAnotherDeviceTitle: 'Use on another device',
  useOnAnotherDeviceDesc: 'Transfer your entire account including your sign-in, profile, chats, memory, and settings to another device',
  qrSevenCharCodeLabel: 'Barcode Code (7 English letters & numbers)',
  qrEnterSevenBoxesHint: 'Or enter the 7-character code in the boxes below',
  qrCopyCodeBtn: 'Copy Code',
  qrCodeCopiedLabel: 'Code copied',
  qrExpiredOneMinuteMsg: 'This barcode expired after 1 minute. Tap Refresh QR Code for a new one',
};

const BUILTIN_PARTIAL: Record<string, Partial<AppCopy>> = {
  fr: {
    skipLogin: 'Ignorer la connexion',
    googleTab: 'Google',
    emailTab: 'E-mail',
    continueGoogle: 'Continuer avec Google',
    emailLabel: 'E-mail',
    passwordLabel: 'Mot de passe',
    signInBtn: 'Se connecter',
    registerNewBtn: 'Créer un compte',
    alreadyHaveAccount: 'Déjà un compte ? Se connecter',
    languageTitle: 'Langue',
    settingsTitle: 'Paramètres',
    manageAccount: 'Gérer le compte',
    usageLimit: "Limite d'utilisation",
    preferredSettings: 'Préférences',
    notifications: 'Notifications',
    customAi: 'IA personnalisée',
    taskSettings: 'Paramètres des tâches',
    themeTitle: 'Apparence',
    themeSystem: 'Système',
    themeLight: 'Clair',
    themeDark: 'Sombre',
    voiceTitle: 'Voix',
    mediaTitle: 'Médias',
    moreSectionTitle: 'Plus',
    appLanguageTitle: "Langue de l'application",
    shareApp: "Partager l'application",
    signOut: 'Se déconnecter',
    deleteAccount: 'Supprimer le compte',
    cancel: 'Annuler',
    chatLabel: 'Discussions',
    newChatBtn: 'Nouveau chat',
    askPlaceholder: 'Demandez à YOU & ME',
    subscription: 'Abonnement',
  },
  es: {
    skipLogin: 'Omitir inicio de sesión',
    googleTab: 'Google',
    emailTab: 'Correo',
    continueGoogle: 'Continuar con Google',
    emailLabel: 'Correo electrónico',
    passwordLabel: 'Contraseña',
    signInBtn: 'Iniciar sesión',
    registerNewBtn: 'Crear cuenta nueva',
    alreadyHaveAccount: '¿Ya tienes cuenta? Iniciar sesión',
    languageTitle: 'Idioma',
    settingsTitle: 'Ajustes',
    manageAccount: 'Gestionar cuenta',
    usageLimit: 'Límite de uso',
    preferredSettings: 'Preferencias',
    notifications: 'Notificaciones',
    customAi: 'IA personalizada',
    taskSettings: 'Ajustes de tareas',
    themeTitle: 'Apariencia',
    themeSystem: 'Sistema',
    themeLight: 'Claro',
    themeDark: 'Oscuro',
    voiceTitle: 'Voz',
    mediaTitle: 'Multimedia',
    moreSectionTitle: 'Más',
    appLanguageTitle: 'Idioma de la app',
    shareApp: 'Compartir app',
    signOut: 'Cerrar sesión',
    deleteAccount: 'Eliminar cuenta',
    cancel: 'Cancelar',
    chatLabel: 'Chats',
    newChatBtn: 'Chat',
    askPlaceholder: 'Pregunta a YOU & ME',
    subscription: 'Suscripción',
  },
  de: {
    skipLogin: 'Anmeldung überspringen',
    googleTab: 'Google',
    emailTab: 'E-Mail',
    continueGoogle: 'Mit Google fortfahren',
    emailLabel: 'E-Mail',
    passwordLabel: 'Passwort',
    signInBtn: 'Anmelden',
    registerNewBtn: 'Neues Konto erstellen',
    alreadyHaveAccount: 'Bereits ein Konto? Anmelden',
    languageTitle: 'Sprache',
    settingsTitle: 'Einstellungen',
    manageAccount: 'Konto verwalten',
    usageLimit: 'Nutzungslimit',
    preferredSettings: 'Präferenzen',
    notifications: 'Benachrichtigungen',
    customAi: 'Benutzerdefinierte KI',
    taskSettings: 'Aufgabeneinstellungen',
    themeTitle: 'Erscheinungsbild',
    themeSystem: 'System',
    themeLight: 'Hell',
    themeDark: 'Dunkel',
    voiceTitle: 'Stimme',
    mediaTitle: 'Medien',
    moreSectionTitle: 'Mehr',
    appLanguageTitle: 'App-Sprache',
    shareApp: 'App teilen',
    signOut: 'Abmelden',
    deleteAccount: 'Konto löschen',
    cancel: 'Abbrechen',
    chatLabel: 'Chats',
    newChatBtn: 'Chat',
    askPlaceholder: 'Frage YOU & ME',
    subscription: 'Abo',
  },
  ru: {
    skipLogin: 'Пропустить вход',
    googleTab: 'Google',
    emailTab: 'Эл. почта',
    continueGoogle: 'Продолжить с Google',
    emailLabel: 'Эл. почта',
    passwordLabel: 'Пароль',
    signInBtn: 'Войти',
    registerNewBtn: 'Создать аккаунт',
    alreadyHaveAccount: 'Уже есть аккаунт? Войти',
    languageTitle: 'Язык',
    settingsTitle: 'Настройки',
    manageAccount: 'Управление аккаунтом',
    usageLimit: 'Лимит использования',
    preferredSettings: 'Предпочтения',
    notifications: 'Уведомления',
    customAi: 'Персональный ИИ',
    taskSettings: 'Настройки задач',
    themeTitle: 'Оформление',
    themeSystem: 'Система',
    themeLight: 'Светлая',
    themeDark: 'Тёмная',
    voiceTitle: 'Голос',
    mediaTitle: 'Медиа',
    moreSectionTitle: 'Ещё',
    appLanguageTitle: 'Язык приложения',
    shareApp: 'Поделиться',
    signOut: 'Выйти',
    deleteAccount: 'Удалить аккаунт',
    cancel: 'Отмена',
    chatLabel: 'Чаты',
    newChatBtn: 'Чат',
    askPlaceholder: 'Спросите YOU & ME',
    subscription: 'Подписка',
  },
  tr: {
    skipLogin: 'Girişi Atla',
    googleTab: 'Google',
    emailTab: 'E-posta',
    continueGoogle: 'Google ile Devam Et',
    emailLabel: 'E-posta',
    passwordLabel: 'Şifre',
    signInBtn: 'Giriş Yap',
    registerNewBtn: 'Yeni Hesap Oluştur',
    alreadyHaveAccount: 'Zaten hesabınız var mı? Giriş Yap',
    languageTitle: 'Dil',
    settingsTitle: 'Ayarlar',
    manageAccount: 'Hesap Yönetimi',
    usageLimit: 'Kullanım Limiti',
    preferredSettings: 'Tercihler',
    notifications: 'Bildirimler',
    customAi: 'Özel Yapay Zeka',
    taskSettings: 'Görev Ayarları',
    themeTitle: 'Görünüm',
    themeSystem: 'Sistem',
    themeLight: 'Açık',
    themeDark: 'Koyu',
    voiceTitle: 'Ses',
    mediaTitle: 'Medya',
    moreSectionTitle: 'Daha Fazla',
    appLanguageTitle: 'Uygulama Dili',
    shareApp: 'Uygulamayı Paylaş',
    signOut: 'Çıkış Yap',
    deleteAccount: 'Hesabı Sil',
    cancel: 'İptal',
    chatLabel: 'Sohbetler',
    newChatBtn: 'Sohbet',
    askPlaceholder: 'YOU & ME’ye sor',
    subscription: 'Abonelik',
  },
};

const I18N_CACHE_PREFIX = 'you_and_me_i18n_v7_';
const memoryTranslations = new Map<string, Partial<AppCopy>>();
const pendingFetches = new Set<string>();
const listeners = new Set<() => void>();

export function subscribeI18nUpdates(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function getCachedTranslation(code: string): Partial<AppCopy> | null {
  if (memoryTranslations.has(code)) {
    return memoryTranslations.get(code)!;
  }
  try {
    const raw = localStorage.getItem(`${I18N_CACHE_PREFIX}${code}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppCopy>;
      if (parsed && typeof parsed === 'object') {
        memoryTranslations.set(code, parsed);
        return parsed;
      }
    }
  } catch {
    // Ignore storage error
  }
  return null;
}

export async function ensureLanguageLoaded(languageCode?: string): Promise<void> {
  const code = (languageCode || 'ar').trim();
  if (!code || code === 'ar' || code.startsWith('ar-') || code === 'en') {
    return;
  }
  if (getCachedTranslation(code) || pendingFetches.has(code)) {
    return;
  }
  pendingFetches.add(code);
  try {
    const langObj = getLanguageByCode(code);
    const resp = await fetch('/api/translate-ui', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetLanguage: code,
        languageName: langObj.countryNative || langObj.nativeName || code,
        baseStrings: EN_COPY,
      }),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { translations?: Partial<AppCopy> };
      if (data?.translations && typeof data.translations === 'object') {
        memoryTranslations.set(code, data.translations);
        try {
          localStorage.setItem(
            `${I18N_CACHE_PREFIX}${code}`,
            JSON.stringify(data.translations),
          );
        } catch {
          // Ignore quota
        }
        listeners.forEach((cb) => cb());
      }
    }
  } catch {
    // Non-blocking fallback
  } finally {
    pendingFetches.delete(code);
  }
}

export function getAppCopy(languageCode?: string): AppCopy {
  const code = (languageCode || 'ar').trim();
  if (code === 'ar' || code.startsWith('ar-')) {
    return AR_COPY;
  }
  if (code === 'en' || code.startsWith('en-')) {
    return EN_COPY;
  }
  const dynamic = getCachedTranslation(code);
  const base = code.split('-')[0];
  const builtin = BUILTIN_PARTIAL[code] || BUILTIN_PARTIAL[base] || {};
  return { ...EN_COPY, ...builtin, ...(dynamic || {}) };
}

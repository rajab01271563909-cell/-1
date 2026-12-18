export type AttachmentKind = 'image' | 'pdf' | 'text';

export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: AttachmentKind;
  data?: string; // base64 for image/pdf
  textContent?: string; // decoded content for text/code files
  previewUrl?: string; // data URL for image thumbnails
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: number;
  attachments?: ChatAttachment[];
  error?: string;
  feedback?: 'up' | 'down';
}

export interface Project {
  id: string;
  name: string;
  instruction: string;
  createdAt: number;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  pinned?: boolean;
  lockedPin?: string | null;
  projectId?: string | null;
  messages: ChatMessage[];
}

export type ThemeMode = 'system' | 'light' | 'dark';
export type AssistantTone = 'friendly' | 'concise' | 'detailed';
export type SubscriptionTier = 'free' | 'plus' | 'pro';

export type VoiceName =
  | 'Adam'
  | 'Noura'
  | 'Faisal'
  | 'Zainab'
  | 'Mustafa'
  | 'Fatima'
  | 'Wendy'
  | 'Salma'
  | 'Kareem'
  | 'Omar'
  | 'Tarek'
  | 'Bassel'
  | 'Sham'
  | 'Maya'
  | 'Jad'
  | 'Zaid'
  | 'Layan'
  | 'Amira'
  | 'TariqS'
  | 'Dmitri'
  | 'Elena'
  | 'Natasha'
  | 'Mateo'
  | 'Lucia'
  | 'Lukas'
  | 'Hannah'
  | 'Ethan'
  | 'Liam'
  | 'Chloe';

export type AuthMethod = 'google' | 'email' | 'phone' | 'guest';

export interface UserSessionProfile {
  uid: string;
  displayName: string;
  firstName: string;
  email?: string;
  phoneNumber?: string;
  photoUrl?: string;
  authMethod: AuthMethod;
}

export interface AppSettings {
  theme: ThemeMode;
  tone: AssistantTone;
  voiceName: VoiceName;
  autoSpeakReplies: boolean;
  customInstruction: string;
  userEmail: string;
  volumeBoost: number;
  appLanguage: string;
  subscriptionTier?: SubscriptionTier;
  selectedApps?: string[];
  notificationsEnabled?: boolean;
}

export interface AppTransferBundle {
  version: 1;
  createdAt: number;
  transferKind?: 'app' | 'account';
  senderProfile: {
    uid?: string;
    displayName: string;
    firstName: string;
    email?: string;
    phoneNumber?: string;
    photoUrl?: string;
    authMethod: AuthMethod;
  };
  settings: AppSettings;
  conversations: Conversation[];
  projects: Project[];
  longTermMemory: string;
  activeConversationId: string | null;
  activeProjectId: string | null;
  knownEmails?: string[];
  draftText?: string;
}

export interface LeaderboardUserEntry {
  uid: string;
  displayName: string;
  photoUrl?: string;
  inviteCount: number;
  joinedAt: number;
}

export interface UserProfile {
  uid: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  username: string;
  avatarUrl: string;
  authProvider: string;
  isDeactivated?: boolean;
  deletedAt?: string | null;
  purgeAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DeactivatedRecoveryInfo {
  deletedAt: string;
  purgeAt: string;
  daysRemaining: number;
  email: string;
  username: string;
}

export interface RoomSubchannel {
  id: string;
  name: string;
  createdBy: string;
  createdAt: string;
  deletedAt?: string | null;
  purgeAt?: string | null;
}

export interface StudyRoom {
  id: string;
  name: string;
  description: string;
  hostUid: string;
  hostUsername: string;
  isPrivate: boolean;
  maxParticipants: number;
  participants: string[];
  subchannels: RoomSubchannel[];
  whitelistEnabled: boolean;
  whitelist: string[];
  scheduleMode: 'free' | 'scheduled';
  scheduledStartAt: string | null;
  scheduledEndAt: string | null;
  meetingStatus: 'active' | 'ended';
  endedAt: string | null;
  deletedAt: string | null;
  purgeAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  subchannel?: string;
  senderUid: string;
  senderUsername: string;
  senderFullName: string;
  content: string;
  createdAt: string;
}

export interface DirectMessage {
  id: string;
  roomId: string;
  fromSocketId: string;
  fromUid: string;
  fromUsername: string;
  fromFullName: string;
  toSocketId: string;
  toUid: string;
  toUsername: string;
  content: string;
  createdAt: string;
}

export interface LiveParticipant {
  socketId: string;
  uid: string;
  username: string;
  fullName: string;
  avatarUrl: string;
  micEnabled: boolean;
  camEnabled: boolean;
  isSelf?: boolean;
  isHost?: boolean;
}

export interface ParticipantLocalPrefs {
  mutedForMe: boolean;
  priority: boolean;
}

export type SettingsTab = 'mic' | 'camera' | 'sound' | 'general';

export interface MediaSettingsState {
  micEnabled: boolean;
  camEnabled: boolean;
  soundEnabled: boolean;
  micVolume: number;
  outputVolume: number;
  noiseSuppression: boolean;
  echoCancellation: boolean;
  hdVideo: boolean;
  selectedMicId: string;
  selectedCamId: string;
  selectedSpeakerId: string;
}

export interface SystemPingResult {
  status: 'ok';
  source: 'firestore';
  message: string;
  projectId: string;
  timestamp: string;
}

export interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, string[]>;
  };
  recovery?: DeactivatedRecoveryInfo;
}

export interface RegisterFormPayload {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  password: string;
  avatarUrl: string;
}

export interface GoogleOnboardingPayload {
  firstName: string;
  lastName: string;
  username: string;
  avatarUrl?: string;
}

export interface UpdateProfilePayload {
  firstName?: string;
  lastName?: string;
  username?: string;
  email?: string;
  avatarUrl?: string;
}

export interface CreateRoomPayload {
  name: string;
  description?: string;
  isPrivate?: boolean;
  whitelistEnabled?: boolean;
  whitelist?: string[];
  scheduleMode?: 'free' | 'scheduled';
  scheduledStartAt?: string | null;
  scheduledEndAt?: string | null;
}

export interface UpdateRoomPayload {
  name?: string;
  description?: string;
  isPrivate?: boolean;
  whitelistEnabled?: boolean;
  whitelist?: string[];
  scheduleMode?: 'free' | 'scheduled';
  scheduledStartAt?: string | null;
  scheduledEndAt?: string | null;
}

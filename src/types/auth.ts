export interface UserProfile {
  uid: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  username: string;
  avatarUrl: string;
  authProvider: string;
  createdAt: string;
  updatedAt: string;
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
  createdAt: string;
  updatedAt: string;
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
  avatarUrl?: string;
}

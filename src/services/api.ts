import type {
  ApiErrorPayload,
  ChatMessage,
  CreateRoomPayload,
  DeactivatedRecoveryInfo,
  GoogleOnboardingPayload,
  StudyRoom,
  SystemPingResult,
  UpdateProfilePayload,
  UpdateRoomPayload,
  UserProfile,
} from '../types/auth';

const RAW_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
export const API_BASE_URL = RAW_API_URL.replace(/\/+$/, '');
export const REALTIME_BASE_URL = (
  import.meta.env.VITE_REALTIME_URL || 'http://localhost:4001'
).replace(/\/+$/, '');

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, string[]>;
  public readonly recovery?: DeactivatedRecoveryInfo;

  constructor(
    status: number,
    message: string,
    code = 'API_ERROR',
    details?: Record<string, string[]>,
    recovery?: DeactivatedRecoveryInfo
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.recovery = recovery;
  }
}

async function requestApi<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    idToken?: string;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (options.idToken) {
    headers.Authorization = `Bearer ${options.idToken}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiClientError(
      0,
      'No se pudo conectar con la API de CREW. Verifica que backend-api esté activo.',
      'NETWORK_ERROR'
    );
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errPayload = payload as ApiErrorPayload | null;
    throw new ApiClientError(
      response.status,
      errPayload?.error?.message || 'Error al comunicarse con el servidor de CREW.',
      errPayload?.error?.code || 'API_ERROR',
      errPayload?.error?.details,
      errPayload?.recovery
    );
  }

  return payload as T;
}

export function pingFirestoreViaApi(): Promise<SystemPingResult> {
  return requestApi<SystemPingResult>('/ping');
}

export function checkUsernameAvailability(
  username: string
): Promise<{ username: string; available: boolean }> {
  return requestApi<{ username: string; available: boolean }>(
    `/users/check-username/${encodeURIComponent(username.trim().toLowerCase())}`
  );
}

export async function registerUserProfile(
  idToken: string,
  body: { firstName: string; lastName: string; username: string; avatarUrl: string }
): Promise<UserProfile> {
  const data = await requestApi<{ user: UserProfile }>('/users/register', {
    method: 'POST',
    idToken,
    body,
  });
  return data.user;
}

export async function completeGoogleOnboarding(
  idToken: string,
  body: GoogleOnboardingPayload
): Promise<UserProfile> {
  const data = await requestApi<{ user: UserProfile }>('/users/google-onboarding', {
    method: 'POST',
    idToken,
    body,
  });
  return data.user;
}

export async function fetchMyProfile(idToken: string): Promise<UserProfile> {
  const data = await requestApi<{ user: UserProfile }>('/users/me', {
    method: 'GET',
    idToken,
  });
  return data.user;
}

export async function updateMyProfile(
  idToken: string,
  body: UpdateProfilePayload
): Promise<UserProfile> {
  const data = await requestApi<{ user: UserProfile }>('/users/me', {
    method: 'PATCH',
    idToken,
    body,
  });
  return data.user;
}

// Soft delete account (30-day retention)
export async function deleteMyAccount(idToken: string): Promise<{ message: string; purgeAt?: string }> {
  return requestApi<{ message: string; purgeAt?: string }>('/users/me', {
    method: 'DELETE',
    idToken,
  });
}

// Restore deactivated account within 30 days
export async function restoreMyAccount(idToken: string): Promise<UserProfile> {
  const data = await requestApi<{ user: UserProfile }>('/users/me/restore', {
    method: 'POST',
    idToken,
  });
  return data.user;
}

export async function logoutBackendSession(idToken: string): Promise<void> {
  await requestApi<{ message: string }>('/auth/logout', {
    method: 'POST',
    idToken,
  });
}

export async function listRooms(idToken: string): Promise<StudyRoom[]> {
  const data = await requestApi<{ rooms: StudyRoom[] }>('/rooms', {
    method: 'GET',
    idToken,
  });
  return data.rooms;
}

export async function listTrashRooms(idToken: string): Promise<StudyRoom[]> {
  const data = await requestApi<{ rooms: StudyRoom[] }>('/rooms/trash', {
    method: 'GET',
    idToken,
  });
  return data.rooms;
}

export async function createRoom(idToken: string, body: CreateRoomPayload): Promise<StudyRoom> {
  const data = await requestApi<{ room: StudyRoom }>('/rooms', {
    method: 'POST',
    idToken,
    body,
  });
  return data.room;
}

export async function joinRoom(idToken: string, roomId: string): Promise<StudyRoom> {
  const data = await requestApi<{ room: StudyRoom }>(
    `/rooms/${encodeURIComponent(roomId)}/join`,
    { method: 'POST', idToken }
  );
  return data.room;
}

export async function updateRoom(
  idToken: string,
  roomId: string,
  body: UpdateRoomPayload
): Promise<StudyRoom> {
  const data = await requestApi<{ room: StudyRoom }>(`/rooms/${encodeURIComponent(roomId)}`, {
    method: 'PATCH',
    idToken,
    body,
  });
  return data.room;
}

// Soft delete room (30 days retention in Trash)
export async function softDeleteRoom(
  idToken: string,
  roomId: string
): Promise<{ message: string; room: StudyRoom }> {
  return requestApi<{ message: string; room: StudyRoom }>(`/rooms/${encodeURIComponent(roomId)}`, {
    method: 'DELETE',
    idToken,
  });
}

export async function restoreRoom(idToken: string, roomId: string): Promise<StudyRoom> {
  const data = await requestApi<{ room: StudyRoom }>(
    `/rooms/${encodeURIComponent(roomId)}/restore`,
    { method: 'POST', idToken }
  );
  return data.room;
}

export async function endRoomMeeting(idToken: string, roomId: string): Promise<StudyRoom> {
  const data = await requestApi<{ room: StudyRoom }>(`/rooms/${encodeURIComponent(roomId)}/end`, {
    method: 'POST',
    idToken,
  });
  return data.room;
}

export async function reopenRoomMeeting(idToken: string, roomId: string): Promise<StudyRoom> {
  const data = await requestApi<{ room: StudyRoom }>(
    `/rooms/${encodeURIComponent(roomId)}/reopen`,
    { method: 'POST', idToken }
  );
  return data.room;
}

export async function extendRoomMeeting(
  idToken: string,
  roomId: string,
  minutes = 30
): Promise<StudyRoom> {
  const data = await requestApi<{ room: StudyRoom }>(
    `/rooms/${encodeURIComponent(roomId)}/extend`,
    {
      method: 'POST',
      idToken,
      body: { minutes },
    }
  );
  return data.room;
}

export async function createSubchannel(
  idToken: string,
  roomId: string,
  name: string
): Promise<StudyRoom> {
  const data = await requestApi<{ room: StudyRoom }>(
    `/rooms/${encodeURIComponent(roomId)}/subchannels`,
    {
      method: 'POST',
      idToken,
      body: { name },
    }
  );
  return data.room;
}

export async function softDeleteSubchannel(
  idToken: string,
  roomId: string,
  subchannelId: string
): Promise<StudyRoom> {
  const data = await requestApi<{ room: StudyRoom }>(
    `/rooms/${encodeURIComponent(roomId)}/subchannels/${encodeURIComponent(subchannelId)}`,
    { method: 'DELETE', idToken }
  );
  return data.room;
}

export async function restoreSubchannel(
  idToken: string,
  roomId: string,
  subchannelId: string
): Promise<StudyRoom> {
  const data = await requestApi<{ room: StudyRoom }>(
    `/rooms/${encodeURIComponent(roomId)}/subchannels/${encodeURIComponent(subchannelId)}/restore`,
    { method: 'POST', idToken }
  );
  return data.room;
}

export async function fetchRoomMessages(
  idToken: string,
  roomId: string,
  subchannel?: string,
  limit = 50
): Promise<ChatMessage[]> {
  const params = new URLSearchParams();
  if (subchannel) params.set('subchannel', subchannel);
  if (limit) params.set('limit', String(limit));
  const query = params.toString() ? `?${params.toString()}` : '';
  const data = await requestApi<{ messages: ChatMessage[] }>(
    `/rooms/${encodeURIComponent(roomId)}/messages${query}`,
    {
      method: 'GET',
      idToken,
    }
  );
  return data.messages;
}

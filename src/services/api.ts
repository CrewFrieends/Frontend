import type {
  ApiErrorPayload,
  GoogleOnboardingPayload,
  StudyRoom,
  SystemPingResult,
  UpdateProfilePayload,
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

  constructor(
    status: number,
    message: string,
    code = 'API_ERROR',
    details?: Record<string, string[]>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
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
      errPayload?.error?.details
    );
  }

  return payload as T;
}

// Sprint 0 (TS-00): End-to-End Frontend -> API -> Firestore check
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

export async function deleteMyAccount(idToken: string): Promise<void> {
  await requestApi<{ message: string }>('/users/me', {
    method: 'DELETE',
    idToken,
  });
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

export async function createRoom(
  idToken: string,
  body: { name: string; description?: string; isPrivate?: boolean }
): Promise<StudyRoom> {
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

export async function deleteRoom(idToken: string, roomId: string): Promise<void> {
  await requestApi<{ message: string }>(`/rooms/${encodeURIComponent(roomId)}`, {
    method: 'DELETE',
    idToken,
  });
}

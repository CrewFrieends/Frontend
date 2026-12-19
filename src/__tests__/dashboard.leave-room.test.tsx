import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StudyRoom, UserProfile } from '../types/auth';

const mockGetIdToken = vi.fn(async () => 'mock-jwt-token');

const mockProfile: UserProfile = {
  uid: 'uid-carlos',
  email: 'carlos@correounivalle.edu.co',
  firstName: 'Carlos',
  lastName: 'Castro',
  fullName: 'Carlos Castro',
  username: 'carlos_crew',
  avatarUrl: '',
  authProvider: 'password',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const mockRooms: StudyRoom[] = [
  {
    id: 'crew-101',
    name: 'Estudio Redes',
    description: 'Sala de prueba',
    hostUid: 'uid-carlos',
    hostUsername: 'carlos_crew',
    participantUids: ['uid-carlos'],
    allowedUsernames: [],
    whitelistEnabled: false,
    scheduleMode: 'free',
    scheduledStartAt: null,
    scheduledEndAt: null,
    meetingStatus: 'active',
    endedAt: null,
    deletedAt: null,
    purgeAt: null,
    subchannels: [
      {
        id: 'general',
        name: 'general',
        createdBy: 'uid-carlos',
        createdAt: new Date().toISOString(),
        deletedAt: null,
        purgeAt: null,
      },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'crew-202',
    name: 'Taller Calculo',
    description: 'Segunda sala',
    hostUid: 'uid-carlos',
    hostUsername: 'carlos_crew',
    participantUids: ['uid-carlos'],
    allowedUsernames: [],
    whitelistEnabled: false,
    scheduleMode: 'free',
    scheduledStartAt: null,
    scheduledEndAt: null,
    meetingStatus: 'active',
    endedAt: null,
    deletedAt: null,
    purgeAt: null,
    subchannels: [
      {
        id: 'general',
        name: 'general',
        createdBy: 'uid-carlos',
        createdAt: new Date().toISOString(),
        deletedAt: null,
        purgeAt: null,
      },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const mockListRooms = vi.fn(async () => mockRooms);
const mockListTrashRooms = vi.fn(async () => []);
const mockFetchRoomMessages = vi.fn(async () => []);
const mockPingFirestoreViaApi = vi.fn(async () => ({
  status: 'ok' as const,
  service: 'crew-backend-api',
  firestoreConnected: true,
  firestoreMessage: 'ok',
  timestamp: new Date().toISOString(),
}));

const socketEmitMock = vi.fn();
const socketDisconnectMock = vi.fn();
const ioMock = vi.fn(() => {
  const handlers: Record<string, Array<(...args: unknown[]) => void>> = {};
  const fakeSocket = {
    id: 'sock-local-1',
    connected: true,
    on: vi.fn((event: string, cb: (...args: unknown[]) => void) => {
      handlers[event] = handlers[event] || [];
      handlers[event].push(cb);
      if (event === 'connect') {
        queueMicrotask(() => cb());
      }
      return fakeSocket;
    }),
    off: vi.fn(),
    emit: vi.fn((event: string, payload?: unknown, ack?: (res: unknown) => void) => {
      socketEmitMock(event, payload);
      if (event === 'room:join' && typeof ack === 'function') {
        ack({ ok: true, participants: [], iceServers: [] });
      }
    }),
    disconnect: socketDisconnectMock,
    connect: vi.fn(),
  };
  return fakeSocket;
});

vi.mock('socket.io-client', () => ({
  io: (...args: unknown[]) => ioMock(...args),
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    firebaseUser: { uid: mockProfile.uid, email: mockProfile.email, displayName: mockProfile.fullName },
    profile: mockProfile,
    loading: false,
    needsOnboarding: false,
    deactivatedInfo: null,
    firebaseReady: true,
    getIdToken: mockGetIdToken,
    loginWithEmail: vi.fn(),
    registerManual: vi.fn(),
    loginWithGoogle: vi.fn(),
    finishGoogleOnboarding: vi.fn(),
    sendPasswordReset: vi.fn(),
    updateProfile: vi.fn(),
    deleteAccount: vi.fn(),
    restoreAccount: vi.fn(),
    logout: vi.fn(),
  }),
}));

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/api')>();
  return {
    ...actual,
    listRooms: (...args: unknown[]) => mockListRooms(...args),
    listTrashRooms: (...args: unknown[]) => mockListTrashRooms(...args),
    fetchRoomMessages: (...args: unknown[]) => mockFetchRoomMessages(...args),
    pingFirestoreViaApi: (...args: unknown[]) => mockPingFirestoreViaApi(...args),
  };
});

vi.mock('../hooks/useLocalMedia', () => ({
  useLocalMedia: () => ({
    localMediaStream: null,
    localVideoStream: null,
    micStatus: 'active',
    micError: null,
    micLevel: 0,
    isSpeaking: false,
    requestMicrophoneAgain: vi.fn(),
  }),
}));

import DashboardPage from '../pages/DashboardPage';

function LocationProbe() {
  const loc = useLocation();
  return <div data-testid="current-path">{loc.pathname}</div>;
}

function renderDashboardAt(initialPath: string) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <LocationProbe />
      <Routes>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/salas/:roomId" element={<DashboardPage />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

describe('DashboardPage — Room exit & no auto-rejoin regression', () => {
  it('stays on /dashboard without auto-entering any room when landing on /dashboard', async () => {
    renderDashboardAt('/dashboard');

    await waitFor(() => {
      expect(mockListRooms).toHaveBeenCalledTimes(1);
    });

    expect(screen.getByTestId('current-path').textContent).toBe('/dashboard');
    expect(screen.queryByRole('button', { name: /Salir de la reunión/i })).toBeNull();
    expect(ioMock).not.toHaveBeenCalled();
  });

  it('exits /salas/crew-101 cleanly on confirmation and NEVER auto-rejoins', async () => {
    const user = userEvent.setup();
    renderDashboardAt('/salas/crew-101');

    // Wait until actively inside the room
    const leaveBtn = await screen.findByRole('button', { name: /Salir de la reunión/i });
    expect(screen.getByTestId('current-path').textContent).toBe('/salas/crew-101');
    await waitFor(() => {
      expect(ioMock).toHaveBeenCalledTimes(1);
    });

    // Click "Salir de la reunión" -> opens centered ConfirmDialog
    await user.click(leaveBtn);
    const confirmBtn = await screen.findByRole('button', { name: /Sí, salir de la sala/i });
    await user.click(confirmBtn);

    // Must navigate cleanly to /dashboard and disconnect socket
    await waitFor(() => {
      expect(screen.getByTestId('current-path').textContent).toBe('/dashboard');
    });
    expect(socketEmitMock).toHaveBeenCalledWith('room:leave', undefined);
    expect(socketDisconnectMock).toHaveBeenCalledTimes(1);

    // Give microtasks/effects time to settle and confirm zero auto-rejoin & zero redundant listRooms refetch
    await new Promise((r) => setTimeout(r, 80));
    expect(screen.getByTestId('current-path').textContent).toBe('/dashboard');
    expect(screen.queryByRole('button', { name: /Salir de la reunión/i })).toBeNull();
    expect(ioMock).toHaveBeenCalledTimes(1);
    expect(mockListRooms).toHaveBeenCalledTimes(1);
    expect(
      screen.getAllByText(/Saliste del canal y de la reunión\. Tu sesión sigue activa en CREW\./i)
        .length
    ).toBeGreaterThanOrEqual(1);

    // User can manually enter another room by clicking its bubble and still exit cleanly
    const secondBubble = screen.getByRole('button', { name: /Taller Calculo/i });
    await user.click(secondBubble);
    await waitFor(() => {
      expect(screen.getByTestId('current-path').textContent).toBe('/salas/crew-202');
    });
    expect(mockListRooms).toHaveBeenCalledTimes(1);
  });
});

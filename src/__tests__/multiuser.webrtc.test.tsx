import { useMemo } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ErrorBoundary from '../components/ErrorBoundary';
import VideoCallStage from '../components/workspace/VideoCallStage';
import {
  DEFAULT_STUN_ICE_SERVERS,
  sanitizeIceServers,
  useWebRTC,
} from '../hooks/useWebRTC';
import type { LiveParticipant, StudyRoom } from '../types/auth';

const sampleRoom: StudyRoom = {
  id: 'crew-multi-1',
  name: 'Cálculo II - Grupo A',
  description: 'Sesión multiusuario en vivo',
  hostUid: 'uid-host',
  hostUsername: 'carlos',
  isPrivate: true,
  maxParticipants: 12,
  participants: ['uid-host', 'uid-guest'],
  subchannels: [
    {
      id: 'general',
      name: 'general',
      createdBy: 'uid-host',
      createdAt: '2026-12-17T00:00:00.000Z',
      deletedAt: null,
      purgeAt: null,
    },
  ],
  whitelistEnabled: false,
  whitelist: [],
  scheduleMode: 'free',
  scheduledStartAt: null,
  scheduledEndAt: null,
  meetingStatus: 'active',
  endedAt: null,
  deletedAt: null,
  purgeAt: null,
  createdAt: '2026-12-17T00:00:00.000Z',
  updatedAt: '2026-12-17T00:00:00.000Z',
};

function WebRTCTestHarness({
  iceServers,
  remoteParticipants,
}: {
  iceServers: RTCIceServer[];
  remoteParticipants: LiveParticipant[];
}) {
  const fakeSocket = useMemo(
    () =>
      ({
        id: 'sock-self',
        connected: true,
        emit: vi.fn(),
        on: vi.fn(),
        off: vi.fn(),
      }) as unknown as Parameters<typeof useWebRTC>[0]['socket'],
    []
  );

  const { peerStates } = useWebRTC({
    socket: fakeSocket,
    roomId: 'crew-multi-1',
    inCall: true,
    localStream: null,
    iceServers,
    remoteParticipants,
  });

  return <div data-testid="peer-states">{JSON.stringify(peerStates)}</div>;
}

describe('Resiliencia multiusuario WebRTC y prevención de pantalla en blanco', () => {
  const originalRTCPeerConnection = globalThis.RTCPeerConnection;

  afterEach(() => {
    globalThis.RTCPeerConnection = originalRTCPeerConnection;
    vi.restoreAllMocks();
  });

  it('normaliza URLs de ExpressTURN sin esquema y descarta entradas inválidas', () => {
    const cleaned = sanitizeIceServers([
      { urls: ['free.expressturn.com:3478', 'https://invalido.com', '48b770ec7ac07bfd554db7f1c3591370'] },
      {
        urls: 'relay1.expressturn.com:3478, relay1.expressturn.com:3478?transport=tcp',
        username: 'user1',
        credential: 'secret1',
      },
      { urls: 'turn:sin-credenciales.example.com:3478' },
    ]);

    expect(cleaned).toEqual([
      { urls: 'stun:free.expressturn.com:3478' },
      {
        urls: [
          'turn:relay1.expressturn.com:3478?transport=udp',
          'turn:relay1.expressturn.com:3478?transport=tcp',
        ],
        username: 'user1',
        credential: 'secret1',
      },
    ]);

    expect(sanitizeIceServers([{ urls: 'texto-invalido' }])).toEqual(DEFAULT_STUN_ICE_SERVERS);
  });

  it('no colapsa la pantalla si RTCPeerConnection lanza SyntaxError al entrar un segundo usuario', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    // Simulate a browser throwing synchronously on RTCPeerConnection construction
    globalThis.RTCPeerConnection = vi.fn(() => {
      throw new DOMException('Invalid ICE server URL', 'SyntaxError');
    }) as unknown as typeof RTCPeerConnection;

    render(
      <WebRTCTestHarness
        iceServers={[{ urls: 'invalid-url-without-scheme' }]}
        remoteParticipants={[
          {
            socketId: 'sock-guest',
            uid: 'uid-guest',
            username: 'maria_univalle',
            fullName: 'María López',
            avatarUrl: '',
            micEnabled: true,
            camEnabled: false,
          },
        ]}
      />
    );

    expect(screen.getByTestId('peer-states').textContent).toContain('"sock-guest":"failed"');
    expect(warnSpy).toHaveBeenCalled();
    expect(errSpy).toHaveBeenCalled();
  });

  it('renderiza correctamente VideoCallStage con 2 usuarios conectados sin errores', () => {
    const participants: LiveParticipant[] = [
      {
        socketId: 'sock-self',
        uid: 'uid-host',
        username: 'carlos',
        fullName: 'Carlos Castro',
        avatarUrl: '',
        micEnabled: true,
        camEnabled: false,
        isSelf: true,
        isHost: true,
      },
      {
        socketId: 'sock-guest',
        uid: 'uid-guest',
        username: 'maria_univalle',
        fullName: 'María López',
        avatarUrl: '',
        micEnabled: false,
        camEnabled: false,
        isSelf: false,
        isHost: false,
      },
    ];

    render(
      <VideoCallStage
        activeRoom={sampleRoom}
        activeSubchannel="general"
        inCall
        isHost
        participants={participants}
        pinnedUid={null}
        localPrefs={{}}
        localVideoStream={null}
        remoteStreams={{}}
        peerStates={{ 'sock-guest': 'connecting' }}
        micStatus="ready"
        micError={null}
        micLevel={20}
        isSpeaking={false}
        loopbackTest={false}
        remainingLabel={null}
        isEndingSoon={false}
        onTogglePin={vi.fn()}
        onToggleLoopbackTest={vi.fn()}
        onRetryMic={vi.fn()}
        onLeaveMeeting={vi.fn()}
        onRejoinMeeting={vi.fn()}
        onRequestEndMeeting={vi.fn()}
        onReopenMeeting={vi.fn()}
        onOpenManageRoom={vi.fn()}
        onOpenCreateChannel={vi.fn()}
        copiedInvite={false}
        onCopyInvite={vi.fn()}
      />
    );

    expect(screen.getByText(/Integrantes \(2\)/i)).toBeTruthy();
    expect(screen.getByText(/@maria_univalle/i)).toBeTruthy();
    expect(screen.getByText(/Conectando/i)).toBeTruthy();
  });

  it('permite pasar un integrante a principal al tocarlo o verlo al lado del anfitrión y cambiar a cuadrícula', () => {
    const onTogglePin = vi.fn();
    const participants: LiveParticipant[] = [
      {
        socketId: 'sock-host',
        uid: 'uid-host',
        username: 'carlos',
        fullName: 'Carlos Castro',
        avatarUrl: '',
        micEnabled: true,
        camEnabled: false,
        isSelf: true,
        isHost: true,
      },
      {
        socketId: 'sock-guest',
        uid: 'uid-guest',
        username: 'maria_univalle',
        fullName: 'María López',
        avatarUrl: '',
        micEnabled: true,
        camEnabled: false,
        isSelf: false,
        isHost: false,
      },
      {
        socketId: 'sock-guest-2',
        uid: 'uid-guest-2',
        username: 'juan_perez',
        fullName: 'Juan Pérez',
        avatarUrl: '',
        micEnabled: true,
        camEnabled: false,
        isSelf: false,
        isHost: false,
      },
    ];

    render(
      <VideoCallStage
        activeRoom={sampleRoom}
        activeSubchannel="general"
        inCall
        isHost
        participants={participants}
        pinnedUid={null}
        localPrefs={{}}
        localVideoStream={null}
        remoteStreams={{}}
        peerStates={{ 'sock-guest': 'connected', 'sock-guest-2': 'connected' }}
        micStatus="ready"
        micError={null}
        micLevel={20}
        isSpeaking={false}
        loopbackTest={false}
        remainingLabel={null}
        isEndingSoon={false}
        onTogglePin={onTogglePin}
        onToggleLoopbackTest={vi.fn()}
        onRetryMic={vi.fn()}
        onLeaveMeeting={vi.fn()}
        onRejoinMeeting={vi.fn()}
        onRequestEndMeeting={vi.fn()}
        onReopenMeeting={vi.fn()}
        onOpenManageRoom={vi.fn()}
        onOpenCreateChannel={vi.fn()}
        copiedInvite={false}
        onCopyInvite={vi.fn()}
      />
    );

    // Clicking María's card promotes her to Principal
    fireEvent.click(screen.getByRole('button', { name: /Ver a María López en pantalla principal/i }));
    expect(onTogglePin).toHaveBeenCalledWith('uid-guest');

    // Clicking "Ver al lado" places Juan side-by-side next to the Host!
    fireEvent.click(
      screen.getByRole('button', { name: /Ver a Juan Pérez al lado de Carlos Castro/i })
    );
    expect(screen.getByText('PARALELO')).toBeTruthy();

    // Switching to Grid mode shows all 3 participants in a uniform grid
    fireEvent.click(screen.getByRole('button', { name: /Cuadrícula/i }));
    expect(screen.getByText(/@carlos/i)).toBeTruthy();
    expect(screen.getByText(/@maria_univalle/i)).toBeTruthy();
    expect(screen.getByText(/@juan_perez/i)).toBeTruthy();
  });

  it('muestra botón Reintentar y diagnóstico claro si el enlace P2P falla', () => {
    const onRetryPeer = vi.fn();
    const participants: LiveParticipant[] = [
      {
        socketId: 'sock-self',
        uid: 'uid-host',
        username: 'carlos',
        fullName: 'Carlos Castro',
        avatarUrl: '',
        micEnabled: true,
        camEnabled: false,
        isSelf: true,
        isHost: true,
      },
      {
        socketId: 'sock-guest',
        uid: 'uid-guest',
        username: 'maria_univalle',
        fullName: 'María López',
        avatarUrl: '',
        micEnabled: true,
        camEnabled: false,
        isSelf: false,
        isHost: false,
      },
    ];

    render(
      <VideoCallStage
        activeRoom={sampleRoom}
        activeSubchannel="general"
        inCall
        isHost
        participants={participants}
        pinnedUid={null}
        localPrefs={{}}
        localVideoStream={null}
        remoteStreams={{}}
        peerStates={{ 'sock-guest': 'failed' }}
        peerDiagnostics={{ 'sock-guest': 'TURN rechazó las credenciales (401).' }}
        onRetryPeer={onRetryPeer}
        micStatus="ready"
        micError={null}
        micLevel={20}
        isSpeaking={false}
        loopbackTest={false}
        remainingLabel={null}
        isEndingSoon={false}
        onTogglePin={vi.fn()}
        onToggleLoopbackTest={vi.fn()}
        onRetryMic={vi.fn()}
        onLeaveMeeting={vi.fn()}
        onRejoinMeeting={vi.fn()}
        onRequestEndMeeting={vi.fn()}
        onReopenMeeting={vi.fn()}
        onOpenManageRoom={vi.fn()}
        onOpenCreateChannel={vi.fn()}
        copiedInvite={false}
        onCopyInvite={vi.fn()}
      />
    );

    const retryBtn = screen.getByRole('button', { name: /Reintentar enlace P2P/i });
    expect(retryBtn).toBeTruthy();
    fireEvent.click(retryBtn);
    expect(onRetryPeer).toHaveBeenCalledWith('sock-guest');
    expect(screen.getByText(/TURN rechazó las credenciales \(401\)/i)).toBeTruthy();
  });

  it('ErrorBoundary muestra vista de recuperación en lugar de pantalla en blanco', () => {
    const consoleErr = vi.spyOn(console, 'error').mockImplementation(() => {});
    function BrokenChild(): never {
      throw new Error('Fallo simulado en sala');
    }

    render(
      <ErrorBoundary>
        <BrokenChild />
      </ErrorBoundary>
    );

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText(/Ocurrió un error al actualizar la sala/i)).toBeTruthy();
    expect(screen.getByText(/Fallo simulado en sala/i)).toBeTruthy();
    consoleErr.mockRestore();
  });
});

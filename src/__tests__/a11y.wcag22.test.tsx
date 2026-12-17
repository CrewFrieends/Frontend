import axe from 'axe-core';
import { cleanup, render, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ConfirmDialog from '../components/ConfirmDialog';
import Header from '../components/Header';
import HeroSection from '../components/HeroSection';
import AuthCard from '../components/AuthCard';
import ChannelSidebar from '../components/workspace/ChannelSidebar';
import ChatDrawer from '../components/workspace/ChatDrawer';
import CreateChannelModal from '../components/workspace/CreateChannelModal';
import DeviceSettingsModal from '../components/workspace/DeviceSettingsModal';
import MeetingEndingPrompt from '../components/workspace/MeetingEndingPrompt';
import RoomManageModal from '../components/workspace/RoomManageModal';
import VideoCallStage from '../components/workspace/VideoCallStage';
import VoiceChannelBubbles from '../components/workspace/VoiceChannelBubbles';
import WorkspaceBottomBar from '../components/workspace/WorkspaceBottomBar';
import WorkspaceTopBar from '../components/workspace/WorkspaceTopBar';
import { AuthProvider } from '../context/AuthContext';
import NotFoundPage from '../pages/NotFoundPage';
import type { LiveParticipant, MediaSettingsState, StudyRoom, UserProfile } from '../types/auth';

// jsdom does not implement scrollIntoView
Element.prototype.scrollIntoView = vi.fn();

afterEach(() => {
  cleanup();
});

const WCAG_22_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function assertZeroWcagViolations(container: HTMLElement) {
  const results = await axe.run(container, {
    runOnly: { type: 'tag', values: WCAG_22_AA_TAGS },
    // jsdom lacks computed visual layout for color-contrast (color contrast verified separately in live browser!)
    rules: {
      'color-contrast': { enabled: false },
    },
  });

  if (results.violations.length > 0) {
    const formatted = results.violations
      .map(
        (v) =>
          `[${v.impact}] ${v.id}: ${v.help}\n` +
          v.nodes.map((n) => `  - ${n.html}\n    ${n.failureSummary}`).join('\n')
      )
      .join('\n\n');
    throw new Error(`WCAG 2.2 AA violations detected:\n${formatted}`);
  }
  expect(results.violations).toHaveLength(0);
}

const mockProfile: UserProfile = {
  uid: 'uid-ana',
  email: 'ana@correounivalle.edu.co',
  firstName: 'Ana',
  lastName: 'Torres',
  fullName: 'Ana Torres',
  username: 'ana_torres',
  avatarUrl: '',
  authProvider: 'password',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const mockRoom: StudyRoom = {
  id: 'crew-a1b2c3d4',
  name: 'Proyecto Integrador I',
  description: 'Sesión de estudio accesible',
  hostUid: 'uid-ana',
  hostUsername: 'ana_torres',
  isPrivate: true,
  maxParticipants: 12,
  participants: ['uid-ana', 'uid-carlos'],
  subchannels: [
    { id: 'general', name: 'general', createdBy: 'uid-ana', createdAt: new Date().toISOString() },
    { id: 'apuntes', name: 'apuntes', createdBy: 'uid-ana', createdAt: new Date().toISOString() },
  ],
  whitelistEnabled: true,
  whitelist: ['carlos@correounivalle.edu.co'],
  scheduleMode: 'scheduled',
  scheduledStartAt: new Date().toISOString(),
  scheduledEndAt: new Date(Date.now() + 20 * 60_000).toISOString(),
  meetingStatus: 'active',
  endedAt: null,
  deletedAt: null,
  purgeAt: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const mockParticipants: LiveParticipant[] = [
  {
    socketId: 'sock-ana',
    uid: 'uid-ana',
    username: 'ana_torres',
    fullName: 'Ana Torres',
    avatarUrl: '',
    micEnabled: true,
    camEnabled: false,
    isSelf: true,
    isHost: true,
  },
  {
    socketId: 'sock-carlos',
    uid: 'uid-carlos',
    username: 'carlos_dev',
    fullName: 'Carlos Ramírez',
    avatarUrl: '',
    micEnabled: true,
    camEnabled: false,
    isSelf: false,
    isHost: false,
  },
];

const mockMedia: MediaSettingsState = {
  micEnabled: true,
  camEnabled: false,
  soundEnabled: true,
  micVolume: 85,
  outputVolume: 90,
  noiseSuppression: true,
  echoCancellation: true,
  hdVideo: true,
  selectedMicId: 'default',
  selectedCamId: 'default',
  selectedSpeakerId: 'default',
};

describe('WCAG 2.2 Level A & AA Automated Audit (axe-core) — T1, T2, T3', () => {
  it('T1 AuthPage (Login + Register + Error Validation states) has 0 WCAG 2.2 AA violations', async () => {
    const { container, getByRole } = render(
      <MemoryRouter>
        <AuthProvider>
          <Header />
          <main id="main-content">
            <HeroSection />
            <AuthCard />
          </main>
        </AuthProvider>
      </MemoryRouter>
    );

    await assertZeroWcagViolations(container);

    // Trigger empty login validation errors and verify accessible aria-invalid + alerts
    fireEvent.click(getByRole('button', { name: /Entrar a CREW/i }));
    await assertZeroWcagViolations(container);

    // Switch to Register ("Crea tu identidad") and trigger empty validation errors
    fireEvent.click(getByRole('tab', { name: /Crear cuenta/i }));
    await assertZeroWcagViolations(container);

    fireEvent.click(getByRole('button', { name: /Crear mi cuenta/i }));
    await assertZeroWcagViolations(container);
  });

  it('Sprint 0 404 Page has 0 WCAG 2.2 AA violations', async () => {
    const { container } = render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>
    );
    await assertZeroWcagViolations(container);
  });

  it('T1/T2/T3 Active Workspace (TopBar, Bubbles, Sidebar, VideoCallStage, Chat, BottomBar) has 0 WCAG 2.2 AA violations', async () => {
    const noop = () => {};
    const asyncNoop = async () => {};

    const { container } = render(
      <MemoryRouter>
        <div>
          <WorkspaceTopBar
            profile={mockProfile}
            pingStatus={null}
            realtimeConnected
            mediaSettings={mockMedia}
            onOpenSettings={noop}
            onSwitchAccount={noop}
            onLogout={noop}
            onToggleMobileSidebar={noop}
          />
          <VoiceChannelBubbles
            rooms={[mockRoom]}
            activeRoomId={mockRoom.id}
            currentUid={mockProfile.uid}
            onSelectRoom={noop}
            onOpenCreateModal={noop}
          />
          <div>
            <ChannelSidebar
              activeRoom={mockRoom}
              activeSubchannel="general"
              participants={mockParticipants}
              currentUid={mockProfile.uid}
              trashCount={1}
              mobileOpen={false}
              onCloseMobile={noop}
              onSelectSubchannel={noop}
              onCreateSubchannel={asyncNoop}
              onRequestDeleteSubchannel={noop}
              onJoinByCode={asyncNoop}
              onRequestDeleteRoom={noop}
              onOpenManageRoom={noop}
              onOpenCreateChannel={noop}
            />
            <main id="main-workspace">
              <VideoCallStage
                activeRoom={mockRoom}
                activeSubchannel="general"
                inCall
                isHost
                participants={mockParticipants}
                pinnedUid="uid-carlos"
                localPrefs={{}}
                localVideoStream={null}
                remoteStreams={{}}
                peerStates={{ 'sock-carlos': 'connected' }}
                micStatus="ready"
                micError={null}
                micLevel={24}
                isSpeaking
                loopbackTest={false}
                remainingLabel="19:45"
                isEndingSoon={false}
                onTogglePin={noop}
                onToggleLoopbackTest={noop}
                onRetryMic={noop}
                onLeaveMeeting={noop}
                onRejoinMeeting={noop}
                onRequestEndMeeting={noop}
                onReopenMeeting={noop}
                onOpenManageRoom={noop}
                onOpenCreateChannel={noop}
                copiedInvite={false}
                onCopyInvite={noop}
              />
              <ChatDrawer
                open
                activeSubchannel="general"
                activeTab="room"
                dmTarget={mockParticipants[1]}
                roomMessages={[
                  {
                    id: 'm1',
                    roomId: mockRoom.id,
                    subchannel: 'general',
                    senderUid: 'uid-carlos',
                    senderUsername: 'carlos_dev',
                    senderFullName: 'Carlos Ramírez',
                    content: 'Hola equipo, probando accesibilidad',
                    createdAt: new Date().toISOString(),
                  },
                ]}
                directMessages={[]}
                currentUid={mockProfile.uid}
                roomConnected
                onClose={noop}
                onChangeTab={noop}
                onSendRoomMessage={asyncNoop}
                onSendDirectMessage={asyncNoop}
              />
              <WorkspaceBottomBar
                participants={mockParticipants}
                currentUserIsHost
                pinnedUid="uid-carlos"
                localPrefs={{}}
                mediaSettings={mockMedia}
                chatOpen
                unreadChatCount={0}
                activeSubchannel="general"
                onToggleMic={noop}
                onToggleCam={noop}
                onToggleSound={noop}
                onChangeOutputVolume={noop}
                onChangeMicVolume={noop}
                onOpenSettings={noop}
                onToggleChat={noop}
                onStartDirectMessage={noop}
                onToggleMuteForMe={noop}
                onTogglePriority={noop}
                onTogglePin={noop}
                onHostActionNotice={noop}
              />
            </main>
          </div>
        </div>
      </MemoryRouter>
    );

    await assertZeroWcagViolations(container);
  });

  it('All Modals (ConfirmDialog, CreateChannel, RoomManage, DeviceSettings, MeetingEnding) have 0 WCAG 2.2 AA violations', async () => {
    const noop = () => {};
    const asyncNoop = async () => {};

    const modals = [
      <ConfirmDialog
        key="confirm"
        open
        title="¿Deseas cerrar sesión?"
        description="Se cerrará tu sesión actual."
        confirmLabel="Sí, cerrar sesión"
        onConfirm={noop}
        onCancel={noop}
      />,
      <CreateChannelModal
        key="create"
        open
        onClose={noop}
        onCreateChannel={asyncNoop}
        onJoinChannel={asyncNoop}
      />,
      <RoomManageModal
        key="manage"
        open
        initialTab="whitelist"
        activeRoom={mockRoom}
        trashRooms={[]}
        isHost
        onClose={noop}
        onUpdateRoom={asyncNoop}
        onRestoreRoom={asyncNoop}
        onRestoreSubchannel={asyncNoop}
      />,
      <DeviceSettingsModal
        key="settings"
        open
        initialTab="general"
        settings={mockMedia}
        onUpdateSettings={noop}
        onClose={noop}
      />,
      <MeetingEndingPrompt
        key="ending"
        visible
        remainingFormatted="04:55"
        isHost
        extending={false}
        onExtend30Min={noop}
        onLetFinish={noop}
        onEndNow={noop}
      />,
    ];

    for (const modal of modals) {
      const { container, unmount } = render(modal);
      await assertZeroWcagViolations(container);
      unmount();
    }
  });
});

describe('Keyboard-Only Operability & Screen-Reader Semantics (T1–T3)', () => {
  it('T1 AuthCard supports ArrowRight/ArrowLeft tab switch and moves focus to first invalid field on empty submit', async () => {
    const { getByRole } = render(
      <MemoryRouter>
        <AuthProvider>
          <AuthCard />
        </AuthProvider>
      </MemoryRouter>
    );

    const loginTab = getByRole('tab', { name: /Iniciar sesión/i });
    const registerTab = getByRole('tab', { name: /Crear cuenta/i });
    expect(loginTab.getAttribute('aria-selected')).toBe('true');

    // Empty login submit must focus #crew-email and mark aria-invalid="true"
    fireEvent.click(getByRole('button', { name: /Entrar a CREW/i }));
    const emailInput = document.getElementById('crew-email') as HTMLInputElement;
    expect(emailInput.getAttribute('aria-invalid')).toBe('true');
    await waitFor(() => {
      expect(document.activeElement).toBe(emailInput);
    });

    // ArrowRight switches from Login tab to Register tab ("Crea tu identidad") AND moves focus per ARIA APG
    fireEvent.keyDown(loginTab, { key: 'ArrowRight' });
    expect(registerTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(registerTab);

    // ArrowLeft switches back to Login tab AND moves focus back
    fireEvent.keyDown(registerTab, { key: 'ArrowLeft' });
    expect(loginTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(loginTab);
  });

  it('Header wellness carousel supports WCAG 2.2 SC 2.2.2 Pause/Play and ArrowRight navigation', () => {
    const { getByRole } = render(
      <MemoryRouter>
        <Header />
      </MemoryRouter>
    );

    const pauseBtn = getByRole('button', { name: /Pausar rotación de consejos de bienestar/i });
    expect(pauseBtn.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(pauseBtn);
    expect(pauseBtn.getAttribute('aria-pressed')).toBe('true');

    const firstTab = getByRole('tab', { name: /Mostrar consejo 1 de 3/i });
    const secondTab = getByRole('tab', { name: /Mostrar consejo 2 de 3/i });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(secondTab.getAttribute('aria-selected')).toBe('true');
  });

  it('ConfirmDialog traps focus, focuses safe Cancel button initially, and closes on Escape', async () => {
    const onCancel = vi.fn();
    const { getByRole } = render(
      <ConfirmDialog
        open
        title="¿Deseas cerrar sesión?"
        description="Se cerrará tu sesión actual."
        confirmLabel="Sí, cerrar sesión"
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />
    );

    const cancelBtn = getByRole('button', { name: /Cancelar/i });
    await waitFor(() => {
      expect(document.activeElement).toBe(cancelBtn);
    });

    // Verify Shift+Tab wraps inside modal instead of escaping to background
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).not.toBe(document.body);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('WorkspaceTopBar user menu supports ArrowDown/ArrowUp/Escape keyboard navigation and restores focus', async () => {
    const { getByRole, getAllByRole } = render(
      <MemoryRouter>
        <WorkspaceTopBar
          profile={mockProfile}
          pingStatus={null}
          realtimeConnected
          mediaSettings={mockMedia}
          onOpenSettings={vi.fn()}
          onSwitchAccount={vi.fn()}
          onLogout={vi.fn()}
          onToggleMobileSidebar={vi.fn()}
        />
      </MemoryRouter>
    );

    const trigger = getByRole('button', { name: /Ana Torres.*abrir menú de opciones/i });
    trigger.focus();
    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    const items = getAllByRole('menuitem');
    expect(items.length).toBeGreaterThanOrEqual(5);

    const menu = getByRole('menu');
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    await waitFor(() => {
      expect(items.includes(document.activeElement as HTMLElement)).toBe(true);
    });

    fireEvent.keyDown(menu, { key: 'Escape' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);
  });
});

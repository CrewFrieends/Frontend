import axe from 'axe-core';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DeactivatedRecoveryInfo, UserProfile } from '../types/auth';

const mockState: {
  firebaseUser: { uid: string; email: string; displayName: string } | null;
  profile: UserProfile | null;
  needsOnboarding: boolean;
  deactivatedInfo: DeactivatedRecoveryInfo | null;
} = {
  firebaseUser: { uid: 'uid-ana', email: 'ana@correounivalle.edu.co', displayName: 'Ana Torres' },
  profile: {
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
  },
  needsOnboarding: false,
  deactivatedInfo: null,
};

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    firebaseUser: mockState.firebaseUser,
    profile: mockState.profile,
    loading: false,
    needsOnboarding: mockState.needsOnboarding,
    deactivatedInfo: mockState.deactivatedInfo,
    firebaseReady: true,
    getIdToken: vi.fn(async () => 'token'),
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

import CompleteProfilePage from '../pages/CompleteProfilePage';
import ProfilePage from '../pages/ProfilePage';
import RestoreAccountPage from '../pages/RestoreAccountPage';

afterEach(() => {
  cleanup();
});

const WCAG_22_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function assertZeroWcagViolations(container: HTMLElement) {
  const results = await axe.run(container, {
    runOnly: { type: 'tag', values: WCAG_22_AA_TAGS },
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

describe('WCAG 2.2 Level A & AA Audit — Account Lifecycle Pages (US-02, US-04, US-05)', () => {
  it('ProfilePage (US-04/US-05) has 0 WCAG 2.2 AA violations', async () => {
    mockState.needsOnboarding = false;
    mockState.deactivatedInfo = null;
    const { container } = render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    );
    await assertZeroWcagViolations(container);
  });

  it('CompleteProfilePage (US-02 Google onboarding) has 0 WCAG 2.2 AA violations', async () => {
    mockState.needsOnboarding = true;
    mockState.deactivatedInfo = null;
    const { container } = render(
      <MemoryRouter>
        <CompleteProfilePage />
      </MemoryRouter>
    );
    await assertZeroWcagViolations(container);
  });

  it('RestoreAccountPage (US-05 30-day soft-delete recovery) has 0 WCAG 2.2 AA violations', async () => {
    mockState.needsOnboarding = false;
    mockState.deactivatedInfo = {
      email: 'ana@correounivalle.edu.co',
      username: 'ana_torres',
      deletedAt: new Date().toISOString(),
      purgeAt: new Date(Date.now() + 29 * 86400_000).toISOString(),
      daysRemaining: 29,
    };
    const { container } = render(
      <MemoryRouter>
        <RestoreAccountPage />
      </MemoryRouter>
    );
    await assertZeroWcagViolations(container);
  });
});

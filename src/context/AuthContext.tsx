import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  firebaseAuth,
  googleAuthProvider,
  isFirebaseClientConfigured,
} from '../config/firebase';
import {
  ApiClientError,
  checkUsernameAvailability,
  completeGoogleOnboarding,
  deleteMyAccount,
  fetchMyProfile,
  logoutBackendSession,
  registerUserProfile,
  restoreMyAccount,
  updateMyProfile,
} from '../services/api';
import type {
  DeactivatedRecoveryInfo,
  GoogleOnboardingPayload,
  RegisterFormPayload,
  UpdateProfilePayload,
  UserProfile,
} from '../types/auth';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  loading: boolean;
  needsOnboarding: boolean;
  deactivatedInfo: DeactivatedRecoveryInfo | null;
  firebaseReady: boolean;
  getIdToken: () => Promise<string>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerManual: (payload: RegisterFormPayload) => Promise<void>;
  loginWithGoogle: () => Promise<{ needsOnboarding: boolean }>;
  finishGoogleOnboarding: (payload: GoogleOnboardingPayload) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  updateProfile: (payload: UpdateProfilePayload) => Promise<UserProfile>;
  deleteAccount: () => Promise<void>;
  restoreAccount: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapFirebaseError(err: unknown): string {
  if (err instanceof ApiClientError) return err.message;
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Correo electrónico o contraseña incorrectos.';
    case 'auth/email-already-in-use':
      return 'Ya existe una cuenta registrada con este correo electrónico.';
    case 'auth/weak-password':
      return 'La contraseña debe tener al menos 6 caracteres.';
    case 'auth/invalid-email':
      return 'El formato del correo electrónico no es válido.';
    case 'auth/too-many-requests':
      return 'Demasiados intentos fallidos. Espera unos minutos e intenta de nuevo.';
    case 'auth/popup-closed-by-user':
      return 'Cerraste la ventana de Google antes de completar el acceso.';
    case 'auth/configuration-not-found':
      return 'Firebase Authentication aún no está activado en tu proyecto. Ve a Firebase Console → Authentication → Comenzar y habilita Correo y Google.';
    case 'auth/operation-not-allowed':
      return 'Este método de acceso no está habilitado. Actívalo en Firebase Console → Authentication → Método de acceso.';
    case 'auth/unauthorized-domain':
      return 'Este dominio no está autorizado en Firebase Authentication (agrégalo en Authentication → Configuración → Dominios autorizados).';
    case 'auth/network-request-failed':
      return 'Error de conexión con Firebase Authentication. Revisa tu red.';
    default:
      return err instanceof Error ? err.message : 'Ocurrió un error inesperado de autenticación.';
  }
}

function assertFirebaseAuth() {
  if (!firebaseAuth || !isFirebaseClientConfigured) {
    throw new Error(
      'Falta configurar las credenciales de Firebase Authentication en frontend/.env (VITE_FIREBASE_API_KEY, AUTH_DOMAIN y PROJECT_ID).'
    );
  }
  return firebaseAuth;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [deactivatedInfo, setDeactivatedInfo] = useState<DeactivatedRecoveryInfo | null>(null);
  const [loading, setLoading] = useState(isFirebaseClientConfigured);

  const syncProfileForUser = useCallback(async (fbUser: FirebaseUser | null) => {
    if (!fbUser) {
      setProfile(null);
      setNeedsOnboarding(false);
      setDeactivatedInfo(null);
      return null;
    }

    try {
      const idToken = await fbUser.getIdToken();
      const loaded = await fetchMyProfile(idToken);
      setProfile(loaded);
      setNeedsOnboarding(false);
      setDeactivatedInfo(null);
      return loaded;
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'ACCOUNT_DEACTIVATED') {
        setProfile(null);
        setNeedsOnboarding(false);
        setDeactivatedInfo(
          err.recovery || {
            deletedAt: new Date().toISOString(),
            purgeAt: new Date(Date.now() + 30 * 86400_000).toISOString(),
            daysRemaining: 30,
            email: fbUser.email || '',
            username: '',
          }
        );
        return null;
      }
      if (err instanceof ApiClientError && err.code === 'PROFILE_INCOMPLETE') {
        setProfile(null);
        setNeedsOnboarding(true);
        setDeactivatedInfo(null);
        return null;
      }
      if (err instanceof ApiClientError && err.status === 401 && firebaseAuth) {
        await signOut(firebaseAuth);
      }
      setProfile(null);
      setNeedsOnboarding(false);
      setDeactivatedInfo(null);
      return null;
    }
  }, []);

  useEffect(() => {
    if (!firebaseAuth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(firebaseAuth, async (user) => {
      setFirebaseUser(user);
      await syncProfileForUser(user);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [syncProfileForUser]);

  const getIdToken = useCallback(async () => {
    const auth = assertFirebaseAuth();
    if (!auth.currentUser) {
      throw new Error('No hay una sesión activa.');
    }
    return auth.currentUser.getIdToken();
  }, []);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      const auth = assertFirebaseAuth();
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        setFirebaseUser(cred.user);
        await syncProfileForUser(cred.user);
      } catch (err) {
        throw new Error(mapFirebaseError(err));
      }
    },
    [syncProfileForUser]
  );

  // US-01: Pre-check unique username -> Firebase Auth signup -> Atomic Firestore persistence via backend-api
  const registerManual = useCallback(async (payload: RegisterFormPayload) => {
    const auth = assertFirebaseAuth();
    const normalizedUsername = payload.username.trim().toLowerCase();

    // 1) Pre-validate username availability before creating Firebase Auth account
    const check = await checkUsernameAvailability(normalizedUsername);
    if (!check.available) {
      throw new ApiClientError(
        409,
        'Ese nombre de usuario ya está en uso. Elige otro.',
        'USERNAME_TAKEN',
        { username: ['Ese nombre de usuario ya está en uso. Elige otro.'] }
      );
    }

    let createdUser: FirebaseUser | null = null;
    try {
      // 2) Create identity in Firebase Auth
      const cred = await createUserWithEmailAndPassword(
        auth,
        payload.email.trim().toLowerCase(),
        payload.password
      );
      createdUser = cred.user;
      const idToken = await createdUser.getIdToken();

      // 3) Persist complete profile + atomic username lock in Firestore strictly through backend-api
      const createdProfile = await registerUserProfile(idToken, {
        firstName: payload.firstName.trim(),
        lastName: payload.lastName.trim(),
        username: normalizedUsername,
        avatarUrl: payload.avatarUrl,
      });

      setFirebaseUser(createdUser);
      setProfile(createdProfile);
      setNeedsOnboarding(false);
    } catch (err) {
      // Rollback orphaned Firebase Auth user if backend-api rejects profile persistence
      if (createdUser) {
        try {
          await deleteUser(createdUser);
        } catch {
          await signOut(auth);
        }
      }
      if (err instanceof ApiClientError) throw err;
      throw new Error(mapFirebaseError(err));
    }
  }, []);

  // US-02: Google Sign-In -> detects missing Firestore profile and routes to mandatory username onboarding
  const loginWithGoogle = useCallback(async () => {
    const auth = assertFirebaseAuth();
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      setFirebaseUser(cred.user);
      const idToken = await cred.user.getIdToken(true);
      try {
        const existingProfile = await fetchMyProfile(idToken);
        setProfile(existingProfile);
        setNeedsOnboarding(false);
        setDeactivatedInfo(null);
        return { needsOnboarding: false };
      } catch (err) {
        if (err instanceof ApiClientError && err.code === 'ACCOUNT_DEACTIVATED') {
          setProfile(null);
          setNeedsOnboarding(false);
          setDeactivatedInfo(
            err.recovery || {
              deletedAt: new Date().toISOString(),
              purgeAt: new Date(Date.now() + 30 * 86400_000).toISOString(),
              daysRemaining: 30,
              email: cred.user.email || '',
              username: '',
            }
          );
          return { needsOnboarding: false };
        }
        if (err instanceof ApiClientError && err.code === 'PROFILE_INCOMPLETE') {
          setProfile(null);
          setNeedsOnboarding(true);
          setDeactivatedInfo(null);
          return { needsOnboarding: true };
        }
        throw err;
      }
    } catch (err) {
      throw new Error(mapFirebaseError(err));
    }
  }, []);

  const finishGoogleOnboarding = useCallback(async (payload: GoogleOnboardingPayload) => {
    const idToken = await getIdToken();
    const createdProfile = await completeGoogleOnboarding(idToken, payload);
    setProfile(createdProfile);
    setNeedsOnboarding(false);
  }, [getIdToken]);

  const sendPasswordReset = useCallback(async (email: string) => {
    const auth = assertFirebaseAuth();
    try {
      await sendPasswordResetEmail(auth, email.trim().toLowerCase());
    } catch (err) {
      throw new Error(mapFirebaseError(err));
    }
  }, []);

  const updateProfile = useCallback(
    async (payload: UpdateProfilePayload) => {
      const idToken = await getIdToken();
      const updated = await updateMyProfile(idToken, payload);
      if (payload.email && firebaseAuth?.currentUser) {
        try {
          await firebaseAuth.currentUser.reload();
          await firebaseAuth.currentUser.getIdToken(true);
        } catch {
          // Keep updated profile state even if token reload is deferred
        }
      }
      setProfile(updated);
      return updated;
    },
    [getIdToken]
  );

  const deleteAccount = useCallback(async () => {
    const auth = assertFirebaseAuth();
    const idToken = await getIdToken();
    await deleteMyAccount(idToken);
    await signOut(auth);
    setFirebaseUser(null);
    setProfile(null);
    setNeedsOnboarding(false);
    setDeactivatedInfo(null);
  }, [getIdToken]);

  const restoreAccount = useCallback(async () => {
    const idToken = await getIdToken();
    const restored = await restoreMyAccount(idToken);
    setProfile(restored);
    setDeactivatedInfo(null);
    setNeedsOnboarding(false);
  }, [getIdToken]);

  const logout = useCallback(async () => {
    if (!firebaseAuth) return;
    try {
      if (firebaseAuth.currentUser) {
        const idToken = await firebaseAuth.currentUser.getIdToken();
        await logoutBackendSession(idToken);
      }
    } catch {
      // Always proceed to clear local Firebase Auth session even if backend is unreachable
    } finally {
      await signOut(firebaseAuth);
      setFirebaseUser(null);
      setProfile(null);
      setNeedsOnboarding(false);
      setDeactivatedInfo(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      firebaseUser,
      profile,
      loading,
      needsOnboarding,
      deactivatedInfo,
      firebaseReady: isFirebaseClientConfigured,
      getIdToken,
      loginWithEmail,
      registerManual,
      loginWithGoogle,
      finishGoogleOnboarding,
      sendPasswordReset,
      updateProfile,
      deleteAccount,
      restoreAccount,
      logout,
    }),
    [
      firebaseUser,
      profile,
      loading,
      needsOnboarding,
      deactivatedInfo,
      getIdToken,
      loginWithEmail,
      registerManual,
      loginWithGoogle,
      finishGoogleOnboarding,
      sendPasswordReset,
      updateProfile,
      deleteAccount,
      restoreAccount,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de AuthProvider.');
  }
  return ctx;
}

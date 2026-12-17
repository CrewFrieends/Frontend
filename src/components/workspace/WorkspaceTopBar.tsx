import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  LogOut,
  Menu,
  Mic,
  RefreshCw,
  Settings,
  User as UserIcon,
  Volume2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import CrewLogo from '../CrewLogo';
import type {
  MediaSettingsState,
  SettingsTab,
  SystemPingResult,
  UserProfile,
} from '../../types/auth';

interface WorkspaceTopBarProps {
  profile: UserProfile | null;
  pingStatus: SystemPingResult | null;
  realtimeConnected: boolean;
  mediaSettings: MediaSettingsState;
  onOpenSettings: (tab: SettingsTab) => void;
  onSwitchAccount: () => void;
  onLogout: () => void;
  onToggleMobileSidebar: () => void;
}

export default function WorkspaceTopBar({
  profile,
  pingStatus,
  realtimeConnected,
  mediaSettings,
  onOpenSettings,
  onSwitchAccount,
  onLogout,
  onToggleMobileSidebar,
}: WorkspaceTopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const menuPanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const firstItem = menuPanelRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]');
    window.setTimeout(() => firstItem?.focus(), 0);

    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenuOpen(false);
        menuTriggerRef.current?.focus();
        return;
      }

      if (!menuPanelRef.current) return;
      const items = Array.from(
        menuPanelRef.current.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')
      );
      if (items.length === 0) return;

      const idx = items.indexOf(document.activeElement as HTMLButtonElement);
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        items[(idx + 1 + items.length) % items.length]?.focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        items[(idx - 1 + items.length) % items.length]?.focus();
      } else if (event.key === 'Home') {
        event.preventDefault();
        items[0]?.focus();
      } else if (event.key === 'End') {
        event.preventDefault();
        items[items.length - 1]?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const openModule = (tab: SettingsTab) => {
    setMenuOpen(false);
    onOpenSettings(tab);
  };

  return (
    <header className="relative z-40 w-full h-[60px] border-b border-white/[0.08] bg-[#060e1f]/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
      {/* Left: mobile sidebar toggle + CREW brand + subtle connection status */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggleMobileSidebar}
          aria-label="Mostrar u ocultar menú de canales"
          className="lg:hidden p-2 rounded-md text-slate-300 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
        </button>

        <Link
          to="/dashboard"
          aria-label="CREW — Inicio del espacio"
          className="flex items-center gap-2.5 group rounded-md shrink-0"
        >
          <CrewLogo className="w-[36px] h-[36px] transition-transform duration-200 group-hover:scale-105" />
          <span className="text-[15px] font-extrabold tracking-[0.11em] text-white">CREW</span>
        </Link>

        <div className="hidden md:flex items-center gap-2 ml-2">
          {pingStatus && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.045] border border-white/[0.09] px-2.5 py-1 text-[10.5px] text-slate-300">
              <span
                className="w-1.5 h-1.5 rounded-full bg-[#4ade80] shadow-[0_0_6px_rgba(74,222,128,0.8)]"
                aria-hidden="true"
              />
              <span>Firestore</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.045] border border-white/[0.09] px-2.5 py-1 text-[10.5px] text-slate-300">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                realtimeConnected
                  ? 'bg-[#5a9bff] shadow-[0_0_6px_rgba(90,155,255,0.85)]'
                  : 'bg-amber-400'
              }`}
              aria-hidden="true"
            />
            <span>{realtimeConnected ? 'Tiempo real activo' : 'En espera de sala'}</span>
          </span>
        </div>
      </div>

      {/* Right corner: ONLY profile pill (split: avatar logo -> /profile | name -> modular dropdown menu) */}
      <div ref={menuContainerRef} className="relative flex items-center">
        <div className="flex items-center rounded-full bg-[#1a1f2e]/95 border border-white/[0.12] p-1 pr-2.5 shadow-[0_4px_16px_rgba(0,0,0,0.35)]">
          {/* ONLY clicking the circular avatar logo enters /profile */}
          <Link
            to="/profile"
            title="Ir a mi perfil"
            aria-label={`Ir al perfil de ${profile?.fullName || profile?.username || 'usuario'}`}
            className="relative group rounded-full p-0.5 focus-visible:outline-2 focus-visible:outline-[#5a9bff] transition"
          >
            {profile?.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={`Avatar de ${profile.username}`}
                className="w-[34px] h-[34px] rounded-full object-cover ring-2 ring-[#5865f2]/70 group-hover:ring-[#5a9bff] transition"
              />
            ) : (
              <div className="w-[34px] h-[34px] rounded-full bg-[#5865f2] flex items-center justify-center ring-2 ring-[#5865f2]/70 group-hover:ring-[#5a9bff] transition">
                <UserIcon className="w-4 h-4 text-white" aria-hidden="true" />
              </div>
            )}
            <span
              aria-hidden="true"
              className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#4ade80] border-2 border-[#1a1f2e]"
            />
          </Link>

          {/* Clicking ONLY the name deploys the modular application menu */}
          <button
            ref={menuTriggerRef}
            type="button"
            id="workspace-user-menu-btn"
            aria-label={`${profile?.fullName || 'Usuario CREW'} (@${profile?.username || ''}) — abrir menú de opciones`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-controls="workspace-user-menu"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="ml-2 pl-1.5 pr-1 py-1 rounded-r-full flex items-center gap-2 text-left hover:bg-white/[0.06] transition cursor-pointer"
          >
            <div className="leading-tight max-w-[140px] sm:max-w-[180px]">
              <p className="text-[12.5px] font-semibold text-white truncate">
                {profile?.fullName || 'Usuario CREW'}
              </p>
              <p className="text-[10.5px] text-[#8f9ef0] truncate">@{profile?.username}</p>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-slate-300 transition-transform duration-150 ${
                menuOpen ? 'rotate-180 text-white' : ''
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Modular Dropdown Menu */}
        {menuOpen && (
          <div
            ref={menuPanelRef}
            id="workspace-user-menu"
            role="menu"
            aria-labelledby="workspace-user-menu-btn"
            className="absolute right-0 top-[calc(100%+10px)] w-[300px] rounded-[12px] bg-[#252830] border border-white/[0.11] shadow-[0_24px_60px_rgba(0,0,0,0.68)] p-2.5 space-y-2.5 animate-form-fade z-50"
          >
            {/* User hint */}
            <div className="px-2.5 py-1.5 flex items-center justify-between border-b border-white/[0.07]">
              <div className="min-w-0">
                <p className="text-[12px] font-bold text-white truncate">{profile?.fullName}</p>
                <p className="text-[10.5px] text-[#9ea3b0] truncate">{profile?.email}</p>
              </div>
              <span className="text-[10px] font-semibold text-[#8f9ef0] bg-[#5865f2]/15 border border-[#5865f2]/30 rounded px-1.5 py-0.5 shrink-0">
                Menú CREW
              </span>
            </div>

            {/* MÓDULO 1: Dispositivos de Audio y Video (Micrófono, Cámara, Sonido) */}
            <div className="rounded-[9px] bg-[#1b1e25] border border-white/[0.06] p-1.5">
              <p className="px-2 pt-1 pb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#8f9ef0]">
                Módulo de Audio y Video
              </p>
              <div className="space-y-0.5">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => openModule('mic')}
                  className="w-full px-2.5 py-2 rounded-[6px] hover:bg-white/[0.07] flex items-center justify-between text-[12.5px] text-slate-100 transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Mic className="w-4 h-4 text-[#5a9bff]" aria-hidden="true" />
                    <span>Micrófono</span>
                  </span>
                  <span
                    className={`text-[10.5px] font-semibold px-1.5 py-0.5 rounded ${
                      mediaSettings.micEnabled
                        ? 'bg-[#22c55e]/15 text-[#86efac]'
                        : 'bg-[#ef4444]/15 text-[#ff9aa2]'
                    }`}
                  >
                    {mediaSettings.micEnabled ? 'Activo' : 'Silenciado'}
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => openModule('camera')}
                  className="w-full px-2.5 py-2 rounded-[6px] hover:bg-white/[0.07] flex items-center justify-between text-[12.5px] text-slate-100 transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Camera className="w-4 h-4 text-[#5a9bff]" aria-hidden="true" />
                    <span>Cámara</span>
                  </span>
                  <span
                    className={`text-[10.5px] font-semibold px-1.5 py-0.5 rounded ${
                      mediaSettings.camEnabled
                        ? 'bg-[#22c55e]/15 text-[#86efac]'
                        : 'bg-white/[0.08] text-slate-300'
                    }`}
                  >
                    {mediaSettings.camEnabled ? 'Encendida' : 'Apagada'}
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => openModule('sound')}
                  className="w-full px-2.5 py-2 rounded-[6px] hover:bg-white/[0.07] flex items-center justify-between text-[12.5px] text-slate-100 transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Volume2 className="w-4 h-4 text-[#5a9bff]" aria-hidden="true" />
                    <span>Sonido</span>
                  </span>
                  <span className="text-[10.5px] font-semibold text-slate-300 bg-white/[0.07] px-1.5 py-0.5 rounded">
                    {mediaSettings.soundEnabled ? `${mediaSettings.outputVolume}%` : 'Mute'}
                  </span>
                </button>
              </div>
            </div>

            {/* MÓDULO 2: Aplicación */}
            <div className="rounded-[9px] bg-[#1b1e25] border border-white/[0.06] p-1.5">
              <p className="px-2 pt-1 pb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#8f9ef0]">
                Módulo de Aplicación
              </p>
              <button
                type="button"
                role="menuitem"
                onClick={() => openModule('general')}
                className="w-full px-2.5 py-2 rounded-[6px] hover:bg-white/[0.07] flex items-center gap-2.5 text-[12.5px] text-slate-100 transition cursor-pointer"
              >
                <Settings className="w-4 h-4 text-[#5a9bff]" aria-hidden="true" />
                <span>Configuración general</span>
              </button>
            </div>

            {/* MÓDULO 3: Cuenta y Sesión (Cambiar de cuenta arriba + Cerrar sesión al final en ROJO) */}
            <div className="rounded-[9px] bg-[#1b1e25] border border-white/[0.06] p-1.5 space-y-1">
              <p className="px-2 pt-1 pb-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#8f9ef0]">
                Módulo de Cuenta
              </p>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onSwitchAccount();
                }}
                className="w-full px-2.5 py-2 rounded-[6px] hover:bg-white/[0.07] flex items-center gap-2.5 text-[12.5px] text-slate-100 transition cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 text-[#38bdf8]" aria-hidden="true" />
                <span>Cambiar de cuenta</span>
              </button>

              <div className="pt-1 mt-1 border-t border-white/[0.08]">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onLogout();
                  }}
                  className="w-full px-2.5 py-2 rounded-[6px] text-[#ff6b72] hover:bg-[#ef4444]/15 hover:text-[#ff858b] flex items-center gap-2.5 text-[12.5px] font-semibold transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>Cerrar sesión</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

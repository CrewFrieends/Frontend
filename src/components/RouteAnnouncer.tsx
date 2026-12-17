import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Iniciar sesión o crear cuenta — CREW',
  '/login': 'Iniciar sesión o crear cuenta — CREW',
  '/complete-profile': 'Completar perfil obligatorio — CREW',
  '/restore-account': 'Restaurar cuenta desactivada — CREW',
  '/dashboard': 'Salón de estudio colaborativo — CREW',
  '/profile': 'Mi perfil y cuenta — CREW',
};

/**
 * WCAG 2.4.2 (Page Titled) & 4.1.3 (Status Messages):
 * Announces SPA route transitions to NVDA / VoiceOver / JAWS without moving visual layout.
 */
export default function RouteAnnouncer() {
  const location = useLocation();
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    const title = location.pathname.startsWith('/salas/')
      ? 'Sala de estudio en vivo — CREW'
      : ROUTE_TITLES[location.pathname] || 'Página no encontrada (404) — CREW';
    document.title = title;
    setAnnouncement(`Página cargada: ${title}`);
  }, [location.pathname]);

  return (
    <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
      {announcement}
    </div>
  );
}

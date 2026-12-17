import { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import CrewLogo from './CrewLogo';

const WELLNESS_TIPS = [
  {
    line1: 'Permanecer demasiado tiempo sentado puede ser perjudicial para tu salud.',
    line2: 'Haz una pausa y estírate.',
  },
  {
    line1: 'Una buena iluminación frontal mejora notablemente la calidad de tus',
    line2: 'videollamadas.',
  },
  {
    line1: 'Descansa tu vista cada 20 minutos mirando a lo lejos por 20 segundos.',
    line2: 'Cuida tus ojos frente a la pantalla.',
  },
];

export default function Header() {
  const [activeTip, setActiveTip] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hoverOrFocus, setHoverOrFocus] = useState(false);
  const [manualSelection, setManualSelection] = useState(false);

  useEffect(() => {
    if (paused || hoverOrFocus) return;
    const interval = setInterval(() => {
      setManualSelection(false);
      setActiveTip((prev) => (prev + 1) % WELLNESS_TIPS.length);
    }, 7000);
    return () => clearInterval(interval);
  }, [activeTip, paused, hoverOrFocus]);

  const selectTipManually = (idx: number) => {
    setManualSelection(true);
    setActiveTip(idx);
  };

  const currentTip = WELLNESS_TIPS[activeTip];

  return (
    <header className="relative z-20 w-full border-b border-white/[0.07] px-6 sm:px-8 lg:px-10 h-[66px] flex items-center justify-between">
      {/* Brand */}
      <Link
        to="/"
        aria-label="CREW — Ir al inicio"
        className="flex items-center gap-2.5 group rounded-md"
      >
        <CrewLogo className="w-[38px] h-[38px] transition-transform duration-200 group-hover:scale-105" />
        <span className="text-[15.5px] font-extrabold tracking-[0.11em] text-white">CREW</span>
      </Link>

      {/* Wellness tip carousel (WCAG 2.2 SC 2.2.2 Pause/Stop/Hide + non-intrusive SR live behavior) */}
      <div
        role="region"
        aria-label="Consejos de bienestar"
        onMouseEnter={() => setHoverOrFocus(true)}
        onMouseLeave={() => setHoverOrFocus(false)}
        onFocus={() => setHoverOrFocus(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setHoverOrFocus(false);
          }
        }}
        className="hidden md:flex items-center gap-3"
      >
        <span
          className="w-[7px] h-[7px] rounded-full bg-[#4ade80] shadow-[0_0_10px_rgba(74,222,128,0.85)] shrink-0"
          aria-hidden="true"
        />

        <div
          key={activeTip}
          aria-live={manualSelection ? 'polite' : 'off'}
          aria-atomic="true"
          className="text-right text-[11.5px] leading-[1.42] text-slate-200/90 animate-tip-fade max-w-[440px]"
        >
          <p>{currentTip.line1}</p>
          <p className="text-slate-300/85">{currentTip.line2}</p>
        </div>

        <button
          type="button"
          onClick={() => setPaused((prev) => !prev)}
          aria-pressed={paused}
          aria-label={
            paused ? 'Reanudar rotación de consejos de bienestar' : 'Pausar rotación de consejos de bienestar'
          }
          title={paused ? 'Reanudar consejos' : 'Pausar consejos'}
          className="min-w-[24px] min-h-[24px] flex items-center justify-center rounded-sm text-slate-300 hover:text-white hover:bg-white/[0.08] cursor-pointer"
        >
          {paused ? (
            <Play className="w-3 h-3" aria-hidden="true" />
          ) : (
            <Pause className="w-3 h-3" aria-hidden="true" />
          )}
        </button>

        <div
          className="flex items-center gap-0.5"
          role="tablist"
          aria-label="Selector de consejos de bienestar"
        >
          {WELLNESS_TIPS.map((_, idx) => {
            const isActive = idx === activeTip;
            return (
              <button
                key={idx}
                id={`wellness-tip-tab-${idx}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Mostrar consejo ${idx + 1} de ${WELLNESS_TIPS.length}`}
                onClick={() => selectTipManually(idx)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    const nextIdx = (activeTip + 1) % WELLNESS_TIPS.length;
                    selectTipManually(nextIdx);
                    document.getElementById(`wellness-tip-tab-${nextIdx}`)?.focus();
                  } else if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    const prevIdx = (activeTip - 1 + WELLNESS_TIPS.length) % WELLNESS_TIPS.length;
                    selectTipManually(prevIdx);
                    document.getElementById(`wellness-tip-tab-${prevIdx}`)?.focus();
                  }
                }}
                className="group min-w-[24px] min-h-[24px] flex items-center justify-center cursor-pointer rounded-sm"
              >
                <span
                  className={`block h-[3px] rounded-full transition-all duration-300 ${
                    isActive
                      ? 'w-[18px] bg-white'
                      : 'w-[5px] bg-white/40 group-hover:bg-white/80'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}

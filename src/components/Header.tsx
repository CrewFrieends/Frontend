import { useEffect, useState } from 'react';
import { Video } from 'lucide-react';
import { Link } from 'react-router-dom';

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

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveTip((prev) => (prev + 1) % WELLNESS_TIPS.length);
    }, 7000);
    return () => clearInterval(interval);
  }, [activeTip]);

  const currentTip = WELLNESS_TIPS[activeTip];

  return (
    <header className="relative z-20 w-full border-b border-white/[0.07] px-6 sm:px-8 lg:px-10 h-[66px] flex items-center justify-between">
      {/* Brand */}
      <Link
        to="/"
        aria-label="CREW — Ir al inicio"
        className="flex items-center gap-3 group rounded-md"
      >
        <div className="w-[34px] h-[34px] rounded-[9px] bg-[#2f6df6] flex items-center justify-center shadow-[0_0_20px_rgba(47,109,246,0.45)] group-hover:bg-[#3b78ff] transition-colors">
          <Video className="w-[17px] h-[17px] text-white" strokeWidth={2.1} aria-hidden="true" />
        </div>
        <span className="text-[15.5px] font-extrabold tracking-[0.11em] text-white">CREW</span>
      </Link>

      {/* Wellness tip carousel */}
      <div className="hidden md:flex items-center gap-3.5" aria-label="Consejos de bienestar">
        <span
          className="w-[7px] h-[7px] rounded-full bg-[#4ade80] shadow-[0_0_10px_rgba(74,222,128,0.85)] shrink-0"
          aria-hidden="true"
        />

        <div
          key={activeTip}
          aria-live="polite"
          className="text-right text-[11.5px] leading-[1.42] text-slate-200/90 animate-tip-fade max-w-[440px]"
        >
          <p>{currentTip.line1}</p>
          <p className="text-slate-300/85">{currentTip.line2}</p>
        </div>

        <div
          className="flex items-center gap-0.5 ml-1"
          role="tablist"
          aria-label="Selector de consejos de bienestar"
        >
          {WELLNESS_TIPS.map((_, idx) => {
            const isActive = idx === activeTip;
            return (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Mostrar consejo ${idx + 1} de ${WELLNESS_TIPS.length}`}
                onClick={() => setActiveTip(idx)}
                className="group py-2.5 px-[2.5px] flex items-center justify-center cursor-pointer rounded-sm"
              >
                <span
                  className={`block h-[3px] rounded-full transition-all duration-300 ${
                    isActive
                      ? 'w-[18px] bg-white'
                      : 'w-[4px] bg-white/35 group-hover:bg-white/75'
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

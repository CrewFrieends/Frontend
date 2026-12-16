import { Calendar, ShieldCheck, Video } from 'lucide-react';

const FEATURES = [
  {
    icon: Video,
    title: 'HD',
    subtitle: 'Video fluido',
  },
  {
    icon: Calendar,
    title: 'Simple',
    subtitle: 'Agenda integrada',
  },
  {
    icon: ShieldCheck,
    title: 'Seguro',
    subtitle: 'Cifrado total',
  },
];

export default function HeroSection() {
  return (
    <section
      aria-labelledby="crew-hero-title"
      className="w-full max-w-[384px] lg:ml-auto flex flex-col items-start"
    >
      {/* Pill badge */}
      <div className="inline-flex items-center gap-2 rounded-full bg-white/[0.045] border border-white/[0.11] px-3.5 py-1.5 backdrop-blur-sm">
        <span className="w-[6px] h-[6px] rounded-full bg-[#4c8bf5]" aria-hidden="true" />
        <span className="text-[11.5px] font-medium text-slate-200 tracking-[0.01em]">
          Conecta desde cualquier lugar
        </span>
      </div>

      {/* Headline */}
      <h1
        id="crew-hero-title"
        className="mt-5 text-[34px] sm:text-[38px] xl:text-[41px] font-bold leading-[1.12] tracking-[-0.025em]"
      >
        <span className="block text-white sm:whitespace-nowrap">La felicidad se vive</span>
        <span className="block text-[#5a9bff]">con quienes</span>
        <span className="block text-[#5a9bff]">hablamos.</span>
      </h1>

      {/* Subtitle */}
      <p className="mt-5 text-[13.5px] leading-[1.68] text-slate-200/85">
        Videollamadas claras, seguras y sin complicaciones.
        <br />
        Todo lo que tu equipo necesita, en un mismo lugar.
      </p>

      {/* Feature cards */}
      <ul className="mt-7 grid grid-cols-3 gap-3 w-full list-none p-0 m-0">
        {FEATURES.map(({ icon: Icon, title, subtitle }) => (
          <li
            key={title}
            className="rounded-[12px] bg-[#0c172c]/78 backdrop-blur-md border border-white/[0.11] px-3 py-3.5 flex flex-col justify-between h-[106px] transition-all duration-200 hover:border-white/[0.2] hover:bg-[#11203d]/85"
          >
            <Icon className="w-[17px] h-[17px] text-[#5a9bff]" strokeWidth={1.85} aria-hidden="true" />
            <div>
              <h2 className="text-[13px] font-bold text-white leading-tight">{title}</h2>
              <p className="text-[10px] text-slate-300/80 mt-1 leading-tight whitespace-nowrap">
                {subtitle}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

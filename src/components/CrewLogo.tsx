import { useId } from 'react';

interface CrewLogoProps {
  className?: string;
}

/**
 * CREW brand mark: 3D-gradient speech bubble with three collaborative crew silhouettes.
 * Uses React useId() so multiple instances never share SVG gradient/filter IDs.
 */
export default function CrewLogo({ className = 'w-[36px] h-[36px]' }: CrewLogoProps) {
  const uid = useId().replace(/:/g, '');
  const baseGradId = `crew-base-${uid}`;
  const cyanGlowId = `crew-cyan-${uid}`;
  const blueGlowId = `crew-blue-${uid}`;
  const glossGradId = `crew-gloss-${uid}`;
  const sideGradId = `crew-side-${uid}`;
  const frontGradId = `crew-front-${uid}`;
  const clipId = `crew-clip-${uid}`;
  const shadowId = `crew-shadow-${uid}`;

  const bubblePath =
    'M 42 13 H 86 C 103 13 115 25 115 42 V 68 C 115 85 103 97 86 97 H 53 C 51 97 49 98 47.5 99.4 L 36.2 110.5 C 32.8 113.8 27.5 111.5 27.8 106.8 L 28.5 96.4 C 18.8 92.6 13 83.2 13 70 V 42 C 13 25 25 13 42 13 Z';

  return (
    <svg
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      className={`shrink-0 drop-shadow-[0_4px_14px_rgba(79,110,247,0.5)] ${className}`}
    >
      <defs>
        <linearGradient id={baseGradId} x1="12" y1="22" x2="114" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7b4dff" />
          <stop offset="48%" stopColor="#4668f6" />
          <stop offset="100%" stopColor="#5d53f4" />
        </linearGradient>

        <radialGradient id={cyanGlowId} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(104 26) rotate(135) scale(76 72)">
          <stop offset="0%" stopColor="#2ad8ff" stopOpacity="0.98" />
          <stop offset="52%" stopColor="#229bff" stopOpacity="0.58" />
          <stop offset="100%" stopColor="#229bff" stopOpacity="0" />
        </radialGradient>

        <radialGradient id={blueGlowId} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(32 106) rotate(-42) scale(64 56)">
          <stop offset="0%" stopColor="#1b6cff" stopOpacity="0.95" />
          <stop offset="58%" stopColor="#2c59f5" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#2c59f5" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={glossGradId} x1="64" y1="13" x2="64" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>

        <linearGradient id={sideGradId} x1="64" y1="36" x2="64" y2="82" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f5f9ff" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#bfd6ff" stopOpacity="0.72" />
        </linearGradient>

        <linearGradient id={frontGradId} x1="64" y1="28" x2="64" y2="88" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#e4eeff" />
        </linearGradient>

        <clipPath id={clipId}>
          <path d={bubblePath} />
        </clipPath>

        <filter id={shadowId} x="-15%" y="-15%" width="130%" height="135%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="3.2" floodColor="#18266b" floodOpacity="0.34" />
        </filter>
      </defs>

      {/* Rounded 3D Speech Bubble */}
      <g clipPath={`url(#${clipId})`}>
        <path d={bubblePath} fill={`url(#${baseGradId})`} />
        <path d={bubblePath} fill={`url(#${cyanGlowId})`} />
        <path d={bubblePath} fill={`url(#${blueGlowId})`} />
        {/* Soft 3D top specular highlight */}
        <ellipse cx="64" cy="18" rx="46" ry="18" fill={`url(#${glossGradId})`} />
      </g>

      {/* Subtle glass rim */}
      <path d={bubblePath} stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1.4" />

      {/* Back-flanking Crew Silhouettes (Left & Right) */}
      <g fill={`url(#${sideGradId})`} filter={`url(#${shadowId})`}>
        <circle cx="38.5" cy="48.5" r="10.2" />
        <path d="M 22.5 76.5 C 22.5 67.2 29.8 61.2 38.8 61.2 C 44.5 61.2 49.4 63.6 52.3 67.4 L 48.2 80.5 H 27.5 C 24.6 80.5 22.5 78.9 22.5 76.5 Z" />

        <circle cx="89.5" cy="48.5" r="10.2" />
        <path d="M 105.5 76.5 C 105.5 67.2 98.2 61.2 89.2 61.2 C 83.5 61.2 78.6 63.6 75.7 67.4 L 79.8 80.5 H 100.5 C 103.4 80.5 105.5 78.9 105.5 76.5 Z" />
      </g>

      {/* Foreground Center Crew Silhouette */}
      <g fill={`url(#${frontGradId})`} filter={`url(#${shadowId})`}>
        <circle cx="64" cy="41.5" r="13.5" />
        <path d="M 41.5 81.5 C 41.5 68.4 51.4 59.2 64 59.2 C 76.6 59.2 86.5 68.4 86.5 81.5 C 86.5 84.8 83.9 87 80.5 87 H 47.5 C 44.1 87 41.5 84.8 41.5 81.5 Z" />
      </g>
    </svg>
  );
}

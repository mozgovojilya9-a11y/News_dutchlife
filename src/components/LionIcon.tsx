/** Лёва — the AI assistant's mascot: a lion holding a pencil. */
export function LionIcon({ className = 'h-12 w-12' }: { className?: string }) {
  const mane = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    return { x: 30 + Math.cos(a) * 19, y: 30 + Math.sin(a) * 19 };
  });
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      {/* mane */}
      <circle cx="30" cy="30" r="22" fill="#c2410c" />
      {mane.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="7.5" fill={i % 2 ? '#ea580c' : '#d9620b'} />
      ))}
      {/* ears */}
      <circle cx="19" cy="18.5" r="5" fill="#fbbf24" />
      <circle cx="41" cy="18.5" r="5" fill="#fbbf24" />
      <circle cx="19" cy="18.5" r="2.5" fill="#f59e0b" />
      <circle cx="41" cy="18.5" r="2.5" fill="#f59e0b" />
      {/* face */}
      <circle cx="30" cy="31" r="15" fill="#fbbf24" />
      <circle cx="21.5" cy="36" r="3" fill="#fb7185" opacity="0.35" />
      <circle cx="38.5" cy="36" r="3" fill="#fb7185" opacity="0.35" />
      {/* eyes */}
      <circle cx="24.5" cy="28.5" r="2.2" fill="#1c1917" />
      <circle cx="35.5" cy="28.5" r="2.2" fill="#1c1917" />
      <circle cx="25.2" cy="27.7" r="0.7" fill="#fff" />
      <circle cx="36.2" cy="27.7" r="0.7" fill="#fff" />
      {/* muzzle, nose, smile */}
      <ellipse cx="30" cy="37" rx="7" ry="5" fill="#fde68a" />
      <path d="M27.4 33.6h5.2a.8.8 0 0 1 .6 1.3l-2.6 2.6a.8.8 0 0 1-1.2 0l-2.6-2.6a.8.8 0 0 1 .6-1.3z" fill="#7c2d12" />
      <path d="M30 37.6v1.6m0 0c-.8 1.6-2.8 2-4.2.8M30 39.2c.8 1.6 2.8 2 4.2.8" stroke="#7c2d12" strokeWidth="1.1" fill="none" strokeLinecap="round" />
      {/* pencil */}
      <g transform="translate(48 47) rotate(35)">
        <rect x="-3" y="-15" width="6" height="4" rx="1" fill="#f472b6" />
        <rect x="-3" y="-11.5" width="6" height="2" fill="#a1a1aa" />
        <rect x="-3" y="-9.5" width="6" height="15" fill="#facc15" />
        <rect x="-1" y="-9.5" width="2" height="15" fill="#eab308" />
        <path d="M-3 5.5h6L0 12z" fill="#fde68a" />
        <path d="M-1.1 9.3h2.2L0 12z" fill="#292524" />
      </g>
      {/* paw holding the pencil */}
      <circle cx="45.5" cy="49" r="4.2" fill="#fbbf24" />
      <path d="M43.6 47.4v3.2M45.6 46.9v3.4M47.5 47.4v3" stroke="#d97706" strokeWidth="0.8" strokeLinecap="round" />
    </svg>
  );
}

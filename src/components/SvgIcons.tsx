// Custom handcrafted botanical & celebratory SVG illustrations (inline, crisp at every resolution)

interface SvgProps {
  className?: string;
}

export function LiliumIcon({ className = 'w-12 h-12' }: SvgProps) {
  return (
    <svg viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="lilyPetalGrad" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#f8fbff" />
          <stop offset="60%" stopColor="#cfe7ff" />
          <stop offset="100%" stopColor="#6eaee8" />
        </linearGradient>
        <linearGradient id="lilyPetalBack" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#dbeeff" />
          <stop offset="100%" stopColor="#4f8ed1" />
        </linearGradient>
      </defs>
      {/* Back 3 petals */}
      <g>
        <path
          d="M50 50 C42 26, 20 12, 16 14 C14 16, 22 38, 46 52 Z"
          fill="url(#lilyPetalBack)"
          opacity="0.92"
        />
        <path
          d="M50 50 C58 26, 80 12, 84 14 C86 16, 78 38, 54 52 Z"
          fill="url(#lilyPetalBack)"
          opacity="0.92"
        />
        <path
          d="M50 50 C40 66, 36 86, 50 93 C64 86, 60 66, 50 50 Z"
          fill="url(#lilyPetalBack)"
          opacity="0.9"
        />
      </g>
      {/* Front 3 petals */}
      <g>
        <path
          d="M50 50 C36 28, 36 10, 50 6 C64 10, 64 28, 50 50 Z"
          fill="url(#lilyPetalGrad)"
          stroke="#ffffff"
          strokeWidth="0.8"
        />
        <path
          d="M50 50 C26 42, 10 54, 10 66 C14 78, 34 72, 50 50 Z"
          fill="url(#lilyPetalGrad)"
          stroke="#ffffff"
          strokeWidth="0.8"
        />
        <path
          d="M50 50 C74 42, 90 54, 90 66 C86 78, 66 72, 50 50 Z"
          fill="url(#lilyPetalGrad)"
          stroke="#ffffff"
          strokeWidth="0.8"
        />
      </g>
      {/* Center veins */}
      <g stroke="#8fc4f4" strokeWidth="0.7" opacity="0.65" strokeLinecap="round">
        <path d="M50 48 Q50 30 50 14" />
        <path d="M48 51 Q30 56 18 63" />
        <path d="M52 51 Q70 56 82 63" />
      </g>
      {/* Golden stamens */}
      <g stroke="#e6c37a" strokeWidth="1.2" strokeLinecap="round">
        <path d="M50 50 L44 37" />
        <path d="M50 50 L56 37" />
        <path d="M50 50 L41 47" />
        <path d="M50 50 L59 47" />
        <path d="M50 50 L50 34" />
      </g>
      <g fill="#f2d48f">
        <ellipse cx="44" cy="36" rx="2.4" ry="1.3" transform="rotate(-25 44 36)" />
        <ellipse cx="56" cy="36" rx="2.4" ry="1.3" transform="rotate(25 56 36)" />
        <ellipse cx="40.5" cy="47" rx="2.2" ry="1.2" transform="rotate(-55 40.5 47)" />
        <ellipse cx="59.5" cy="47" rx="2.2" ry="1.2" transform="rotate(55 59.5 47)" />
        <ellipse cx="50" cy="33" rx="2.4" ry="1.3" />
      </g>
      <circle cx="50" cy="50" r="3.2" fill="#e6c37a" />
    </svg>
  );
}

export function VolleyballIcon({ className = 'w-12 h-12' }: SvgProps) {
  return (
    <svg viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="vballGrad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="72%" stopColor="#d8eaff" />
          <stop offset="100%" stopColor="#6b9ed4" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="42" fill="url(#vballGrad)" stroke="#1e56a0" strokeWidth="2.5" />
      {/* Classic blue & gold curved panels */}
      <path d="M16 33 C34 45, 58 46, 86 29" stroke="#1e56a0" strokeWidth="2.6" fill="none" />
      <path d="M10 53 C36 62, 62 56, 91 45" stroke="#1e56a0" strokeWidth="2.4" fill="none" />
      <path d="M46 8 C37 32, 34 62, 46 92" stroke="#1e56a0" strokeWidth="2.4" fill="none" />
      <path d="M64 11 C53 38, 56 66, 70 86" stroke="#e6c37a" strokeWidth="3.2" fill="none" opacity="0.9" />
      <path d="M22 76 C41 64, 62 67, 81 74" stroke="#1e56a0" strokeWidth="2.4" fill="none" />
      <circle cx="34" cy="28" r="7" fill="#ffffff" opacity="0.55" />
    </svg>
  );
}

export function BlueCrystalIcon({ className = 'w-12 h-12' }: SvgProps) {
  return (
    <svg viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="crysLeft" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e8f5ff" />
          <stop offset="100%" stopColor="#3b82f6" />
        </linearGradient>
        <linearGradient id="crysRight" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#93c5fd" />
          <stop offset="100%" stopColor="#1e3a8a" />
        </linearGradient>
      </defs>
      <polygon points="50,8 78,36 50,92 22,36" fill="url(#crysRight)" stroke="#dbeafe" strokeWidth="1.5" />
      <polygon points="50,8 50,92 22,36" fill="url(#crysLeft)" opacity="0.95" />
      <polygon points="50,8 62,36 50,54 38,36" fill="#f0f9ff" opacity="0.72" />
      <path d="M22 36 L78 36" stroke="#ffffff" strokeWidth="1.2" opacity="0.7" />
      <circle cx="68" cy="22" r="2.2" fill="#e6c37a" />
    </svg>
  );
}

export function MusicNoteIcon({ className = 'w-12 h-12' }: SvgProps) {
  return (
    <svg viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="noteGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f4f8ff" />
          <stop offset="55%" stopColor="#7cc4fa" />
          <stop offset="100%" stopColor="#2563eb" />
        </linearGradient>
      </defs>
      <path
        d="M38 72 V26 L80 18 V64"
        stroke="url(#noteGrad)"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M38 36 L80 28" stroke="#e6c37a" strokeWidth="4.5" strokeLinecap="round" />
      <ellipse cx="29" cy="74" rx="13" ry="9.5" transform="rotate(-16 29 74)" fill="url(#noteGrad)" />
      <ellipse cx="71" cy="66" rx="13" ry="9.5" transform="rotate(-16 71 66)" fill="url(#noteGrad)" />
      <path d="M22 18 L24 23 L29 25 L24 27 L22 32 L20 27 L15 25 L20 23 Z" fill="#e6c37a" />
    </svg>
  );
}

export function PolarStarIcon({ className = 'w-12 h-12' }: SvgProps) {
  return (
    <svg viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="starGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="45%" stopColor="#e6c37a" />
          <stop offset="100%" stopColor="#7cc4fa" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="34" fill="url(#starGlow)" opacity="0.45" />
      <path
        d="M50 8 L58 40 L90 50 L58 60 L50 92 L42 60 L10 50 L42 40 Z"
        fill="#f7e4b5"
        stroke="#e6c37a"
        strokeWidth="1.5"
      />
      <path
        d="M50 26 L54 46 L74 50 L54 54 L50 74 L46 54 L26 50 L46 46 Z"
        fill="#ffffff"
      />
    </svg>
  );
}

export function BoutiqueBagIcon({ className = 'w-12 h-12' }: SvgProps) {
  return (
    <svg viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="bagGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#172554" />
        </linearGradient>
      </defs>
      <path
        d="M35 34 C35 18, 65 18, 65 34"
        stroke="#e6c37a"
        strokeWidth="4.2"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M22 32 H78 L84 86 H16 Z"
        fill="url(#bagGrad)"
        stroke="#93c5fd"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M22 44 H78" stroke="#e6c37a" strokeWidth="1.4" opacity="0.65" />
      {/* Tiny gold star seal */}
      <path d="M50 56 L53 63 L60 64 L54 68 L56 75 L50 71 L44 75 L46 68 L40 64 L47 63 Z" fill="#f3d89b" />
    </svg>
  );
}

export function GiftBoxGlyph({ className = 'w-12 h-12' }: SvgProps) {
  return (
    <svg viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
      <rect x="18" y="42" width="64" height="44" rx="4" fill="#1e40af" stroke="#93c5fd" strokeWidth="1.8" />
      <rect x="13" y="30" width="74" height="14" rx="3" fill="#2563eb" stroke="#bfdbfe" strokeWidth="1.8" />
      <rect x="44" y="30" width="12" height="56" fill="#e6c37a" />
      <rect x="18" y="59" width="64" height="8" fill="#e6c37a" opacity="0.9" />
      <path d="M50 30 C35 12, 24 22, 36 30 Z" fill="#f3d89b" stroke="#c89d47" strokeWidth="1.2" />
      <path d="M50 30 C65 12, 76 22, 64 30 Z" fill="#f3d89b" stroke="#c89d47" strokeWidth="1.2" />
    </svg>
  );
}

export function Crescent2027Icon({ className = 'w-12 h-12' }: SvgProps) {
  return (
    <svg viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="moonGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef9e7" />
          <stop offset="100%" stopColor="#e6c37a" />
        </linearGradient>
      </defs>
      <path
        d="M62 14 C38 14, 20 32, 20 54 C20 76, 38 90, 60 90 C72 90, 82 84, 88 76 C78 80, 66 78, 56 68 C44 56, 42 36, 54 20 C56 17, 59 15, 62 14 Z"
        fill="url(#moonGrad)"
      />
      <path d="M74 26 L77 33 L84 35 L77 37 L74 44 L71 37 L64 35 L71 33 Z" fill="#93c5fd" />
      <circle cx="65" cy="52" r="2.2" fill="#f4f8ff" />
    </svg>
  );
}

export function SnowflakeIcon({ className = 'w-12 h-12' }: SvgProps) {
  return (
    <svg viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
      <g stroke="#bae6fd" strokeWidth="4" strokeLinecap="round">
        <line x1="50" y1="10" x2="50" y2="90" />
        <line x1="15" y1="30" x2="85" y2="70" />
        <line x1="85" y1="30" x2="15" y2="70" />
      </g>
      <g stroke="#f4f8ff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M40 20 L50 28 L60 20" />
        <path d="M40 80 L50 72 L60 80" />
        <path d="M22 44 L31 40 L26 30" />
        <path d="M78 56 L69 60 L74 70" />
        <path d="M74 30 L69 40 L78 44" />
        <path d="M26 70 L31 60 L22 56" />
      </g>
      <circle cx="50" cy="50" r="8" fill="#e6c37a" />
      <circle cx="50" cy="50" r="4" fill="#ffffff" />
    </svg>
  );
}

export function SilverKeyIcon({ className = 'w-12 h-12' }: SvgProps) {
  return (
    <svg viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="keyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef9e7" />
          <stop offset="55%" stopColor="#e6c37a" />
          <stop offset="100%" stopColor="#a88032" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="50" r="18" stroke="url(#keyGrad)" strokeWidth="7" />
      <circle cx="32" cy="50" r="6" fill="#7cc4fa" />
      <line x1="48" y1="50" x2="88" y2="50" stroke="url(#keyGrad)" strokeWidth="7" strokeLinecap="round" />
      <line x1="72" y1="50" x2="72" y2="66" stroke="url(#keyGrad)" strokeWidth="6" strokeLinecap="round" />
      <line x1="83" y1="50" x2="83" y2="62" stroke="url(#keyGrad)" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

export function WinterWreathIcon({ className = 'w-12 h-12' }: SvgProps) {
  return (
    <svg viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
      <circle cx="50" cy="52" r="30" stroke="#3b78b8" strokeWidth="10" strokeDasharray="8 4" />
      <circle cx="50" cy="52" r="30" stroke="#93c5fd" strokeWidth="3" />
      <path d="M50 16 L38 28 L50 24 L62 28 Z" fill="#e6c37a" />
      <circle cx="28" cy="36" r="4" fill="#f7e5b7" />
      <circle cx="72" cy="36" r="4" fill="#f7e5b7" />
      <circle cx="26" cy="64" r="3.5" fill="#f4f8ff" />
      <circle cx="74" cy="64" r="3.5" fill="#f4f8ff" />
      <circle cx="50" cy="82" r="4" fill="#e6c37a" />
    </svg>
  );
}


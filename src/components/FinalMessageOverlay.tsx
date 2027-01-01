interface FinalMessageOverlayProps {
  /** Slow staggered fade-in when revealed live right after the Day 4 finale completes. */
  animate: boolean;
}

const SPARKLES = [
  { top: '28%', left: '22%', size: 3, delay: '0.6s', duration: '4.6s' },
  { top: '34%', left: '77%', size: 2.5, delay: '1.8s', duration: '5.1s' },
  { top: '42%', left: '16%', size: 2, delay: '2.4s', duration: '4.2s' },
  { top: '47%', left: '84%', size: 3, delay: '0.9s', duration: '5.4s' },
  { top: '58%', left: '24%', size: 2.5, delay: '3.1s', duration: '4.8s' },
  { top: '61%', left: '73%', size: 2, delay: '1.2s', duration: '4.5s' },
  { top: '31%', left: '49%', size: 2, delay: '2.1s', duration: '5.6s' },
  { top: '66%', left: '53%', size: 2.5, delay: '0.4s', duration: '4.9s' },
  { top: '52%', left: '36%', size: 2, delay: '2.7s', duration: '5.2s' },
  { top: '39%', left: '64%', size: 2.5, delay: '1.5s', duration: '4.4s' },
] as const;

export function FinalMessageOverlay({ animate }: FinalMessageOverlayProps) {
  return (
    <div
      className="fixed inset-0 z-[15] flex items-center justify-center pointer-events-none select-none px-6"
      aria-live="polite"
    >
      {/* Feather-soft ambient radial halo for legibility while keeping all open lilies visible */}
      <div
        className="relative flex flex-col items-center justify-center text-center max-w-[min(92vw,760px)] py-10 px-6 sm:px-10"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(14, 16, 21, 0.42) 0%, rgba(14, 16, 21, 0.16) 46%, rgba(14, 16, 21, 0) 74%)',
        }}
      >
        {/* Subtle floating light sparkles */}
        <div className="absolute inset-0 overflow-visible pointer-events-none" aria-hidden="true">
          {SPARKLES.map((s, idx) => (
            <span
              key={idx}
              className="absolute rounded-full bg-[#ffd6e8]"
              style={{
                top: s.top,
                left: s.left,
                width: `${s.size}px`,
                height: `${s.size}px`,
                boxShadow: '0 0 10px 2px rgba(255, 178, 214, 0.65)',
                animation: `confession-sparkle ${s.duration} ease-in-out ${s.delay} infinite`,
              }}
            />
          ))}
        </div>

        <p
          className={`relative font-display italic font-light text-[22px] sm:text-[28px] md:text-[31px] leading-[1.38] tracking-[0.02em] text-[#f8eaf1] ${
            animate ? 'confession-line-1' : 'confession-settled-1'
          }`}
          style={{
            textShadow:
              '0 2px 18px rgba(14, 16, 21, 0.78), 0 0 22px rgba(246, 190, 218, 0.28)',
          }}
        >
          Arkadaşlığımızın bozulmasını istemem ama...
        </p>

        <p
          className={`relative mt-4 sm:mt-5 font-display font-semibold uppercase text-[30px] sm:text-[42px] md:text-[48px] leading-[1.18] tracking-[0.11em] text-[#fff6fa] ${
            animate ? 'confession-line-2' : 'confession-settled-2'
          }`}
          style={{
            textShadow:
              '0 2px 24px rgba(14, 16, 21, 0.72), 0 0 26px rgba(247, 178, 210, 0.42), 0 0 52px rgba(244, 148, 196, 0.22)',
          }}
        >
          BENİMLE ÇIKAR MISIN?{' '}
          <span className="confession-heart" role="img" aria-label="pembe kalp">
            💗
          </span>
        </p>
      </div>
    </div>
  );
}

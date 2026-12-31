import { LiliumIcon } from './SvgIcons';

interface LoadingScreenProps {
  visible: boolean;
}

export function LoadingScreen({ visible }: LoadingScreenProps) {
  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060e21] transition-opacity duration-700 ${
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
      aria-hidden={!visible}
    >
      <div className="relative flex flex-col items-center gap-5">
        <div className="absolute -inset-10 rounded-full bg-[#7cc4fa]/12 blur-2xl" />
        <LiliumIcon className="relative h-16 w-16 animate-float" />
        <div className="flex flex-col items-center gap-1.5">
          <p className="font-display text-2xl tracking-wide text-[#f4f8ff]">
            2027 hazırlanıyor
          </p>
          <p className="text-xs tracking-wide text-[#9cc6f0]/75">
            Narin için özel bir gece
          </p>
        </div>
        <div className="mt-1 h-0.5 w-32 overflow-hidden rounded-full bg-[#1e3a6e]/60">
          <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#7cc4fa] via-[#f4f8ff] to-[#e6c37a] animate-[pulse_1.1s_ease-in-out_infinite]" />
        </div>
      </div>
    </div>
  );
}

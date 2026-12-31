import { FormEvent, useEffect, useState } from 'react';
import { Delete, KeyRound, LockOpen } from 'lucide-react';
import hallwayBg from '../assets/images/mystery_room_doors_1798749637433.jpg';
import { FINAL_PASSCODE, PASSCODE_SLOTS } from '../data/gameData';
import { LiliumIcon } from '../components/SvgIcons';
import { sound } from '../utils/sound';

interface FinalVaultProps {
  collectedDigitMissions: number[];
  onUnlockSuccess: () => void;
}

const MAX_LEN = 4;
const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function FinalVault({ collectedDigitMissions, onUnlockSuccess }: FinalVaultProps) {
  const [value, setValue] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shaking, setShaking] = useState(false);
  const [doorOpen, setDoorOpen] = useState(false);

  const handleSubmit = (e?: FormEvent) => {
    e?.preventDefault();
    if (doorOpen) return;

    const cleaned = value.trim();
    if (!cleaned) {
      setErrorMsg('Şifre koleksiyonundaki 4 rakamı gir.');
      return;
    }

    if (cleaned === FINAL_PASSCODE) {
      setDoorOpen(true);
      setErrorMsg(null);
      sound.vaultUnlock();
      window.setTimeout(() => {
        onUnlockSuccess();
      }, 1700);
    } else {
      sound.doorWrong();
      setShaking(true);
      window.setTimeout(() => setShaking(false), 450);

      let correctPos = 0;
      for (let i = 0; i < Math.min(cleaned.length, 4); i++) {
        if (cleaned[i] === FINAL_PASSCODE[i]) correctPos += 1;
      }

      if (cleaned.length < 4) {
        setErrorMsg('Şifre 4 rakamlı olmalı. Yukarıdaki koleksiyon sırasına bakabilirsin.');
      } else {
        setErrorMsg(
          `Bu şifre açmadı (${correctPos}/4 rakam doğru yerde). Koleksiyondaki rakamları soldan sağa sırayla dene.`
        );
      }
    }
  };

  const appendDigit = (digit: string) => {
    if (doorOpen || value.length >= MAX_LEN) return;
    sound.keyTap();
    setValue((prev) => prev + digit);
    setErrorMsg(null);
  };

  const handleBackspace = () => {
    if (doorOpen) return;
    sound.keyTap();
    setValue((prev) => prev.slice(0, -1));
    setErrorMsg(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') {
        handleSubmit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
      <div className="text-center">
        <p className="text-xs font-medium tracking-[0.2em] text-[#e6c37a] uppercase">
          Görev 7 / 7 · Final Kapısı
        </p>
        <h1 className="font-display mt-2 text-4xl font-semibold text-[#f4f8ff] sm:text-5xl">
          Gizli Final Şifresi
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#bdd6f2]/85">
          Topladığın 4 gizli rakamı doğru sırada birleştir ve final kapısını aç.
        </p>
      </div>

      {/* Player's Collected Passcode Digits */}
      <div className="mx-auto flex w-full max-w-md items-center justify-between gap-4 rounded-2xl border border-[#e6c37a]/30 bg-[#0a1936]/80 px-5 py-3.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#f5dfad]">
          <KeyRound className="h-4 w-4 text-[#e6c37a]" />
          Şifre Koleksiyonun
        </span>
        <div className="flex items-center gap-2">
          {PASSCODE_SLOTS.map((slot) => {
            const earned = collectedDigitMissions.includes(slot.missionId);
            return (
              <div
                key={slot.position}
                className={`flex h-10 w-9 items-center justify-center rounded-lg border font-mono-num text-lg font-bold ${
                  earned
                    ? 'border-[#e6c37a]/55 bg-[#163366] text-[#fff4d4]'
                    : 'border-[#7cc4fa]/15 bg-[#061126] text-[#45628b]'
                }`}
              >
                {earned ? slot.digit : '?'}
              </div>
            );
          })}
        </div>
      </div>

      {/* Ornate Final Double Door Scene */}
      <div className="relative overflow-hidden rounded-3xl border border-[#7cc4fa]/25 bg-[#07152e] shadow-[0_28px_70px_rgba(0,0,0,0.6)]">
        <img
          src={hallwayBg}
          alt="Yılbaşı final kapısı salonu"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#060e21]/55 via-[#060e21]/45 to-[#060e21]/88" />

        <div className="relative z-10 flex flex-col items-center gap-7 px-5 py-8 sm:px-8 sm:py-10 lg:flex-row lg:items-center lg:justify-center lg:gap-12">
          <div className="relative h-[250px] w-[195px] shrink-0 sm:h-[290px] sm:w-[225px]">
            <div className="absolute -inset-2 rounded-t-[130px] rounded-b-xl border-2 border-[#e6c37a]/55 bg-[#091936]/70 shadow-[0_0_40px_rgba(124,196,250,0.2)]" />

            <div
              className={`absolute inset-0 flex flex-col items-center justify-center rounded-t-[120px] rounded-b-lg bg-[radial-gradient(circle_at_50%_45%,#fff8e4_0%,#9cd4ff_42%,#1a4488_100%)] transition-opacity duration-1000 ${
                doorOpen ? 'opacity-100' : 'opacity-25'
              }`}
            >
              <LiliumIcon
                className={`h-16 w-16 transition-all duration-1000 ${
                  doorOpen ? 'scale-110 opacity-100 drop-shadow-[0_0_24px_rgba(255,255,255,0.9)]' : 'scale-75 opacity-0'
                }`}
              />
            </div>

            <div
              className={`absolute inset-y-0 left-0 w-1/2 origin-left rounded-tl-[120px] rounded-bl-lg border border-[#e6c37a]/45 bg-gradient-to-br from-[#193870] to-[#0a1a38] transition-transform duration-1000 ease-in-out ${
                doorOpen ? '-translate-x-2 opacity-20' : ''
              }`}
              style={{
                transform: doorOpen ? 'perspective(700px) rotateY(-78deg)' : 'perspective(700px) rotateY(0deg)',
              }}
            >
              <div className="absolute inset-3 rounded-tl-[104px] rounded-bl-sm border border-[#7cc4fa]/20" />
              <span className="absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-[#e6c37a] shadow-[0_0_10px_rgba(230,195,122,0.7)]" />
            </div>

            <div
              className={`absolute inset-y-0 right-0 w-1/2 origin-right rounded-tr-[120px] rounded-br-lg border border-[#e6c37a]/45 bg-gradient-to-bl from-[#193870] to-[#0a1a38] transition-transform duration-1000 ease-in-out ${
                doorOpen ? 'translate-x-2 opacity-20' : ''
              }`}
              style={{
                transform: doorOpen ? 'perspective(700px) rotateY(78deg)' : 'perspective(700px) rotateY(0deg)',
              }}
            >
              <div className="absolute inset-3 rounded-tr-[104px] rounded-br-sm border border-[#7cc4fa]/20" />
              <span className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-[#e6c37a] shadow-[0_0_10px_rgba(230,195,122,0.7)]" />
            </div>

            {!doorOpen && (
              <div className="pointer-events-none absolute left-1/2 top-[34%] flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#e6c37a]/65 bg-[#0a1936]/90 shadow-[0_0_24px_rgba(230,195,122,0.3)]">
                <KeyRound className="h-6 w-6 text-[#f5dfad]" />
              </div>
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className={`flex w-full max-w-xs flex-col items-center rounded-2xl border border-[#7cc4fa]/25 bg-[#081530]/85 p-5 backdrop-blur-md sm:p-6 ${
              shaking ? 'animate-shake' : ''
            }`}
          >
            <div className="mb-4 flex items-center justify-center gap-2.5">
              {Array.from({ length: MAX_LEN }).map((_, i) => {
                const digit = value[i] ?? '';
                return (
                  <div
                    key={i}
                    className={`flex h-14 w-12 items-center justify-center rounded-xl border font-mono-num text-2xl font-bold transition-all ${
                      doorOpen
                        ? 'border-[#f7e5b7] bg-[#214585] text-[#fff6dc] shadow-[0_0_18px_rgba(230,195,122,0.4)]'
                        : digit
                          ? 'border-[#7cc4fa]/70 bg-[#153162] text-[#f4f8ff]'
                          : 'border-[#7cc4fa]/20 bg-[#061126] text-[#45628b]'
                    }`}
                  >
                    {digit || '·'}
                  </div>
                );
              })}
            </div>

            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={value}
              onChange={(e) => {
                if (doorOpen) return;
                const onlyDigits = e.target.value.replace(/\D/g, '').slice(0, MAX_LEN);
                setValue(onlyDigits);
                setErrorMsg(null);
              }}
              disabled={doorOpen}
              maxLength={MAX_LEN}
              autoComplete="off"
              placeholder="4 haneli şifre..."
              aria-label="Final şifresi"
              className="mb-4 w-full rounded-xl border border-[#7cc4fa]/25 bg-[#051024] px-4 py-2.5 text-center font-mono-num text-base font-semibold tracking-[0.3em] text-[#f4f8ff] placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-[#7da3cf]/60 focus:border-[#e6c37a]"
            />

            {!doorOpen && (
              <div className="grid w-full grid-cols-3 gap-2">
                {DIGITS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => appendDigit(d)}
                    className="flex h-11 items-center justify-center rounded-lg border border-[#7cc4fa]/20 bg-[#0f244b] font-mono-num text-base font-semibold text-[#e6f1fc] transition-colors hover:border-[#e6c37a]/55 hover:bg-[#193870] active:scale-95 cursor-pointer"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    sound.keyTap();
                    setValue('');
                    setErrorMsg(null);
                  }}
                  className="flex h-11 items-center justify-center rounded-lg border border-[#7cc4fa]/15 bg-[#0a1a38] text-xs font-medium text-[#a9cff5] hover:bg-[#142c5c] cursor-pointer"
                >
                  Temizle
                </button>
                <button
                  type="button"
                  onClick={() => appendDigit('0')}
                  className="flex h-11 items-center justify-center rounded-lg border border-[#7cc4fa]/20 bg-[#0f244b] font-mono-num text-base font-semibold text-[#e6f1fc] transition-colors hover:border-[#e6c37a]/55 hover:bg-[#193870] active:scale-95 cursor-pointer"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={handleBackspace}
                  aria-label="Sil"
                  className="flex h-11 items-center justify-center rounded-lg border border-[#7cc4fa]/15 bg-[#0a1a38] text-[#cfe3f8] hover:bg-[#142c5c] cursor-pointer"
                >
                  <Delete className="h-4 w-4" />
                </button>
              </div>
            )}

            {errorMsg && (
              <p className="mt-3 text-center text-xs leading-relaxed text-rose-200">{errorMsg}</p>
            )}

            {doorOpen ? (
              <p className="mt-4 text-center font-display text-2xl font-semibold text-[#f7e5b7] animate-pop-in">
                Kapı açılıyor...
              </p>
            ) : (
              <button
                type="submit"
                className="mt-4 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2c6cc9] to-[#1e56a0] px-6 text-sm font-semibold text-white ring-1 ring-[#93c5fd]/40 shadow-[0_8px_24px_rgba(30,86,160,0.45)] transition-all hover:-translate-y-0.5 hover:from-[#3a7ee0] hover:to-[#2463b8] cursor-pointer"
              >
                <LockOpen className="h-4 w-4" />
                <span>Kapıyı Aç</span>
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}

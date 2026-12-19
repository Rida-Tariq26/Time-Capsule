import { AnimatePresence, motion } from 'framer-motion';
import { Lock } from 'lucide-react';
import {
  formatCountdownAccessible,
  formatPad2,
  formatSealedDate,
  formatUnlockDateLocale,
  type CountdownParts,
} from '../utils/date';

interface SealedOverlayProps {
  eyebrow: string;
  title: string;
  sealedOn: string;
  unlockAt: string;
  countdown: CountdownParts;
  earlyTapMessage: string | null;
  reducedMotion: boolean;
  onTapCapsule: () => void;
}

export function SealedOverlay({
  eyebrow,
  title,
  sealedOn,
  unlockAt,
  countdown,
  earlyTapMessage,
  reducedMotion,
  onTapCapsule,
}: SealedOverlayProps) {
  const sealedLabel = formatSealedDate(sealedOn);
  const unlockLabel = formatUnlockDateLocale(unlockAt);
  const politeCountdown = formatCountdownAccessible(countdown);

  const units = [
    { value: String(countdown.days), label: countdown.days === 1 ? 'Day' : 'Days' },
    { value: formatPad2(countdown.hours), label: countdown.hours === 1 ? 'Hour' : 'Hours' },
    { value: formatPad2(countdown.minutes), label: countdown.minutes === 1 ? 'Min' : 'Mins' },
    { value: formatPad2(countdown.seconds), label: countdown.seconds === 1 ? 'Sec' : 'Secs' },
  ];

  return (
    <motion.main
      initial={reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reducedMotion ? undefined : { opacity: 0 }}
      transition={{ duration: reducedMotion ? 0.1 : 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="relative z-10 flex min-h-dvh flex-col items-center justify-between px-4 py-6 sm:px-6 sm:py-8 md:py-10"
    >
      {/* Top area above capsule: eyebrow + title (never overlaps capsule center) */}
      <header className="flex w-full max-w-2xl flex-col items-center text-center">
        <p className="inline-flex items-center gap-2 text-[0.7rem] font-medium tracking-[0.26em] text-[#f2ca7c] uppercase sm:text-xs">
          <Lock className="h-3 w-3 text-[#d98a2b]" aria-hidden="true" />
          <span>{eyebrow}</span>
        </p>
        <h1
          className="font-display mt-2.5 font-medium tracking-[-0.01em] text-[#f6e7cf] sm:mt-3"
          style={{
            fontSize: 'clamp(1.85rem, 1.1rem + 3vw, 3.25rem)',
            lineHeight: 1.08,
            textWrap: 'balance',
          }}
        >
          {title}
        </h1>
      </header>

      {/* Center interactive capsule hit target (leaves capsule completely visible) */}
      <div className="relative my-auto flex items-center justify-center">
        <button
          type="button"
          onClick={onTapCapsule}
          aria-label="Inspect sealed time capsule"
          className="group relative h-[32dvh] w-[78vw] max-h-[300px] max-w-[420px] cursor-pointer rounded-full border border-transparent bg-transparent transition-colors focus-visible:border-[#f2ca7c]/70 md:h-[36dvh] md:w-[38vw] md:max-h-[340px] md:max-w-[520px]"
        >
          <span className="visually-hidden">
            Tap sealed capsule to check remaining time
          </span>
        </button>
      </div>

      {/* Bottom area below capsule: early-tap line + countdown glass pill + dates */}
      <footer className="flex w-full max-w-xl flex-col items-center gap-3.5 text-center sm:gap-4">
        <div className="min-h-[1.5rem]" aria-live="polite">
          <AnimatePresence mode="wait">
            {earlyTapMessage && (
              <motion.p
                key={earlyTapMessage}
                initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: reducedMotion ? 0 : 0.28 }}
                className="text-xs font-medium tracking-[0.14em] text-[#f2ca7c] uppercase sm:text-sm"
              >
                {earlyTapMessage}
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        {/* Live countdown glass pill */}
        <section
          aria-label="Countdown to capsule unlock"
          className="capsule-glass-pill w-full max-w-[23rem] rounded-full px-5 py-3 sm:max-w-[27rem] sm:px-7 sm:py-3.5"
        >
          <div className="grid grid-cols-4 items-center gap-2 sm:gap-4" aria-hidden="true">
            {units.map((unit, idx) => (
              <div key={unit.label} className="relative flex flex-col items-center">
                <span className="font-display text-2xl leading-none font-medium text-[#f6e7cf] tabular-nums sm:text-[2rem]">
                  {unit.value}
                </span>
                <span className="mt-1 text-[0.625rem] font-medium tracking-[0.2em] text-[#f2ca7c] uppercase sm:text-[0.6875rem]">
                  {unit.label}
                </span>
                {idx < units.length - 1 && (
                  <span className="pointer-events-none absolute top-1/2 -right-1.5 -translate-y-1/2 text-xs text-[#ab6a23]/60 sm:-right-2.5">
                    ·
                  </span>
                )}
              </div>
            ))}
          </div>

          {/* Screen reader polite announcement updated every second */}
          <p role="status" aria-live="polite" aria-atomic="true" className="visually-hidden">
            {politeCountdown}
          </p>
        </section>

        <p className="max-w-md text-xs leading-relaxed tracking-[0.04em] text-[#f6e7cf]/80 sm:text-[0.8125rem]">
          Sealed on <span className="text-[#f6e7cf]">{sealedLabel}</span> · Opens{' '}
          <span className="text-[#f2ca7c]">{unlockLabel}</span>
        </p>
      </footer>
    </motion.main>
  );
}

import { AnimatePresence, motion } from 'framer-motion';

interface OpeningOverlayProps {
  openedDateLabel: string;
  showOpenedLine: boolean;
  reducedMotion: boolean;
  onSkip: () => void;
}

export function OpeningOverlay({
  openedDateLabel,
  showOpenedLine,
  reducedMotion,
  onSkip,
}: OpeningOverlayProps) {
  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reducedMotion ? undefined : { opacity: 0 }}
      transition={{ duration: reducedMotion ? 0.1 : 0.35 }}
      className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between px-4 py-6 sm:px-6 sm:py-8"
    >
      {/* Top-right subtle Skip control */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onSkip}
          className="capsule-glass-pill pointer-events-auto inline-flex min-h-[44px] cursor-pointer items-center rounded-full px-4 py-2 text-xs font-medium tracking-[0.18em] text-[#f6e7cf]/85 uppercase transition-colors hover:border-[#f2ca7c]/55 hover:text-[#f2ca7c]"
        >
          Skip
        </button>
      </div>

      {/* Lower-third quiet "Opened {date}" stamp fading in around 4.5s */}
      <div className="mb-4 flex justify-center sm:mb-8">
        <AnimatePresence>
          {showOpenedLine && (
            <motion.p
              initial={reducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0 }}
              transition={{ duration: reducedMotion ? 0.1 : 0.85, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-full bg-[#0c0100]/65 px-5 py-2 text-xs font-medium tracking-[0.24em] text-[#f2ca7c] uppercase backdrop-blur-sm sm:text-sm"
            >
              Opened {openedDateLabel}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';

interface ReadyOverlayProps {
  eyebrow: string;
  title: string;
  isPreview: boolean;
  isUnlocking: boolean;
  errorMessage: string | null;
  reducedMotion: boolean;
  onPrimeAudio: () => void;
  onOpenCapsule: () => void;
}

const HOLD_DURATION_MS = 1200;
const RING_RADIUS = 38;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function ReadyOverlay({
  eyebrow,
  title,
  isPreview,
  isUnlocking,
  errorMessage,
  reducedMotion,
  onPrimeAudio,
  onOpenCapsule,
}: ReadyOverlayProps) {
  const [holdProgress, setHoldProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);

  const progressRef = useRef(0);
  const holdingRef = useRef(false);
  const completedRef = useRef(false);
  const rafRef = useRef(0);
  const lastFrameRef = useRef(0);
  const keyHeldRef = useRef(false);

  const stepAnimation = useCallback(
    (now: number) => {
      if (!lastFrameRef.current) lastFrameRef.current = now;
      const dt = Math.min(80, now - lastFrameRef.current);
      lastFrameRef.current = now;

      if (holdingRef.current) {
        progressRef.current = Math.min(1, progressRef.current + dt / HOLD_DURATION_MS);
        setHoldProgress(progressRef.current);

        if (progressRef.current >= 1 && !completedRef.current) {
          completedRef.current = true;
          holdingRef.current = false;
          setIsHolding(false);
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate([22, 36, 28]);
          }
          onOpenCapsule();
          return;
        }
        rafRef.current = requestAnimationFrame(stepAnimation);
      } else if (progressRef.current > 0) {
        // Drain smoothly twice as fast on early release
        progressRef.current = Math.max(0, progressRef.current - (dt / HOLD_DURATION_MS) * 2.1);
        setHoldProgress(progressRef.current);
        if (progressRef.current > 0) {
          rafRef.current = requestAnimationFrame(stepAnimation);
        }
      }
    },
    [onOpenCapsule],
  );

  const beginHold = useCallback(() => {
    if (isUnlocking || completedRef.current || holdingRef.current) return;
    onPrimeAudio();
    holdingRef.current = true;
    setIsHolding(true);
    lastFrameRef.current = performance.now();
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(12);
    }
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(stepAnimation);
  }, [isUnlocking, onPrimeAudio, stepAnimation]);

  const cancelHold = useCallback(() => {
    if (!holdingRef.current) return;
    holdingRef.current = false;
    setIsHolding(false);
    lastFrameRef.current = performance.now();
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(stepAnimation);
  }, [stepAnimation]);

  useEffect(() => {
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  const handlePointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    beginHold();
  };

  const handlePointerUp = () => {
    cancelHold();
  };

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!keyHeldRef.current) {
        keyHeldRef.current = true;
        beginHold();
      }
    }
  };

  const handleKeyUp = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      keyHeldRef.current = false;
      cancelHold();
    }
  };

  const handleDirectOpen = () => {
    if (isUnlocking || completedRef.current) return;
    completedRef.current = true;
    onPrimeAudio();
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(18);
    }
    onOpenCapsule();
  };

  const dashOffset = RING_CIRCUMFERENCE * (1 - holdProgress);

  return (
    <motion.main
      initial={reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reducedMotion ? undefined : { opacity: 0 }}
      transition={{ duration: reducedMotion ? 0.1 : 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="relative z-10 flex min-h-dvh flex-col items-center justify-between px-4 py-6 sm:px-6 sm:py-8 md:py-10"
    >
      {/* Top header above capsule */}
      <header className="flex w-full max-w-2xl flex-col items-center text-center">
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <p className="inline-flex items-center gap-2 text-[0.7rem] font-medium tracking-[0.26em] text-[#f2ca7c] uppercase sm:text-xs">
            <Sparkles className="h-3.5 w-3.5 text-[#d98a2b]" aria-hidden="true" />
            <span>{eyebrow}</span>
          </p>
          {isPreview && (
            <span className="rounded-full border border-[#d98a2b]/40 bg-[#240a00]/80 px-2.5 py-0.5 text-[0.625rem] font-medium tracking-[0.18em] text-[#e8b4a0] uppercase">
              Sender Preview
            </span>
          )}
        </div>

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

      {/* Center spacer keeping capsule clear */}
      <div className="my-auto h-24" aria-hidden="true" />

      {/* Bottom press-and-hold control + accessible direct Open button */}
      <footer className="flex w-full max-w-md flex-col items-center gap-3 text-center">
        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            disabled={isUnlocking}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onKeyDown={handleKeyDown}
            onKeyUp={handleKeyUp}
            onBlur={() => {
              keyHeldRef.current = false;
              cancelHold();
            }}
            aria-label="Press and hold for 1.2 seconds to open the time capsule"
            aria-describedby="hold-instruction"
            className={`group relative flex h-24 w-24 cursor-pointer touch-none items-center justify-center rounded-full transition-transform duration-200 select-none disabled:cursor-wait disabled:opacity-60 ${
              isHolding && !reducedMotion ? 'scale-95' : 'hover:scale-[1.03]'
            }`}
          >
            {/* Outer umber glass disc */}
            <span
              aria-hidden="true"
              className="capsule-glass-pill absolute inset-2 rounded-full transition-colors group-hover:border-[#f2ca7c]/45"
            />

            {/* Progress ring SVG */}
            <svg
              aria-hidden="true"
              viewBox="0 0 88 88"
              className="pointer-events-none relative z-10 h-full w-full -rotate-90"
            >
              <circle
                cx="44"
                cy="44"
                r={RING_RADIUS}
                fill="none"
                stroke="rgba(217, 138, 43, 0.24)"
                strokeWidth="2.5"
              />
              <circle
                cx="44"
                cy="44"
                r={RING_RADIUS}
                fill="none"
                stroke="#f2ca7c"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={dashOffset}
                style={{
                  filter: 'drop-shadow(0 0 8px rgba(217, 138, 43, 0.7))',
                }}
              />
            </svg>

            {/* Inner warm center label */}
            <span className="pointer-events-none absolute z-20 flex flex-col items-center justify-center">
              <span className="text-[0.65rem] font-semibold tracking-[0.22em] text-[#f6e7cf] uppercase">
                {isUnlocking ? 'Wait' : isHolding ? 'Opening' : 'Hold'}
              </span>
            </span>
          </button>

          <p
            id="hold-instruction"
            className="text-xs font-medium tracking-[0.18em] text-[#f2ca7c] uppercase sm:text-[0.8125rem]"
          >
            {isUnlocking ? 'Unsealing capsule…' : 'Press and hold to open'}
          </p>
        </div>

        {/* Plain accessible fallback button for assistive tech & single-tap users */}
        <button
          type="button"
          disabled={isUnlocking}
          onClick={handleDirectOpen}
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-full border border-[#d98a2b]/25 bg-[#1a0a02]/65 px-5 py-2 text-xs font-medium tracking-[0.16em] text-[#f6e7cf]/90 uppercase transition-colors hover:border-[#f2ca7c]/55 hover:bg-[#240a00]/85 hover:text-[#f2ca7c] disabled:cursor-wait disabled:opacity-50"
        >
          Open
        </button>

        {errorMessage && (
          <p role="alert" className="max-w-sm text-xs text-[#e8b4a0]">
            {errorMessage}
          </p>
        )}
      </footer>
    </motion.main>
  );
}

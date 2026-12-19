import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { CapsuleState } from '../types/capsule';

interface CapsuleStageProps {
  capsuleState: CapsuleState;
  reducedMotion: boolean;
  isVisible: boolean;
  shouldPreloadOpening: boolean;
  startedAsRevisit: boolean;
  shakeNonce: number;
  justUnlocked: boolean;
  engravingText?: string;
  onOpeningTimeUpdate: (seconds: number) => void;
  onOpeningEnded: () => void;
}

const CROSSFADE_TRIGGER_S = 4.25;
const CROSSFADE_DURATION_MS = 700;

export function CapsuleStage({
  capsuleState,
  reducedMotion,
  isVisible,
  shouldPreloadOpening,
  startedAsRevisit,
  shakeNonce,
  justUnlocked,
  engravingText,
  onOpeningTimeUpdate,
  onOpeningEnded,
}: CapsuleStageProps) {
  const videoARef = useRef<HTMLVideoElement | null>(null);
  const videoBRef = useRef<HTMLVideoElement | null>(null);
  const openingRef = useRef<HTMLVideoElement | null>(null);
  const parallaxRef = useRef<HTMLDivElement | null>(null);

  const activeSlotRef = useRef<'A' | 'B'>('A');
  const crossfadingRef = useRef<boolean>(false);
  const swapTimerRef = useRef<number | null>(null);
  const openingHandoffTimerRef = useRef<number | null>(null);
  const hasEndedRef = useRef<boolean>(false);

  const [sealedVideoReady, setSealedVideoReady] = useState(false);
  const [openingVideoVisible, setOpeningVideoVisible] = useState(false);
  const [revisitFrameReady, setRevisitFrameReady] = useState(false);

  const isSealedLoopState = capsuleState === 'SEALED' || capsuleState === 'READY';
  const isOpenedOrOpening = capsuleState === 'OPENING' || capsuleState === 'OPENED';

  // Ensure opening video begins buffering as soon as < 24h remain or READY/OPENING/revisit
  useEffect(() => {
    if (reducedMotion) return;
    const openingEl = openingRef.current;
    if (!openingEl) return;

    if (shouldPreloadOpening || !isSealedLoopState) {
      if (openingEl.preload !== 'auto') {
        openingEl.preload = 'auto';
        openingEl.load();
      }
    }
  }, [isSealedLoopState, reducedMotion, shouldPreloadOpening]);

  // Subtle pointer parallax on the video layer during SEALED / READY (fine-pointer desktop only)
  useEffect(() => {
    const target = parallaxRef.current;
    if (!target) return;

    if (reducedMotion || !isSealedLoopState || !isVisible) {
      target.style.transform = 'translate3d(0, 0, 0) scale(1.02)';
      return;
    }

    const isFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!isFinePointer) {
      target.style.transform = 'translate3d(0, 0, 0) scale(1.02)';
      return;
    }

    let rafId = 0;
    let goalX = 0;
    let goalY = 0;
    let currX = 0;
    let currY = 0;

    const onPointerMove = (e: PointerEvent) => {
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      goalX = -nx * 14;
      goalY = -ny * 9;
    };

    const onPointerLeave = () => {
      goalX = 0;
      goalY = 0;
    };

    const animate = () => {
      currX += (goalX - currX) * 0.08;
      currY += (goalY - currY) * 0.08;
      target.style.transform = `translate3d(${currX.toFixed(2)}px, ${currY.toFixed(2)}px, 0) scale(1.024)`;
      rafId = requestAnimationFrame(animate);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave);
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [isSealedLoopState, isVisible, reducedMotion]);

  // Dual-video seamless crossfade loop for SEALED and READY
  useEffect(() => {
    if (reducedMotion || !isSealedLoopState) return;

    const videoA = videoARef.current;
    const videoB = videoBRef.current;
    if (!videoA || !videoB) return;

    if (!isVisible) {
      videoA.pause();
      videoB.pause();
      if (swapTimerRef.current !== null) {
        window.clearTimeout(swapTimerRef.current);
        swapTimerRef.current = null;
      }
      if (crossfadingRef.current) {
        // Snap cleanly to incoming slot if hidden mid-crossfade
        const nextSlot = activeSlotRef.current === 'A' ? 'B' : 'A';
        const incoming = nextSlot === 'A' ? videoA : videoB;
        const outgoing = nextSlot === 'A' ? videoB : videoA;
        outgoing.style.transition = 'none';
        outgoing.style.opacity = '0';
        outgoing.style.zIndex = '2';
        outgoing.currentTime = 0;
        incoming.style.transition = 'none';
        incoming.style.opacity = '1';
        incoming.style.zIndex = '1';
        activeSlotRef.current = nextSlot;
        crossfadingRef.current = false;
      }
      return;
    }

    // Reset opening video visibility if we came back via state reset
    setOpeningVideoVisible(false);

    const active = activeSlotRef.current === 'A' ? videoA : videoB;
    const standby = activeSlotRef.current === 'A' ? videoB : videoA;

    if (!crossfadingRef.current) {
      active.style.transition = 'none';
      active.style.opacity = '1';
      active.style.zIndex = '1';
      standby.style.transition = 'none';
      standby.style.opacity = '0';
      standby.style.zIndex = '2';
      standby.pause();
      if (Math.abs(standby.currentTime) > 0.05) {
        standby.currentTime = 0;
      }
      active.play().catch(() => {});
    }

    let rafId = 0;
    const monitor = () => {
      const currActive = activeSlotRef.current === 'A' ? videoA : videoB;
      const currStandby = activeSlotRef.current === 'A' ? videoB : videoA;

      if (
        !crossfadingRef.current &&
        currActive.readyState >= 2 &&
        (currActive.currentTime >= CROSSFADE_TRIGGER_S || currActive.ended)
      ) {
        crossfadingRef.current = true;
        if (Math.abs(currStandby.currentTime) > 0.05) {
          currStandby.currentTime = 0;
        }
        currActive.style.transition = 'none';
        currActive.style.opacity = '1';
        currActive.style.zIndex = '1';

        currStandby.style.transition = 'none';
        currStandby.style.opacity = '0';
        currStandby.style.zIndex = '2';
        void currStandby.offsetWidth;

        currStandby.play().catch(() => {});
        currStandby.style.transition = `opacity ${CROSSFADE_DURATION_MS}ms linear`;
        currStandby.style.opacity = '1';

        swapTimerRef.current = window.setTimeout(() => {
          currActive.pause();
          currActive.currentTime = 0;
          currActive.style.transition = 'none';
          currActive.style.opacity = '0';
          currActive.style.zIndex = '2';

          currStandby.style.transition = 'none';
          currStandby.style.opacity = '1';
          currStandby.style.zIndex = '1';

          activeSlotRef.current = activeSlotRef.current === 'A' ? 'B' : 'A';
          crossfadingRef.current = false;
          swapTimerRef.current = null;
        }, CROSSFADE_DURATION_MS + 30);
      }

      rafId = requestAnimationFrame(monitor);
    };

    rafId = requestAnimationFrame(monitor);

    return () => {
      cancelAnimationFrame(rafId);
      if (swapTimerRef.current !== null) {
        window.clearTimeout(swapTimerRef.current);
        swapTimerRef.current = null;
      }
    };
  }, [isSealedLoopState, isVisible, reducedMotion]);

  // OPENING playback + 250ms crossfade from active sealed video
  useEffect(() => {
    if (reducedMotion || capsuleState !== 'OPENING') return;

    const openingEl = openingRef.current;
    if (!openingEl) return;

    hasEndedRef.current = false;
    setRevisitFrameReady(false);
    setOpeningVideoVisible(false);
    openingEl.preload = 'auto';

    if (!isVisible) {
      openingEl.pause();
      return;
    }

    if (openingEl.ended || openingEl.currentTime > 0.1) {
      openingEl.currentTime = 0;
    }

    const startCrossfade = () => {
      requestAnimationFrame(() => {
        setOpeningVideoVisible(true);
      });
      openingHandoffTimerRef.current = window.setTimeout(() => {
        videoARef.current?.pause();
        videoBRef.current?.pause();
      }, 270);
    };

    const onTimeUpdate = () => {
      onOpeningTimeUpdate(openingEl.currentTime);
    };

    const onEnded = () => {
      if (hasEndedRef.current) return;
      hasEndedRef.current = true;
      openingEl.pause();
      onOpeningEnded();
    };

    openingEl.addEventListener('timeupdate', onTimeUpdate);
    openingEl.addEventListener('ended', onEnded);

    const playPromise = openingEl.play();
    if (playPromise) {
      playPromise.then(startCrossfade).catch(() => {
        // Fallback if play was interrupted or skipped
        startCrossfade();
      });
    } else {
      startCrossfade();
    }

    return () => {
      openingEl.removeEventListener('timeupdate', onTimeUpdate);
      openingEl.removeEventListener('ended', onEnded);
      if (openingHandoffTimerRef.current !== null) {
        window.clearTimeout(openingHandoffTimerRef.current);
        openingHandoffTimerRef.current = null;
      }
    };
  }, [capsuleState, isVisible, onOpeningEnded, onOpeningTimeUpdate, reducedMotion]);

  // Freeze opening video on last frame when entering OPENED (either via playback end/skip OR revisit)
  useEffect(() => {
    if (reducedMotion || capsuleState !== 'OPENED') return;
    const openingEl = openingRef.current;
    if (!openingEl) return;

    videoARef.current?.pause();
    videoBRef.current?.pause();

    if (!startedAsRevisit) {
      // Arrived from OPENING (either naturally ended or skipped)
      const freezeAtEnd = () => {
        if (Number.isFinite(openingEl.duration) && openingEl.duration > 0.1) {
          if (openingEl.currentTime < openingEl.duration - 0.12) {
            openingEl.currentTime = Math.max(0, openingEl.duration - 0.04);
          }
        }
        openingEl.pause();
      };
      if (openingEl.readyState >= 1) {
        freezeAtEnd();
      }
      setOpeningVideoVisible(true);
      setRevisitFrameReady(true);
      return;
    }

    // Revisit: show opened-poster.webp first, seek opening video to last frame, then crossfade in
    setRevisitFrameReady(false);
    setOpeningVideoVisible(false);
    openingEl.preload = 'auto';

    const seekToLastFrame = () => {
      if (Number.isFinite(openingEl.duration) && openingEl.duration > 0.1) {
        openingEl.currentTime = Math.max(0, openingEl.duration - 0.04);
      }
    };

    const onSeeked = () => {
      openingEl.pause();
      setRevisitFrameReady(true);
      setOpeningVideoVisible(true);
    };

    openingEl.addEventListener('loadedmetadata', seekToLastFrame);
    openingEl.addEventListener('seeked', onSeeked);

    if (openingEl.readyState >= 1) {
      seekToLastFrame();
    } else {
      openingEl.load();
    }

    return () => {
      openingEl.removeEventListener('loadedmetadata', seekToLastFrame);
      openingEl.removeEventListener('seeked', onSeeked);
    };
  }, [capsuleState, reducedMotion, startedAsRevisit]);

  const showKenBurns = !reducedMotion && capsuleState === 'OPENED' && isVisible;

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0c0100] ${
        !isVisible ? 'motion-paused' : ''
      }`}
      aria-hidden="true"
    >
      {/* Ambient top & bottom umber radial glow filling portrait letterbox spaces */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(145, 73, 22, 0.18) 0%, rgba(26, 10, 2, 0.65) 48%, #0c0100 84%)',
        }}
      />

      {/* Camera move wrapper (shifts open capsule up toward top third over 1.8s) */}
      <div
        className="capsule-camera-layer absolute inset-0"
        data-opened={capsuleState === 'OPENED' ? 'true' : 'false'}
      >
        {/* Early-tap gentle shake + pointer parallax wrapper */}
        <motion.div
          key={shakeNonce}
          animate={
            shakeNonce > 0 && !reducedMotion
              ? {
                  x: [0, -7, 6, -4, 3, -1, 0],
                  rotate: [0, -0.55, 0.45, -0.3, 0.12, 0],
                }
              : { x: 0, rotate: 0 }
          }
          transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0"
        >
          <div ref={parallaxRef} className="absolute inset-0 will-change-transform">
            {/* Ken Burns layer active in OPENED state */}
            <div className={`absolute inset-0 ${showKenBurns ? 'ken-burns-active' : ''}`}>
              {/* Unified 16:9 stage frame so video and READY pulse share exact coordinate space */}
              <div className="capsule-stage-frame">
                {/* Base poster: sealed poster before open, opened poster on revisit/reduced-motion */}
                <img
                  src="/capsule/sealed-poster.webp"
                  alt=""
                  width={1920}
                  height={1080}
                  fetchPriority="high"
                  decoding="async"
                  className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
                    isOpenedOrOpening || sealedVideoReady ? 'opacity-0' : 'opacity-100'
                  }`}
                />

                {/* Opened poster: shown during reduced-motion open OR revisit while video seeks last frame */}
                <img
                  src="/capsule/opened-poster.webp"
                  alt=""
                  width={1920}
                  height={1080}
                  decoding="async"
                  className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
                    reducedMotion
                      ? isOpenedOrOpening
                        ? 'opacity-100'
                        : 'opacity-0'
                      : capsuleState === 'OPENED' && (!revisitFrameReady || startedAsRevisit)
                        ? 'opacity-100'
                        : 'opacity-0'
                  }`}
                />

                {!reducedMotion && (
                  <>
                    {/* Dual stacked sealed videos (no native loop attribute — 700ms crossfade loop).
                        Unmounted once OPENED so revisits never fetch sealed footage unnecessarily. */}
                    {capsuleState !== 'OPENED' && (
                      <>
                        <video
                          ref={videoARef}
                          muted
                          playsInline
                          preload="auto"
                          poster="/capsule/sealed-poster.webp"
                          onPlaying={() => setSealedVideoReady(true)}
                          onLoadedData={() => setSealedVideoReady(true)}
                          className="absolute inset-0 h-full w-full object-cover"
                          style={{ opacity: 1, zIndex: 1 }}
                        >
                          <source src="/capsule/sealed.webm" type="video/webm" />
                          <source src="/capsule/sealed.mp4" type="video/mp4" />
                        </video>

                        <video
                          ref={videoBRef}
                          muted
                          playsInline
                          preload="auto"
                          className="absolute inset-0 h-full w-full object-cover"
                          style={{ opacity: 0, zIndex: 2 }}
                        >
                          <source src="/capsule/sealed.webm" type="video/webm" />
                          <source src="/capsule/sealed.mp4" type="video/mp4" />
                        </video>
                      </>
                    )}

                    {/* Opening video (250ms crossfade on top of active sealed slot; freezes on last frame) */}
                    <video
                      ref={openingRef}
                      muted
                      playsInline
                      preload={shouldPreloadOpening || !isSealedLoopState ? 'auto' : 'none'}
                      className="absolute inset-0 h-full w-full object-cover"
                      style={{
                        zIndex: 4,
                        opacity: openingVideoVisible ? 1 : 0,
                        transition: startedAsRevisit && capsuleState === 'OPENED'
                          ? 'opacity 360ms ease-out'
                          : 'opacity 250ms ease-out',
                      }}
                    >
                      <source src="/capsule/opening.webm" type="video/webm" />
                      <source src="/capsule/opening.mp4" type="video/mp4" />
                    </video>
                  </>
                )}

                {/* READY state seam pulse overlay (anchored at capsule center 47%, 50% in video coords) */}
                {capsuleState === 'READY' && (
                  <div
                    className="ready-seam-pulse pointer-events-none absolute z-[5] h-[52%] w-[52%] rounded-full"
                    style={{
                      left: '47%',
                      top: '50%',
                      transform: 'translate3d(-50%, -50%, 0)',
                    }}
                  />
                )}

                {/* Soft glow swell when countdown automatically crosses 0 while page is open */}
                {justUnlocked && !reducedMotion && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: [0, 0.78, 0], scale: [0.85, 1.18, 1.28] }}
                    transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
                    className="pointer-events-none absolute z-[6] h-[60%] w-[60%] rounded-full"
                    style={{
                      left: '47%',
                      top: '50%',
                      transform: 'translate3d(-50%, -50%, 0)',
                      mixBlendMode: 'screen',
                      background:
                        'radial-gradient(circle, rgba(242, 202, 124, 0.65) 0%, rgba(217, 138, 43, 0.28) 45%, transparent 72%)',
                    }}
                  />
                )}

                {/* TODO(premium): Subtle custom engraving typography overlay on capsule when tier === 'premium' */}
                {engravingText && (
                  <div
                    className="pointer-events-none absolute z-[6] -rotate-[23deg] text-center font-display text-[11px] tracking-[0.26em] text-[#f2ca7c]/45 uppercase"
                    style={{
                      left: '48%',
                      top: '44%',
                      transform: 'translate(-50%, -50%)',
                    }}
                  >
                    {engravingText}
                  </div>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Subtle top and bottom ambient vignettes for crisp text legibility */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-[7] h-40 transition-opacity duration-700"
        style={{
          background:
            'linear-gradient(to bottom, rgba(12, 1, 0, 0.78) 0%, rgba(12, 1, 0, 0.32) 55%, transparent 100%)',
          opacity: capsuleState === 'OPENED' ? 0.5 : 0.9,
        }}
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[7] h-56 transition-opacity duration-700"
        style={{
          background:
            'linear-gradient(to top, rgba(12, 1, 0, 0.92) 0%, rgba(12, 1, 0, 0.55) 48%, transparent 100%)',
          opacity: capsuleState === 'OPENED' ? 0 : 1,
        }}
      />

      {/* OPENED dark umber gradient scrim over lower area for >= 4.5:1 letter contrast */}
      <div
        className="pointer-events-none absolute inset-0 z-[8] transition-opacity duration-1000"
        style={{
          opacity: capsuleState === 'OPENED' ? 1 : 0,
          background:
            'linear-gradient(to bottom, rgba(12, 1, 0, 0.14) 0%, rgba(12, 1, 0, 0.25) 26%, rgba(12, 1, 0, 0.78) 48%, rgba(12, 1, 0, 0.94) 72%, #0c0100 100%)',
        }}
      />
    </div>
  );
}

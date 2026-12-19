import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { CapsulePhotoClient, CapsuleTier, CapsuleUnlockedContent } from '../types/capsule';

interface OpenedExperienceProps {
  title: string;
  recipientName: string;
  senderName: string;
  openedDateLabel: string;
  tier: CapsuleTier;
  isPreview: boolean;
  startedAsRevisit: boolean;
  content: CapsuleUnlockedContent;
  hasMusic: boolean;
  isMuted: boolean;
  reducedMotion: boolean;
  onToggleMute: () => void;
  onReplayOpening: () => void;
  onSelectPhoto: (index: number) => void;
}

export function OpenedExperience({
  title,
  recipientName,
  senderName,
  openedDateLabel,
  tier,
  isPreview,
  startedAsRevisit,
  content,
  hasMusic,
  isMuted,
  reducedMotion,
  onToggleMute,
  onReplayOpening,
  onSelectPhoto,
}: OpenedExperienceProps) {
  const letterRef = useRef<HTMLElement | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);

  // Move focus to the letter panel when OPENED arrives
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      letterRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const visiblePhotos: CapsulePhotoClient[] =
    tier === 'basic'
      ? []
      : tier === 'standard'
        ? content.photos.slice(0, 6)
        : content.photos;

  const scrollStripBy = (dir: -1 | 1) => {
    const el = stripRef.current;
    if (!el) return;
    const step = Math.max(240, Math.round(el.clientWidth * 0.65));
    el.scrollBy({ left: dir * step, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const baseDelay = startedAsRevisit ? 0.08 : 0.45;

  return (
    <div className="relative z-10 min-h-dvh">
      {/* Top controls bar (anchored in the upper hero space so it never overlaps scrolled letter text) */}
      <nav
        aria-label="Capsule controls"
        className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4 py-4 sm:px-7 sm:py-6"
      >
        <div className="pointer-events-auto">
          {isPreview && (
            <span className="capsule-glass-pill inline-flex items-center rounded-full px-3 py-1.5 text-[0.625rem] font-medium tracking-[0.2em] text-[#e8b4a0] uppercase">
              Sender Preview
            </span>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2.5">
          {hasMusic && (
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Unmute background music' : 'Mute background music'}
              className="capsule-glass-pill inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium tracking-[0.14em] text-[#f6e7cf] uppercase transition-colors hover:border-[#f2ca7c]/55 hover:text-[#f2ca7c]"
            >
              {isMuted ? (
                <>
                  <VolumeX className="h-4 w-4 text-[#e8b4a0]" aria-hidden="true" />
                  <span className="hidden sm:inline">Muted</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4 text-[#f2ca7c]" aria-hidden="true" />
                  <span className="hidden sm:inline">Sound</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onReplayOpening}
            className="capsule-glass-pill inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-medium tracking-[0.14em] text-[#f6e7cf] uppercase transition-colors hover:border-[#f2ca7c]/55 hover:text-[#f2ca7c]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#f2ca7c]" aria-hidden="true" />
            <span>Replay the opening</span>
          </button>
        </div>
      </nav>

      {/* Main foreground content starting in calm lower space below the open capsule */}
      <main className="mx-auto flex w-full max-w-4xl flex-col px-4 pt-[40dvh] pb-16 sm:px-6 sm:pt-[42dvh] sm:pb-24 md:pt-[44dvh]">
        {/* Glass Letter Panel */}
        <motion.section
          ref={letterRef}
          tabIndex={-1}
          aria-labelledby="letter-title"
          initial={reducedMotion ? false : { opacity: 0, y: 42 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: reducedMotion ? 0.1 : 0.95,
            delay: reducedMotion ? 0 : baseDelay,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="capsule-glass-letter mx-auto w-full max-w-[44rem] rounded-[26px] px-6 py-8 outline-none focus-visible:ring-2 focus-visible:ring-[#f2ca7c] sm:px-10 sm:py-11 md:px-12 md:py-12"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d98a2b]/20 pb-4">
            <p className="text-[0.6875rem] font-medium tracking-[0.24em] text-[#f2ca7c] uppercase sm:text-xs">
              Opened {openedDateLabel}
            </p>
            <p className="text-[0.6875rem] font-medium tracking-[0.2em] text-[#e8b4a0] uppercase sm:text-xs">
              For {recipientName} · From {senderName}
            </p>
          </div>

          <h1
            id="letter-title"
            className="font-display mt-6 font-medium tracking-[-0.01em] text-[#f6e7cf]"
            style={{
              fontSize: 'clamp(1.85rem, 1.25rem + 2.2vw, 2.85rem)',
              lineHeight: 1.12,
              textWrap: 'balance',
            }}
          >
            {title}
          </h1>

          <div className="mt-6 max-w-[60ch] space-y-5 text-[0.97rem] leading-[1.82] font-light text-[#f6e7cf] sm:text-[1.0625rem]">
            {content.message.map((paragraph, index) => (
              <p key={index} style={{ textWrap: 'pretty' }}>
                {paragraph}
              </p>
            ))}
          </div>

          {/* Signature in display serif */}
          <div className="mt-8 border-t border-[#d98a2b]/20 pt-6">
            <p className="font-display text-2xl leading-snug font-medium whitespace-pre-line text-[#f2ca7c] italic sm:text-[1.75rem]">
              {content.signature}
            </p>
          </div>

          {/* TODO(premium): Render optional video message & multi-chapter reader here when tier === 'premium' */}
        </motion.section>

        {/* Horizontal scroll-snap strip of amber-framed keepsake photos (standard & premium) */}
        {visiblePhotos.length > 0 && (
          <motion.section
            aria-labelledby="keepsakes-heading"
            initial={reducedMotion ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: reducedMotion ? 0.1 : 0.75,
              delay: reducedMotion ? 0 : baseDelay + 0.35,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="mx-auto mt-10 w-full max-w-[54rem] sm:mt-14"
          >
            <div className="mb-4 flex items-end justify-between gap-4 px-1">
              <div>
                <p className="text-[0.6875rem] font-medium tracking-[0.24em] text-[#f2ca7c] uppercase">
                  Inside the Capsule
                </p>
                <h2
                  id="keepsakes-heading"
                  className="font-display mt-1 text-2xl font-medium text-[#f6e7cf] sm:text-3xl"
                >
                  Saved Moments
                </h2>
              </div>

              {visiblePhotos.length > 2 && (
                <div className="hidden items-center gap-2 sm:flex">
                  <button
                    type="button"
                    onClick={() => scrollStripBy(-1)}
                    aria-label="Scroll keepsakes left"
                    className="capsule-glass-pill inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-[#f6e7cf] transition-colors hover:border-[#f2ca7c]/55 hover:text-[#f2ca7c]"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollStripBy(1)}
                    aria-label="Scroll keepsakes right"
                    className="capsule-glass-pill inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-[#f6e7cf] transition-colors hover:border-[#f2ca7c]/55 hover:text-[#f2ca7c]"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            <div
              ref={stripRef}
              className="capsule-strip-scroll flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pt-2 pb-5 sm:gap-5"
            >
              {visiblePhotos.map((photo, index) => (
                <motion.div
                  key={photo.id}
                  initial={reducedMotion ? false : { opacity: 0, y: 30, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{
                    duration: reducedMotion ? 0 : 0.72,
                    delay: reducedMotion ? 0 : baseDelay + 0.48 + index * 0.11,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="w-[74vw] max-w-[17.5rem] shrink-0 snap-start sm:w-[17rem] md:w-[18.5rem]"
                >
                  <button
                    type="button"
                    onClick={() => onSelectPhoto(index)}
                    aria-label={`Open photo ${index + 1} of ${visiblePhotos.length}: ${photo.caption}`}
                    className="capsule-photo-card group flex w-full cursor-pointer flex-col overflow-hidden rounded-[20px] p-2.5 text-left"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[14px] bg-[#0c0100]">
                      <picture>
                        {photo.avifSrcSet && (
                          <source
                            type="image/avif"
                            srcSet={photo.avifSrcSet}
                            sizes="(max-width: 640px) 74vw, 300px"
                          />
                        )}
                        {photo.webpSrcSet && (
                          <source
                            type="image/webp"
                            srcSet={photo.webpSrcSet}
                            sizes="(max-width: 640px) 74vw, 300px"
                          />
                        )}
                        <img
                          src={photo.src}
                          alt={photo.alt}
                          width={photo.width}
                          height={photo.height}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                        />
                      </picture>
                    </div>

                    <div className="px-1.5 pt-3 pb-1.5">
                      {photo.takenOn && (
                        <p className="text-[0.625rem] font-medium tracking-[0.2em] text-[#f2ca7c] uppercase">
                          {photo.takenOn}
                        </p>
                      )}
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#f6e7cf]/90 sm:text-[0.8125rem]">
                        {photo.caption}
                      </p>
                    </div>
                  </button>
                </motion.div>
              ))}
            </div>
          </motion.section>
        )}
      </main>
    </div>
  );
}

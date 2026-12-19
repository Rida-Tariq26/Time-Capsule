import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { CapsulePhotoClient } from '../types/capsule';

interface PhotoLightboxProps {
  photos: CapsulePhotoClient[];
  activeIndex: number | null;
  reducedMotion: boolean;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
}

let cachedSupportsDisplayTransition: boolean | undefined;

function canTransitionDisplay(): boolean {
  if (cachedSupportsDisplayTransition !== undefined) return cachedSupportsDisplayTransition;
  if (
    typeof window === 'undefined' ||
    !window.CSS?.supports?.('transition-behavior', 'allow-discrete') ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  cachedSupportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return cachedSupportsDisplayTransition;
}

function supportsTopLayerExit(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.CSS?.supports?.('overlay', 'auto')) &&
    canTransitionDisplay()
  );
}

export function PhotoLightbox({
  photos,
  activeIndex,
  reducedMotion,
  onChangeIndex,
  onClose,
}: PhotoLightboxProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const closingRef = useRef(false);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const [, setTransitionNonce] = useState(0);

  const isOpen = activeIndex !== null && photos[activeIndex] !== undefined;
  const activePhoto = isOpen ? photos[activeIndex!] : null;

  const requestClose = useCallback(async () => {
    const dialog = dialogRef.current;
    if (!dialog || !dialog.open || closingRef.current) return;

    closingRef.current = true;

    if (!reducedMotion && !supportsTopLayerExit()) {
      dialog.setAttribute('data-closing', '');
      const animations = dialog.getAnimations({ subtree: true });
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise<void>((resolve) => window.setTimeout(resolve, 400)),
        ]);
      }
      dialog.removeAttribute('data-closing');
    }

    if (dialog.open) {
      dialog.close();
    }
    closingRef.current = false;
    onClose();
  }, [onClose, reducedMotion]);

  const goPrev = useCallback(() => {
    if (activeIndex === null || photos.length <= 1) return;
    setTransitionNonce((n) => n + 1);
    onChangeIndex((activeIndex - 1 + photos.length) % photos.length);
  }, [activeIndex, onChangeIndex, photos.length]);

  const goNext = useCallback(() => {
    if (activeIndex === null || photos.length <= 1) return;
    setTransitionNonce((n) => n + 1);
    onChangeIndex((activeIndex + 1) % photos.length);
  }, [activeIndex, onChangeIndex, photos.length]);

  // Open / close native modal dialog cleanly
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      closingRef.current = false;
      dialog.removeAttribute('data-closing');
      dialog.showModal();
      requestAnimationFrame(() => {
        closeBtnRef.current?.focus({ preventScroll: true });
      });
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Keyboard navigation + Safari light-dismiss fallback for closedby="any"
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !isOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      }
    };

    window.addEventListener('keydown', onKeyDown);

    let cleanupPointerFallback = () => {};
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const isOutside = (e: PointerEvent) => {
        const rect =
          surfaceRef.current?.getBoundingClientRect() ?? dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };
      let pressedOutside = false;
      const onDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) {
          void requestClose();
        }
      };
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
      cleanupPointerFallback = () => {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      };
    }

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      cleanupPointerFallback();
    };
  }, [goNext, goPrev, isOpen, requestClose]);

  const handleTouchStart = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch') return;
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleTouchEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch' || !swipeStartRef.current) return;
    const dx = e.clientX - swipeStartRef.current.x;
    const dy = e.clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.35) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={activePhoto ? 'lightbox-caption-heading' : undefined}
      onCancel={(e) => {
        e.preventDefault();
        void requestClose();
      }}
      onClose={() => {
        const dialog = dialogRef.current;
        if (dialog) {
          dialog.returnValue = '';
        }
        if (!closingRef.current) {
          onClose();
        }
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          void requestClose();
        }
      }}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="capsule-dialog"
    >
      {activePhoto && (
        <div
          ref={surfaceRef}
          onPointerDown={handleTouchStart}
          onPointerUp={handleTouchEnd}
          style={{ touchAction: 'pan-y' }}
          className="capsule-glass-modal relative mx-auto flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-[24px]"
        >
          {/* Top bar */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#d98a2b]/20 px-4 py-3 sm:px-6 sm:py-4">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-7 items-center rounded-full border border-[#d98a2b]/35 bg-[#240a00]/80 px-3 text-xs font-medium tracking-[0.16em] text-[#f2ca7c] tabular-nums">
                {String(activeIndex! + 1).padStart(2, '0')} / {String(photos.length).padStart(2, '0')}
              </span>
              {activePhoto.takenOn && (
                <span className="text-xs font-medium tracking-[0.18em] text-[#e8b4a0] uppercase">
                  {activePhoto.takenOn}
                </span>
              )}
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              autoFocus
              onClick={() => void requestClose()}
              aria-label="Close photo lightbox"
              className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#d98a2b]/25 bg-[#1a0a02]/70 text-[#f6e7cf] transition-colors hover:border-[#f2ca7c]/55 hover:text-[#f2ca7c]"
            >
              <X className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
          </div>

          {/* Uncropped photograph stage */}
          <div className="flex min-h-0 flex-1 items-center justify-center bg-[#0c0100]/75 p-4 sm:p-6">
            <picture className="flex max-h-[58dvh] w-full items-center justify-center">
              {activePhoto.avifSrcSet && (
                <source
                  type="image/avif"
                  srcSet={activePhoto.avifSrcSet}
                  sizes="(max-width: 768px) 92vw, 72vw"
                />
              )}
              {activePhoto.webpSrcSet && (
                <source
                  type="image/webp"
                  srcSet={activePhoto.webpSrcSet}
                  sizes="(max-width: 768px) 92vw, 72vw"
                />
              )}
              <img
                src={activePhoto.src}
                alt={activePhoto.alt}
                width={activePhoto.width}
                height={activePhoto.height}
                decoding="async"
                className="max-h-[58dvh] w-auto max-w-full rounded-[14px] object-contain shadow-[0_18px_48px_rgba(0,0,0,0.72)]"
              />
            </picture>
          </div>

          {/* Caption and Prev / Next footer */}
          <div className="flex shrink-0 flex-col gap-3 border-t border-[#d98a2b]/20 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <h1
              id="lightbox-caption-heading"
              className="max-w-[54ch] text-sm leading-relaxed font-normal text-[#f6e7cf] sm:text-[0.95rem]"
            >
              {activePhoto.caption}
            </h1>

            {photos.length > 1 && (
              <nav aria-label="Photo navigation" className="flex shrink-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous photo"
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[#d98a2b]/25 bg-[#1a0a02]/70 px-4 py-2 text-xs font-medium tracking-[0.14em] text-[#f6e7cf] uppercase transition-colors hover:border-[#f2ca7c]/55 hover:text-[#f2ca7c]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next photo"
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[#d98a2b]/25 bg-[#1a0a02]/70 px-4 py-2 text-xs font-medium tracking-[0.14em] text-[#f6e7cf] uppercase transition-colors hover:border-[#f2ca7c]/55 hover:text-[#f2ca7c]"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </nav>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}

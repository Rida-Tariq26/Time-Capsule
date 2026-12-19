import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { CapsuleStage } from './components/CapsuleStage';
import { EmberCanvas } from './components/EmberCanvas';
import { OpenedExperience } from './components/OpenedExperience';
import { OpeningOverlay } from './components/OpeningOverlay';
import { PhotoLightbox } from './components/PhotoLightbox';
import { ReadyOverlay } from './components/ReadyOverlay';
import { SealedOverlay } from './components/SealedOverlay';
import { capsuleConfig } from './config/capsule.config';
import { useBackgroundMusic } from './hooks/useBackgroundMusic';
import { useDocumentVisibility } from './hooks/useDocumentVisibility';
import { usePrefersReducedMotion } from './hooks/usePrefersReducedMotion';
import type {
  CapsuleApiResponse,
  CapsuleState,
  CapsuleUnlockedContent,
} from './types/capsule';
import { computeCountdown, formatOpenedStamp } from './utils/date';
import { readOpenedRecord, writeOpenedRecord } from './utils/storage';

const DAY_MS = 86_400_000;

export function App() {
  const reducedMotion = usePrefersReducedMotion();
  const isVisible = useDocumentVisibility();

  const musicConfig = capsuleConfig.tier === 'basic' ? undefined : capsuleConfig.music;
  const { hasMusic, isMuted, primeAudio, startWithFadeIn, toggleMute } =
    useBackgroundMusic(musicConfig);

  const [unlockAtIso, setUnlockAtIso] = useState<string>(capsuleConfig.unlockAt);
  const unlockAtMs = useMemo(() => Date.parse(unlockAtIso), [unlockAtIso]);

  // Authoritative server-time baseline: serverNow + (performance.now() - syncedAtPerf)
  // Using monotonic performance.now() makes the countdown immune to device clock tampering mid-session.
  const clockSyncRef = useRef<{ serverNow: number; perfNow: number } | null>(null);
  const getAuthoritativeNow = useCallback(() => {
    if (!clockSyncRef.current) return Date.now();
    return clockSyncRef.current.serverNow + (performance.now() - clockSyncRef.current.perfNow);
  }, []);

  const previewQuery = useMemo(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('preview');
  }, []);

  const [apiResolved, setApiResolved] = useState(false);
  const [serverLocked, setServerLocked] = useState<boolean>(() => Date.now() < unlockAtMs);
  const [isPreview, setIsPreview] = useState(false);
  const [unlockedContent, setUnlockedContent] = useState<CapsuleUnlockedContent | null>(null);

  // Avoid flashing "00:00:00:00" SEALED chrome during the brief /api/capsule check
  // when local time looks unlocked or ?preview= is present.
  const canRenderSealedBeforeApi = !previewQuery && Date.now() < unlockAtMs;

  const [capsuleState, setCapsuleState] = useState<CapsuleState>('SEALED');

  const [startedAsRevisit, setStartedAsRevisit] = useState(false);
  const [openedAtMs, setOpenedAtMs] = useState<number>(() => Date.now());
  const [justUnlocked, setJustUnlocked] = useState(false);

  const [countdown, setCountdown] = useState(() =>
    computeCountdown(unlockAtMs, getAuthoritativeNow()),
  );
  const [shakeNonce, setShakeNonce] = useState(0);
  const [earlyTapMessage, setEarlyTapMessage] = useState<string | null>(null);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const [showOpenedLine, setShowOpenedLine] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const earlyTapTimerRef = useRef<number | null>(null);
  const reducedMotionSkipRef = useRef<number | null>(null);

  // Sync document title & theme overrides from config
  useEffect(() => {
    document.title = `${capsuleConfig.title} · Time Capsule`;
    const root = document.documentElement;
    const t = capsuleConfig.theme;
    if (!t) return;
    if (t.umber950) root.style.setProperty('--umber-950', t.umber950);
    if (t.umber900) root.style.setProperty('--umber-900', t.umber900);
    if (t.umber800) root.style.setProperty('--umber-800', t.umber800);
    if (t.bronze) root.style.setProperty('--bronze', t.bronze);
    if (t.amber) root.style.setProperty('--amber', t.amber);
    if (t.amberGlow) root.style.setProperty('--amber-glow', t.amberGlow);
    if (t.amberLight) root.style.setProperty('--amber-light', t.amberLight);
    if (t.cream) root.style.setProperty('--cream', t.cream);
    if (t.roseGold) root.style.setProperty('--rose-gold', t.roseGold);
  }, []);

  const fetchCapsuleFromServer = useCallback(async (): Promise<CapsuleApiResponse> => {
    const endpoint = previewQuery
      ? `/api/capsule?preview=${encodeURIComponent(previewQuery)}`
      : '/api/capsule';

    const perfBefore = performance.now();
    const response = await fetch(endpoint, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    const perfAfter = performance.now();

    if (!response.ok) {
      throw new Error(`Unable to check seal status (${response.status})`);
    }

    const data = (await response.json()) as CapsuleApiResponse;
    const rttHalf = (perfAfter - perfBefore) / 2;
    clockSyncRef.current = {
      serverNow: data.serverNow + rttHalf,
      perfNow: perfAfter,
    };

    if (data.unlockAt && data.unlockAt !== unlockAtIso) {
      setUnlockAtIso(data.unlockAt);
    }

    return data;
  }, [previewQuery, unlockAtIso]);

  // Initial server clock sync & revisit check
  useEffect(() => {
    let active = true;

    fetchCapsuleFromServer()
      .then((data) => {
        if (!active) return;
        setApiResolved(true);
        setServerLocked(data.locked);

        if (!data.locked) {
          setIsPreview(data.preview);
          setUnlockedContent(data.content);

          const revisit = readOpenedRecord(capsuleConfig.slug);
          if (revisit) {
            setStartedAsRevisit(true);
            setOpenedAtMs(revisit.openedAt);
            setCapsuleState('OPENED');
          } else {
            setCapsuleState('READY');
          }
        } else {
          setCapsuleState('SEALED');
          setCountdown(computeCountdown(Date.parse(data.unlockAt), data.serverNow));
        }
      })
      .catch(() => {
        if (!active) return;
        setApiResolved(true);
        // Stay safely in SEALED if offline or API unavailable while locked
      });

    return () => {
      active = false;
    };
  }, [fetchCapsuleFromServer]);

  // Live 1-second countdown while SEALED, auto-switching to READY at zero
  useEffect(() => {
    if (capsuleState !== 'SEALED') return;

    const tick = () => {
      const now = getAuthoritativeNow();
      const next = computeCountdown(unlockAtMs, now);
      setCountdown(next);

      if (apiResolved && next.totalMs <= 0 && (!serverLocked || now >= unlockAtMs)) {
        // Countdown reached zero while page is open: trigger glow swell & fetch content
        setJustUnlocked(true);
        setServerLocked(false);
        setCapsuleState('READY');
        fetchCapsuleFromServer()
          .then((data) => {
            if (!data.locked) {
              setUnlockedContent(data.content);
              setIsPreview(data.preview);
            }
          })
          .catch(() => {});
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [apiResolved, capsuleState, fetchCapsuleFromServer, getAuthoritativeNow, serverLocked, unlockAtMs]);

  const handleTapSealedCapsule = useCallback(() => {
    setShakeNonce((n) => n + 1);
    const remainingMs = Math.max(0, unlockAtMs - getAuthoritativeNow());
    const days = Math.max(1, Math.ceil(remainingMs / DAY_MS));
    setEarlyTapMessage(`Not yet. ${days} ${days === 1 ? 'day remains' : 'days remain'}.`);

    if (earlyTapTimerRef.current !== null) {
      window.clearTimeout(earlyTapTimerRef.current);
    }
    earlyTapTimerRef.current = window.setTimeout(() => {
      setEarlyTapMessage(null);
      earlyTapTimerRef.current = null;
    }, 3400);
  }, [getAuthoritativeNow, unlockAtMs]);

  useEffect(() => {
    return () => {
      if (earlyTapTimerRef.current !== null) {
        window.clearTimeout(earlyTapTimerRef.current);
      }
      if (reducedMotionSkipRef.current !== null) {
        window.clearTimeout(reducedMotionSkipRef.current);
      }
    };
  }, []);

  const enterOpeningState = useCallback(
    (content: CapsuleUnlockedContent) => {
      setUnlockedContent(content);
      setStartedAsRevisit(false);
      setShowOpenedLine(false);
      const nowEpoch = Date.now();
      setOpenedAtMs(nowEpoch);
      setCapsuleState('OPENING');
      startWithFadeIn(2000);

      if (reducedMotion) {
        // Reduced motion skips video playback: brief crossfade poster, then enter OPENED
        setShowOpenedLine(true);
        reducedMotionSkipRef.current = window.setTimeout(() => {
          writeOpenedRecord(capsuleConfig.slug, nowEpoch);
          setCapsuleState('OPENED');
        }, 650);
      }
    },
    [reducedMotion, startWithFadeIn],
  );

  const handleOpenCapsule = useCallback(async () => {
    if (isUnlocking) return;
    setUnlockError(null);

    if (unlockedContent) {
      enterOpeningState(unlockedContent);
      return;
    }

    setIsUnlocking(true);
    try {
      const data = await fetchCapsuleFromServer();
      if (data.locked) {
        setServerLocked(true);
        setCapsuleState('SEALED');
        setCountdown(computeCountdown(Date.parse(data.unlockAt), data.serverNow));
        return;
      }
      setIsPreview(data.preview);
      enterOpeningState(data.content);
    } catch {
      setUnlockError('Could not reach the seal vault. Please try again in a moment.');
    } finally {
      setIsUnlocking(false);
    }
  }, [enterOpeningState, fetchCapsuleFromServer, isUnlocking, unlockedContent]);

  const handleOpeningTimeUpdate = useCallback((seconds: number) => {
    if (seconds >= 4.5) {
      setShowOpenedLine(true);
    }
  }, []);

  const handleOpeningEnded = useCallback(() => {
    writeOpenedRecord(capsuleConfig.slug, openedAtMs);
    setCapsuleState('OPENED');
  }, [openedAtMs]);

  const handleSkipOpening = useCallback(() => {
    if (reducedMotionSkipRef.current !== null) {
      window.clearTimeout(reducedMotionSkipRef.current);
      reducedMotionSkipRef.current = null;
    }
    writeOpenedRecord(capsuleConfig.slug, openedAtMs);
    setCapsuleState('OPENED');
  }, [openedAtMs]);

  const handleReplayOpening = useCallback(() => {
    if (reducedMotionSkipRef.current !== null) {
      window.clearTimeout(reducedMotionSkipRef.current);
      reducedMotionSkipRef.current = null;
    }
    setLightboxIndex(null);
    setStartedAsRevisit(false);
    setShowOpenedLine(false);
    primeAudio();
    setCapsuleState('OPENING');
    startWithFadeIn(2000);

    if (reducedMotion) {
      setShowOpenedLine(true);
      reducedMotionSkipRef.current = window.setTimeout(() => {
        setCapsuleState('OPENED');
      }, 650);
    }
  }, [primeAudio, reducedMotion, startWithFadeIn]);

  const shouldPreloadOpening =
    capsuleState !== 'SEALED' || countdown.totalMs <= DAY_MS;

  const openedDateLabel = formatOpenedStamp(openedAtMs);
  const engravingText =
    capsuleConfig.tier === 'premium' ? capsuleConfig.premium?.engravingText : undefined;

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-[#0c0100] text-[#f6e7cf]">
      <CapsuleStage
        capsuleState={capsuleState}
        reducedMotion={reducedMotion}
        isVisible={isVisible}
        shouldPreloadOpening={shouldPreloadOpening}
        startedAsRevisit={startedAsRevisit}
        shakeNonce={shakeNonce}
        justUnlocked={justUnlocked}
        engravingText={engravingText}
        onOpeningTimeUpdate={handleOpeningTimeUpdate}
        onOpeningEnded={handleOpeningEnded}
      />

      <EmberCanvas reducedMotion={reducedMotion} isPaused={!isVisible} />

      <AnimatePresence mode="wait">
        {capsuleState === 'SEALED' && (apiResolved || canRenderSealedBeforeApi) && (
          <SealedOverlay
            key="sealed"
            eyebrow={capsuleConfig.eyebrow ?? `For ${capsuleConfig.recipientName}`}
            title={capsuleConfig.title}
            sealedOn={capsuleConfig.sealedOn}
            unlockAt={unlockAtIso}
            countdown={countdown}
            earlyTapMessage={earlyTapMessage}
            reducedMotion={reducedMotion}
            onTapCapsule={handleTapSealedCapsule}
          />
        )}

        {capsuleState === 'READY' && (
          <ReadyOverlay
            key="ready"
            eyebrow={capsuleConfig.eyebrow ?? `For ${capsuleConfig.recipientName}`}
            title={capsuleConfig.title}
            isPreview={isPreview}
            isUnlocking={isUnlocking}
            errorMessage={unlockError}
            reducedMotion={reducedMotion}
            onPrimeAudio={primeAudio}
            onOpenCapsule={() => void handleOpenCapsule()}
          />
        )}

        {capsuleState === 'OPENING' && (
          <OpeningOverlay
            key="opening"
            openedDateLabel={openedDateLabel}
            showOpenedLine={showOpenedLine}
            reducedMotion={reducedMotion}
            onSkip={handleSkipOpening}
          />
        )}
      </AnimatePresence>

      {capsuleState === 'OPENED' && unlockedContent && (
        <OpenedExperience
          title={capsuleConfig.title}
          recipientName={capsuleConfig.recipientName}
          senderName={capsuleConfig.senderName}
          openedDateLabel={openedDateLabel}
          tier={capsuleConfig.tier}
          isPreview={isPreview}
          startedAsRevisit={startedAsRevisit}
          content={unlockedContent}
          hasMusic={hasMusic}
          isMuted={isMuted}
          reducedMotion={reducedMotion}
          onToggleMute={toggleMute}
          onReplayOpening={handleReplayOpening}
          onSelectPhoto={(idx) => setLightboxIndex(idx)}
        />
      )}

      {unlockedContent && unlockedContent.photos.length > 0 && (
        <PhotoLightbox
          photos={
            capsuleConfig.tier === 'basic'
              ? []
              : capsuleConfig.tier === 'standard'
                ? unlockedContent.photos.slice(0, 6)
                : unlockedContent.photos
          }
          activeIndex={lightboxIndex}
          reducedMotion={reducedMotion}
          onChangeIndex={(nextIdx) => setLightboxIndex(nextIdx)}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </div>
  );
}

export default App;

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CapsuleMusicConfig } from '../types/capsule';

interface UseBackgroundMusicReturn {
  hasMusic: boolean;
  isMuted: boolean;
  primeAudio: () => void;
  startWithFadeIn: (durationMs?: number) => void;
  toggleMute: () => void;
}

const TARGET_VOLUME = 0.42;

export function useBackgroundMusic(music?: CapsuleMusicConfig): UseBackgroundMusicReturn {
  const [hasMusic, setHasMusic] = useState<boolean>(Boolean(music?.url));
  const [isMuted, setIsMuted] = useState<boolean>(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const fadeRafRef = useRef<number>(0);
  const isMutedRef = useRef<boolean>(false);
  const startedRef = useRef<boolean>(false);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    if (!music?.url) {
      setHasMusic(false);
      return;
    }

    setHasMusic(true);
    const audio = new Audio();
    audio.src = music.url;
    audio.loop = true;
    audio.preload = 'metadata';
    audio.crossOrigin = 'anonymous';

    const onError = () => {
      setHasMusic(false);
    };

    audio.addEventListener('error', onError);
    audioRef.current = audio;

    return () => {
      cancelAnimationFrame(fadeRafRef.current);
      audio.removeEventListener('error', onError);
      audio.pause();
      audio.src = '';
      audioRef.current = null;
      if (ctxRef.current) {
        ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
        gainRef.current = null;
      }
      startedRef.current = false;
    };
  }, [music?.url]);

  const ensureAudioGraph = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || ctxRef.current) return;

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(audio);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, ctx.currentTime);
      source.connect(gain);
      gain.connect(ctx.destination);
      ctxRef.current = ctx;
      gainRef.current = gain;
    } catch {
      // Fallback cleanly to HTMLAudioElement.volume if Web Audio graph is restricted
    }
  }, []);

  /**
   * Call synchronously inside a user gesture (pointerdown/keydown/click) so iOS Safari
   * and desktop browsers unlock playback before any async fetch completes.
   */
  const primeAudio = useCallback(() => {
    if (!hasMusic || !audioRef.current) return;
    ensureAudioGraph();
    if (ctxRef.current && ctxRef.current.state === 'suspended') {
      ctxRef.current.resume().catch(() => {});
    }
    const audio = audioRef.current;
    if (audio.paused && !startedRef.current) {
      if (gainRef.current && ctxRef.current) {
        gainRef.current.gain.setValueAtTime(0, ctxRef.current.currentTime);
      } else {
        audio.volume = 0;
      }
      audio.play().catch(() => {});
    }
  }, [ensureAudioGraph, hasMusic]);

  const startWithFadeIn = useCallback(
    (durationMs = 2000) => {
      const audio = audioRef.current;
      if (!hasMusic || !audio) return;

      ensureAudioGraph();
      startedRef.current = true;
      cancelAnimationFrame(fadeRafRef.current);

      if (ctxRef.current && ctxRef.current.state === 'suspended') {
        ctxRef.current.resume().catch(() => {});
      }

      if (isMutedRef.current) {
        if (gainRef.current && ctxRef.current) {
          gainRef.current.gain.setValueAtTime(0, ctxRef.current.currentTime);
        } else {
          audio.volume = 0;
        }
        return;
      }

      if (audio.paused) {
        audio.play().catch(() => {});
      }

      if (gainRef.current && ctxRef.current) {
        const now = ctxRef.current.currentTime;
        gainRef.current.gain.cancelScheduledValues(now);
        gainRef.current.gain.setValueAtTime(gainRef.current.gain.value, now);
        gainRef.current.gain.linearRampToValueAtTime(TARGET_VOLUME, now + durationMs / 1000);
        return;
      }

      const startVol = audio.volume;
      const startTime = performance.now();
      const step = (now: number) => {
        if (!audioRef.current || isMutedRef.current) return;
        const progress = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - progress, 2);
        audioRef.current.volume = startVol + (TARGET_VOLUME - startVol) * eased;
        if (progress < 1) {
          fadeRafRef.current = requestAnimationFrame(step);
        }
      };
      fadeRafRef.current = requestAnimationFrame(step);
    },
    [ensureAudioGraph, hasMusic],
  );

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!hasMusic || !audio) return;

    setIsMuted((prev) => {
      const nextMuted = !prev;
      isMutedRef.current = nextMuted;

      if (nextMuted) {
        if (gainRef.current && ctxRef.current) {
          const now = ctxRef.current.currentTime;
          gainRef.current.gain.cancelScheduledValues(now);
          gainRef.current.gain.setTargetAtTime(0, now, 0.08);
        } else {
          audio.volume = 0;
        }
      } else {
        ensureAudioGraph();
        if (ctxRef.current && ctxRef.current.state === 'suspended') {
          ctxRef.current.resume().catch(() => {});
        }
        if (audio.paused) {
          audio.play().catch(() => {});
        }
        if (gainRef.current && ctxRef.current) {
          const now = ctxRef.current.currentTime;
          gainRef.current.gain.cancelScheduledValues(now);
          gainRef.current.gain.setTargetAtTime(TARGET_VOLUME, now, 0.14);
        } else {
          audio.volume = TARGET_VOLUME;
        }
      }

      return nextMuted;
    });
  }, [ensureAudioGraph, hasMusic]);

  return {
    hasMusic,
    isMuted,
    primeAudio,
    startWithFadeIn,
    toggleMute,
  };
}

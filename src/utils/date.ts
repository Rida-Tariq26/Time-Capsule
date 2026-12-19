export interface CountdownParts {
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export function computeCountdown(unlockAtMs: number, authoritativeNowMs: number): CountdownParts {
  const diff = Math.max(0, unlockAtMs - authoritativeNowMs);
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    totalMs: diff,
    days,
    hours,
    minutes,
    seconds,
  };
}

export function formatPad2(value: number): string {
  return String(Math.max(0, value)).padStart(2, '0');
}

export function formatSealedDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'long',
  }).format(date);
}

export function formatUnlockDateLocale(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(date);
}

export function formatOpenedStamp(epochMs: number): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'long',
  }).format(new Date(epochMs));
}

export function formatCountdownAccessible(parts: CountdownParts): string {
  if (parts.totalMs <= 0) {
    return 'Time capsule is ready to open.';
  }

  const IntlWithDuration = Intl as unknown as {
    DurationFormat?: new (
      locale?: string | string[],
      options?: { style?: 'long' | 'short' | 'narrow' | 'digital' },
    ) => {
      format: (duration: {
        days?: number;
        hours?: number;
        minutes?: number;
        seconds?: number;
      }) => string;
    };
  };

  if (typeof IntlWithDuration.DurationFormat === 'function') {
    const formatter = new IntlWithDuration.DurationFormat(undefined, { style: 'long' });
    return `${formatter.format({
      days: parts.days,
      hours: parts.hours,
      minutes: parts.minutes,
      seconds: parts.seconds,
    })} remaining until unlock.`;
  }

  const unit = (n: number, singular: string) => `${n} ${n === 1 ? singular : `${singular}s`}`;
  return `${unit(parts.days, 'day')}, ${unit(parts.hours, 'hour')}, ${unit(parts.minutes, 'minute')}, ${unit(parts.seconds, 'second')} remaining until unlock.`;
}

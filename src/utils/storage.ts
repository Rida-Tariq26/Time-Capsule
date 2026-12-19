const STORAGE_PREFIX = 'kindred-time-capsule:opened:';

export interface StoredOpenedRecord {
  openedAt: number;
}

export function readOpenedRecord(slug: string): StoredOpenedRecord | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${slug}`);
    if (!raw) return null;
    if (raw === '1') {
      return { openedAt: Date.now() };
    }
    const parsed = JSON.parse(raw) as Partial<StoredOpenedRecord>;
    if (typeof parsed.openedAt === 'number' && Number.isFinite(parsed.openedAt)) {
      return { openedAt: parsed.openedAt };
    }
    return { openedAt: Date.now() };
  } catch {
    return null;
  }
}

export function writeOpenedRecord(slug: string, openedAt = Date.now()): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      `${STORAGE_PREFIX}${slug}`,
      JSON.stringify({ openedAt } satisfies StoredOpenedRecord),
    );
  } catch {
    // Storage may be blocked in private browsing or strict security contexts; ignore cleanly.
  }
}

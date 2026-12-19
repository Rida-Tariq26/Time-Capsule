export type CapsuleTier = 'basic' | 'standard' | 'premium';

export type CapsuleState = 'SEALED' | 'READY' | 'OPENING' | 'OPENED';

export interface CapsuleThemeOverrides {
  umber950?: string;
  umber900?: string;
  umber800?: string;
  bronze?: string;
  amber?: string;
  amberGlow?: string;
  amberLight?: string;
  cream?: string;
  roseGold?: string;
}

export interface CapsuleMusicConfig {
  url: string;
  title?: string;
}

export interface CapsulePremiumFlags {
  /** TODO(premium): Render an inline or modal video message after the letter. */
  videoMessage?: boolean;
  /** TODO(premium): Support multiple message chapters with independent unlockAt timestamps. */
  chapters?: boolean;
  /** TODO(premium): Require an optional passphrase verified by /api/capsule before returning content. */
  passwordGate?: boolean;
  /** TODO(premium): Render subtle custom engraving typography overlaid on the capsule surface. */
  engravingText?: string;
}

/**
 * Client-safe configuration.
 * Keep ALL secret gift content (message paragraphs, photos, captions, intimate signature)
 * out of this file; put secret content in `server/capsule.content.ts` or CAPSULE_CONTENT_JSON.
 */
export interface CapsuleConfig {
  /** Unique capsule slug used to scope the localStorage "opened" flag per gift order. */
  slug: string;
  recipientName: string;
  senderName: string;
  title: string;
  eyebrow?: string;
  /** ISO 8601 date/time with timezone offset when the capsule was sealed. */
  sealedOn: string;
  /** ISO 8601 date/time with timezone offset when the capsule unlocks. */
  unlockAt: string;
  tier: CapsuleTier;
  music?: CapsuleMusicConfig;
  /**
   * Optional client-safe signature fallback.
   * For sealed secrecy, leave `undefined` here and define `signature` in `server/capsule.content.ts`.
   */
  signature?: string;
  theme?: CapsuleThemeOverrides;
  premium?: CapsulePremiumFlags;
}

export interface CapsulePhotoClient {
  id: string;
  /** Fallback image URL (JPEG/PNG). */
  src: string;
  avifSrcSet?: string;
  webpSrcSet?: string;
  width: number;
  height: number;
  caption: string;
  alt: string;
  takenOn?: string;
}

export interface CapsuleChapterClient {
  id: string;
  title: string;
  unlockAt: string;
  locked: boolean;
  message?: string[];
}

export interface CapsuleUnlockedContent {
  message: string[];
  signature: string;
  photos: CapsulePhotoClient[];
  /** TODO(premium): Optional video message URL returned post-unlock. */
  videoMessageUrl?: string;
  /** TODO(premium): Multi-chapter payloads returned post-unlock. */
  chapters?: CapsuleChapterClient[];
}

export type CapsuleApiResponse =
  | {
      locked: true;
      unlockAt: string;
      serverNow: number;
    }
  | {
      locked: false;
      unlockAt: string;
      serverNow: number;
      preview: boolean;
      content: CapsuleUnlockedContent;
    };

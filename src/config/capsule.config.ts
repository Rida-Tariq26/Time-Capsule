import type { CapsuleConfig } from '../types/capsule.js';

/**
 * SINGLE SOURCE OF TRUTH (Client-Safe Metadata)
 * ---------------------------------------------------------------------------
 * Edit this file for a new Kindred Web Gifts order.
 * Do NOT put the secret message, photo URLs/captions, or intimate closing
 * signature here — those live in `server/capsule.content.ts` (or in the
 * `CAPSULE_CONTENT_JSON` environment variable) so they are never bundled into
 * the client JavaScript before `unlockAt`.
 */
export const capsuleConfig: CapsuleConfig = {
  slug: 'maya-turn-of-the-year-2027',
  recipientName: 'Maya',
  senderName: 'Julian',
  eyebrow: 'A Time Capsule · For Maya',
  title: 'For the Turn of the Year',

  // ISO 8601 timestamps with explicit timezone offsets
  sealedOn: '2026-11-14T21:30:00+05:00',
  unlockAt: '2026-12-19T17:00:00+05:00',

  // Tier controls what unlocked features are active:
  // - 'basic':    message + unlock date
  // - 'standard': message + unlock date + up to 6 photos + optional music
  // - 'premium':  stubbed flags below (TODO)
  tier: 'standard',

  // Optional background audio stored in `public/capsule/music.mp3`.
  // Leave undefined when no music file is present; the build works without audio.
  // music: {
  //   url: '/capsule/music.mp3',
  //   title: 'Amber Nocturne',
  // },

  // Optional client-safe signature fallback; leave undefined so the real
  // signature stays sealed server-side in `server/capsule.content.ts`.
  signature: undefined,

  // Optional palette overrides (defaults are defined as CSS tokens in src/index.css)
  theme: undefined,

  // Stubbed premium features — not active unless tier === 'premium'
  premium: {
    // TODO(premium): Wire video message player in OpenedView when enabled.
    videoMessage: false,
    // TODO(premium): Support staggered multi-chapter message unlocks in /api/capsule.
    chapters: false,
    // TODO(premium): Add passphrase verification modal before unlock fetch.
    passwordGate: false,
    // TODO(premium): Render subtle metallic engraving overlay on the capsule surface.
    engravingText: undefined,
  },
};

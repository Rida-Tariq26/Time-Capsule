export interface ServerCapsulePhoto {
  id: string;
  /**
   * Asset slug matching generated responsive variants in `server/capsule-assets/`:
   * `<slug>-480w.avif`, `<slug>-960w.avif`, `<slug>-480w.webp`, `<slug>-960w.webp`,
   * `<slug>-480w.jpg`, `<slug>-960w.jpg`.
   * Kept outside `public/` so photos are gated by `/api/capsule` until unlock.
   */
  assetSlug?: string;
  /**
   * Optional direct URL (for external signed storage or non-guessable `public/` paths).
   * Used if `assetSlug` is omitted.
   */
  src?: string;
  avifSrcSet?: string;
  webpSrcSet?: string;
  width: number;
  height: number;
  caption: string;
  alt: string;
  takenOn?: string;
}

export interface ServerCapsuleContent {
  message: string[];
  signature: string;
  photos: ServerCapsulePhoto[];
  /** TODO(premium): Optional video message URL returned after unlock when tier === 'premium'. */
  videoMessageUrl?: string;
  /** TODO(premium): Independent timed chapters inside one capsule when tier === 'premium'. */
  chapters?: Array<{
    id: string;
    title: string;
    unlockAt: string;
    message: string[];
  }>;
}

/**
 * SERVER-SIDE ONLY CONTENT
 * ---------------------------------------------------------------------------
 * Never import this file from client-side components (`src/`).
 * It is read exclusively by `api/capsule.ts` (and the local dev API plugin),
 * or overridden at runtime via the `CAPSULE_CONTENT_JSON` environment variable.
 */
export const CAPSULE_SECRET_CONTENT: ServerCapsuleContent = {
  message: [
    'We spent so much of this autumn rushing between platforms and half-finished conversations that I wanted to set a few quiet minutes aside somewhere the calendar could not hurry them away.',
    'When you open this at midnight, remember the small things that actually carried us through the year: the bench under the cedars where the morning light always arrived a little late, the rain on the cafe window while we let two espressos go cold, and how effortlessly you make ordinary hours feel worth keeping.',
    'Nothing grand needed to happen on those days for them to stay bright in my head. Even the wrong turns and delayed evening trains turned into the moments I found myself replaying weeks later.',
    'Whatever this new year asks of you, carry the quiet certainty that someone in your corner has been cheering for every step long before the clock struck twelve.',
  ],
  signature: 'With all the warmth I saved for midnight,\nJulian',
  photos: [
    {
      id: 'photo-1',
      assetSlug: 'river-walk',
      width: 960,
      height: 720,
      takenOn: 'October 19',
      caption: 'Wet cobblestones along the river after the first October rain.',
      alt: 'Autumn river promenade at dusk with warm vintage streetlamps reflecting across rain-slicked cobblestones and fallen leaves',
    },
    {
      id: 'photo-2',
      assetSlug: 'rainy-cafe',
      width: 864,
      height: 1152,
      takenOn: 'November 2',
      caption: 'Two espressos, a candle, and the evening I first sealed this note.',
      alt: 'Dark oak cafe table beside a rain-streaked window at night holding two ceramic espresso cups, a fountain pen, a wax-sealed cream envelope, and a lit candle',
    },
    {
      id: 'photo-3',
      assetSlug: 'coastal-train',
      width: 960,
      height: 720,
      takenOn: 'November 11',
      caption: 'Last light over the coast from the 5:15 carriage window.',
      alt: 'View through a wooden vintage train carriage window overlooking misty coastal hills lit in golden sunset light with a brass luggage rack reflected in the glass',
    },
    {
      id: 'photo-4',
      assetSlug: 'lantern-courtyard',
      width: 960,
      height: 960,
      takenOn: 'November 28',
      caption: 'Lanterns rising above the stone courtyard before the winter frost.',
      alt: 'Warm glowing amber paper lanterns drifting above a quiet shadowed stone courtyard garden framed by dark trees at twilight',
    },
    {
      id: 'photo-5',
      assetSlug: 'cedar-bench',
      width: 864,
      height: 1152,
      takenOn: 'December 6',
      caption: 'Our quiet cedar bench when the morning sun finally cleared the trees.',
      alt: 'Early morning sunbeams slanting through tall cedar trunks onto a weathered wooden park bench scattered with crisp amber autumn leaves',
    },
  ],
  // TODO(premium): Populate when tier === 'premium' and videoMessage flag is active.
  videoMessageUrl: undefined,
  // TODO(premium): Populate timed chapters when tier === 'premium' and chapters flag is active.
  chapters: undefined,
};

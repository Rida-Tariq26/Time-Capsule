# Time Capsule — Kindred Web Gifts

A cinematic, time-locked keepsake web experience built with Vite, React, TypeScript, Tailwind CSS v4, and Framer Motion, designed for deployment on Vercel with one serverless function (`/api/capsule`).

The capsule stays sealed inside a glowing bronze reliquary until the sender's chosen `unlockAt` timestamp (verified server-side), then opens through an interactive press-and-hold ritual into the revealed letter and keepsake photo strip.

---

## Project Structure

```text
├── api/
│   └── capsule.ts                # Single Vercel serverless function (GET /api/capsule)
├── public/
│   ├── capsule/
│   │   ├── sealed.mp4 / .webm    # Closed capsule loop sources
│   │   ├── sealed-poster.webp    # First frame poster for instant LCP & reduced-motion
│   │   ├── opening.mp4 / .webm   # Opening ceremony sources
│   │   ├── opened-poster.webp    # Last frame poster for revisits & reduced-motion
│   │   └── music.mp3             # Optional background audio (not required)
│   └── favicon.svg
├── server/
│   ├── capsule-assets/           # Gated keepsake photos (AVIF, WebP, JPG) served post-unlock
│   ├── capsule.content.ts        # Secret server-side message, signature, and photo metadata
│   └── capsuleHandler.ts         # Shared request handler for Vercel & local Vite dev/preview
├── src/
│   ├── config/
│   │   └── capsule.config.ts     # Single source of truth for non-secret order config
│   ├── components/
│   │   ├── CapsuleStage.tsx      # Dual-video crossfade loop, parallax, opening handoff, camera move
│   │   ├── EmberCanvas.tsx       # Additive rising amber particle layer
│   │   ├── SealedOverlay.tsx     # Countdown pill, early-tap shake, accessible live region
│   │   ├── ReadyOverlay.tsx      # Seam pulse, 1.2s hold ring + fallback Open button
│   │   ├── OpeningOverlay.tsx    # "Opened {date}" stamp & skip control
│   │   ├── OpenedExperience.tsx  # Rising glass letter panel & horizontal scroll-snap photo strip
│   │   └── PhotoLightbox.tsx     # Native <dialog> modal with Esc, arrows, swipe, light-dismiss
│   ├── hooks/
│   ├── types/
│   └── utils/
├── vercel.json                   # Packages server/capsule-assets/** with api/capsule.ts
└── vite.config.ts
```

---

## Customizing for a New Order

All sender content is separated into two files so application code never needs editing for a new gift:

### 1. Client-safe metadata (`src/config/capsule.config.ts`)

Edit `capsuleConfig` with non-secret order fields:
- `slug`: unique identifier per gift order (scopes the `localStorage` opened flag).
- `recipientName`, `senderName`, `eyebrow`, `title`.
- `sealedOn` and `unlockAt`: ISO 8601 strings with explicit timezone offsets (e.g. `2027-01-01T00:00:00+05:00`).
- `tier`: `'basic'` (message + unlock date), `'standard'` (+ up to 6 photos + optional background music), or `'premium'` (stubbed behind feature flags with `TODO(premium)` markers).
- `music`: optional `{ url: '/capsule/music.mp3', title: '...' }`. Place `music.mp3` in `public/capsule/`, or omit `music` entirely.
- `theme`: optional CSS token overrides (`umber950`, `umber900`, `umber800`, `bronze`, `amber`, `amberGlow`, `amberLight`, `cream`, `roseGold`).

> Never place the letter paragraphs, photo captions/URLs, or private closing signature in `src/config/capsule.config.ts`.

### 2. Secret content (`server/capsule.content.ts`)

Put the private keepsake content inside `CAPSULE_SECRET_CONTENT` (or supply it via the `CAPSULE_CONTENT_JSON` environment variable in Vercel):
- `message`: array of paragraphs.
- `signature`: closing signature (supports multi-line `\n`).
- `photos`: up to 6 photos in `standard` tier.

---

## Adding Photos

1. Export responsive sizes (`480w` and `960w`) in `AVIF`, `WebP`, and `JPG` using a shared slug:
   - `<slug>-480w.avif`, `<slug>-960w.avif`
   - `<slug>-480w.webp`, `<slug>-960w.webp`
   - `<slug>-480w.jpg`, `<slug>-960w.jpg`
2. Place them inside `server/capsule-assets/` (outside `public/`, so Vite does not copy them into static `dist/` assets).
3. Add each entry to `CAPSULE_SECRET_CONTENT.photos` in `server/capsule.content.ts` with `id`, `assetSlug`, `width`, `height`, `caption`, `alt`, and optional `takenOn`.
   - Alternatively, you can store photos on external signed storage or non-guessable paths and use `src` / `avifSrcSet` / `webpSrcSet` directly on the photo object in `server/capsule.content.ts`.

---

## Local Development & Previewing Before `unlockAt`

```bash
npm install
npm run dev
```

- **Normal visit (`http://localhost:5173/`)**: Shows `SEALED` if `Date.now() < unlockAt`, using server clock synchronization from `/api/capsule`.
- **Sender preview in dev (`http://localhost:5173/?preview=1`)**: Bypasses the date lock **only** when running `npm run dev` (`allowDevPreview1: true` / `NODE_ENV=development`).
- **Production / `npm run preview`**: `?preview=1` is **rejected** unless `PREVIEW_KEY` is explicitly configured in the environment and passed as `?preview=<PREVIEW_KEY>`.

---

## Deploying to Vercel

1. Push the repository to a **private** Git repository (recommended if storing content in `server/capsule.content.ts`), or keep the repo public and supply secret content via Vercel environment variables (see below).
2. Create a Vercel project using the **Vite** preset:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Set environment variables in Vercel Project Settings:
   - `PREVIEW_KEY`: a long random secret so the sender can test `https://your-capsule.vercel.app/?preview=<PREVIEW_KEY>` prior to `unlockAt`.
   - Optional `CAPSULE_UNLOCK_AT`: override `unlockAt` without re-editing config.
   - Optional `CAPSULE_CONTENT_JSON`: JSON payload `{ "message": [...], "signature": "...", "photos": [...] }` to store secret text outside git.
4. `vercel.json` ensures `server/capsule-assets/**` is bundled alongside `api/capsule.ts`.

---

## Sealing Architecture & Limitations

### What this protects against
- **Client bundle inspection**: Secret message paragraphs, photo metadata, captions, and closing signature are omitted from `dist/` and only returned by `GET /api/capsule` after `Date.now() >= unlockAt` (or a valid preview key).
- **Device clock tampering**: The client uses `serverNow` from `GET /api/capsule` paired with monotonic `performance.now()` to drive the countdown, and the server independently enforces `Date.now() >= unlockAt` before returning content or serving `/api/capsule?asset=...` bytes (`403` when locked).
- **Unintended CDN caching**: `/api/capsule` responds with `Cache-Control: no-store, max-age=0`, and preview assets return `Cache-Control: private, no-store, max-age=0`.
- **Pre-unlock photo enumeration**: Photos in `server/capsule-assets/` are not placed in `public/` and return `403` until unlocked.

### What this does NOT protect against
- **Public source repositories**: If you commit `server/capsule.content.ts` or `server/capsule-assets/` to a **public** GitHub repository, anyone who reads the repository history can read the secret message or download the images. Use a **private repository** or store text in `CAPSULE_CONTENT_JSON` + signed external photo URLs if the repo must be public.
- **Anyone holding `PREVIEW_KEY` or Vercel dashboard access**: The sender preview link (`?preview=<PREVIEW_KEY>`) intentionally bypasses the date gate, and anyone with access to the Vercel deployment environment can inspect environment variables or function files.
- **Post-unlock sharing**: Once `unlockAt` passes (or a recipient saves the unlocked payload/URLs), the content is intentionally readable by anyone visiting the URL (unless a `tier: "premium"` passphrase gate is implemented).

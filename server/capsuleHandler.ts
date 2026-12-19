import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { capsuleConfig } from '../src/config/capsule.config.js';
import type {
  CapsuleApiResponse,
  CapsuleChapterClient,
  CapsulePhotoClient,
} from '../src/types/capsule.js';
import {
  CAPSULE_SECRET_CONTENT,
  type ServerCapsuleContent,
  type ServerCapsulePhoto,
} from './capsule.content.js';

const ASSET_DIR = path.resolve(process.cwd(), 'server', 'capsule-assets');

const MIME_BY_EXT: Record<string, string> = {
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
};

function timingSafeMatch(candidate: string, secret: string): boolean {
  const a = Buffer.from(candidate, 'utf8');
  const b = Buffer.from(secret, 'utf8');
  if (a.length !== b.length) {
    // Still perform a dummy comparison against itself to keep execution balanced
    crypto.timingSafeEqual(b, b);
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

function getSecretContent(): ServerCapsuleContent {
  const rawEnv = process.env.CAPSULE_CONTENT_JSON;
  if (rawEnv && rawEnv.trim().length > 0) {
    try {
      const parsed = JSON.parse(rawEnv) as Partial<ServerCapsuleContent>;
      return {
        message: Array.isArray(parsed.message) ? parsed.message : CAPSULE_SECRET_CONTENT.message,
        signature:
          typeof parsed.signature === 'string'
            ? parsed.signature
            : CAPSULE_SECRET_CONTENT.signature,
        photos: Array.isArray(parsed.photos) ? parsed.photos : CAPSULE_SECRET_CONTENT.photos,
        videoMessageUrl: parsed.videoMessageUrl,
        chapters: parsed.chapters,
      };
    } catch {
      // Fall back to server/capsule.content.ts if env JSON is malformed
    }
  }
  return CAPSULE_SECRET_CONTENT;
}

function buildAllowedAssetsMap(photos: ServerCapsulePhoto[]): Map<string, string> {
  const allowed = new Map<string, string>();
  const variants = [
    ['480w.avif', '.avif'],
    ['960w.avif', '.avif'],
    ['480w.webp', '.webp'],
    ['960w.webp', '.webp'],
    ['480w.jpg', '.jpg'],
    ['960w.jpg', '.jpg'],
  ] as const;

  for (const photo of photos) {
    if (!photo.assetSlug) continue;
    const cleanSlug = path.basename(photo.assetSlug);
    for (const [suffix, ext] of variants) {
      const filename = `${cleanSlug}-${suffix}`;
      allowed.set(filename, MIME_BY_EXT[ext] ?? 'application/octet-stream');
    }
  }
  return allowed;
}

function mapPhotosForClient(
  photos: ServerCapsulePhoto[],
  tier: string,
  previewQueryValue: string | null,
): CapsulePhotoClient[] {
  if (tier === 'basic') {
    return [];
  }

  const limited = tier === 'standard' ? photos.slice(0, 6) : photos;
  const previewSuffix = previewQueryValue
    ? `&preview=${encodeURIComponent(previewQueryValue)}`
    : '';

  return limited.map((photo) => {
    if (photo.assetSlug) {
      const slug = encodeURIComponent(path.basename(photo.assetSlug));
      const maxW = Math.min(photo.width, 960);
      return {
        id: photo.id,
        src: `/api/capsule?asset=${slug}-960w.jpg${previewSuffix}`,
        avifSrcSet: `/api/capsule?asset=${slug}-480w.avif${previewSuffix} 480w, /api/capsule?asset=${slug}-960w.avif${previewSuffix} ${maxW}w`,
        webpSrcSet: `/api/capsule?asset=${slug}-480w.webp${previewSuffix} 480w, /api/capsule?asset=${slug}-960w.webp${previewSuffix} ${maxW}w`,
        width: photo.width,
        height: photo.height,
        caption: photo.caption,
        alt: photo.alt,
        takenOn: photo.takenOn,
      };
    }

    return {
      id: photo.id,
      src: photo.src ?? '',
      avifSrcSet: photo.avifSrcSet,
      webpSrcSet: photo.webpSrcSet,
      width: photo.width,
      height: photo.height,
      caption: photo.caption,
      alt: photo.alt,
      takenOn: photo.takenOn,
    };
  });
}

function mapChaptersForClient(
  content: ServerCapsuleContent,
  serverNow: number,
  isAuthorizedPreview: boolean,
): CapsuleChapterClient[] | undefined {
  // TODO(premium): Full multi-chapter experience when tier === 'premium' && capsuleConfig.premium?.chapters
  if (capsuleConfig.tier !== 'premium' || !capsuleConfig.premium?.chapters || !content.chapters) {
    return undefined;
  }
  return content.chapters.map((chapter) => {
    const chapterUnlockMs = Date.parse(chapter.unlockAt);
    const unlocked = isAuthorizedPreview || (!Number.isNaN(chapterUnlockMs) && serverNow >= chapterUnlockMs);
    return {
      id: chapter.id,
      title: chapter.title,
      unlockAt: chapter.unlockAt,
      locked: !unlocked,
      message: unlocked ? chapter.message : undefined,
    };
  });
}

function sendJson(res: ServerResponse, statusCode: number, body: unknown, cacheControl: string) {
  const payload = JSON.stringify(body);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cacheControl);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(payload);
}

export interface HandleCapsuleOptions {
  /**
   * True ONLY when invoked from Vite's local dev server (`vite dev`).
   * Must remain false in `vite preview` and production Vercel serverless functions.
   */
  allowDevPreview1?: boolean;
}

export async function handleCapsuleRequest(
  req: IncomingMessage,
  res: ServerResponse,
  options: HandleCapsuleOptions = {},
): Promise<void> {
  const method = (req.method ?? 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    sendJson(res, 405, { error: 'Method not allowed' }, 'no-store, max-age=0');
    return;
  }

  const host = req.headers.host ?? 'localhost';
  const url = new URL(req.url ?? '/api/capsule', `http://${host}`);

  const previewParam = url.searchParams.get('preview');
  const assetParam = url.searchParams.get('asset');

  const isDevEnvironment =
    Boolean(options.allowDevPreview1) ||
    process.env.NODE_ENV === 'development' ||
    process.env.VERCEL_ENV === 'development';

  const configuredPreviewKey = process.env.PREVIEW_KEY;
  const isAuthorizedPreview = Boolean(
    previewParam &&
      ((isDevEnvironment && previewParam === '1') ||
        (configuredPreviewKey &&
          configuredPreviewKey.length > 0 &&
          timingSafeMatch(previewParam, configuredPreviewKey))),
  );

  const unlockAt = process.env.CAPSULE_UNLOCK_AT || capsuleConfig.unlockAt;
  const unlockAtMs = Date.parse(unlockAt);
  const serverNow = Date.now();
  const timeUnlocked = !Number.isNaN(unlockAtMs) && serverNow >= unlockAtMs;
  const isUnlocked = timeUnlocked || isAuthorizedPreview;

  // 1. Asset serving mode (`GET /api/capsule?asset=<filename>`)
  if (assetParam !== null) {
    if (!isUnlocked) {
      sendJson(
        res,
        403,
        { locked: true, unlockAt, serverNow } satisfies CapsuleApiResponse,
        'no-store, max-age=0',
      );
      return;
    }

    const content = getSecretContent();
    const allowedAssets = buildAllowedAssetsMap(
      capsuleConfig.tier === 'basic'
        ? []
        : capsuleConfig.tier === 'standard'
          ? content.photos.slice(0, 6)
          : content.photos,
    );

    const safeName = path.basename(assetParam);
    const mimeType = allowedAssets.get(safeName);
    if (!mimeType || safeName !== assetParam) {
      sendJson(res, 404, { error: 'Asset not found' }, 'no-store, max-age=0');
      return;
    }

    const filePath = path.join(ASSET_DIR, safeName);
    try {
      const fileBytes = await fs.readFile(filePath);
      res.statusCode = 200;
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Content-Length', String(fileBytes.byteLength));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader(
        'Cache-Control',
        timeUnlocked ? 'private, max-age=3600' : 'private, no-store, max-age=0',
      );
      if (method === 'HEAD') {
        res.end();
      } else {
        res.end(fileBytes);
      }
    } catch {
      sendJson(res, 404, { error: 'Asset unavailable' }, 'no-store, max-age=0');
    }
    return;
  }

  // 2. Capsule state & content mode (`GET /api/capsule`)
  if (!isUnlocked) {
    const lockedResponse: CapsuleApiResponse = {
      locked: true,
      unlockAt,
      serverNow,
    };
    sendJson(res, 200, lockedResponse, 'no-store, max-age=0');
    return;
  }

  const content = getSecretContent();
  const previewTokenForAssets = isAuthorizedPreview && !timeUnlocked ? previewParam : null;

  const unlockedResponse: CapsuleApiResponse = {
    locked: false,
    unlockAt,
    serverNow,
    preview: isAuthorizedPreview && !timeUnlocked,
    content: {
      message: content.message,
      signature: content.signature || capsuleConfig.signature || capsuleConfig.senderName,
      photos: mapPhotosForClient(content.photos, capsuleConfig.tier, previewTokenForAssets),
      videoMessageUrl:
        capsuleConfig.tier === 'premium' && capsuleConfig.premium?.videoMessage
          ? content.videoMessageUrl
          : undefined,
      chapters: mapChaptersForClient(content, serverNow, isAuthorizedPreview),
    },
  };

  sendJson(res, 200, unlockedResponse, 'no-store, max-age=0');
}

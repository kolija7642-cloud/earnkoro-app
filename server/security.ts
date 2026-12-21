import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000; // Asia/Dhaka is permanently UTC+6 (no DST)

export function createSalt(): string {
  return crypto.randomBytes(16).toString('hex');
}

export function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashPassword(password, salt), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

export function normalizeBdMobile(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  let cleaned = raw.trim().replace(/[\s\-+]/g, '');
  if (!/^\d+$/.test(cleaned)) {
    cleaned = cleaned.replace(/\D/g, '');
  }
  if (cleaned.startsWith('8801') && cleaned.length === 13) {
    cleaned = `0${cleaned.slice(3)}`;
  } else if (cleaned.startsWith('880')) {
    cleaned = `0${cleaned.slice(3)}`;
  } else if (cleaned.startsWith('88') && cleaned.slice(2).startsWith('01')) {
    cleaned = cleaned.slice(2);
  }
  if (cleaned.length === 12 && cleaned.startsWith('001')) {
    cleaned = cleaned.slice(1);
  }
  if (cleaned.length === 10 && cleaned.startsWith('1')) {
    cleaned = `0${cleaned}`;
  }
  if (/^01[3-9][0-9]{8}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

export function matchesBdMobile(stored: string | undefined, inputNormalized: string): boolean {
  if (!stored) return false;
  if (stored === inputNormalized) return true;
  if (stored === `+88${inputNormalized}` || stored === `88${inputNormalized}`) return true;
  return normalizeBdMobile(stored) === inputNormalized;
}

export function formatBdMobileDisplay(local: string): string {
  const clean = normalizeBdMobile(local);
  if (!clean) return '';
  return `+880 ${clean.slice(1)}`;
}

export function generateReferralCode(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6);
  return `EK${clean.padEnd(6, '8')}`;
}

export function getDhakaNow(now: Date = new Date()): {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number;
  minute: number;
  second: number;
  dateKey: string;
  monthKey: string;
  isoDhaka: string;
} {
  const shifted = new Date(now.getTime() + DHAKA_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const second = shifted.getUTCSeconds();
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    dateKey: `${year}-${pad(month)}-${pad(day)}`,
    monthKey: `${year}-${pad(month)}`,
    isoDhaka: `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:${pad(second)}+06:00`,
  };
}

export function getWithdrawalWindowStatus(
  startDay: number,
  endDay: number,
  enabled: boolean,
  now: Date = new Date()
): {
  isOpen: boolean;
  monthKey: string;
  startDay: number;
  endDay: number;
  dhakaNowIso: string;
  nextOpenIso: string;
  currentCloseIso: string | null;
  nextOpenLabelEn: string;
  nextOpenLabelBn: string;
} {
  const d = getDhakaNow(now);
  const safeStart = Math.max(1, Math.min(28, Math.floor(startDay || 10)));
  const safeEnd = Math.max(safeStart, Math.min(31, Math.floor(endDay || 15)));
  const pad = (n: number) => String(n).padStart(2, '0');

  const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthsBn = [
    'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
    'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
  ];

  const isOpen = enabled && d.day >= safeStart && d.day <= safeEnd;

  let targetYear = d.year;
  let targetMonth = d.month;
  if (d.day >= safeStart) {
    targetMonth += 1;
    if (targetMonth > 12) {
      targetMonth = 1;
      targetYear += 1;
    }
  }

  const nextOpenIso = `${targetYear}-${pad(targetMonth)}-${pad(safeStart)}T00:00:00+06:00`;
  const currentCloseIso = isOpen
    ? `${d.year}-${pad(d.month)}-${pad(safeEnd)}T23:59:59+06:00`
    : null;

  return {
    isOpen,
    monthKey: d.monthKey,
    startDay: safeStart,
    endDay: safeEnd,
    dhakaNowIso: d.isoDhaka,
    nextOpenIso,
    currentCloseIso,
    nextOpenLabelEn: `${safeStart} ${monthsEn[targetMonth - 1]} ${targetYear}, 12:00 AM BST`,
    nextOpenLabelBn: `${safeStart} ${monthsBn[targetMonth - 1]} ${targetYear}, রাত ১২:০০ টা (BST)`,
  };
}

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

const ALLOWED_UPLOAD_MIMES = new Set([
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/msword',
  'image/png',
  'image/jpeg',
  'image/webp',
  'audio/mpeg',
  'audio/wav',
]);

export function validateAttachment(
  name: unknown,
  mime: unknown,
  dataUrl: unknown
): { ok: true; name?: string; mime?: string; dataUrl?: string } | { ok: false; error: string } {
  if (!name && !dataUrl) return { ok: true };
  if (typeof name !== 'string' || typeof mime !== 'string' || typeof dataUrl !== 'string') {
    return { ok: false, error: 'Invalid file attachment.' };
  }
  const safeName = name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
  if (!ALLOWED_UPLOAD_MIMES.has(mime)) {
    return { ok: false, error: 'Unsupported file format.' };
  }
  if (!dataUrl.startsWith(`data:${mime};base64,`)) {
    return { ok: false, error: 'Invalid file encoding.' };
  }
  // Max ~2 MB decoded
  const approxBytes = Math.ceil((dataUrl.length * 3) / 4);
  if (approxBytes > 2_200_000) {
    return { ok: false, error: 'Attachment must be 2 MB or smaller.' };
  }
  return { ok: true, name: safeName, mime, dataUrl };
}

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const ALLOWED_VIDEO_MIMES = new Set(['video/mp4', 'video/webm']);

export function validateMediaUpload(
  dataUrl: unknown,
  mime: unknown,
  name: unknown,
  allowVideo: boolean
): { ok: true; mediaType: 'image' | 'video'; dataUrl: string; mime: string; name: string } | { ok: false; error: string } {
  if (typeof dataUrl !== 'string' || typeof mime !== 'string') {
    return { ok: false, error: 'Invalid media upload.' };
  }
  const isImage = ALLOWED_IMAGE_MIMES.has(mime);
  const isVideo = allowVideo && ALLOWED_VIDEO_MIMES.has(mime);
  if (!isImage && !isVideo) {
    return {
      ok: false,
      error: allowVideo
        ? 'Only JPG, PNG, WebP, GIF images or MP4/WebM videos are allowed.'
        : 'Only JPG, PNG, WebP, or GIF images are allowed.',
    };
  }
  if (!dataUrl.startsWith(`data:${mime};base64,`)) {
    return { ok: false, error: 'Invalid media encoding.' };
  }
  const approxBytes = Math.ceil((dataUrl.length * 3) / 4);
  const maxBytes = isVideo ? 5_500_000 : 2_200_000;
  if (approxBytes > maxBytes) {
    return {
      ok: false,
      error: isVideo ? 'Video must be 5 MB or smaller.' : 'Image must be 2 MB or smaller.',
    };
  }
  const safeName = typeof name === 'string' && name.trim()
    ? name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80)
    : isVideo ? 'video.mp4' : 'image.jpg';
  return {
    ok: true,
    mediaType: isVideo ? 'video' : 'image',
    dataUrl,
    mime,
    name: safeName,
  };
}

export function sanitizeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
    return null;
  } catch {
    return null;
  }
}

export function parseCookie(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

// Simple in-memory sliding-window rate limiter per IP + bucket
const buckets = new Map<string, number[]>();

export function rateLimit(bucket: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${bucket}:${ip}`;
    const now = Date.now();
    const hits = (buckets.get(key) || []).filter((t) => now - t < windowMs);
    if (hits.length >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
      return;
    }
    hits.push(now);
    buckets.set(key, hits);
    next();
  };
}

export function verifyCsrfHeader(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  // Allow bearer-token API calls and server postbacks without custom browser header
  if (req.headers.authorization?.startsWith('Bearer ')) {
    next();
    return;
  }
  const xrw = req.headers['x-requested-with'];
  if (xrw === 'EarnKoro') {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through
    }
  }
  res.status(403).json({ error: 'Request origin verification failed.' });
}

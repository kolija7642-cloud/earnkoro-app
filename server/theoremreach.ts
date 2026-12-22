import crypto from 'crypto';

export type TheoremReachHashAlgo = 'sha256' | 'sha3-256' | 'sha1';

export function getTheoremReachApiKey(): string {
  return (process.env.THEOREMREACH_API_KEY || '').trim();
}

export function getTheoremReachSecretKey(): string {
  return (process.env.THEOREMREACH_SECRET_KEY || '').trim();
}

export function getTheoremReachHashAlgo(): TheoremReachHashAlgo {
  const raw = (process.env.THEOREMREACH_HASH_ALGO || 'sha256').trim().toLowerCase();
  if (raw === 'sha1' || raw === 'sha-1') return 'sha1';
  if (raw === 'sha3-256' || raw === 'sha3_256' || raw === 'sha3') return 'sha3-256';
  if (raw === 'sha2' || raw === 'sha-256' || raw === 'sha256') return 'sha256';
  return 'sha256';
}

export function getTheoremReachPointsPerUsd(): number {
  const n = Number(process.env.THEOREMREACH_POINTS_PER_USD);
  if (Number.isFinite(n) && n >= 10 && n <= 100000) {
    return Math.round(n);
  }
  return 1000;
}

export function getTheoremReachStatusSummary(baseUrl = '') {
  const configured = getTheoremReachApiKey().length > 0;
  const callbackSecretConfigured = getTheoremReachSecretKey().length > 0;
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return {
    configured,
    callbackSecretConfigured,
    hashAlgo: getTheoremReachHashAlgo(),
    pointsPerUsd: getTheoremReachPointsPerUsd(),
    postbackUrlHint: `${cleanBase}/api/postbacks/theoremreach`,
    missingVars: [
      ...(configured ? [] : ['THEOREMREACH_API_KEY']),
      ...(callbackSecretConfigured ? [] : ['THEOREMREACH_SECRET_KEY']),
    ],
  };
}

function getLaunchSigningKey(): string {
  // Never exposed to client; derived from server secret/API key or ephemeral fallback.
  return getTheoremReachSecretKey() || getTheoremReachApiKey() || process.env.SESSION_SECRET || '';
}

export function signTheoremReachLaunchToken(userId: string, ttlSeconds = 300): {
  uid: string;
  exp: number;
  sig: string;
} {
  const key = getLaunchSigningKey();
  const cleanUid = userId.trim().slice(0, 128);
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `tr_launch:${cleanUid}:${exp}`;
  const sig = crypto.createHmac('sha256', key).update(payload).digest('hex');
  return { uid: cleanUid, exp, sig };
}

export function verifyTheoremReachLaunchToken(uid: string, expRaw: string, sig: string): boolean {
  const key = getLaunchSigningKey();
  if (!key || !uid || !expRaw || !sig) return false;
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  const payload = `tr_launch:${uid.trim().slice(0, 128)}:${exp}`;
  const expected = crypto.createHmac('sha256', key).update(payload).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(sig);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function buildTheoremReachDirectUrl(apiKey: string, userId: string): string {
  const url = new URL('https://theoremreach.com/respondent_entry/direct');
  url.searchParams.set('api_key', apiKey);
  url.searchParams.set('user_id', userId.trim().slice(0, 128));
  return url.toString();
}

export function sanitizeExternalHttpsUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (host !== 'theoremreach.com' && !host.endsWith('.theoremreach.com')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export async function resolveTheoremReachLaunchUrl(
  apiKey: string,
  userId: string,
  entryRoutePath = '/api/partners/theoremreach/enter'
): Promise<{
  launchUrl: string;
  mode: 'session_redirect' | 'server_redirect';
  apiKeyHiddenFromJson: boolean;
}> {
  const directUrl = buildTheoremReachDirectUrl(apiKey, userId);
  const token = signTheoremReachLaunchToken(userId, 300);
  const enterParams = new URLSearchParams({
    uid: token.uid,
    exp: String(token.exp),
    sig: token.sig,
  });
  const serverEnterUrl = `${entryRoutePath}?${enterParams.toString()}`;

  // Try resolving a tokenized session URL server-side so api_key doesn't even appear in redirect if TheoremReach issues one.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const upstream = await fetch(directUrl, {
      method: 'GET',
      redirect: 'manual',
      signal: controller.signal,
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    });
    const loc = upstream.headers.get('location');
    if (loc && [301, 302, 303, 307, 308].includes(upstream.status)) {
      const resolved = new URL(loc, 'https://theoremreach.com').toString();
      const safe = sanitizeExternalHttpsUrl(resolved);
      if (safe && !/[?&]api_key=/i.test(safe)) {
        return { launchUrl: safe, mode: 'session_redirect', apiKeyHiddenFromJson: true };
      }
    }
  } catch {
    // Upstream redirect probe is best-effort; fall back to our server 302 enter route.
  } finally {
    clearTimeout(timeout);
  }

  return {
    launchUrl: serverEnterUrl,
    mode: 'server_redirect',
    apiKeyHiddenFromJson: true,
  };
}

function safeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a.trim().toLowerCase());
  const bufB = Buffer.from(b.trim().toLowerCase());
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Strips the hash parameter (`enc`, `hash`, or custom) from the exact incoming URL
 * while preserving original query parameter order and encoding as required by TheoremReach.
 */
function stripHashParamFromUrl(fullUrl: string, paramName: string): string {
  const qIndex = fullUrl.indexOf('?');
  if (qIndex === -1) return fullUrl;
  const base = fullUrl.slice(0, qIndex);
  const query = fullUrl.slice(qIndex + 1);
  const parts = query.split('&').filter((part) => {
    const eq = part.indexOf('=');
    const key = eq === -1 ? part : part.slice(0, eq);
    return key !== paramName;
  });
  return parts.length > 0 ? `${base}?${parts.join('&')}` : base;
}

export function verifyTheoremReachCallbackSignature(opts: {
  fullUrl: string;
  secretKey: string;
  receivedEnc?: string;
  receivedHashParamName?: 'enc' | 'hash';
  receivedHmacSignature?: string;
  rawBody?: string;
  hmacFallbackPayload?: string;
}): { valid: boolean; method: 'url_hash' | 'hmac_payload' | 'none' } {
  const {
    fullUrl,
    secretKey,
    receivedEnc = '',
    receivedHashParamName = 'enc',
    receivedHmacSignature = '',
    rawBody = '',
    hmacFallbackPayload = '',
  } = opts;

  if (!secretKey) return { valid: false, method: 'none' };

  const configuredAlgo = getTheoremReachHashAlgo();
  const candidateAlgos: TheoremReachHashAlgo[] = Array.from(
    new Set([configuredAlgo, 'sha256', 'sha3-256', 'sha1'])
  );

  // 1. Official TheoremReach URL hashing: hash(requestUrlWithoutEnc + [rawBody] + secretKey)
  if (receivedEnc.trim()) {
    const cleanUrl = stripHashParamFromUrl(fullUrl, receivedHashParamName);
    const urlsToCheck = [cleanUrl];
    try {
      const parsed = new URL(cleanUrl);
      // Also check path + query variant in case proxy normalized protocol/host
      urlsToCheck.push(`${parsed.pathname}${parsed.search}`);
    } catch {
      // ignore invalid URL parse
    }

    for (const algo of candidateAlgos) {
      for (const candidateUrl of urlsToCheck) {
        const payload = rawBody ? `${candidateUrl}${rawBody}${secretKey}` : `${candidateUrl}${secretKey}`;
        const digest = crypto.createHash(algo).update(payload).digest('hex');
        if (safeHexEqual(receivedEnc, digest)) {
          return { valid: true, method: 'url_hash' };
        }
        // Also support HMAC with same key in case account dashboard uses HMAC mode
        const hmacDigest = crypto.createHmac(algo, secretKey).update(candidateUrl).digest('hex');
        if (safeHexEqual(receivedEnc, hmacDigest)) {
          return { valid: true, method: 'url_hash' };
        }
      }
    }
  }

  // 2. EarnKoro HMAC-SHA256 fallback (for signed S2S test/webhook relays)
  if (receivedHmacSignature.trim() && hmacFallbackPayload) {
    const expectedHmac = crypto
      .createHmac('sha256', secretKey)
      .update(hmacFallbackPayload)
      .digest('hex');
    if (safeHexEqual(receivedHmacSignature, expectedHmac)) {
      return { valid: true, method: 'hmac_payload' };
    }
  }

  return { valid: false, method: 'none' };
}

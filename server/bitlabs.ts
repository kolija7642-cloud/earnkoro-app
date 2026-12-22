import crypto from 'crypto';

export interface BitLabsSurvey {
  id: string;
  type: string;
  clickUrl: string;
  cpi: string;
  value: string;
  loi: number;
  rating: number;
  categoryName: string;
  categoryIconUrl: string;
}

export interface BitLabsSurveysResult {
  configured: boolean;
  surveys: BitLabsSurvey[];
  restrictionReason: string | null;
  launchUrl: string | null;
  error?: string;
}

export function getBitLabsApiToken(): string {
  return (process.env.BITLABS_API_TOKEN || '').trim();
}

export function getBitLabsSecretKey(): string {
  return (process.env.BITLABS_SECRET_KEY || '').trim();
}

export function getBitLabsS2SKey(): string {
  return (process.env.BITLABS_S2S_KEY || '').trim();
}

export function getBitLabsVerificationSecrets(): string[] {
  return Array.from(new Set([getBitLabsS2SKey(), getBitLabsSecretKey()].filter(Boolean)));
}

export function getBitLabsStatusSummary(baseUrl = '') {
  const configured = getBitLabsApiToken().length > 0;
  const secretConfigured = getBitLabsSecretKey().length > 0;
  const s2sConfigured = getBitLabsS2SKey().length > 0;
  const callbackSecretConfigured = secretConfigured || s2sConfigured;
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const missingVars: string[] = [];
  if (!configured) missingVars.push('BITLABS_API_TOKEN');
  if (!secretConfigured) missingVars.push('BITLABS_SECRET_KEY');
  if (!s2sConfigured) missingVars.push('BITLABS_S2S_KEY');

  return {
    configured,
    secretConfigured,
    s2sConfigured,
    callbackSecretConfigured,
    postbackUrlHint: `${cleanBase}/api/postbacks/bitlabs`,
    missingVars,
  };
}

function getLaunchSigningKey(): string {
  return getBitLabsSecretKey() || getBitLabsS2SKey() || getBitLabsApiToken() || process.env.SESSION_SECRET || '';
}

export function signBitLabsLaunchToken(userId: string, ttlSeconds = 300): {
  uid: string;
  exp: number;
  sig: string;
} {
  const key = getLaunchSigningKey();
  const cleanUid = userId.trim().slice(0, 128);
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sig = crypto.createHmac('sha256', key).update(`bl_launch:${cleanUid}:${exp}`).digest('hex');
  return { uid: cleanUid, exp, sig };
}

export function verifyBitLabsLaunchToken(uid: string, expRaw: string, sig: string): boolean {
  const key = getLaunchSigningKey();
  if (!key || !uid || !expRaw || !sig) return false;
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  const expected = crypto
    .createHmac('sha256', key)
    .update(`bl_launch:${uid.trim().slice(0, 128)}:${exp}`)
    .digest('hex');
  const bufA = Buffer.from(expected);
  const bufB = Buffer.from(sig);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function buildBitLabsWebWallUrl(apiToken: string, userId: string): string {
  const url = new URL('https://web.bitlabs.ai/');
  url.searchParams.set('uid', userId.trim().slice(0, 128));
  url.searchParams.set('token', apiToken);
  url.searchParams.set('display_mode', 'surveys');
  return url.toString();
}

export function sanitizeBitLabsClickUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return '';
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return '';
    const host = parsed.hostname.toLowerCase();
    if (host !== 'bitlabs.ai' && !host.endsWith('.bitlabs.ai')) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export async function fetchBitLabsSurveys(
  apiToken: string,
  userId: string,
  opts: {
    platform?: string;
    os?: string;
    sdk?: string;
    clientIp?: string;
    entryRoutePath?: string;
  } = {}
): Promise<{ status: number; data: BitLabsSurveysResult }> {
  const cleanUid = userId.trim().slice(0, 128);
  const launchTok = signBitLabsLaunchToken(cleanUid, 300);
  const entryPath = opts.entryRoutePath || '/api/partners/bitlabs/enter';
  const launchUrl = `${entryPath}?uid=${encodeURIComponent(launchTok.uid)}&exp=${launchTok.exp}&sig=${launchTok.sig}`;

  const apiUrl = new URL('https://api.bitlabs.ai/v2/client/surveys');
  apiUrl.searchParams.set('platform', (opts.platform || 'WEB').toUpperCase());
  apiUrl.searchParams.set('sdk', (opts.sdk || 'CUSTOM').toUpperCase());
  if (opts.os) apiUrl.searchParams.set('os', opts.os.toUpperCase());

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Api-Token': apiToken,
    'X-User-Id': cleanUid,
  };
  if (opts.clientIp && /^[0-9a-fA-F.:]+$/.test(opts.clientIp)) {
    headers['X-Client-Ip'] = opts.clientIp;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const upstream = await fetch(apiUrl.toString(), {
      method: 'GET',
      headers,
      signal: controller.signal,
    });
    const text = await upstream.text();
    let json: Record<string, unknown> = {};
    try {
      json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      json = {};
    }

    if (!upstream.ok) {
      const errorObj = json.error as { details?: { msg?: string }; message?: string } | string | undefined;
      const upstreamMsg =
        typeof errorObj === 'string'
          ? errorObj
          : errorObj?.details?.msg ||
            errorObj?.message ||
            (typeof json.message === 'string' ? json.message : '');
      return {
        status: upstream.status === 401 || upstream.status === 403 ? 502 : upstream.status,
        data: {
          configured: true,
          surveys: [],
          restrictionReason: null,
          launchUrl,
          error:
            upstreamMsg ||
            (upstream.status === 401 || upstream.status === 403
              ? 'BitLabs rejected BITLABS_API_TOKEN. Verify your App Token in Vercel.'
              : `BitLabs API returned HTTP ${upstream.status}.`),
        },
      };
    }

    const dataObj = (json.data && typeof json.data === 'object' ? json.data : {}) as Record<string, unknown>;
    const rawSurveys = Array.isArray(dataObj.surveys) ? dataObj.surveys : [];
    const surveys: BitLabsSurvey[] = rawSurveys
      .map((item) => {
        const s = (item || {}) as Record<string, unknown>;
        const cat = (s.category && typeof s.category === 'object' ? s.category : {}) as Record<string, unknown>;
        const clickUrl = sanitizeBitLabsClickUrl(s.click_url);
        if (!clickUrl) return null;
        return {
          id: String(s.id || clickUrl),
          type: String(s.type || 'survey'),
          clickUrl,
          cpi: String(s.cpi ?? '0'),
          value: String(s.value ?? '0'),
          loi: Number.isFinite(Number(s.loi)) ? Number(s.loi) : 0,
          rating: Number.isFinite(Number(s.rating)) ? Number(s.rating) : 0,
          categoryName: String(cat.name || cat.name_internal || 'Survey'),
          categoryIconUrl: sanitizeBitLabsClickUrl(cat.icon_url),
        };
      })
      .filter((x): x is BitLabsSurvey => x !== null);

    const rr = dataObj.restriction_reason;
    const restrictionReason =
      typeof rr === 'string'
        ? rr
        : rr && typeof rr === 'object'
          ? String((rr as Record<string, unknown>).reason || (rr as Record<string, unknown>).msg || 'restricted')
          : null;

    return {
      status: 200,
      data: {
        configured: true,
        surveys,
        restrictionReason,
        launchUrl,
      },
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      status: 504,
      data: {
        configured: true,
        surveys: [],
        restrictionReason: null,
        launchUrl,
        error: isAbort ? 'BitLabs API request timed out.' : 'Unable to reach BitLabs API.',
      },
    };
  } finally {
    clearTimeout(timeout);
  }
}

function safeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a.trim().toLowerCase());
  const bufB = Buffer.from(b.trim().toLowerCase());
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Official BitLabs S2S callback signature check:
 * HMAC-SHA1(hex) of the exact raw URL substring before `&hash=` (or `?hash=`)
 * using BITLABS_S2S_KEY or BITLABS_SECRET_KEY.
 */
export function verifyBitLabsCallbackHash(fullUrl: string, secrets: string[]): {
  valid: boolean;
  receivedHash: string;
} {
  const hashMarker = fullUrl.includes('&hash=') ? '&hash=' : fullUrl.includes('?hash=') ? '?hash=' : '';
  if (!hashMarker) return { valid: false, receivedHash: '' };

  const idx = fullUrl.lastIndexOf(hashMarker);
  const urlWithoutHash = fullUrl.slice(0, idx);
  const after = fullUrl.slice(idx + hashMarker.length);
  const ampIdx = after.indexOf('&');
  const receivedHash = (ampIdx === -1 ? after : after.slice(0, ampIdx)).trim();

  if (!receivedHash || secrets.length === 0) return { valid: false, receivedHash };

  const urlCandidates = [urlWithoutHash];
  try {
    const parsed = new URL(urlWithoutHash);
    urlCandidates.push(`${parsed.pathname}${parsed.search}`);
  } catch {
    // ignore
  }

  for (const secret of secrets) {
    for (const candidate of urlCandidates) {
      const expectedSha1 = crypto.createHmac('sha1', secret).update(candidate).digest('hex');
      if (safeHexEqual(receivedHash, expectedSha1)) {
        return { valid: true, receivedHash };
      }
      const expectedSha256 = crypto.createHmac('sha256', secret).update(candidate).digest('hex');
      if (safeHexEqual(receivedHash, expectedSha256)) {
        return { valid: true, receivedHash };
      }
    }
  }

  return { valid: false, receivedHash };
}

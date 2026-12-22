import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';

function sendJson(res: ServerResponse, status: number, payload: Record<string, unknown>) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function sanitizeUserId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_\-:.]/g, '');
  return cleaned.length >= 2 && cleaned.length <= 128 ? cleaned : '';
}

function sanitizeBitLabsUrl(rawUrl: unknown): string {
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

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const existing = (req as unknown as { body?: unknown }).body;
  if (existing && typeof existing === 'object') {
    return Promise.resolve(existing as Record<string, unknown>);
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += String(chunk);
      if (raw.length > 32 * 1024) raw = raw.slice(0, 32 * 1024);
    });
    req.on('end', () => {
      try {
        const parsed = raw ? JSON.parse(raw) : {};
        resolve(parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const apiToken = (process.env.BITLABS_API_TOKEN || '').trim();
  const secretKey = (process.env.BITLABS_SECRET_KEY || '').trim();
  const s2sKey = (process.env.BITLABS_S2S_KEY || '').trim();

  if (!apiToken) {
    sendJson(res, 503, {
      configured: false,
      surveys: [],
      restrictionReason: null,
      launchUrl: null,
      error: 'BITLABS_API_TOKEN is not configured in Vercel Environment Variables.',
    });
    return;
  }

  const reqUrl = new URL(req.url || '/', 'https://earnkoro-app.vercel.app');
  const body = req.method === 'POST' ? await readJsonBody(req) : {};
  const authHeader = String(req.headers.authorization || '');
  const bearerUid = authHeader.startsWith('Bearer local_')
    ? authHeader.slice('Bearer local_'.length)
    : '';

  const userId = sanitizeUserId(
    reqUrl.searchParams.get('userId') ||
      reqUrl.searchParams.get('uid') ||
      body.userId ||
      body.uid ||
      bearerUid
  );
  if (!userId) {
    sendJson(res, 400, {
      configured: true,
      surveys: [],
      restrictionReason: null,
      launchUrl: null,
      error: 'Missing userId parameter to load BitLabs surveys.',
    });
    return;
  }

  const signingKey = secretKey || s2sKey || apiToken;
  const exp = Math.floor(Date.now() / 1000) + 300;
  const sig = crypto
    .createHmac('sha256', signingKey)
    .update(`bl_launch:${userId}:${exp}`)
    .digest('hex');
  const launchUrl = `/api/partners/bitlabs/enter?uid=${encodeURIComponent(userId)}&exp=${exp}&sig=${sig}`;

  const platform = (reqUrl.searchParams.get('platform') || 'WEB').toUpperCase();
  const sdk = (reqUrl.searchParams.get('sdk') || 'CUSTOM').toUpperCase();
  const bitLabsUrl = new URL('https://api.bitlabs.ai/v2/client/surveys');
  bitLabsUrl.searchParams.set('platform', platform);
  bitLabsUrl.searchParams.set('sdk', sdk);

  const clientIp = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const upstreamHeaders: Record<string, string> = {
    Accept: 'application/json',
    'X-Api-Token': apiToken,
    'X-User-Id': userId,
  };
  if (clientIp && /^[0-9a-fA-F.:]+$/.test(clientIp)) {
    upstreamHeaders['X-Client-Ip'] = clientIp;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const upstream = await fetch(bitLabsUrl.toString(), {
      method: 'GET',
      headers: upstreamHeaders,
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
      sendJson(res, upstream.status === 401 || upstream.status === 403 ? 502 : upstream.status, {
        configured: true,
        surveys: [],
        restrictionReason: null,
        launchUrl,
        error:
          upstreamMsg ||
          (upstream.status === 401 || upstream.status === 403
            ? 'BitLabs rejected BITLABS_API_TOKEN. Check your App Token in Vercel.'
            : `BitLabs API returned HTTP ${upstream.status}.`),
      });
      return;
    }

    const dataObj = (json.data && typeof json.data === 'object' ? json.data : {}) as Record<string, unknown>;
    const rawSurveys = Array.isArray(dataObj.surveys) ? dataObj.surveys : [];
    const surveys = rawSurveys
      .map((item) => {
        const s = (item || {}) as Record<string, unknown>;
        const cat = (s.category && typeof s.category === 'object' ? s.category : {}) as Record<string, unknown>;
        const clickUrl = sanitizeBitLabsUrl(s.click_url);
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
          categoryIconUrl: sanitizeBitLabsUrl(cat.icon_url),
        };
      })
      .filter((x) => x !== null);

    const rr = dataObj.restriction_reason;
    const restrictionReason =
      typeof rr === 'string'
        ? rr
        : rr && typeof rr === 'object'
          ? String((rr as Record<string, unknown>).reason || (rr as Record<string, unknown>).msg || 'restricted')
          : null;

    sendJson(res, 200, {
      configured: true,
      surveys,
      restrictionReason,
      launchUrl,
      s2sConfigured: Boolean(s2sKey || secretKey),
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    sendJson(res, 504, {
      configured: true,
      surveys: [],
      restrictionReason: null,
      launchUrl,
      error: isAbort ? 'BitLabs API request timed out.' : 'Unable to reach BitLabs API.',
    });
  } finally {
    clearTimeout(timeout);
  }
}

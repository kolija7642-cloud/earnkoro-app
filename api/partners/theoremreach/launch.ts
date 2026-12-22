import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';

function sendJson(res: ServerResponse, status: number, payload: Record<string, unknown>) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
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
      if (raw.length > 64 * 1024) raw = raw.slice(0, 64 * 1024);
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

function sanitizeUserId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_\-:.]/g, '');
  return cleaned.length >= 2 && cleaned.length <= 128 ? cleaned : '';
}

function sanitizeExternalHttpsUrl(rawUrl: string): string | null {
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

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const apiKey = (process.env.THEOREMREACH_API_KEY || '').trim();
  const secretKey = (process.env.THEOREMREACH_SECRET_KEY || '').trim();
  if (!apiKey) {
    sendJson(res, 503, {
      error: 'THEOREMREACH_API_KEY is not configured in Vercel Environment Variables.',
      configured: false,
    });
    return;
  }

  const body = await readJsonBody(req);
  const authHeader = String(req.headers.authorization || '');
  const bearerUid = authHeader.startsWith('Bearer local_')
    ? authHeader.slice('Bearer local_'.length)
    : '';
  const userId = sanitizeUserId(body.userId || bearerUid);
  if (!userId) {
    sendJson(res, 401, { error: 'Sign in required to launch TheoremReach surveys.' });
    return;
  }

  const directUrlObj = new URL('https://theoremreach.com/respondent_entry/direct');
  directUrlObj.searchParams.set('api_key', apiKey);
  directUrlObj.searchParams.set('user_id', userId);
  const directUrl = directUrlObj.toString();

  // Attempt server-side redirect probe so api_key stays out of client if TheoremReach returns a session URL
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const upstream = await fetch(directUrl, {
      method: 'GET',
      redirect: 'manual',
      signal: controller.signal,
    });
    const loc = upstream.headers.get('location');
    if (loc && [301, 302, 303, 307, 308].includes(upstream.status)) {
      const resolved = new URL(loc, 'https://theoremreach.com').toString();
      const safe = sanitizeExternalHttpsUrl(resolved);
      if (safe && !/[?&]api_key=/i.test(safe)) {
        sendJson(res, 200, {
          launchUrl: safe,
          mode: 'session_redirect',
          apiKeyHiddenFromJson: true,
          callbackSecretConfigured: secretKey.length > 0,
          userId,
        });
        return;
      }
    }
  } catch {
    // Fall back to our server-side 302 enter route
  } finally {
    clearTimeout(timeout);
  }

  const signingKey = secretKey || apiKey;
  const exp = Math.floor(Date.now() / 1000) + 300;
  const sig = crypto
    .createHmac('sha256', signingKey)
    .update(`tr_launch:${userId}:${exp}`)
    .digest('hex');

  const enterParams = new URLSearchParams({
    uid: userId,
    exp: String(exp),
    sig,
  });

  sendJson(res, 200, {
    launchUrl: `/api/partners/theoremreach/enter?${enterParams.toString()}`,
    mode: 'server_redirect',
    apiKeyHiddenFromJson: true,
    callbackSecretConfigured: secretKey.length > 0,
    userId,
  });
}

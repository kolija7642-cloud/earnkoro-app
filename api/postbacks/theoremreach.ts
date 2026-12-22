import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';

// Best-effort warm-instance deduplication when no shared database is connected yet.
const seenTxIds = new Set<string>();

function sendJson(res: ServerResponse, status: number, payload: Record<string, unknown>) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function readRawBody(req: IncomingMessage): Promise<string> {
  const existing = (req as unknown as { body?: unknown }).body;
  if (typeof existing === 'string') return Promise.resolve(existing);
  if (existing && typeof existing === 'object') return Promise.resolve(JSON.stringify(existing));
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += String(chunk);
      if (raw.length > 64 * 1024) raw = raw.slice(0, 64 * 1024);
    });
    req.on('end', () => resolve(raw));
    req.on('error', () => resolve(''));
  });
}

function safeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a.trim().toLowerCase());
  const bufB = Buffer.from(b.trim().toLowerCase());
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function stripParam(fullUrl: string, paramName: string): string {
  const qIdx = fullUrl.indexOf('?');
  if (qIdx === -1) return fullUrl;
  const base = fullUrl.slice(0, qIdx);
  const kept = fullUrl
    .slice(qIdx + 1)
    .split('&')
    .filter((pair) => {
      const eq = pair.indexOf('=');
      const k = eq === -1 ? pair : pair.slice(0, eq);
      return k !== paramName;
    });
  return kept.length > 0 ? `${base}?${kept.join('&')}` : base;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const secretKey = (process.env.THEOREMREACH_SECRET_KEY || '').trim();
  if (!secretKey) {
    sendJson(res, 503, {
      error: 'THEOREMREACH_SECRET_KEY is not configured in Vercel Environment Variables.',
      requiredEnvVars: ['THEOREMREACH_API_KEY', 'THEOREMREACH_SECRET_KEY'],
    });
    return;
  }

  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost').split(',')[0].trim();
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  const rawUrlPath = req.url || '/api/postbacks/theoremreach';
  const fullUrl = `${proto}://${host}${rawUrlPath}`;
  const parsedUrl = new URL(fullUrl);
  const rawBody = req.method === 'POST' ? await readRawBody(req) : '';

  let bodyObj: Record<string, unknown> = {};
  if (rawBody) {
    try {
      const parsed = JSON.parse(rawBody);
      if (parsed && typeof parsed === 'object') bodyObj = parsed as Record<string, unknown>;
    } catch {
      bodyObj = {};
    }
  }

  const getParam = (keys: string[]): string => {
    for (const k of keys) {
      const qv = parsedUrl.searchParams.get(k);
      if (qv && qv.trim()) return qv.trim();
      const bv = bodyObj[k];
      if (typeof bv === 'string' || typeof bv === 'number') {
        const s = String(bv).trim();
        if (s) return s;
      }
    }
    return '';
  };

  const userId = getParam(['user_id', 'uid', 'sub_id']);
  const txId = getParam(['tx_id', 'trans_id', 'transaction_id']);
  const encParam = getParam(['enc']);
  const hashParam = getParam(['hash']);
  const receivedHash = encParam || hashParam;
  const hashParamName = encParam ? 'enc' : 'hash';
  const rawStatus = getParam(['status']).toLowerCase();
  const rawReversal = getParam(['reversal']).toLowerCase();
  const isReversal =
    rawStatus === 'reversed' ||
    rawStatus === 'chargeback' ||
    rawReversal === 'true' ||
    rawReversal === '1';
  const outcome = isReversal
    ? 'reversed'
    : rawStatus === 'pending'
      ? 'pending'
      : rawStatus === 'disqualified'
        ? 'disqualified'
        : rawStatus === 'rejected'
          ? 'rejected'
          : 'completed';

  if (!userId || !txId || !receivedHash) {
    sendJson(res, 400, { error: 'Missing required callback parameters (user_id, tx_id, enc/hash).' });
    return;
  }

  const configuredAlgo = (process.env.THEOREMREACH_HASH_ALGO || 'sha256').trim().toLowerCase();
  const primaryAlgo =
    configuredAlgo === 'sha1' || configuredAlgo === 'sha-1'
      ? 'sha1'
      : configuredAlgo === 'sha3-256' || configuredAlgo === 'sha3_256' || configuredAlgo === 'sha3'
        ? 'sha3-256'
        : 'sha256';
  const algos = Array.from(new Set([primaryAlgo, 'sha256', 'sha3-256', 'sha1']));

  const cleanUrl = stripParam(fullUrl, hashParamName);
  const candidates = [cleanUrl, `${parsedUrl.pathname}${stripParam(parsedUrl.search, hashParamName)}`];
  let valid = false;

  for (const algo of algos) {
    for (const candidate of candidates) {
      const payload = rawBody ? `${candidate}${rawBody}${secretKey}` : `${candidate}${secretKey}`;
      const digest = crypto.createHash(algo).update(payload).digest('hex');
      if (safeHexEqual(receivedHash, digest)) {
        valid = true;
        break;
      }
      const hmacDigest = crypto.createHmac(algo, secretKey).update(candidate).digest('hex');
      if (safeHexEqual(receivedHash, hmacDigest)) {
        valid = true;
        break;
      }
    }
    if (valid) break;
  }

  if (!valid) {
    sendJson(res, 401, { error: 'Invalid TheoremReach callback signature.' });
    return;
  }

  const dedupeKey = `${txId}:${outcome}`;
  if (seenTxIds.has(dedupeKey)) {
    sendJson(res, 200, { ok: true, verified: true, deduplicated: true });
    return;
  }
  if (seenTxIds.size >= 5000) {
    const oldest = seenTxIds.values().next().value;
    if (oldest) seenTxIds.delete(oldest);
  }
  seenTxIds.add(dedupeKey);

  // Honest response: Vercel serverless functions cannot write to browser localStorage or local JSON files.
  // A shared server database (Firestore/PostgreSQL/Supabase) is required to persistently credit user wallets on Vercel.
  sendJson(res, 200, {
    ok: true,
    verified: true,
    persisted: false,
    deduplicated: false,
    userId,
    txId,
    outcome,
    warning:
      'Callback signature verified, but no shared server database is connected to Vercel serverless functions yet. Connect a persistent database (e.g. Firestore or PostgreSQL) to permanently credit user wallets and deduplicate across instances.',
  });
}

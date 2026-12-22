import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';

const seenTxIds = new Set<string>();

function sendJson(res: ServerResponse, status: number, payload: Record<string, unknown>) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function safeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a.trim().toLowerCase());
  const bufB = Buffer.from(b.trim().toLowerCase());
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const s2sKey = (process.env.BITLABS_S2S_KEY || '').trim();
  const secretKey = (process.env.BITLABS_SECRET_KEY || '').trim();
  const secrets = Array.from(new Set([s2sKey, secretKey].filter(Boolean)));

  if (secrets.length === 0) {
    sendJson(res, 503, {
      error: 'BITLABS_S2S_KEY / BITLABS_SECRET_KEY is not configured in Vercel Environment Variables.',
      requiredEnvVars: ['BITLABS_API_TOKEN', 'BITLABS_SECRET_KEY', 'BITLABS_S2S_KEY'],
    });
    return;
  }

  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost').split(',')[0].trim();
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  const rawUrlPath = req.url || '/api/postbacks/bitlabs';
  const fullUrl = `${proto}://${host}${rawUrlPath}`;
  const parsedUrl = new URL(fullUrl);

  const userId = (parsedUrl.searchParams.get('uid') || parsedUrl.searchParams.get('user_id') || '').trim();
  const txId = (parsedUrl.searchParams.get('tx') || parsedUrl.searchParams.get('tx_id') || '').trim();
  const rawVal = (parsedUrl.searchParams.get('val') || parsedUrl.searchParams.get('value') || '').trim();
  const rawType = (parsedUrl.searchParams.get('type') || 'COMPLETE').trim().toUpperCase();

  const hashMarker = fullUrl.includes('&hash=') ? '&hash=' : fullUrl.includes('?hash=') ? '?hash=' : '';
  if (!userId || !txId || !hashMarker) {
    sendJson(res, 400, { error: 'Missing required BitLabs callback parameters (uid, tx, hash).' });
    return;
  }

  const idx = fullUrl.lastIndexOf(hashMarker);
  const urlWithoutHash = fullUrl.slice(0, idx);
  const after = fullUrl.slice(idx + hashMarker.length);
  const ampIdx = after.indexOf('&');
  const receivedHash = (ampIdx === -1 ? after : after.slice(0, ampIdx)).trim();

  const candidates = [urlWithoutHash];
  try {
    const u = new URL(urlWithoutHash);
    candidates.push(`${u.pathname}${u.search}`);
  } catch {
    // ignore
  }

  let valid = false;
  for (const secret of secrets) {
    for (const candidate of candidates) {
      const sha1 = crypto.createHmac('sha1', secret).update(candidate).digest('hex');
      if (safeHexEqual(receivedHash, sha1)) {
        valid = true;
        break;
      }
      const sha256 = crypto.createHmac('sha256', secret).update(candidate).digest('hex');
      if (safeHexEqual(receivedHash, sha256)) {
        valid = true;
        break;
      }
    }
    if (valid) break;
  }

  if (!valid) {
    sendJson(res, 401, { error: 'Invalid BitLabs callback hash.' });
    return;
  }

  const dedupeKey = `${txId}:${rawType}`;
  if (seenTxIds.has(dedupeKey)) {
    sendJson(res, 200, { ok: true, verified: true, deduplicated: true });
    return;
  }
  if (seenTxIds.size >= 5000) {
    const oldest = seenTxIds.values().next().value;
    if (oldest) seenTxIds.delete(oldest);
  }
  seenTxIds.add(dedupeKey);

  sendJson(res, 200, {
    ok: true,
    verified: true,
    persisted: false,
    deduplicated: false,
    userId,
    txId,
    value: rawVal,
    type: rawType,
    warning:
      'BitLabs callback signature verified, but no shared server database is connected to Vercel serverless functions yet. Connect a persistent database (e.g. Firestore or PostgreSQL) to permanently credit wallets across instances.',
  });
}

import type { IncomingMessage, ServerResponse } from 'http';

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const configured = Boolean((process.env.THEOREMREACH_API_KEY || '').trim());
  const callbackSecretConfigured = Boolean((process.env.THEOREMREACH_SECRET_KEY || '').trim());
  const hashAlgo = (process.env.THEOREMREACH_HASH_ALGO || 'sha256').trim().toLowerCase();
  const pointsPerUsdRaw = Number(process.env.THEOREMREACH_POINTS_PER_USD);
  const pointsPerUsd = Number.isFinite(pointsPerUsdRaw) && pointsPerUsdRaw >= 10 ? Math.round(pointsPerUsdRaw) : 1000;

  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  const proto = String(req.headers['x-forwarded-proto'] || 'https');
  const baseUrl = (process.env.APP_URL || (host ? `${proto}://${host}` : '')).replace(/\/+$/, '');

  const missingVars: string[] = [];
  if (!configured) missingVars.push('THEOREMREACH_API_KEY');
  if (!callbackSecretConfigured) missingVars.push('THEOREMREACH_SECRET_KEY');

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(
    JSON.stringify({
      configured,
      callbackSecretConfigured,
      hashAlgo,
      pointsPerUsd,
      postbackUrlHint: `${baseUrl}/api/postbacks/theoremreach`,
      missingVars,
      enabledByAdmin: configured,
      cashConvertibleAllowed: false,
      persistedStorage: false,
      runtime: 'vercel_serverless',
    })
  );
}

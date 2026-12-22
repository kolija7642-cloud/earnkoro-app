import type { IncomingMessage, ServerResponse } from 'http';

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const configured = Boolean((process.env.BITLABS_API_TOKEN || '').trim());
  const secretConfigured = Boolean((process.env.BITLABS_SECRET_KEY || '').trim());
  const s2sConfigured = Boolean((process.env.BITLABS_S2S_KEY || '').trim());
  const callbackSecretConfigured = secretConfigured || s2sConfigured;

  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  const baseUrl = (process.env.APP_URL || (host ? `${proto}://${host}` : '')).replace(/\/+$/, '');

  const missingVars: string[] = [];
  if (!configured) missingVars.push('BITLABS_API_TOKEN');
  if (!secretConfigured) missingVars.push('BITLABS_SECRET_KEY');
  if (!s2sConfigured) missingVars.push('BITLABS_S2S_KEY');

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(
    JSON.stringify({
      configured,
      secretConfigured,
      s2sConfigured,
      callbackSecretConfigured,
      postbackUrlHint: `${baseUrl}/api/postbacks/bitlabs`,
      missingVars,
      enabledByAdmin: configured,
      cashConvertibleAllowed: false,
      persistedStorage: false,
      runtime: 'vercel_serverless',
    })
  );
}

import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const apiToken = (process.env.BITLABS_API_TOKEN || '').trim();
  const secretKey = (process.env.BITLABS_SECRET_KEY || '').trim();
  const s2sKey = (process.env.BITLABS_S2S_KEY || '').trim();
  if (!apiToken) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('BITLABS_API_TOKEN is not configured.');
    return;
  }

  const reqUrl = new URL(req.url || '/', 'https://earnkoro-app.vercel.app');
  const uid = (reqUrl.searchParams.get('uid') || '').trim();
  const expRaw = (reqUrl.searchParams.get('exp') || '').trim();
  const sig = (reqUrl.searchParams.get('sig') || '').trim();
  const exp = Number(expRaw);

  const signingKey = secretKey || s2sKey || apiToken;
  if (!uid || !Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000) || !sig) {
    res.statusCode = 401;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Invalid or expired BitLabs launch link. Please reopen from EarnKoro Tasks.');
    return;
  }

  const expected = crypto
    .createHmac('sha256', signingKey)
    .update(`bl_launch:${uid.slice(0, 128)}:${exp}`)
    .digest('hex');
  const bufA = Buffer.from(expected);
  const bufB = Buffer.from(sig);
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    res.statusCode = 401;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Invalid BitLabs launch signature.');
    return;
  }

  const target = new URL('https://web.bitlabs.ai/');
  target.searchParams.set('uid', uid.slice(0, 128));
  target.searchParams.set('token', apiToken);
  target.searchParams.set('display_mode', 'surveys');

  res.statusCode = 302;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Location', target.toString());
  res.end();
}

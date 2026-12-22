import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const apiKey = (process.env.THEOREMREACH_API_KEY || '').trim();
  const secretKey = (process.env.THEOREMREACH_SECRET_KEY || '').trim();
  if (!apiKey) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('THEOREMREACH_API_KEY is not configured.');
    return;
  }

  const reqUrl = new URL(req.url || '/', 'https://earnkoro.vercel.app');
  const uid = (reqUrl.searchParams.get('uid') || '').trim();
  const expRaw = (reqUrl.searchParams.get('exp') || '').trim();
  const sig = (reqUrl.searchParams.get('sig') || '').trim();
  const exp = Number(expRaw);

  const signingKey = secretKey || apiKey;
  if (!uid || !Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000) || !sig) {
    res.statusCode = 401;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Invalid or expired survey launch link. Please reopen from EarnKoro Tasks.');
    return;
  }

  const expected = crypto
    .createHmac('sha256', signingKey)
    .update(`tr_launch:${uid.slice(0, 128)}:${exp}`)
    .digest('hex');

  const bufA = Buffer.from(expected);
  const bufB = Buffer.from(sig);
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    res.statusCode = 401;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Invalid survey launch signature.');
    return;
  }

  const target = new URL('https://theoremreach.com/respondent_entry/direct');
  target.searchParams.set('api_key', apiKey);
  target.searchParams.set('user_id', uid.slice(0, 128));

  res.statusCode = 302;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Location', target.toString());
  res.end();
}

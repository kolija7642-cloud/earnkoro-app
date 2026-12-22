import type { Express, Request, Response, NextFunction } from 'express';
import { AUTO_USER_SEED_CONFIG, appendAuditLog, getDb, getPublicAffiliate, persistDb } from './store';
import {
  createSalt,
  formatBdMobileDisplay,
  generateId,
  generateSessionToken,
  hashPassword,
  hashToken,
  matchesBdMobile,
  normalizeBdMobile,
  parseCookie,
  rateLimit,
  round2,
  verifyPassword,
} from './security';
import type {
  DbAffiliatePartner,
  DbAffiliateSession,
  DbSession,
  DbUser,
  WithdrawalStatus,
} from './types';

export const AFFILIATE_MAX_PARTNERS = 10;
const AFFILIATE_COOKIE_NAME = 'ek_aff_sid';
const AFFILIATE_SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const ACTIVE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

function sanitizeWhatsappDigits(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('01') && digits.length === 11) {
    digits = `88${digits}`;
  }
  if (digits.length < 8 || digits.length > 15) return '';
  return digits;
}

function getEffectiveWhatsappNumber(): string {
  const db = getDb();
  const fromSettings = sanitizeWhatsappDigits(db.settings.affiliateWhatsappNumber || '');
  if (fromSettings) return fromSettings;
  return sanitizeWhatsappDigits(process.env.AFFILIATE_WHATSAPP_NUMBER || '');
}

function getMinWithdrawBdt(): number {
  const db = getDb();
  const val = Number(db.settings.affiliateMinWithdrawBdt ?? 100);
  return Number.isFinite(val) && val >= 10 ? round2(val) : 100;
}

function setAffiliateCookie(res: Response, rawToken: string) {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.APP_URL?.startsWith('https'));
  const parts = [
    `${AFFILIATE_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(AFFILIATE_SESSION_TTL_MS / 1000)}`,
  ];
  if (isProd) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearAffiliateCookie(res: Response) {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.APP_URL?.startsWith('https'));
  const parts = [
    `${AFFILIATE_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isProd) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function extractAffiliateSession(req: Request): DbAffiliateSession | null {
  const bearer = req.headers.authorization;
  const rawToken = bearer?.startsWith('Bearer ')
    ? bearer.slice(7).trim()
    : parseCookie(req.headers.cookie, AFFILIATE_COOKIE_NAME);
  if (!rawToken) return null;
  const tokenHash = hashToken(rawToken);
  const db = getDb();
  if (!Array.isArray(db.affiliateSessions)) db.affiliateSessions = [];
  const session = db.affiliateSessions.find((s) => s.tokenHash === tokenHash);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() < Date.now()) {
    db.affiliateSessions = db.affiliateSessions.filter((s) => s.tokenHash !== tokenHash);
    persistDb();
    return null;
  }
  return session;
}

function createAffiliateSession(res: Response, affiliateId: string): string {
  const rawToken = generateSessionToken();
  const db = getDb();
  if (!Array.isArray(db.affiliateSessions)) db.affiliateSessions = [];
  const now = new Date();
  db.affiliateSessions = db.affiliateSessions.filter(
    (s) => new Date(s.expiresAt).getTime() > now.getTime()
  );
  db.affiliateSessions.push({
    tokenHash: hashToken(rawToken),
    affiliateId,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + AFFILIATE_SESSION_TTL_MS).toISOString(),
  });
  persistDb();
  setAffiliateCookie(res, rawToken);
  return rawToken;
}

function requireAffiliate(req: Request, res: Response, next: NextFunction): void {
  const session = extractAffiliateSession(req);
  if (!session) {
    res.status(401).json({ error: 'Please sign in to your Affiliate Partner account.' });
    return;
  }
  const db = getDb();
  const affiliate = db.affiliatePartners.find((a) => a.id === session.affiliateId);
  if (!affiliate) {
    res.status(401).json({ error: 'Affiliate account not found.' });
    return;
  }
  if (!affiliate.active) {
    res.status(403).json({ error: 'Your affiliate account is currently suspended. Contact Admin.' });
    return;
  }
  (req as Request & { authAffiliate?: DbAffiliatePartner; authAffiliateSession?: DbAffiliateSession }).authAffiliate = affiliate;
  (req as Request & { authAffiliate?: DbAffiliatePartner; authAffiliateSession?: DbAffiliateSession }).authAffiliateSession = session;
  next();
}

function getAuthAffiliate(req: Request): DbAffiliatePartner {
  return (req as Request & { authAffiliate: DbAffiliatePartner }).authAffiliate;
}

/**
 * Determine a member's last task earning timestamp within EarnKoro.
 * Active = completed a task / video / partner earning in the last 7 days.
 */
function getMemberLastTaskAt(user: DbUser): string | null {
  if (user.lastTaskAt) return user.lastTaskAt;
  const db = getDb();
  let latestMs = 0;
  let latestIso: string | null = null;
  const consider = (iso: string | undefined) => {
    if (!iso) return;
    const ms = new Date(iso).getTime();
    if (Number.isFinite(ms) && ms > latestMs) {
      latestMs = ms;
      latestIso = iso;
    }
  };
  for (const s of db.submissions) {
    if (s.userId === user.uid && s.status === 'approved') {
      consider(s.reviewedAt || s.updatedAt || s.createdAt);
    }
  }
  for (const v of db.videoViews) {
    if (v.userId === user.uid && v.rewarded) {
      consider(v.completedAt || v.startedAt);
    }
  }
  for (const tx of db.transactions) {
    if (
      tx.userId === user.uid &&
      tx.status === 'completed' &&
      (tx.type === 'task_reward' || tx.type === 'video_reward' || tx.type === 'partner_credit')
    ) {
      consider(tx.createdAt);
    }
  }
  return latestIso;
}

function getMemberTotalEarnedBdt(user: DbUser): number {
  const db = getDb();
  const pointsPerBdt = Math.max(0.1, (db.settings.conversionPointsPer10Bdt || 100) / 10);
  // Count verified total earned BDT + unconverted available points value so earnings reflect immediately
  const pendingConvertValue = user.availablePoints > 0 ? round2(user.availablePoints / pointsPerBdt) : 0;
  // Use the larger of stored totalEarnedBdt vs commission-tracked earnings + unconverted points
  const commissionTracked = db.affiliateCommissions
    .filter((c) => c.sourceUserId === user.uid)
    .reduce((sum, c) => sum + c.userEarnedBdt, 0);
  return round2(Math.max(user.totalEarnedBdt, commissionTracked, pendingConvertValue));
}

function buildMemberRow(user: DbUser, cutoffMs: number) {
  const lastTaskAt = getMemberLastTaskAt(user);
  const isActive = lastTaskAt ? new Date(lastTaskAt).getTime() >= cutoffMs : false;
  return {
    uid: user.uid,
    name: user.name,
    mobile: user.mobileLocal,
    joinedAt: user.createdAt,
    lastTaskAt,
    totalEarnedBdt: getMemberTotalEarnedBdt(user),
    status: isActive ? ('active' as const) : ('inactive' as const),
  };
}

function normalizeAffiliateCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleaned.length < 4 || cleaned.length > 20) return null;
  return cleaned;
}

export function registerAffiliateRoutes(
  app: Express,
  deps: { requireAdmin: (req: Request, res: Response, next: NextFunction) => void }
): void {
  const { requireAdmin } = deps;

  // ===========================================================================
  // Affiliate Partner Auth (NO public signup — Admin creates max 10 partners)
  // ===========================================================================
  app.post('/api/affiliate/login', rateLimit('affiliate_login', 20, 5 * 60 * 1000), (req, res) => {
    const mobileLocal = normalizeBdMobile(req.body?.mobile);
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

    if (!mobileLocal || !password) {
      res.status(400).json({ error: 'মোবাইল নম্বর এবং পাসওয়ার্ড দিন। (Enter mobile number and password.)' });
      return;
    }

    const db = getDb();
    if (!Array.isArray(db.affiliatePartners)) db.affiliatePartners = [];
    let affiliate = db.affiliatePartners.find((a) => matchesBdMobile(a.mobileLocal, mobileLocal));
    if (
      !affiliate &&
      matchesBdMobile(mobileLocal, AUTO_USER_SEED_CONFIG.mobileLocal) &&
      verifyPassword(password, AUTO_USER_SEED_CONFIG.salt, AUTO_USER_SEED_CONFIG.passwordHash) &&
      db.affiliatePartners.length < AFFILIATE_MAX_PARTNERS
    ) {
      affiliate = {
        id: generateId('AFF'),
        name: AUTO_USER_SEED_CONFIG.name,
        mobileLocal: AUTO_USER_SEED_CONFIG.mobileLocal,
        mobileDisplay: formatBdMobileDisplay(AUTO_USER_SEED_CONFIG.mobileLocal),
        code: AUTO_USER_SEED_CONFIG.affiliateCode,
        salt: AUTO_USER_SEED_CONFIG.salt,
        passwordHash: AUTO_USER_SEED_CONFIG.passwordHash,
        commissionPct: 10,
        totalCommissionBdt: 0,
        availableBalanceBdt: 0,
        reservedBalanceBdt: 0,
        totalWithdrawnBdt: 0,
        active: true,
        notes: 'Auto-created default affiliate partner account',
        createdAt: new Date().toISOString(),
      };
      db.affiliatePartners.push(affiliate);
    }
    if (!affiliate || !verifyPassword(password, affiliate.salt, affiliate.passwordHash)) {
      res.status(401).json({ error: 'মোবাইল নম্বর বা পাসওয়ার্ড ভুল। (Incorrect mobile number or password.)' });
      return;
    }
    if (!affiliate.active) {
      res.status(403).json({ error: 'আপনার অ্যাফিলিয়েট অ্যাকাউন্টটি সাময়িকভাবে বন্ধ আছে। অ্যাডমিনের সাথে যোগাযোগ করুন।' });
      return;
    }

    affiliate.lastLoginAt = new Date().toISOString();
    persistDb();
    const token = createAffiliateSession(res, affiliate.id);
    res.json({ affiliate: getPublicAffiliate(affiliate), token });
  });

  app.post('/api/affiliate/logout', (req, res) => {
    const session = extractAffiliateSession(req);
    if (session) {
      const db = getDb();
      db.affiliateSessions = db.affiliateSessions.filter((s) => s.tokenHash !== session.tokenHash);
      persistDb();
    }
    clearAffiliateCookie(res);
    res.json({ ok: true });
  });

  app.get('/api/affiliate/me', requireAffiliate, (req, res) => {
    const affiliate = getAuthAffiliate(req);
    res.json({
      affiliate: getPublicAffiliate(affiliate),
      whatsappNumber: getEffectiveWhatsappNumber(),
      minWithdrawBdt: getMinWithdrawBdt(),
    });
  });

  // ===========================================================================
  // Affiliate Dashboard & Stats
  // ===========================================================================
  app.get('/api/affiliate/dashboard', requireAffiliate, (req, res) => {
    const affiliate = getAuthAffiliate(req);
    const db = getDb();
    const cutoffMs = Date.now() - ACTIVE_WINDOW_MS;

    const myMembers = db.users.filter(
      (u) =>
        u.referredByAffiliateId === affiliate.id ||
        (u.referredByAffiliateCode && u.referredByAffiliateCode.toUpperCase() === affiliate.code.toUpperCase())
    );
    const memberRows = myMembers.map((u) => buildMemberRow(u, cutoffMs));
    const activeMembers = memberRows.filter((m) => m.status === 'active').length;
    const inactiveMembers = memberRows.length - activeMembers;

    const myCommissions = db.affiliateCommissions
      .filter((c) => c.affiliateId === affiliate.id)
      .slice(0, 20)
      .map((c) => {
        const srcUser = db.users.find((u) => u.uid === c.sourceUserId);
        return {
          ...c,
          sourceUserName: srcUser?.name || 'Member',
          sourceUserMobile: srcUser?.mobileLocal || '',
        };
      });

    const unreadAdminReplies = db.affiliateMessages.filter(
      (m) => m.affiliateId === affiliate.id && m.sender === 'admin' && !m.readByAffiliate
    ).length;

    const baseUrl = process.env.APP_URL || '';
    res.json({
      affiliate: getPublicAffiliate(affiliate),
      referralLink: baseUrl ? `${baseUrl}/?ref=${affiliate.code}` : `/?ref=${affiliate.code}`,
      stats: {
        totalMembers: memberRows.length,
        activeMembers,
        inactiveMembers,
        totalCommissionBdt: round2(affiliate.totalCommissionBdt),
        availableBalanceBdt: round2(affiliate.availableBalanceBdt),
        reservedBalanceBdt: round2(affiliate.reservedBalanceBdt),
        totalWithdrawnBdt: round2(affiliate.totalWithdrawnBdt),
        commissionPct: affiliate.commissionPct,
      },
      recentCommissions: myCommissions,
      whatsappNumber: getEffectiveWhatsappNumber(),
      minWithdrawBdt: getMinWithdrawBdt(),
      unreadAdminReplies,
    });
  });

  // ===========================================================================
  // Member List Page (Name, Mobile, Join Date, Total Earning, Active/Inactive)
  // ===========================================================================
  app.get('/api/affiliate/members', requireAffiliate, (req, res) => {
    const affiliate = getAuthAffiliate(req);
    const db = getDb();
    const cutoffMs = Date.now() - ACTIVE_WINDOW_MS;
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const statusFilter =
      req.query.status === 'active' ? 'active' : req.query.status === 'inactive' ? 'inactive' : 'all';

    let members = db.users
      .filter(
        (u) =>
          u.referredByAffiliateId === affiliate.id ||
          (u.referredByAffiliateCode && u.referredByAffiliateCode.toUpperCase() === affiliate.code.toUpperCase())
      )
      .map((u) => buildMemberRow(u, cutoffMs))
      .sort((a, b) => new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime());

    const total = members.length;
    const activeCount = members.filter((m) => m.status === 'active').length;
    const inactiveCount = total - activeCount;

    if (statusFilter !== 'all') {
      members = members.filter((m) => m.status === statusFilter);
    }
    if (q) {
      members = members.filter(
        (m) => m.name.toLowerCase().includes(q) || m.mobile.includes(q)
      );
    }

    res.json({
      members,
      counts: { total, active: activeCount, inactive: inactiveCount },
    });
  });

  // ===========================================================================
  // Affiliate Withdrawals
  // ===========================================================================
  app.get('/api/affiliate/withdrawals', requireAffiliate, (req, res) => {
    const affiliate = getAuthAffiliate(req);
    const db = getDb();
    const withdrawals = db.affiliateWithdrawals
      .filter((w) => w.affiliateId === affiliate.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    res.json({
      affiliate: getPublicAffiliate(affiliate),
      minWithdrawBdt: getMinWithdrawBdt(),
      withdrawals,
    });
  });

  app.post('/api/affiliate/withdrawals', requireAffiliate, rateLimit('affiliate_withdraw', 10, 5 * 60 * 1000), (req, res) => {
    const affiliate = getAuthAffiliate(req);
    const db = getDb();
    const rawMethod = req.body?.method;
    const method: 'bKash' | 'Nagad' | 'Rocket' | null =
      rawMethod === 'bKash' || rawMethod === 'Nagad' || rawMethod === 'Rocket' ? rawMethod : null;
    const accountNumber = normalizeBdMobile(req.body?.accountNumber);
    const amountBdt = round2(Number(req.body?.amountBdt));
    const minWithdraw = getMinWithdrawBdt();

    if (!method) {
      res.status(400).json({ error: 'bKash, Nagad বা Rocket নির্বাচন করুন।' });
      return;
    }
    if (!accountNumber) {
      res.status(400).json({ error: 'সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)।' });
      return;
    }
    if (!Number.isFinite(amountBdt) || amountBdt < minWithdraw) {
      res.status(400).json({ error: `সর্বনিম্ন উত্তোলন ৳${minWithdraw}। (Minimum withdrawal is ৳${minWithdraw}.)` });
      return;
    }
    if (amountBdt > affiliate.availableBalanceBdt) {
      res.status(400).json({ error: 'পর্যাপ্ত ব্যালেন্স নেই। (Insufficient available balance.)' });
      return;
    }

    affiliate.availableBalanceBdt = round2(affiliate.availableBalanceBdt - amountBdt);
    affiliate.reservedBalanceBdt = round2(affiliate.reservedBalanceBdt + amountBdt);

    const nowIso = new Date().toISOString();
    const wd = {
      id: generateId('AFWDR'),
      affiliateId: affiliate.id,
      method,
      accountNumber,
      amountBdt,
      status: 'pending' as WithdrawalStatus,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.affiliateWithdrawals.unshift(wd);
    persistDb();
    res.status(201).json({ withdrawal: wd, affiliate: getPublicAffiliate(affiliate) });
  });

  // ===========================================================================
  // Affiliate Support (WhatsApp + Message Box to Admin)
  // ===========================================================================
  app.get('/api/affiliate/support', requireAffiliate, (req, res) => {
    const affiliate = getAuthAffiliate(req);
    const db = getDb();
    let changed = false;
    const messages = db.affiliateMessages
      .filter((m) => m.affiliateId === affiliate.id)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .map((m) => {
        if (m.sender === 'admin' && !m.readByAffiliate) {
          m.readByAffiliate = true;
          changed = true;
        }
        return m;
      });
    if (changed) persistDb();

    res.json({
      whatsappNumber: getEffectiveWhatsappNumber(),
      messages,
    });
  });

  app.post('/api/affiliate/support/messages', requireAffiliate, rateLimit('affiliate_msg', 20, 5 * 60 * 1000), (req, res) => {
    const affiliate = getAuthAffiliate(req);
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 1500) : '';
    if (!text) {
      res.status(400).json({ error: 'অনুগ্রহ করে আপনার মেসেজ লিখুন। (Please write a message.)' });
      return;
    }

    const db = getDb();
    const msg = {
      id: generateId('AFMSG'),
      affiliateId: affiliate.id,
      sender: 'affiliate' as const,
      text,
      readByAdmin: false,
      readByAffiliate: true,
      createdAt: new Date().toISOString(),
    };
    db.affiliateMessages.push(msg);
    persistDb();
    res.status(201).json({ message: msg });
  });

  // ===========================================================================
  // Admin Affiliate Management (Max 10 Partners)
  // ===========================================================================
  app.get('/api/admin/affiliates', requireAdmin, (_req, res) => {
    const db = getDb();
    const cutoffMs = Date.now() - ACTIVE_WINDOW_MS;

    const partners = db.affiliatePartners.map((aff) => {
      const members = db.users.filter(
        (u) =>
          u.referredByAffiliateId === aff.id ||
          (u.referredByAffiliateCode && u.referredByAffiliateCode.toUpperCase() === aff.code.toUpperCase())
      );
      const activeMembers = members.filter((u) => {
        const last = getMemberLastTaskAt(u);
        return last ? new Date(last).getTime() >= cutoffMs : false;
      }).length;
      const unreadMessages = db.affiliateMessages.filter(
        (m) => m.affiliateId === aff.id && m.sender === 'affiliate' && !m.readByAdmin
      ).length;
      return {
        ...getPublicAffiliate(aff),
        totalMembers: members.length,
        activeMembers,
        inactiveMembers: members.length - activeMembers,
        unreadMessages,
      };
    });

    const withdrawals = db.affiliateWithdrawals
      .map((w) => {
        const aff = db.affiliatePartners.find((a) => a.id === w.affiliateId);
        return {
          ...w,
          affiliateName: aff?.name || 'Partner',
          affiliateCode: aff?.code || '',
          affiliateMobile: aff?.mobileLocal || '',
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const messages = db.affiliateMessages
      .map((m) => {
        const aff = db.affiliatePartners.find((a) => a.id === m.affiliateId);
        return {
          ...m,
          affiliateName: aff?.name || 'Partner',
          affiliateCode: aff?.code || '',
        };
      })
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    const commissions = db.affiliateCommissions.slice(0, 100).map((c) => {
      const aff = db.affiliatePartners.find((a) => a.id === c.affiliateId);
      const srcUser = db.users.find((u) => u.uid === c.sourceUserId);
      return {
        ...c,
        affiliateName: aff?.name || 'Partner',
        affiliateCode: aff?.code || '',
        sourceUserName: srcUser?.name || 'Member',
      };
    });

    res.json({
      partners,
      maxPartners: AFFILIATE_MAX_PARTNERS,
      withdrawals,
      messages,
      commissions,
      settings: {
        affiliateWhatsappNumber: getEffectiveWhatsappNumber(),
        affiliateMinWithdrawBdt: getMinWithdrawBdt(),
      },
    });
  });

  app.post('/api/admin/affiliates', requireAdmin, (req, res) => {
    const db = getDb();
    const actorId = (req as Request & { authSession: DbSession }).authSession.userId;

    if (db.affiliatePartners.length >= AFFILIATE_MAX_PARTNERS) {
      res.status(409).json({
        error: `Maximum ${AFFILIATE_MAX_PARTNERS} Affiliate Partner accounts are allowed.`,
      });
      return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';
    const mobileLocal = normalizeBdMobile(req.body?.mobile);
    const code = normalizeAffiliateCode(req.body?.code);
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    const rawPct = Number(req.body?.commissionPct ?? 10);
    const commissionPct = Number.isFinite(rawPct) ? Math.max(1, Math.min(50, round2(rawPct))) : 10;
    const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim().slice(0, 300) : '';

    if (name.length < 2) {
      res.status(400).json({ error: 'Enter partner full name (at least 2 characters).' });
      return;
    }
    if (!mobileLocal) {
      res.status(400).json({ error: 'Enter a valid Bangladesh mobile number (01XXXXXXXXX).' });
      return;
    }
    if (!code) {
      res.status(400).json({ error: 'Affiliate code must be 4–20 letters/numbers (e.g. RAHIM10).' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    if (db.affiliatePartners.some((a) => matchesBdMobile(a.mobileLocal, mobileLocal))) {
      res.status(409).json({ error: 'An affiliate partner with this mobile number already exists.' });
      return;
    }
    if (
      db.affiliatePartners.some((a) => a.code.toUpperCase() === code) ||
      db.users.some((u) => u.referralCode.toUpperCase() === code)
    ) {
      res.status(409).json({ error: 'This code is already in use. Choose a unique code.' });
      return;
    }

    const salt = createSalt();
    const partner: DbAffiliatePartner = {
      id: generateId('aff'),
      name,
      mobileLocal,
      mobileDisplay: formatBdMobileDisplay(mobileLocal),
      code,
      salt,
      passwordHash: hashPassword(password, salt),
      commissionPct,
      totalCommissionBdt: 0,
      availableBalanceBdt: 0,
      reservedBalanceBdt: 0,
      totalWithdrawnBdt: 0,
      active: true,
      notes,
      createdAt: new Date().toISOString(),
    };
    db.affiliatePartners.push(partner);
    appendAuditLog(db, actorId, 'AFFILIATE_CREATE', partner.id, `${partner.name} (${partner.code})`);
    persistDb();
    res.status(201).json({ partner: getPublicAffiliate(partner) });
  });

  app.patch('/api/admin/affiliates/settings', requireAdmin, (req, res) => {
    const db = getDb();
    const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
    if (typeof req.body?.affiliateWhatsappNumber === 'string') {
      db.settings.affiliateWhatsappNumber = sanitizeWhatsappDigits(req.body.affiliateWhatsappNumber);
    }
    if (req.body?.affiliateMinWithdrawBdt !== undefined) {
      const val = round2(Number(req.body.affiliateMinWithdrawBdt));
      if (Number.isFinite(val) && val >= 10) {
        db.settings.affiliateMinWithdrawBdt = val;
      }
    }
    appendAuditLog(db, actorId, 'AFFILIATE_SETTINGS_UPDATE', 'settings', 'Updated affiliate support/withdrawal settings.');
    persistDb();
    res.json({
      settings: {
        affiliateWhatsappNumber: getEffectiveWhatsappNumber(),
        affiliateMinWithdrawBdt: getMinWithdrawBdt(),
      },
    });
  });

  app.patch('/api/admin/affiliates/withdrawals/:wid', requireAdmin, (req, res) => {
    const db = getDb();
    const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
    const wd = db.affiliateWithdrawals.find((w) => w.id === req.params.wid);
    if (!wd) {
      res.status(404).json({ error: 'Affiliate withdrawal not found.' });
      return;
    }
    if (wd.status === 'paid' || wd.status === 'rejected') {
      res.status(409).json({ error: 'Finalized withdrawals cannot be modified.' });
      return;
    }
    const partner = db.affiliatePartners.find((a) => a.id === wd.affiliateId);
    if (!partner) {
      res.status(404).json({ error: 'Affiliate partner not found.' });
      return;
    }

    const nextStatus = req.body?.status as WithdrawalStatus;
    const paymentRef = typeof req.body?.paymentRef === 'string' ? req.body.paymentRef.trim().slice(0, 80) : '';
    const adminNote = typeof req.body?.adminNote === 'string' ? req.body.adminNote.trim().slice(0, 300) : '';
    const nowIso = new Date().toISOString();

    if (nextStatus === 'paid') {
      if (!paymentRef) {
        res.status(400).json({ error: 'Payment transaction reference is required to mark as Paid.' });
        return;
      }
      wd.status = 'paid';
      wd.paymentRef = paymentRef;
      wd.adminNote = adminNote;
      wd.updatedAt = nowIso;
      partner.reservedBalanceBdt = round2(Math.max(0, partner.reservedBalanceBdt - wd.amountBdt));
      partner.totalWithdrawnBdt = round2(partner.totalWithdrawnBdt + wd.amountBdt);
      appendAuditLog(db, actorId, 'AFFILIATE_WITHDRAW_PAID', wd.id, `৳${wd.amountBdt} Ref: ${paymentRef}`);
    } else if (nextStatus === 'rejected') {
      wd.status = 'rejected';
      wd.adminNote = adminNote;
      wd.updatedAt = nowIso;
      partner.reservedBalanceBdt = round2(Math.max(0, partner.reservedBalanceBdt - wd.amountBdt));
      partner.availableBalanceBdt = round2(partner.availableBalanceBdt + wd.amountBdt);
      appendAuditLog(db, actorId, 'AFFILIATE_WITHDRAW_REJECT', wd.id, `Refunded ৳${wd.amountBdt}`);
    } else if (nextStatus === 'under_review') {
      wd.status = 'under_review';
      wd.adminNote = adminNote;
      wd.updatedAt = nowIso;
      appendAuditLog(db, actorId, 'AFFILIATE_WITHDRAW_REVIEW', wd.id, adminNote);
    } else {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }

    persistDb();
    res.json({ withdrawal: wd });
  });

  app.post('/api/admin/affiliates/:id/reply', requireAdmin, (req, res) => {
    const db = getDb();
    const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
    const partner = db.affiliatePartners.find((a) => a.id === req.params.id);
    if (!partner) {
      res.status(404).json({ error: 'Affiliate partner not found.' });
      return;
    }
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 1500) : '';
    if (!text) {
      res.status(400).json({ error: 'Reply message cannot be empty.' });
      return;
    }
    for (const m of db.affiliateMessages) {
      if (m.affiliateId === partner.id && m.sender === 'affiliate') {
        m.readByAdmin = true;
      }
    }
    const msg = {
      id: generateId('AFMSG'),
      affiliateId: partner.id,
      sender: 'admin' as const,
      text,
      readByAdmin: true,
      readByAffiliate: false,
      createdAt: new Date().toISOString(),
    };
    db.affiliateMessages.push(msg);
    appendAuditLog(db, actorId, 'AFFILIATE_REPLY', partner.id, text.slice(0, 80));
    persistDb();
    res.status(201).json({ message: msg });
  });

  app.patch('/api/admin/affiliates/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
    const partner = db.affiliatePartners.find((a) => a.id === req.params.id);
    if (!partner) {
      res.status(404).json({ error: 'Affiliate partner not found.' });
      return;
    }

    const b = req.body || {};
    if (typeof b.name === 'string' && b.name.trim().length >= 2) {
      partner.name = b.name.trim().slice(0, 80);
    }
    if (typeof b.mobile === 'string' && b.mobile.trim()) {
      const m = normalizeBdMobile(b.mobile);
      if (!m) {
        res.status(400).json({ error: 'Invalid Bangladesh mobile number.' });
        return;
      }
      if (db.affiliatePartners.some((a) => a.id !== partner.id && matchesBdMobile(a.mobileLocal, m))) {
        res.status(409).json({ error: 'Mobile number already used by another partner.' });
        return;
      }
      partner.mobileLocal = m;
      partner.mobileDisplay = formatBdMobileDisplay(m);
    }
    if (typeof b.code === 'string' && b.code.trim()) {
      const c = normalizeAffiliateCode(b.code);
      if (!c) {
        res.status(400).json({ error: 'Code must be 4–20 letters/numbers.' });
        return;
      }
      if (db.affiliatePartners.some((a) => a.id !== partner.id && a.code.toUpperCase() === c)) {
        res.status(409).json({ error: 'Code already used by another partner.' });
        return;
      }
      partner.code = c;
    }
    if (typeof b.commissionPct === 'number' && Number.isFinite(b.commissionPct)) {
      partner.commissionPct = Math.max(1, Math.min(50, round2(b.commissionPct)));
    }
    if (typeof b.active === 'boolean') {
      partner.active = b.active;
      if (!b.active) {
        db.affiliateSessions = db.affiliateSessions.filter((s) => s.affiliateId !== partner.id);
      }
    }
    if (typeof b.notes === 'string') {
      partner.notes = b.notes.trim().slice(0, 300);
    }
    if (typeof b.newPassword === 'string' && b.newPassword.trim()) {
      const pw = b.newPassword.trim();
      if (pw.length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters.' });
        return;
      }
      partner.salt = createSalt();
      partner.passwordHash = hashPassword(pw, partner.salt);
      db.affiliateSessions = db.affiliateSessions.filter((s) => s.affiliateId !== partner.id);
    }

    appendAuditLog(db, actorId, 'AFFILIATE_UPDATE', partner.id, `${partner.code} active=${partner.active}`);
    persistDb();
    res.json({ partner: getPublicAffiliate(partner) });
  });

  app.delete('/api/admin/affiliates/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
    const idx = db.affiliatePartners.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Affiliate partner not found.' });
      return;
    }
    const [removed] = db.affiliatePartners.splice(idx, 1);
    db.affiliateSessions = db.affiliateSessions.filter((s) => s.affiliateId !== removed.id);
    appendAuditLog(db, actorId, 'AFFILIATE_DELETE', removed.id, `${removed.name} (${removed.code})`);
    persistDb();
    res.json({ ok: true });
  });
}

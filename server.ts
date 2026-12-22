import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import http from 'http';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { registerSocialRoutes, type WsBroadcaster } from './server/socialRoutes';
import { registerAffiliateRoutes } from './server/affiliateRoutes';
import {
  AUTO_USER_SEED_CONFIG,
  appendAuditLog,
  appendNotification,
  appendTransaction,
  calculateRevenueSplit,
  creditAffiliateCommission,
  getDb,
  getPublicUser,
  isPartnerEnvConfigured,
  persistDb,
  touchTodayEarnings,
} from './server/store';
import {
  buildTheoremReachDirectUrl,
  getTheoremReachApiKey,
  getTheoremReachPointsPerUsd,
  getTheoremReachSecretKey,
  getTheoremReachStatusSummary,
  resolveTheoremReachLaunchUrl,
  verifyTheoremReachCallbackSignature,
  verifyTheoremReachLaunchToken,
} from './server/theoremreach';
import {
  buildBitLabsWebWallUrl,
  fetchBitLabsSurveys,
  getBitLabsApiToken,
  getBitLabsStatusSummary,
  getBitLabsVerificationSecrets,
  verifyBitLabsCallbackHash,
  verifyBitLabsLaunchToken,
} from './server/bitlabs';
import {
  createSalt,
  formatBdMobileDisplay,
  generateId,
  generateReferralCode,
  generateSessionToken,
  getDhakaNow,
  getWithdrawalWindowStatus,
  hashPassword,
  hashToken,
  normalizeBdMobile,
  matchesBdMobile,
  parseCookie,
  rateLimit,
  round2,
  safeEqualString,
  sanitizeHttpUrl,
  validateAttachment,
  verifyCsrfHeader,
  verifyPassword,
} from './server/security';
import type {
  DbNotice,
  DbSession,
  DbTask,
  DbUser,
  TaskCategory,
  WithdrawalStatus,
} from './server/types';

const app = express();
const PORT = Number(process.env.PORT || 3000);
const SESSION_COOKIE_NAME = 'ek_sid';
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '10mb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// CSRF protection for mutating API routes (except partner postbacks)
app.use('/api', (req, res, next) => {
  if (req.path.startsWith('/postbacks/')) {
    next();
    return;
  }
  verifyCsrfHeader(req, res, next);
});

const CATEGORY_ORDER: TaskCategory[] = [
  'surveys',
  'typing',
  'data_entry',
  'watch_videos',
  'offers',
  'transcription',
  'pdf_to_word',
  'image_to_text',
  'excel_formatting',
  'text_correction',
  'document_formatting',
  'verification',
];

function extractSession(req: Request): DbSession | null {
  const bearer = req.headers.authorization;
  const rawToken = bearer?.startsWith('Bearer ')
    ? bearer.slice(7).trim()
    : parseCookie(req.headers.cookie, SESSION_COOKIE_NAME);
  if (!rawToken) return null;
  const tokenHash = hashToken(rawToken);
  const db = getDb();
  const session = db.sessions.find((s) => s.tokenHash === tokenHash);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() < Date.now()) {
    db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
    persistDb();
    return null;
  }
  return session;
}

function setSessionCookie(res: Response, rawToken: string) {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.APP_URL?.startsWith('https'));
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (isProd) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res: Response) {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.APP_URL?.startsWith('https'));
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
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

function createServerSession(res: Response, userId: string, role: DbSession['role']): string {
  const rawToken = generateSessionToken();
  const db = getDb();
  const now = new Date();
  // Clean expired sessions opportunistically
  db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now.getTime());
  db.sessions.push({
    tokenHash: hashToken(rawToken),
    userId,
    role,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS).toISOString(),
  });
  persistDb();
  setSessionCookie(res, rawToken);
  return rawToken;
}

function requireUser(req: Request, res: Response, next: NextFunction): void {
  const session = extractSession(req);
  if (!session || session.role === 'admin') {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  const db = getDb();
  const user = db.users.find((u) => u.uid === session.userId);
  if (!user) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }
  if (user.blocked) {
    res.status(403).json({ error: 'Your account has been suspended. Contact support.' });
    return;
  }
  user.lastActiveAt = new Date().toISOString();
  (req as Request & { authUser?: DbUser; authSession?: DbSession }).authUser = user;
  (req as Request & { authUser?: DbUser; authSession?: DbSession }).authSession = session;
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const session = extractSession(req);
  if (!session || session.role !== 'admin') {
    res.status(403).json({ error: 'Admin authentication required.' });
    return;
  }
  (req as Request & { authSession?: DbSession }).authSession = session;
  next();
}

function getAuthUser(req: Request): DbUser {
  return (req as Request & { authUser: DbUser }).authUser;
}

function buildPublicSettings() {
  const db = getDb();
  const s = db.settings;
  const adminMobile = normalizeBdMobile(process.env.ADMIN_MOBILE || db.adminConfig.mobileLocal || '');
  const safeBkash = s.bkashMerchantNumber && normalizeBdMobile(s.bkashMerchantNumber) !== adminMobile
    ? s.bkashMerchantNumber
    : '';
  const safeNagad = s.nagadMerchantNumber && normalizeBdMobile(s.nagadMerchantNumber) !== adminMobile
    ? s.nagadMerchantNumber
    : '';
  return {
    conversionPointsPer10Bdt: s.conversionPointsPer10Bdt,
    minWithdrawBdt: s.minWithdrawBdt,
    withdrawFeeBdt: s.withdrawFeeBdt,
    withdrawFeePct: s.withdrawFeePct,
    withdrawWindowStartDay: s.withdrawWindowStartDay,
    withdrawWindowEndDay: s.withdrawWindowEndDay,
    withdrawEnabled: s.withdrawEnabled,
    userSharePct: s.userSharePct,
    agentSharePct: s.agentSharePct,
    platformSharePct: s.platformSharePct,
    appNotice: s.appNotice,
    appNoticeBn: s.appNoticeBn,
    bkashMerchantNumber: safeBkash,
    nagadMerchantNumber: safeNagad,
    audioCallPointsPerMin: s.audioCallPointsPerMin,
    videoCallPointsPerMin: s.videoCallPointsPerMin,
    liveStreamMaxMinutes: s.liveStreamMaxMinutes,
    liveStreamMaxConcurrent: s.liveStreamMaxConcurrent,
    paymentGuaranteeConfirmed: Boolean(s.paymentGuaranteeConfirmed),
  };
}

function getActiveFundedTasks(): DbTask[] {
  const db = getDb();
  const now = Date.now();
  return db.tasks.filter((t) => {
    if (t.status !== 'active') return false;
    if (t.completedCount >= t.quantity) return false;
    const remainingBudget = round2(t.fundedBudgetBdt - t.spentBudgetBdt);
    if (remainingBudget <= 0) return false;
    if (t.deadline && new Date(t.deadline).getTime() < now) return false;
    return true;
  });
}

function getAvailableCategories(tasks: DbTask[]): { category: TaskCategory; count: number }[] {
  const counts = new Map<TaskCategory, number>();
  for (const t of tasks) {
    counts.set(t.category, (counts.get(t.category) || 0) + 1);
  }
  return CATEGORY_ORDER
    .map((category) => ({ category, count: counts.get(category) || 0 }))
    .filter((entry) => entry.count > 0);
}

function sanitizeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const escaped = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${escaped.replace(/"/g, '""')}"`;
}

// =============================================================================
// Public Bootstrap & Partner Metadata
// =============================================================================
app.get('/api/public/bootstrap', (_req, res) => {
  const db = getDb();
  const activeTasks = getActiveFundedTasks();
  const windowInfo = getWithdrawalWindowStatus(
    db.settings.withdrawWindowStartDay,
    db.settings.withdrawWindowEndDay,
    db.settings.withdrawEnabled
  );
  res.json({
    settings: buildPublicSettings(),
    withdrawalWindow: windowInfo,
    availableCategories: getAvailableCategories(activeTasks),
    activeTaskCount: activeTasks.length,
  });
});

// =============================================================================
// User Authentication
// =============================================================================
app.post('/api/auth/register', rateLimit('auth_register', 12, 10 * 60 * 1000), (req, res) => {
  const { name, mobile, password, referralCode, deviceId } = req.body || {};
  const cleanName = typeof name === 'string' ? name.trim().slice(0, 80) : '';
  const mobileLocal = normalizeBdMobile(mobile);
  const cleanPassword = typeof password === 'string' ? password.trim() : '';
  const cleanDevice = typeof deviceId === 'string' && deviceId.trim()
    ? deviceId.trim().slice(0, 64)
    : generateId('DEV');

  if (cleanName.length < 2) {
    res.status(400).json({ error: 'Enter your full name (at least 2 characters).' });
    return;
  }
  if (!mobileLocal) {
    res.status(400).json({ error: 'Enter a valid Bangladesh mobile number (+880 1XXXXXXXXX).' });
    return;
  }
  if (cleanPassword.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }

  const db = getDb();
  if (db.users.some((u) => matchesBdMobile(u.mobileLocal, mobileLocal))) {
    res.status(409).json({ error: 'Account already exists, please Log In' });
    return;
  }

  // Prevent duplicate device registration
  if (db.users.some((u) => u.deviceId === cleanDevice && cleanDevice !== 'DEV-WEB-SINGLE')) {
    res.status(409).json({ error: 'One account per device is allowed. Please sign in to your existing account.' });
    return;
  }

  let referredByUid: string | null = null;
  let referredByAffiliateId: string | null = null;
  let referredByAffiliateCode: string | null = null;
  if (typeof referralCode === 'string' && referralCode.trim()) {
    const cleanRef = referralCode.trim().toUpperCase();
    const affPartner = (db.affiliatePartners || []).find(
      (a) => a.code.toUpperCase() === cleanRef && a.active
    );
    if (affPartner && affPartner.mobileLocal !== mobileLocal) {
      referredByAffiliateId = affPartner.id;
      referredByAffiliateCode = affPartner.code;
    } else {
      const referrer = db.users.find((u) => u.referralCode === cleanRef);
      if (referrer && referrer.deviceId !== cleanDevice && referrer.mobileLocal !== mobileLocal && !referrer.blocked) {
        referredByUid = referrer.uid;
        if (referrer.role === 'user') {
          referrer.role = 'agent';
        }
      }
    }
  }

  const uid = generateId('usr');
  const salt = createSalt();
  const d = getDhakaNow();
  const nowIso = new Date().toISOString();
  const newUser: DbUser = {
    uid,
    name: cleanName,
    mobileLocal,
    mobileDisplay: formatBdMobileDisplay(mobileLocal),
    city: 'ঢাকা',
    role: 'user',
    salt,
    passwordHash: hashPassword(cleanPassword, salt),
    referralCode: generateReferralCode(uid),
    referredByUid,
    referredByAffiliateId,
    referredByAffiliateCode,
    deviceId: cleanDevice,
    availablePoints: 0,
    pendingPoints: 0,
    availableBdt: 0,
    reservedBdt: 0,
    totalWithdrawnBdt: 0,
    totalEarnedBdt: 0,
    todayEarningsBdt: 0,
    todayDateKey: d.dateKey,
    coinsBalance: 0,
    blocked: false,
    createdAt: nowIso,
    lastActiveAt: nowIso,
  };

  db.users.push(newUser);
  if (!Array.isArray(db.deviceLogins)) db.deviceLogins = [];
  if (cleanDevice && cleanDevice !== 'DEV-WEB-SINGLE') {
    db.deviceLogins.unshift({
      id: generateId('dlg'),
      deviceId: cleanDevice,
      userId: uid,
      loggedInAt: nowIso,
    });
    if (db.deviceLogins.length > 500) {
      db.deviceLogins = db.deviceLogins.slice(0, 500);
    }
  }
  appendNotification(
    db,
    uid,
    'Welcome to EarnKoro',
    'Your account is ready. Complete verified tasks to earn points and convert them to BDT.',
    'success'
  );
  persistDb();

  const token = createServerSession(res, uid, newUser.role);
  res.status(201).json({ user: getPublicUser(newUser), token });
});

app.post('/api/auth/login', rateLimit('auth_login', 20, 5 * 60 * 1000), (req, res) => {
  const { mobile, password, deviceId } = req.body || {};
  const mobileLocal = normalizeBdMobile(mobile);
  const cleanPassword = typeof password === 'string' ? password.trim() : '';
  const cleanDevice = typeof deviceId === 'string' && deviceId.trim()
    ? deviceId.trim().slice(0, 64)
    : '';

  if (!mobileLocal || !cleanPassword) {
    res.status(400).json({ error: 'Enter your mobile number and password.' });
    return;
  }

  const db = getDb();
  let user = db.users.find((u) => matchesBdMobile(u.mobileLocal, mobileLocal));
  if (
    !user &&
    matchesBdMobile(mobileLocal, AUTO_USER_SEED_CONFIG.mobileLocal) &&
    verifyPassword(cleanPassword, AUTO_USER_SEED_CONFIG.salt, AUTO_USER_SEED_CONFIG.passwordHash)
  ) {
    const uid = generateId('usr');
    const d = getDhakaNow();
    const createdAt = new Date().toISOString();
    user = {
      uid,
      name: AUTO_USER_SEED_CONFIG.name,
      mobileLocal: AUTO_USER_SEED_CONFIG.mobileLocal,
      mobileDisplay: formatBdMobileDisplay(AUTO_USER_SEED_CONFIG.mobileLocal),
      city: 'ঢাকা',
      salt: AUTO_USER_SEED_CONFIG.salt,
      passwordHash: AUTO_USER_SEED_CONFIG.passwordHash,
      role: 'user',
      referralCode: generateReferralCode(uid),
      referredByUid: null,
      deviceId: cleanDevice || 'DEV-WEB-SINGLE',
      availablePoints: 0,
      pendingPoints: 0,
      availableBdt: 0,
      reservedBdt: 0,
      totalWithdrawnBdt: 0,
      totalEarnedBdt: 0,
      todayEarningsBdt: 0,
      todayDateKey: d.dateKey,
      coinsBalance: 0,
      blocked: false,
      createdAt,
      lastActiveAt: createdAt,
      lastTaskAt: null,
    };
    db.users.push(user);
    appendNotification(
      db,
      uid,
      'Welcome to EarnKoro',
      'Your account is ready. Complete verified tasks to earn points and convert them to BDT.',
      'success'
    );
  }
  if (!user || !verifyPassword(cleanPassword, user.salt, user.passwordHash)) {
    res.status(401).json({ error: 'Incorrect mobile number or password.' });
    return;
  }
  if (user.blocked) {
    res.status(403).json({ error: 'Your account has been suspended.' });
    return;
  }

  const nowIso = new Date().toISOString();
  user.lastActiveAt = nowIso;
  // Record device login for Multiple Accounts Monitoring only (never auto-suspends, never uses IP)
  if (cleanDevice && cleanDevice !== 'DEV-WEB-SINGLE') {
    if (!Array.isArray(db.deviceLogins)) db.deviceLogins = [];
    db.deviceLogins.unshift({
      id: generateId('dlg'),
      deviceId: cleanDevice,
      userId: user.uid,
      loggedInAt: nowIso,
    });
    if (db.deviceLogins.length > 500) {
      db.deviceLogins = db.deviceLogins.slice(0, 500);
    }
  }
  persistDb();
  const token = createServerSession(res, user.uid, user.role);
  res.json({ user: getPublicUser(user), token });
});

// Safe identity migration from legacy localStorage account (never accepts client balances!)
app.post('/api/auth/migrate-local', rateLimit('auth_migrate', 10, 10 * 60 * 1000), (req, res) => {
  const { name, mobile, city, deviceId, password } = req.body || {};
  const mobileLocal = normalizeBdMobile(mobile);
  if (!mobileLocal) {
    res.status(400).json({ error: 'Invalid mobile number.' });
    return;
  }
  const db = getDb();
  const existing = db.users.find((u) => u.mobileLocal === mobileLocal);
  if (existing) {
    res.status(409).json({ error: 'Account already exists on server. Please sign in.' });
    return;
  }
  const cleanPassword = typeof password === 'string' && password.length >= 6 ? password : null;
  if (!cleanPassword) {
    res.status(400).json({ error: 'Set a password of at least 6 characters to secure your migrated account.' });
    return;
  }
  const uid = generateId('usr');
  const salt = createSalt();
  const d = getDhakaNow();
  const nowIso = new Date().toISOString();
  const user: DbUser = {
    uid,
    name: typeof name === 'string' && name.trim() ? name.trim().slice(0, 80) : 'EarnKoro User',
    mobileLocal,
    mobileDisplay: formatBdMobileDisplay(mobileLocal),
    city: typeof city === 'string' && city.trim() ? city.trim().slice(0, 40) : 'ঢাকা',
    role: 'user',
    salt,
    passwordHash: hashPassword(cleanPassword, salt),
    referralCode: generateReferralCode(uid),
    referredByUid: null,
    deviceId: typeof deviceId === 'string' && deviceId.trim() ? deviceId.trim().slice(0, 64) : generateId('DEV'),
    availablePoints: 0,
    pendingPoints: 0,
    availableBdt: 0,
    reservedBdt: 0,
    totalWithdrawnBdt: 0,
    totalEarnedBdt: 0,
    todayEarningsBdt: 0,
    todayDateKey: d.dateKey,
    coinsBalance: 0,
    blocked: false,
    createdAt: nowIso,
    lastActiveAt: nowIso,
  };
  db.users.push(user);
  persistDb();
  const token = createServerSession(res, uid, user.role);
  res.json({ user: getPublicUser(user), token });
});

app.post('/api/auth/logout', (req, res) => {
  const session = extractSession(req);
  if (session) {
    const db = getDb();
    db.sessions = db.sessions.filter((s) => s.tokenHash !== session.tokenHash);
    persistDb();
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireUser, (req, res) => {
  const user = getAuthUser(req);
  const db = getDb();
  const unreadNotifications = db.notifications.filter(
    (n) => (n.userId === 'all' || n.userId === user.uid) && !n.readBy.includes(user.uid)
  ).length;
  res.json({
    user: getPublicUser(user),
    unreadNotifications,
    settings: buildPublicSettings(),
    withdrawalWindow: getWithdrawalWindowStatus(
      db.settings.withdrawWindowStartDay,
      db.settings.withdrawWindowEndDay,
      db.settings.withdrawEnabled
    ),
  });
});

app.patch('/api/auth/profile', requireUser, (req, res) => {
  const user = getAuthUser(req);
  const { name, phone, city } = req.body || {};
  const db = getDb();

  if (typeof name === 'string' && name.trim().length >= 2) {
    user.name = name.trim().slice(0, 80);
  }
  if (typeof city === 'string' && city.trim()) {
    user.city = city.trim().slice(0, 40);
  }
  if (typeof phone === 'string' && phone.trim()) {
    const normalized = normalizeBdMobile(phone);
    if (!normalized) {
      res.status(400).json({ error: 'Enter a valid Bangladesh mobile number (01XXXXXXXXX).' });
      return;
    }
    const adminMobile = normalizeBdMobile(process.env.ADMIN_MOBILE || db.adminConfig.mobileLocal || '');
    if (adminMobile && normalized === adminMobile) {
      res.status(400).json({ error: 'This mobile number cannot be used for a member profile.' });
      return;
    }
    if (db.users.some((u) => u.uid !== user.uid && u.mobileLocal === normalized)) {
      res.status(409).json({ error: 'This mobile number is already registered to another account.' });
      return;
    }
    user.mobileLocal = normalized;
    user.mobileDisplay = formatBdMobileDisplay(normalized);
  }
  persistDb();
  res.json({ user: getPublicUser(user) });
});

app.post('/api/auth/change-password', requireUser, (req, res) => {
  const user = getAuthUser(req);
  const { currentPassword, newPassword } = req.body || {};
  if (typeof currentPassword !== 'string' || !verifyPassword(currentPassword, user.salt, user.passwordHash)) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }
  if (typeof newPassword !== 'string' || newPassword.length < 6) {
    res.status(400).json({ error: 'New password must be at least 6 characters.' });
    return;
  }
  user.salt = createSalt();
  user.passwordHash = hashPassword(newPassword, user.salt);
  persistDb();
  res.json({ ok: true });
});

// =============================================================================
// Dashboard, Tasks, Submissions, Watch Videos & Earn
// =============================================================================
app.get('/api/dashboard', requireUser, (req, res) => {
  const user = getAuthUser(req);
  const db = getDb();
  const activeTasks = getActiveFundedTasks();
  const availableCategories = getAvailableCategories(activeTasks);
  const featuredTasks = activeTasks.filter((t) => t.featured).slice(0, 6);
  const userTransactions = db.transactions.filter((t) => t.userId === user.uid).slice(0, 8);
  const notifications = db.notifications
    .filter((n) => n.userId === 'all' || n.userId === user.uid)
    .slice(0, 20)
    .map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      kind: n.kind,
      read: n.readBy.includes(user.uid),
      createdAt: n.createdAt,
    }));

  const notices = (db.notices || [])
    .filter((n) => n.published && (n.targetUserId === 'all' || n.targetUserId === user.uid))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      paymentDateText: n.paymentDateText,
      eligibilityText: n.eligibilityText,
      targetUserId: n.targetUserId,
      published: n.published,
      createdAt: n.createdAt,
      updatedAt: n.updatedAt,
    }));

  res.json({
    user: getPublicUser(user),
    settings: buildPublicSettings(),
    withdrawalWindow: getWithdrawalWindowStatus(
      db.settings.withdrawWindowStartDay,
      db.settings.withdrawWindowEndDay,
      db.settings.withdrawEnabled
    ),
    availableCategories,
    featuredTasks: (featuredTasks.length > 0 ? featuredTasks : activeTasks.slice(0, 6)),
    recentTransactions: userTransactions,
    notifications,
    unreadCount: notifications.filter((n) => !n.read).length,
    activePartnerCount: db.partners.filter((p) => p.enabledByAdmin && isPartnerEnvConfigured(p).configured).length,
    notices,
  });
});

app.get('/api/tasks', requireUser, (req, res) => {
  const user = getAuthUser(req);
  const db = getDb();
  const category = typeof req.query.category === 'string' ? req.query.category : '';
  const type = typeof req.query.type === 'string' ? req.query.type : '';
  const activeTasks = getActiveFundedTasks();
  const d = getDhakaNow();

  let filtered = activeTasks;
  if (type === 'video') {
    filtered = filtered.filter((t) => t.category === 'watch_videos');
  } else if (type === 'micro') {
    filtered = filtered.filter((t) => t.category !== 'watch_videos');
  }
  if (category && category !== 'all') {
    filtered = filtered.filter((t) => t.category === category);
  }

  const enriched = filtered.map((task) => {
    const userSub = db.submissions.find((s) => s.taskId === task.id && s.userId === user.uid);
    const todayViews = db.videoViews.filter(
      (v) => v.taskId === task.id && v.userId === user.uid && v.dateKey === d.dateKey && v.rewarded
    ).length;
    return {
      ...task,
      remainingQuantity: Math.max(0, task.quantity - task.completedCount),
      userSubmission: userSub
        ? {
            id: userSub.id,
            status: userSub.status,
            reviewNote: userSub.reviewNote || '',
            createdAt: userSub.createdAt,
            updatedAt: userSub.updatedAt,
          }
        : null,
      todayViewsByUser: todayViews,
    };
  });

  res.json({
    tasks: enriched,
    availableCategories: getAvailableCategories(activeTasks),
    mySubmissions: db.submissions
      .filter((s) => s.userId === user.uid)
      .map((s) => {
        const task = db.tasks.find((t) => t.id === s.taskId);
        return {
          id: s.id,
          taskId: s.taskId,
          taskTitle: task?.title || 'Task',
          taskTitleBn: task?.titleBn || task?.title || 'টাস্ক',
          status: s.status,
          reviewNote: s.reviewNote || '',
          rewardedPoints: s.rewardedPoints,
          attachmentName: s.attachmentName,
          createdAt: s.createdAt,
          updatedAt: s.updatedAt,
        };
      }),
  });
});

app.post('/api/tasks/:taskId/submit', requireUser, rateLimit('task_submit', 15, 60 * 1000), (req, res) => {
  const user = getAuthUser(req);
  const db = getDb();
  const task = db.tasks.find((t) => t.id === req.params.taskId);
  if (!task || task.status !== 'active') {
    res.status(404).json({ error: 'This task is no longer available.' });
    return;
  }
  if (task.category === 'watch_videos') {
    res.status(400).json({ error: 'Use the video player to complete video tasks.' });
    return;
  }
  if (task.completedCount >= task.quantity || task.fundedBudgetBdt - task.spentBudgetBdt <= 0) {
    res.status(400).json({ error: 'This task has reached its funded limit.' });
    return;
  }
  if (task.deadline && new Date(task.deadline).getTime() < Date.now()) {
    res.status(400).json({ error: 'The deadline for this task has passed.' });
    return;
  }

  const existing = db.submissions.find((s) => s.taskId === task.id && s.userId === user.uid);
  if (existing && existing.status !== 'revision_requested') {
    res.status(409).json({ error: 'You have already submitted work for this task.' });
    return;
  }

  const textContent = typeof req.body?.textContent === 'string' ? req.body.textContent.trim().slice(0, 8000) : '';
  const attachmentCheck = validateAttachment(
    req.body?.attachmentName,
    req.body?.attachmentMime,
    req.body?.attachmentDataUrl
  );
  if (!attachmentCheck.ok) {
    res.status(400).json({ error: attachmentCheck.error });
    return;
  }
  if (!textContent && !attachmentCheck.dataUrl) {
    res.status(400).json({ error: 'Provide your completed text or upload a file.' });
    return;
  }

  const nowIso = new Date().toISOString();
  if (existing && existing.status === 'revision_requested') {
    existing.textContent = textContent;
    if (attachmentCheck.dataUrl) {
      existing.attachmentName = attachmentCheck.name;
      existing.attachmentMime = attachmentCheck.mime;
      existing.attachmentDataUrl = attachmentCheck.dataUrl;
    }
    existing.status = 'pending_review';
    existing.reviewNote = '';
    existing.updatedAt = nowIso;
    persistDb();
    res.json({ submission: existing });
    return;
  }

  const submission = {
    id: generateId('SUB'),
    taskId: task.id,
    userId: user.uid,
    textContent,
    attachmentName: attachmentCheck.name,
    attachmentMime: attachmentCheck.mime,
    attachmentDataUrl: attachmentCheck.dataUrl,
    status: 'pending_review' as const,
    rewardedPoints: 0,
    rewardedBdtValue: 0,
    agentCommissionBdt: 0,
    platformShareBdt: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  db.submissions.unshift(submission);
  // Reserve estimated points inside pending balance (not convertible until approved!)
  user.pendingPoints += task.rewardPoints;
  appendTransaction(db, {
    userId: user.uid,
    type: 'task_reward',
    pointsDelta: task.rewardPoints,
    bdtDelta: 0,
    status: 'pending',
    referenceId: submission.id,
    idempotencyKey: `sub_pending_${submission.id}`,
    note: `Submitted: ${task.title}`,
  });
  persistDb();
  res.status(201).json({ submission, user: getPublicUser(user) });
});

app.post('/api/videos/:taskId/start', requireUser, rateLimit('video_start', 20, 60 * 1000), (req, res) => {
  const user = getAuthUser(req);
  const db = getDb();
  const task = db.tasks.find((t) => t.id === req.params.taskId && t.category === 'watch_videos' && t.status === 'active');
  if (!task) {
    res.status(404).json({ error: 'Video task not available.' });
    return;
  }
  const d = getDhakaNow();
  const dailyLimit = Math.max(1, task.dailyLimitPerUser || 1);
  const rewardedToday = db.videoViews.filter(
    (v) => v.taskId === task.id && v.userId === user.uid && v.dateKey === d.dateKey && v.rewarded
  ).length;
  if (rewardedToday >= dailyLimit) {
    res.status(429).json({ error: 'Daily viewing limit reached for this video.' });
    return;
  }
  if (task.completedCount >= task.quantity || task.fundedBudgetBdt - task.spentBudgetBdt <= 0) {
    res.status(400).json({ error: 'Video campaign budget exhausted.' });
    return;
  }

  const requiredSeconds = Math.max(5, Math.min(600, task.durationSeconds || 30));
  const session = {
    id: generateId('VID'),
    taskId: task.id,
    userId: user.uid,
    dateKey: d.dateKey,
    startedAt: new Date().toISOString(),
    requiredSeconds,
    rewarded: false,
    rewardPoints: task.rewardPoints,
  };
  db.videoViews.unshift(session);
  persistDb();
  res.json({ sessionId: session.id, requiredSeconds });
});

app.post('/api/videos/:taskId/complete', requireUser, rateLimit('video_complete', 20, 60 * 1000), (req, res) => {
  const user = getAuthUser(req);
  const db = getDb();
  const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId : '';
  const view = db.videoViews.find((v) => v.id === sessionId && v.userId === user.uid && v.taskId === req.params.taskId);
  if (!view) {
    res.status(404).json({ error: 'Video viewing session not found.' });
    return;
  }
  if (view.rewarded) {
    res.status(409).json({ error: 'Reward already issued for this viewing session.' });
    return;
  }
  const elapsedSec = (Date.now() - new Date(view.startedAt).getTime()) / 1000;
  if (elapsedSec < view.requiredSeconds - 2) {
    res.status(400).json({
      error: `Please finish watching the video (${Math.ceil(view.requiredSeconds - elapsedSec)}s remaining).`,
    });
    return;
  }

  const task = db.tasks.find((t) => t.id === view.taskId);
  if (!task || task.status !== 'active' || task.completedCount >= task.quantity) {
    res.status(400).json({ error: 'Video campaign is no longer active.' });
    return;
  }

  const remainingBudget = round2(task.fundedBudgetBdt - task.spentBudgetBdt);
  if (remainingBudget < task.verifiedRevenueBdt) {
    task.status = 'exhausted';
    persistDb();
    res.status(400).json({ error: 'Insufficient funded campaign budget.' });
    return;
  }

  const eligibleAgent = user.referredByUid
    ? db.users.find((u) => u.uid === user.referredByUid && !u.blocked && u.uid !== user.uid)
    : undefined;
  const split = calculateRevenueSplit(
    task.verifiedRevenueBdt,
    task.userSharePct,
    task.agentSharePct,
    task.platformSharePct,
    Boolean(eligibleAgent),
    db.settings.conversionPointsPer10Bdt
  );

  view.rewarded = true;
  view.completedAt = new Date().toISOString();
  view.rewardPoints = split.userPoints;

  user.availablePoints += split.userPoints;
  touchTodayEarnings(user, split.userBdt);
  creditAffiliateCommission(db, user, split.userBdt, 'video', view.id);
  task.completedCount += 1;
  task.spentBudgetBdt = round2(task.spentBudgetBdt + task.verifiedRevenueBdt);
  if (task.completedCount >= task.quantity || task.spentBudgetBdt >= task.fundedBudgetBdt) {
    task.status = 'exhausted';
  }
  db.verifiedRevenueBdtTotal = round2(db.verifiedRevenueBdtTotal + task.verifiedRevenueBdt);

  appendTransaction(db, {
    userId: user.uid,
    type: 'video_reward',
    pointsDelta: split.userPoints,
    bdtDelta: 0,
    status: 'completed',
    referenceId: view.id,
    idempotencyKey: `video_${view.id}`,
    note: `Video completed: ${task.title}`,
  });

  if (eligibleAgent && split.agentBdt > 0) {
    eligibleAgent.availableBdt = round2(eligibleAgent.availableBdt + split.agentBdt);
    eligibleAgent.totalEarnedBdt = round2(eligibleAgent.totalEarnedBdt + split.agentBdt);
    db.commissions.unshift({
      id: generateId('COM'),
      agentUserId: eligibleAgent.uid,
      sourceUserId: user.uid,
      sourceType: 'video',
      sourceId: view.id,
      grossRevenueBdt: task.verifiedRevenueBdt,
      commissionPct: task.agentSharePct,
      commissionBdt: split.agentBdt,
      status: 'verified',
      createdAt: new Date().toISOString(),
    });
    appendTransaction(db, {
      userId: eligibleAgent.uid,
      type: 'commission',
      pointsDelta: 0,
      bdtDelta: split.agentBdt,
      status: 'completed',
      referenceId: view.id,
      idempotencyKey: `com_video_${view.id}`,
      note: `Agent commission (${task.agentSharePct}%) from verified video`,
    });
  }

  persistDb();
  res.json({
    rewardedPoints: split.userPoints,
    user: getPublicUser(user),
  });
});

// =============================================================================
// Survey & Offerwall Partners (Official Integrations Only)
// =============================================================================
app.get('/api/partners', requireUser, (req, res) => {
  const db = getDb();
  const host = req.get('x-forwarded-host') || req.get('host') || '';
  const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
  const baseUrl = (process.env.APP_URL || (host ? `${proto}://${host}` : '')).replace(/\/+$/, '');
  const trStatus = getTheoremReachStatusSummary(baseUrl);
  const blStatus = getBitLabsStatusSummary(baseUrl);
  const partners = db.partners.map((p) => {
    const envStatus = isPartnerEnvConfigured(p);
    const isTr = p.id === 'theoremreach';
    const isBl = p.id === 'bitlabs';
    let status: 'active' | 'disabled_by_admin' | 'disabled_unconfigured' = 'disabled_unconfigured';
    if (isTr) {
      if (trStatus.configured) {
        status = 'active';
      }
    } else if (isBl) {
      if (blStatus.configured) {
        status = 'active';
      }
    } else if (envStatus.configured) {
      status = p.enabledByAdmin ? 'active' : 'disabled_by_admin';
    }
    return {
      id: p.id,
      name: p.name,
      type: p.type,
      status,
      configured: isTr ? trStatus.configured : isBl ? blStatus.configured : envStatus.configured,
      callbackSecretConfigured: isTr
        ? trStatus.callbackSecretConfigured
        : isBl
          ? blStatus.callbackSecretConfigured
          : envStatus.configured,
      cashConvertibleAllowed: p.cashConvertibleAllowed,
      supportedCountries: p.supportedCountries,
      requiredEnvVars: p.requiredEnvVars,
      missingVars: isTr ? trStatus.missingVars : isBl ? blStatus.missingVars : envStatus.missingVars,
      missingVarsCount: isTr
        ? trStatus.missingVars.length
        : isBl
          ? blStatus.missingVars.length
          : envStatus.missingVars.length,
      postbackUrlHint: `${baseUrl}/api/postbacks/${p.id}`,
      notes: p.notes,
      surveys: [], // Never invent fake surveys or earnings
    };
  });
  res.json({ partners });
});

app.get('/api/partners/bitlabs/status', requireUser, (req, res) => {
  const db = getDb();
  const partner = db.partners.find((p) => p.id === 'bitlabs');
  const host = String(req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  const proto = String(req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
  const baseUrl = (process.env.APP_URL || (host ? `${proto}://${host}` : '')).replace(/\/+$/, '');
  const summary = getBitLabsStatusSummary(baseUrl);
  res.json({
    ...summary,
    enabledByAdmin: Boolean(partner?.enabledByAdmin),
    cashConvertibleAllowed: Boolean(partner?.cashConvertibleAllowed),
    persistedStorage: true,
  });
});

const handleExpressBitLabsSurveys = async (req: Request, res: Response) => {
  const apiToken = getBitLabsApiToken();
  if (!apiToken) {
    res.status(503).json({
      configured: false,
      surveys: [],
      restrictionReason: null,
      launchUrl: null,
      error: 'BITLABS_API_TOKEN is not configured on the server yet.',
    });
    return;
  }
  const user = getAuthUser(req);
  const clientIp = String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim();
  const result = await fetchBitLabsSurveys(apiToken, user.uid, {
    platform: typeof req.query.platform === 'string' ? req.query.platform : 'WEB',
    os: typeof req.query.os === 'string' ? req.query.os : undefined,
    sdk: typeof req.query.sdk === 'string' ? req.query.sdk : 'CUSTOM',
    clientIp,
    entryRoutePath: '/api/partners/bitlabs/enter',
  });
  res.status(result.status).json(result.data);
};

app.get('/api/bitlabs/surveys', requireUser, rateLimit('bl_surveys', 40, 5 * 60 * 1000), handleExpressBitLabsSurveys);
app.get('/api/partners/bitlabs/surveys', requireUser, rateLimit('bl_surveys', 40, 5 * 60 * 1000), handleExpressBitLabsSurveys);

app.get('/api/partners/bitlabs/enter', rateLimit('bl_enter', 40, 5 * 60 * 1000), (req, res) => {
  const apiToken = getBitLabsApiToken();
  if (!apiToken) {
    res.status(503).send('BitLabs API token is not configured on the server.');
    return;
  }
  const uidQuery = typeof req.query.uid === 'string' ? req.query.uid.trim() : '';
  const expQuery = typeof req.query.exp === 'string' ? req.query.exp.trim() : '';
  const sigQuery = typeof req.query.sig === 'string' ? req.query.sig.trim() : '';

  let targetUid = '';
  if (uidQuery && expQuery && sigQuery && verifyBitLabsLaunchToken(uidQuery, expQuery, sigQuery)) {
    targetUid = uidQuery;
  } else {
    const cookieSession = extractSession(req);
    if (cookieSession && cookieSession.userId) {
      targetUid = cookieSession.userId;
    }
  }
  if (!targetUid) {
    res.status(401).send('Invalid or expired BitLabs launch link. Please reopen from EarnKoro Tasks.');
    return;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.redirect(302, buildBitLabsWebWallUrl(apiToken, targetUid));
});

app.get('/api/partners/theoremreach/status', requireUser, (req, res) => {
  const db = getDb();
  const partner = db.partners.find((p) => p.id === 'theoremreach');
  const host = req.get('x-forwarded-host') || req.get('host') || '';
  const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
  const baseUrl = (process.env.APP_URL || (host ? `${proto}://${host}` : '')).replace(/\/+$/, '');
  const summary = getTheoremReachStatusSummary(baseUrl);
  res.json({
    ...summary,
    enabledByAdmin: Boolean(partner?.enabledByAdmin),
    cashConvertibleAllowed: Boolean(partner?.cashConvertibleAllowed),
    persistedStorage: true,
  });
});

app.post('/api/partners/theoremreach/launch', requireUser, rateLimit('tr_launch', 30, 5 * 60 * 1000), async (req, res) => {
  const apiKey = getTheoremReachApiKey();
  if (!apiKey) {
    res.status(503).json({
      error: 'THEOREMREACH_API_KEY is not configured on the server yet.',
      configured: false,
    });
    return;
  }
  const user = getAuthUser(req);
  const resolved = await resolveTheoremReachLaunchUrl(apiKey, user.uid, '/api/partners/theoremreach/enter');
  const callbackSecretConfigured = getTheoremReachSecretKey().length > 0;
  res.json({
    launchUrl: resolved.launchUrl,
    mode: resolved.mode,
    apiKeyHiddenFromJson: resolved.apiKeyHiddenFromJson,
    callbackSecretConfigured,
    userId: user.uid,
  });
});

app.get('/api/partners/theoremreach/enter', rateLimit('tr_enter', 40, 5 * 60 * 1000), (req, res) => {
  const apiKey = getTheoremReachApiKey();
  if (!apiKey) {
    res.status(503).send('TheoremReach API key is not configured on the server.');
    return;
  }
  const uidQuery = typeof req.query.uid === 'string' ? req.query.uid.trim() : '';
  const expQuery = typeof req.query.exp === 'string' ? req.query.exp.trim() : '';
  const sigQuery = typeof req.query.sig === 'string' ? req.query.sig.trim() : '';

  let targetUid = '';
  if (uidQuery && expQuery && sigQuery && verifyTheoremReachLaunchToken(uidQuery, expQuery, sigQuery)) {
    targetUid = uidQuery;
  } else {
    const cookieSession = extractSession(req);
    if (cookieSession && cookieSession.userId) {
      targetUid = cookieSession.userId;
    }
  }

  if (!targetUid) {
    res.status(401).send('Invalid or expired survey launch link. Please reopen from EarnKoro Tasks.');
    return;
  }

  const directUrl = buildTheoremReachDirectUrl(apiKey, targetUid);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.redirect(302, directUrl);
});

// Dedicated Official TheoremReach S2S Reward Callback / Postback Receiver
app.all('/api/postbacks/theoremreach', rateLimit('theoremreach_postback', 120, 60 * 1000), (req, res) => {
  const secretKey = getTheoremReachSecretKey();
  if (!secretKey) {
    res.status(503).json({
      error: 'THEOREMREACH_SECRET_KEY is not configured on the server. Unverified callbacks cannot credit points.',
      requiredEnvVars: ['THEOREMREACH_API_KEY', 'THEOREMREACH_SECRET_KEY'],
    });
    return;
  }

  const params = (req.method === 'POST' ? req.body || {} : req.query || {}) as Record<string, unknown>;
  const pickParam = (...keys: string[]): string => {
    for (const k of keys) {
      const qv = req.query?.[k];
      if (typeof qv === 'string' && qv.trim()) return qv.trim();
      const pv = params[k];
      if (typeof pv === 'string' || typeof pv === 'number') {
        const s = String(pv).trim();
        if (s) return s;
      }
    }
    return '';
  };

  const receivedEnc = pickParam('enc');
  const receivedHashParam = pickParam('hash');
  const receivedSig = String(params.signature || req.headers['x-partner-signature'] || '').trim();

  const externalTxId = pickParam('tx_id', 'trans_id', 'transaction_id');
  const userId = pickParam('user_id', 'uid', 'sub_id');

  const rawStatus = pickParam('status').toLowerCase();
  const rawReversal = pickParam('reversal').toLowerCase();
  const isReversal =
    rawStatus === 'reversed' ||
    rawStatus === 'chargeback' ||
    rawReversal === 'true' ||
    rawReversal === '1';
  const outcome: 'completed' | 'pending' | 'rejected' | 'disqualified' | 'reversed' = isReversal
    ? 'reversed'
    : rawStatus === 'pending'
      ? 'pending'
      : rawStatus === 'disqualified'
        ? 'disqualified'
        : rawStatus === 'rejected'
          ? 'rejected'
          : 'completed';

  if (!externalTxId || !userId || (!receivedEnc && !receivedHashParam && !receivedSig)) {
    res.status(400).json({ error: 'Missing required TheoremReach callback parameters (user_id, tx_id, enc/hash).' });
    return;
  }

  const host = String(req.get('x-forwarded-host') || req.get('host') || 'localhost').split(',')[0].trim();
  const proto = String(req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
  const fullUrl = `${proto}://${host}${req.originalUrl}`;
  const rawBody = req.method === 'POST' && req.body && Object.keys(req.body).length > 0
    ? JSON.stringify(req.body)
    : '';
  const revenueBdtRaw = Number(pickParam('revenue_bdt', 'payout_bdt') || 0);
  const grossRevenueBdt = round2(Number.isFinite(revenueBdtRaw) && revenueBdtRaw > 0 ? revenueBdtRaw : 0);

  const verification = verifyTheoremReachCallbackSignature({
    fullUrl,
    secretKey,
    receivedEnc: receivedEnc || receivedHashParam,
    receivedHashParamName: receivedEnc ? 'enc' : 'hash',
    receivedHmacSignature: receivedSig,
    rawBody,
    hmacFallbackPayload: `${externalTxId}:${userId}:${grossRevenueBdt}:${outcome}`,
  });

  if (!verification.valid) {
    res.status(401).json({ error: 'Invalid TheoremReach callback signature.' });
    return;
  }

  const db = getDb();
  const idempotencyKey = `pb_theoremreach_${externalTxId}_${outcome}`;
  // Strict idempotency: never credit or process the same tx_id + outcome twice
  if (
    db.partnerPostbacks.some(
      (p) => p.partnerId === 'theoremreach' && p.externalTxId === externalTxId && p.outcome === outcome
    ) ||
    db.transactions.some((t) => t.idempotencyKey === idempotencyKey)
  ) {
    res.status(200).json({ ok: true, deduplicated: true });
    return;
  }

  const user = db.users.find((u) => u.uid === userId);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  // Calculate user points: support explicit revenue_bdt split OR TheoremReach `reward` / `currency` amount
  const rewardNumeric = Number(pickParam('reward', 'amount', 'currency') || 0);
  const currencyCode = pickParam('currency_code', 'reward_type').toUpperCase();
  const pointsPerUsd = getTheoremReachPointsPerUsd();
  const pointsPerBdt = Math.max(1, (db.settings.conversionPointsPer10Bdt || 100) / 10);

  let creditedPoints = 0;
  let effectiveRevenueBdt = grossRevenueBdt;
  let agentCommissionBdt = 0;
  let platformShareBdt = 0;

  if (grossRevenueBdt > 0) {
    const eligibleAgent = user.referredByUid
      ? db.users.find((u) => u.uid === user.referredByUid && !u.blocked && u.uid !== user.uid)
      : undefined;
    const split = calculateRevenueSplit(
      grossRevenueBdt,
      db.settings.userSharePct,
      db.settings.agentSharePct,
      db.settings.platformSharePct,
      Boolean(eligibleAgent),
      db.settings.conversionPointsPer10Bdt
    );
    creditedPoints = split.userPoints;
    agentCommissionBdt = split.agentBdt;
    platformShareBdt = split.platformBdt;
    if (outcome === 'completed' && eligibleAgent && split.agentBdt > 0) {
      eligibleAgent.availableBdt = round2(eligibleAgent.availableBdt + split.agentBdt);
      eligibleAgent.totalEarnedBdt = round2(eligibleAgent.totalEarnedBdt + split.agentBdt);
      db.commissions.unshift({
        id: generateId('COM'),
        agentUserId: eligibleAgent.uid,
        sourceUserId: user.uid,
        sourceType: 'partner',
        sourceId: externalTxId,
        grossRevenueBdt,
        commissionPct: db.settings.agentSharePct,
        commissionBdt: split.agentBdt,
        status: 'verified',
        createdAt: new Date().toISOString(),
      });
    }
  } else if (Number.isFinite(rewardNumeric) && rewardNumeric > 0) {
    creditedPoints =
      currencyCode === 'USD'
        ? Math.max(0, Math.round(rewardNumeric * pointsPerUsd))
        : Math.max(0, Math.round(rewardNumeric));
    effectiveRevenueBdt = round2(creditedPoints / pointsPerBdt);
  }

  if (outcome === 'completed' && creditedPoints > 0) {
    user.availablePoints += creditedPoints;
    const userBdtEquivalent = round2(creditedPoints / pointsPerBdt);
    touchTodayEarnings(user, userBdtEquivalent);
    user.lastTaskAt = new Date().toISOString();
    creditAffiliateCommission(db, user, userBdtEquivalent, 'partner', externalTxId);
    db.verifiedRevenueBdtTotal = round2(db.verifiedRevenueBdtTotal + effectiveRevenueBdt);
    appendTransaction(db, {
      userId: user.uid,
      type: 'partner_credit',
      pointsDelta: creditedPoints,
      bdtDelta: 0,
      status: 'completed',
      referenceId: externalTxId,
      idempotencyKey: `pb_theoremreach_${externalTxId}_completed`,
      note: 'TheoremReach verified survey completion',
    });
    appendNotification(
      db,
      user.uid,
      'TheoremReach Survey Reward',
      `+${creditedPoints} points added for your verified survey completion.`,
      'success'
    );
  } else if (outcome === 'pending' && creditedPoints > 0) {
    user.pendingPoints += creditedPoints;
    appendTransaction(db, {
      userId: user.uid,
      type: 'partner_pending',
      pointsDelta: creditedPoints,
      bdtDelta: 0,
      status: 'pending',
      referenceId: externalTxId,
      idempotencyKey: `pb_theoremreach_${externalTxId}_pending`,
      note: 'TheoremReach survey pending verification',
    });
  } else if (outcome === 'reversed' && creditedPoints > 0) {
    const deduct = Math.min(user.availablePoints, creditedPoints);
    user.availablePoints = Math.max(0, user.availablePoints - deduct);
    appendTransaction(db, {
      userId: user.uid,
      type: 'partner_reversal',
      pointsDelta: -deduct,
      bdtDelta: 0,
      status: 'reversed',
      referenceId: externalTxId,
      idempotencyKey: `pb_theoremreach_${externalTxId}_reversed`,
      note: 'TheoremReach survey reversal / chargeback',
    });
  }

  db.partnerPostbacks.unshift({
    id: generateId('PB'),
    partnerId: 'theoremreach',
    externalTxId,
    userId: user.uid,
    outcome,
    grossRevenueBdt: effectiveRevenueBdt,
    userPoints: creditedPoints,
    agentCommissionBdt,
    platformShareBdt,
    rawSummary: `method=${verification.method}, status=${outcome}, points=${creditedPoints}`,
    createdAt: new Date().toISOString(),
  });
  persistDb();
  res.status(200).json({ ok: true, creditedPoints, outcome });
});

// Dedicated Official BitLabs S2S Callback / Postback Receiver (HMAC-SHA1 over exact URL before &hash=)
app.all('/api/postbacks/bitlabs', rateLimit('bitlabs_postback', 120, 60 * 1000), (req, res) => {
  const secrets = getBitLabsVerificationSecrets();
  if (secrets.length === 0) {
    res.status(503).json({
      error: 'BITLABS_S2S_KEY / BITLABS_SECRET_KEY is not configured on the server.',
      requiredEnvVars: ['BITLABS_API_TOKEN', 'BITLABS_SECRET_KEY', 'BITLABS_S2S_KEY'],
    });
    return;
  }

  const host = String(req.get('x-forwarded-host') || req.get('host') || 'localhost').split(',')[0].trim();
  const proto = String(req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
  const fullUrl = `${proto}://${host}${req.originalUrl}`;

  const verification = verifyBitLabsCallbackHash(fullUrl, secrets);
  if (!verification.receivedHash) {
    res.status(400).json({ error: 'Missing hash parameter in BitLabs callback.' });
    return;
  }
  if (!verification.valid) {
    res.status(401).json({ error: 'Invalid BitLabs callback hash.' });
    return;
  }

  const externalTxId = String(req.query?.tx || req.query?.tx_id || req.query?.trans_id || '').trim();
  const userId = String(req.query?.uid || req.query?.user_id || '').trim();
  const rawType = String(req.query?.type || 'COMPLETE').trim().toUpperCase();
  const rawVal = Number(req.query?.val ?? req.query?.value ?? 0);

  if (!externalTxId || !userId) {
    res.status(400).json({ error: 'Missing required BitLabs callback parameters (uid, tx).' });
    return;
  }

  const outcome: 'completed' | 'pending' | 'rejected' | 'disqualified' | 'reversed' =
    rawType === 'RECONCILIATION' && rawVal < 0
      ? 'reversed'
      : rawType === 'SCREENOUT'
        ? 'disqualified'
        : rawType === 'PENDING'
          ? 'pending'
          : 'completed';

  const db = getDb();
  const idempotencyKey = `pb_bitlabs_${externalTxId}_${outcome}`;
  if (
    db.partnerPostbacks.some(
      (p) => p.partnerId === 'bitlabs' && p.externalTxId === externalTxId && p.outcome === outcome
    ) ||
    db.transactions.some((t) => t.idempotencyKey === idempotencyKey)
  ) {
    res.status(200).json({ ok: true, deduplicated: true });
    return;
  }

  const user = db.users.find((u) => u.uid === userId);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const points = Number.isFinite(rawVal) ? Math.abs(Math.round(rawVal)) : 0;
  const pointsPerBdt = Math.max(1, (db.settings.conversionPointsPer10Bdt || 100) / 10);
  const bdtEquivalent = round2(points / pointsPerBdt);

  if (outcome === 'completed' && points > 0) {
    user.availablePoints += points;
    touchTodayEarnings(user, bdtEquivalent);
    user.lastTaskAt = new Date().toISOString();
    creditAffiliateCommission(db, user, bdtEquivalent, 'partner', externalTxId);
    db.verifiedRevenueBdtTotal = round2(db.verifiedRevenueBdtTotal + bdtEquivalent);
    appendTransaction(db, {
      userId: user.uid,
      type: 'partner_credit',
      pointsDelta: points,
      bdtDelta: 0,
      status: 'completed',
      referenceId: externalTxId,
      idempotencyKey,
      note: 'BitLabs verified survey completion',
    });
    appendNotification(
      db,
      user.uid,
      'BitLabs Survey Reward',
      `+${points} points added for your verified BitLabs survey.`,
      'success'
    );
  } else if (outcome === 'reversed' && points > 0) {
    const deduct = Math.min(user.availablePoints, points);
    user.availablePoints = Math.max(0, user.availablePoints - deduct);
    appendTransaction(db, {
      userId: user.uid,
      type: 'partner_reversal',
      pointsDelta: -deduct,
      bdtDelta: 0,
      status: 'reversed',
      referenceId: externalTxId,
      idempotencyKey,
      note: 'BitLabs survey reconciliation reversal',
    });
  }

  db.partnerPostbacks.unshift({
    id: generateId('PB'),
    partnerId: 'bitlabs',
    externalTxId,
    userId: user.uid,
    outcome,
    grossRevenueBdt: bdtEquivalent,
    userPoints: points,
    agentCommissionBdt: 0,
    platformShareBdt: 0,
    rawSummary: `type=${rawType}, points=${points}`,
    createdAt: new Date().toISOString(),
  });
  persistDb();
  res.status(200).json({ ok: true, creditedPoints: outcome === 'completed' ? points : 0, outcome });
});

// Server-to-Server Partner Postback Receiver
app.all('/api/postbacks/:partnerId', rateLimit('partner_postback', 60, 60 * 1000), (req, res) => {
  const db = getDb();
  const partner = db.partners.find((p) => p.id === req.params.partnerId);
  if (!partner) {
    res.status(404).json({ error: 'Unknown partner.' });
    return;
  }
  const envStatus = isPartnerEnvConfigured(partner);
  if (!envStatus.configured || !partner.enabledByAdmin) {
    res.status(503).json({
      error: 'Partner integration is not active yet. Configure partner credentials in server secrets and enable in Admin Panel.',
      requiredEnvVars: partner.requiredEnvVars,
    });
    return;
  }

  // Verify shared secret signature from the partner's second required env var
  const secretEnvName = partner.requiredEnvVars[1] || partner.requiredEnvVars[0];
  const partnerSecret = process.env[secretEnvName] || '';
  const params = req.method === 'POST' ? req.body || {} : req.query || {};
  const providedSig = String(params.signature || params.hash || req.headers['x-partner-signature'] || '');
  const externalTxId = String(params.tx_id || params.trans_id || params.transaction_id || '').trim();
  const userId = String(params.uid || params.user_id || params.sub_id || '').trim();
  const outcome = String(params.status || 'completed').toLowerCase() as
    | 'completed'
    | 'pending'
    | 'rejected'
    | 'disqualified'
    | 'reversed';
  const grossRevenueBdt = round2(Number(params.revenue_bdt || params.payout_bdt || 0));

  if (!externalTxId || !userId || !providedSig) {
    res.status(400).json({ error: 'Missing required postback parameters.' });
    return;
  }

  const expectedSig = crypto
    .createHmac('sha256', partnerSecret)
    .update(`${externalTxId}:${userId}:${grossRevenueBdt}:${outcome}`)
    .digest('hex');
  if (!safeEqualString(providedSig, expectedSig)) {
    res.status(401).json({ error: 'Invalid postback signature.' });
    return;
  }

  // Transaction deduplication
  if (db.partnerPostbacks.some((p) => p.partnerId === partner.id && p.externalTxId === externalTxId && p.outcome === outcome)) {
    res.status(200).json({ ok: true, deduplicated: true });
    return;
  }

  const user = db.users.find((u) => u.uid === userId);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const eligibleAgent = user.referredByUid
    ? db.users.find((u) => u.uid === user.referredByUid && !u.blocked && u.uid !== user.uid)
    : undefined;
  const split = calculateRevenueSplit(
    grossRevenueBdt,
    db.settings.userSharePct,
    db.settings.agentSharePct,
    db.settings.platformSharePct,
    Boolean(eligibleAgent),
    db.settings.conversionPointsPer10Bdt
  );

  if (outcome === 'completed' && partner.cashConvertibleAllowed && grossRevenueBdt > 0) {
    user.availablePoints += split.userPoints;
    touchTodayEarnings(user, split.userBdt);
    creditAffiliateCommission(db, user, split.userBdt, 'partner', externalTxId);
    db.verifiedRevenueBdtTotal = round2(db.verifiedRevenueBdtTotal + grossRevenueBdt);
    appendTransaction(db, {
      userId: user.uid,
      type: 'partner_credit',
      pointsDelta: split.userPoints,
      bdtDelta: 0,
      status: 'completed',
      referenceId: externalTxId,
      idempotencyKey: `pb_${partner.id}_${externalTxId}_completed`,
      note: `${partner.name} verified completion`,
    });
    if (eligibleAgent && split.agentBdt > 0) {
      eligibleAgent.availableBdt = round2(eligibleAgent.availableBdt + split.agentBdt);
      eligibleAgent.totalEarnedBdt = round2(eligibleAgent.totalEarnedBdt + split.agentBdt);
      db.commissions.unshift({
        id: generateId('COM'),
        agentUserId: eligibleAgent.uid,
        sourceUserId: user.uid,
        sourceType: 'partner',
        sourceId: externalTxId,
        grossRevenueBdt,
        commissionPct: db.settings.agentSharePct,
        commissionBdt: split.agentBdt,
        status: 'verified',
        createdAt: new Date().toISOString(),
      });
    }
  } else if (outcome === 'pending' && split.userPoints > 0) {
    user.pendingPoints += split.userPoints;
    appendTransaction(db, {
      userId: user.uid,
      type: 'partner_pending',
      pointsDelta: split.userPoints,
      bdtDelta: 0,
      status: 'pending',
      referenceId: externalTxId,
      idempotencyKey: `pb_${partner.id}_${externalTxId}_pending`,
      note: `${partner.name} pending verification`,
    });
  } else if (outcome === 'reversed') {
    const deduct = Math.min(user.availablePoints, split.userPoints);
    user.availablePoints = Math.max(0, user.availablePoints - deduct);
    appendTransaction(db, {
      userId: user.uid,
      type: 'partner_reversal',
      pointsDelta: -deduct,
      bdtDelta: 0,
      status: 'reversed',
      referenceId: externalTxId,
      idempotencyKey: `pb_${partner.id}_${externalTxId}_reversed`,
      note: `${partner.name} chargeback reversal`,
    });
  }

  db.partnerPostbacks.unshift({
    id: generateId('PB'),
    partnerId: partner.id,
    externalTxId,
    userId: user.uid,
    outcome,
    grossRevenueBdt,
    userPoints: split.userPoints,
    agentCommissionBdt: split.agentBdt,
    platformShareBdt: split.platformBdt,
    rawSummary: `status=${outcome}, revenue=${grossRevenueBdt}`,
    createdAt: new Date().toISOString(),
  });
  persistDb();
  res.json({ ok: true });
});

// =============================================================================
// Wallet, Separate Point Conversion & Monthly Withdrawal System
// =============================================================================
app.get('/api/wallet', requireUser, (req, res) => {
  const user = getAuthUser(req);
  const db = getDb();
  const typeFilter = typeof req.query.type === 'string' ? req.query.type : 'all';
  let txs = db.transactions.filter((t) => t.userId === user.uid);
  if (typeFilter !== 'all') {
    txs = txs.filter((t) => t.type === typeFilter);
  }
  res.json({
    user: getPublicUser(user),
    settings: buildPublicSettings(),
    transactions: txs,
    conversions: db.conversions.filter((c) => c.userId === user.uid),
  });
});

app.post('/api/convert', requireUser, rateLimit('convert', 15, 60 * 1000), (req, res) => {
  const user = getAuthUser(req);
  const db = getDb();
  const pointsRequested = Math.floor(Number(req.body?.points));
  const idempotencyKey = typeof req.body?.idempotencyKey === 'string' && req.body.idempotencyKey.trim()
    ? req.body.idempotencyKey.trim().slice(0, 80)
    : '';

  if (!idempotencyKey) {
    res.status(400).json({ error: 'Missing conversion confirmation token.' });
    return;
  }
  // Prevent double conversion
  const existing = db.conversions.find((c) => c.userId === user.uid && c.idempotencyKey === idempotencyKey);
  if (existing) {
    res.status(200).json({ conversion: existing, user: getPublicUser(user), deduplicated: true });
    return;
  }

  const rate = Math.max(1, db.settings.conversionPointsPer10Bdt); // 100 pts = 10 BDT
  if (!Number.isFinite(pointsRequested) || pointsRequested < 10) {
    res.status(400).json({ error: 'Enter at least 10 points to convert.' });
    return;
  }
  if (pointsRequested > user.availablePoints) {
    res.status(400).json({ error: 'Insufficient available points. Pending points cannot be converted.' });
    return;
  }

  const bdtCredited = round2((pointsRequested / rate) * 10);
  if (bdtCredited <= 0) {
    res.status(400).json({ error: 'Conversion amount is too small.' });
    return;
  }

  // Atomic deduction & credit
  user.availablePoints = Math.max(0, user.availablePoints - pointsRequested);
  user.availableBdt = round2(user.availableBdt + bdtCredited);
  user.totalEarnedBdt = round2(user.totalEarnedBdt + bdtCredited);

  const conversion = {
    id: generateId('CNV'),
    userId: user.uid,
    pointsDeducted: pointsRequested,
    bdtCredited,
    ratePointsPer10Bdt: rate,
    idempotencyKey,
    status: 'completed' as const,
    createdAt: new Date().toISOString(),
  };
  db.conversions.unshift(conversion);
  appendTransaction(db, {
    userId: user.uid,
    type: 'conversion',
    pointsDelta: -pointsRequested,
    bdtDelta: bdtCredited,
    status: 'completed',
    referenceId: conversion.id,
    idempotencyKey: `cnv_${idempotencyKey}`,
    note: `Converted ${pointsRequested} pts to ৳${bdtCredited}`,
  });
  appendNotification(
    db,
    user.uid,
    'Points converted',
    `${pointsRequested} points converted to ৳${bdtCredited} in your BDT wallet.`,
    'success'
  );
  persistDb();
  res.status(201).json({ conversion, user: getPublicUser(user) });
});

app.get('/api/withdrawals', requireUser, (req, res) => {
  const user = getAuthUser(req);
  const db = getDb();
  const windowInfo = getWithdrawalWindowStatus(
    db.settings.withdrawWindowStartDay,
    db.settings.withdrawWindowEndDay,
    db.settings.withdrawEnabled
  );
  const userWithdrawals = db.withdrawals.filter((w) => w.userId === user.uid);
  const hasThisMonthRequest = userWithdrawals.some(
    (w) => w.monthKey === windowInfo.monthKey && w.status !== 'rejected'
  );
  res.json({
    user: getPublicUser(user),
    settings: buildPublicSettings(),
    withdrawalWindow: windowInfo,
    hasThisMonthRequest,
    withdrawals: userWithdrawals,
  });
});

app.post('/api/withdrawals', requireUser, rateLimit('withdraw_req', 8, 5 * 60 * 1000), (req, res) => {
  const user = getAuthUser(req);
  const db = getDb();
  const windowInfo = getWithdrawalWindowStatus(
    db.settings.withdrawWindowStartDay,
    db.settings.withdrawWindowEndDay,
    db.settings.withdrawEnabled
  );

  // Server-enforced monthly window restriction (Asia/Dhaka)
  if (!windowInfo.isOpen) {
    res.status(403).json({
      error: `Withdrawal window is closed. Next window opens on ${windowInfo.nextOpenLabelEn}.`,
      withdrawalWindow: windowInfo,
    });
    return;
  }

  // Once per calendar month per user
  const existingThisMonth = db.withdrawals.some(
    (w) => w.userId === user.uid && w.monthKey === windowInfo.monthKey && w.status !== 'rejected'
  );
  if (existingThisMonth) {
    res.status(409).json({
      error: 'Only one withdrawal request per calendar month is allowed.',
    });
    return;
  }

  const method: 'bKash' | 'Nagad' | null =
    req.body?.method === 'Nagad' ? 'Nagad' : req.body?.method === 'bKash' ? 'bKash' : null;
  const accountNumber = normalizeBdMobile(req.body?.accountNumber);
  const amountBdt = round2(Number(req.body?.amountBdt));

  if (!method) {
    res.status(400).json({ error: 'Select bKash or Nagad.' });
    return;
  }
  if (!accountNumber) {
    res.status(400).json({ error: 'Enter a valid recipient mobile number (01XXXXXXXXX).' });
    return;
  }
  const adminMobile = normalizeBdMobile(process.env.ADMIN_MOBILE || db.adminConfig.mobileLocal || '');
  if (adminMobile && accountNumber === adminMobile) {
    res.status(400).json({ error: 'Enter your own recipient mobile number.' });
    return;
  }
  if (!Number.isFinite(amountBdt) || amountBdt < db.settings.minWithdrawBdt) {
    res.status(400).json({ error: `Minimum withdrawal is ৳${db.settings.minWithdrawBdt}.` });
    return;
  }
  if (amountBdt > user.availableBdt) {
    res.status(400).json({ error: 'Insufficient available BDT balance.' });
    return;
  }

  const feeBdt = round2(db.settings.withdrawFeeBdt + (amountBdt * db.settings.withdrawFeePct) / 100);
  const netBdt = round2(Math.max(0, amountBdt - feeBdt));
  if (netBdt <= 0) {
    res.status(400).json({ error: 'Withdrawal amount must exceed applicable fees.' });
    return;
  }

  // Reserve requested balance atomically
  user.availableBdt = round2(user.availableBdt - amountBdt);
  user.reservedBdt = round2(user.reservedBdt + amountBdt);

  const nowIso = new Date().toISOString();
  const withdrawal = {
    id: generateId('WDR'),
    userId: user.uid,
    monthKey: windowInfo.monthKey,
    method,
    accountNumber,
    amountBdt,
    feeBdt,
    netBdt,
    status: 'pending' as WithdrawalStatus,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  db.withdrawals.unshift(withdrawal);
  appendTransaction(db, {
    userId: user.uid,
    type: 'withdrawal_request',
    pointsDelta: 0,
    bdtDelta: -amountBdt,
    status: 'pending',
    referenceId: withdrawal.id,
    idempotencyKey: `wdr_${withdrawal.id}`,
    note: `${method} withdrawal reserved (${accountNumber})`,
  });
  appendNotification(
    db,
    user.uid,
    'Withdrawal requested',
    `Your ${method} request for ৳${amountBdt} is pending review.`,
    'info'
  );
  persistDb();
  res.status(201).json({ withdrawal, user: getPublicUser(user) });
});

// =============================================================================
// Agent & Referral Dashboard
// =============================================================================
app.get('/api/agent', requireUser, (req, res) => {
  const user = getAuthUser(req);
  const db = getDb();
  const referrals = db.users
    .filter((u) => u.referredByUid === user.uid)
    .map((u) => ({
      uid: u.uid,
      name: u.name,
      joinedAt: u.createdAt,
      blocked: u.blocked,
    }));
  const commissions = db.commissions.filter((c) => c.agentUserId === user.uid);
  const totalCommissionBdt = round2(
    commissions.filter((c) => c.status === 'verified').reduce((sum, c) => sum + c.commissionBdt, 0)
  );
  const baseUrl = process.env.APP_URL || '';
  res.json({
    referralCode: user.referralCode,
    referralLink: baseUrl ? `${baseUrl}/?ref=${user.referralCode}` : `?ref=${user.referralCode}`,
    role: user.role,
    agentSharePct: db.settings.agentSharePct,
    referralCount: referrals.length,
    totalCommissionBdt,
    referrals,
    commissions,
  });
});

app.post('/api/notifications/read', requireUser, (req, res) => {
  const user = getAuthUser(req);
  const db = getDb();
  for (const n of db.notifications) {
    if ((n.userId === 'all' || n.userId === user.uid) && !n.readBy.includes(user.uid)) {
      n.readBy.push(user.uid);
    }
  }
  persistDb();
  res.json({ ok: true });
});

// Preserve Adda Room coin ledger tracking cleanly
app.post('/api/adda/coins/record', requireUser, (req, res) => {
  const user = getAuthUser(req);
  const db = getDb();
  const delta = Math.floor(Number(req.body?.delta));
  if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 50000) {
    res.status(400).json({ error: 'Invalid coin delta.' });
    return;
  }
  // Only allow spending coins on gifts (negative delta) directly from client
  if (delta > 0) {
    res.status(403).json({ error: 'Coins are credited only after verified payment confirmation.' });
    return;
  }
  if (user.coinsBalance + delta < 0) {
    res.status(400).json({ error: 'Insufficient coins balance.' });
    return;
  }
  user.coinsBalance += delta;
  appendTransaction(db, {
    userId: user.uid,
    type: 'gift',
    pointsDelta: 0,
    bdtDelta: 0,
    status: 'completed',
    note: `Adda Room gift (${Math.abs(delta)} coins)`,
  });
  persistDb();
  res.json({ user: getPublicUser(user) });
});

// =============================================================================
// Admin Auth (Single Locked Admin Account — No Setup, No Signup, No Reset)
// =============================================================================
app.get('/api/admin/status', (req, res) => {
  const session = extractSession(req);
  res.json({
    hasEnvAdmin: false,
    isClaimed: true,
    needsSetup: false,
    authenticated: session?.role === 'admin',
  });
});

app.post('/api/admin/setup', (_req, res) => {
  res.status(403).json({ error: 'Admin setup is disabled. Only one admin account is allowed.' });
});

app.post('/api/admin/login', rateLimit('admin_login', 20, 5 * 60 * 1000), (req, res) => {
  const db = getDb();
  const mobileInput = normalizeBdMobile(req.body?.mobile);
  const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

  const adminMobile = db.adminConfig.mobileLocal;
  const adminSalt = db.adminConfig.salt;
  const adminHash = db.adminConfig.passwordHash;

  if (
    !mobileInput ||
    !password ||
    !adminMobile ||
    !adminSalt ||
    !adminHash ||
    mobileInput !== adminMobile ||
    !verifyPassword(password, adminSalt, adminHash)
  ) {
    res.status(401).json({ error: 'Wrong Password' });
    return;
  }

  const token = createServerSession(res, `admin_${adminMobile}`, 'admin');
  appendAuditLog(db, `admin_${adminMobile}`, 'ADMIN_LOGIN', 'console', 'Signed in to admin panel.');
  persistDb();
  res.json({ ok: true, token });
});

app.post('/api/admin/logout', (req, res) => {
  const session = extractSession(req);
  if (session?.role === 'admin') {
    const db = getDb();
    db.sessions = db.sessions.filter((s) => s.tokenHash !== session.tokenHash);
    persistDb();
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

// =============================================================================
// Admin Management API
// =============================================================================
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const db = getDb();
  const activeCutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const activeUsers = db.users.filter((u) => new Date(u.lastActiveAt).getTime() >= activeCutoff).length;
  const totalUserRewardsBdt = round2(db.users.reduce((s, u) => s + u.totalEarnedBdt, 0));
  const totalAgentCommissionsBdt = round2(
    db.commissions.filter((c) => c.status === 'verified').reduce((s, c) => s + c.commissionBdt, 0)
  );
  const pendingSubmissions = db.submissions.filter((s) => s.status === 'pending_review').length;
  const pendingWithdrawals = db.withdrawals.filter((w) => w.status === 'pending' || w.status === 'under_review').length;
  const netEarningsBdt = round2(
    db.verifiedRevenueBdtTotal - totalUserRewardsBdt - totalAgentCommissionsBdt - db.settings.platformExpensesBdt
  );

  // Detect multiple accounts sharing the same device ID (never uses IP address)
  const deviceUserMap = new Map<string, Map<string, string[]>>();
  const addDeviceRecord = (devId: string, userId: string, timestamp?: string) => {
    if (!devId || devId === 'DEV-WEB-SINGLE') return;
    if (!db.users.some((u) => u.uid === userId)) return;
    let userTimes = deviceUserMap.get(devId);
    if (!userTimes) {
      userTimes = new Map<string, string[]>();
      deviceUserMap.set(devId, userTimes);
    }
    const times = userTimes.get(userId) || [];
    if (timestamp && !times.includes(timestamp)) {
      times.push(timestamp);
    }
    userTimes.set(userId, times);
  };

  for (const log of Array.isArray(db.deviceLogins) ? db.deviceLogins : []) {
    addDeviceRecord(log.deviceId, log.userId, log.loggedInAt);
  }
  for (const u of db.users) {
    addDeviceRecord(u.deviceId, u.uid, u.lastActiveAt || u.createdAt);
  }

  const dismissedSet = new Set(Array.isArray(db.dismissedAlerts) ? db.dismissedAlerts : []);
  const duplicateDevices = Array.from(deviceUserMap.entries())
    .filter(([deviceId, userTimes]) => userTimes.size > 1 && !dismissedSet.has(deviceId))
    .map(([deviceId, userTimes]) => {
      const accounts = Array.from(userTimes.entries())
        .map(([uid, rawTimes]) => {
          const user = db.users.find((u) => u.uid === uid)!;
          const sortedTimes = [...rawTimes].sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
          return {
            uid: user.uid,
            name: user.name,
            mobileLocal: user.mobileLocal,
            blocked: user.blocked,
            createdAt: user.createdAt,
            lastLoginAt: sortedTimes[0] || user.lastActiveAt || user.createdAt,
            loginTimes: sortedTimes.slice(0, 5),
          };
        })
        .sort((a, b) => new Date(b.lastLoginAt).getTime() - new Date(a.lastLoginAt).getTime());
      return {
        deviceId,
        userIds: accounts.map((a) => a.uid),
        lastSeenAt: accounts[0]?.lastLoginAt || '',
        accounts,
      };
    })
    .sort((a, b) => new Date(b.lastSeenAt).getTime() - new Date(a.lastSeenAt).getTime());

  const partners = db.partners.map((p) => {
    const envStatus = isPartnerEnvConfigured(p);
    return { ...p, ...envStatus };
  });

  res.json({
    stats: {
      totalUsers: db.users.length,
      activeUsers,
      totalVerifiedRevenueBdt: round2(db.verifiedRevenueBdtTotal),
      totalUserRewardsBdt,
      totalAgentCommissionsBdt,
      pendingSubmissions,
      pendingWithdrawals,
      platformExpensesBdt: round2(db.settings.platformExpensesBdt),
      netEarningsBdt,
    },
    users: db.users.map(getPublicUser),
    tasks: db.tasks,
    submissions: db.submissions.map((s) => {
      const task = db.tasks.find((t) => t.id === s.taskId);
      const user = db.users.find((u) => u.uid === s.userId);
      return {
        ...s,
        taskTitle: task?.title || 'Task',
        userName: user?.name || 'User',
        userMobile: user?.mobileLocal || '',
      };
    }),
    withdrawals: db.withdrawals.map((w) => {
      const user = db.users.find((u) => u.uid === w.userId);
      return { ...w, userName: user?.name || 'User', userMobile: user?.mobileLocal || '' };
    }),
    commissions: db.commissions,
    partners,
    transactions: db.transactions.slice(0, 200),
    auditLogs: db.auditLogs.slice(0, 150),
    fraudFlags: {
      duplicateDevices,
      blockedUsers: db.users.filter((u) => u.blocked).map((u) => ({ uid: u.uid, name: u.name, mobileLocal: u.mobileLocal })),
      rejectedSubmissions: db.submissions.filter((s) => s.status === 'rejected').length,
      reversedPostbacks: db.partnerPostbacks.filter((p) => p.outcome === 'reversed').length,
    },
    settings: db.settings,
    notices: [...(db.notices || [])]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .map((n) => {
        const targetUser = n.targetUserId === 'all' ? null : db.users.find((u) => u.uid === n.targetUserId);
        return {
          ...n,
          targetUserName: targetUser?.name || '',
          targetUserMobile: targetUser?.mobileLocal || '',
        };
      }),
    withdrawalWindow: getWithdrawalWindowStatus(
      db.settings.withdrawWindowStartDay,
      db.settings.withdrawWindowEndDay,
      db.settings.withdrawEnabled
    ),
  });
});

app.patch('/api/admin/users/:uid', requireAdmin, (req, res) => {
  const db = getDb();
  const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
  const user = db.users.find((u) => u.uid === req.params.uid);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const { blocked, role, adjustPoints, adjustBdt, adjustCoins, note } = req.body || {};
  if (typeof blocked === 'boolean') {
    user.blocked = blocked;
    appendAuditLog(db, actorId, blocked ? 'USER_BLOCK' : 'USER_UNBLOCK', user.uid, note || '');
  }
  if (role === 'user' || role === 'agent') {
    user.role = role;
    appendAuditLog(db, actorId, 'USER_ROLE_CHANGE', user.uid, `Role set to ${role}`);
  }
  if (typeof adjustPoints === 'number' && Number.isFinite(adjustPoints) && adjustPoints !== 0) {
    const delta = Math.round(adjustPoints);
    user.availablePoints = Math.max(0, user.availablePoints + delta);
    appendTransaction(db, {
      userId: user.uid,
      type: 'admin_adjustment',
      pointsDelta: delta,
      bdtDelta: 0,
      status: 'completed',
      note: typeof note === 'string' && note.trim() ? note.trim() : `Admin points adjustment (${delta})`,
    });
    appendAuditLog(db, actorId, 'ADJUST_POINTS', user.uid, `${delta} pts`);
  }
  if (typeof adjustBdt === 'number' && Number.isFinite(adjustBdt) && adjustBdt !== 0) {
    const delta = round2(adjustBdt);
    user.availableBdt = Math.max(0, round2(user.availableBdt + delta));
    appendTransaction(db, {
      userId: user.uid,
      type: 'admin_adjustment',
      pointsDelta: 0,
      bdtDelta: delta,
      status: 'completed',
      note: typeof note === 'string' && note.trim() ? note.trim() : `Admin BDT adjustment (${delta})`,
    });
    appendAuditLog(db, actorId, 'ADJUST_BDT', user.uid, `${delta} BDT`);
  }
  if (typeof adjustCoins === 'number' && Number.isFinite(adjustCoins) && adjustCoins !== 0) {
    const delta = Math.round(adjustCoins);
    user.coinsBalance = Math.max(0, user.coinsBalance + delta);
    appendAuditLog(db, actorId, 'ADJUST_COINS', user.uid, `${delta} coins`);
  }
  persistDb();
  res.json({ user: getPublicUser(user) });
});

app.delete('/api/admin/users/:uid', requireAdmin, (req, res) => {
  const db = getDb();
  const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
  db.users = db.users.filter((u) => u.uid !== req.params.uid);
  db.sessions = db.sessions.filter((s) => s.userId !== req.params.uid);
  appendAuditLog(db, actorId, 'USER_DELETE', req.params.uid, 'User account deleted.');
  persistDb();
  res.json({ ok: true });
});

app.post('/api/admin/tasks', requireAdmin, (req, res) => {
  const db = getDb();
  const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
  const b = req.body || {};
  const title = typeof b.title === 'string' ? b.title.trim().slice(0, 120) : '';
  const instructions = typeof b.instructions === 'string' ? b.instructions.trim().slice(0, 2000) : '';
  const category = CATEGORY_ORDER.includes(b.category) ? (b.category as TaskCategory) : 'typing';
  const verifiedRevenueBdt = round2(Number(b.verifiedRevenueBdt));
  const fundedBudgetBdt = round2(Number(b.fundedBudgetBdt));
  const quantity = Math.max(1, Math.floor(Number(b.quantity) || 1));

  if (!title || !instructions) {
    res.status(400).json({ error: 'Task title and instructions are required.' });
    return;
  }
  if (!Number.isFinite(verifiedRevenueBdt) || verifiedRevenueBdt <= 0) {
    res.status(400).json({ error: 'Verified revenue per completion must be greater than 0 BDT.' });
    return;
  }
  if (!Number.isFinite(fundedBudgetBdt) || fundedBudgetBdt < verifiedRevenueBdt) {
    res.status(400).json({ error: 'Funded budget must cover at least one completion.' });
    return;
  }

  const userSharePct = Math.max(0, Math.min(100, Number(b.userSharePct ?? db.settings.userSharePct)));
  const agentSharePct = Math.max(0, Math.min(100 - userSharePct, Number(b.agentSharePct ?? db.settings.agentSharePct)));
  const platformSharePct = round2(100 - userSharePct - agentSharePct);
  const splitPreview = calculateRevenueSplit(
    verifiedRevenueBdt,
    userSharePct,
    agentSharePct,
    platformSharePct,
    true,
    db.settings.conversionPointsPer10Bdt
  );

  const safeVideoUrl = b.videoUrl ? sanitizeHttpUrl(b.videoUrl) : '';
  const safeThumbUrl = b.thumbnailUrl ? sanitizeHttpUrl(b.thumbnailUrl) : '';
  if (safeVideoUrl === null || safeThumbUrl === null) {
    res.status(400).json({ error: 'Video and thumbnail URLs must use http/https.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const task: DbTask = {
    id: generateId('TSK'),
    category,
    title,
    titleBn: typeof b.titleBn === 'string' && b.titleBn.trim() ? b.titleBn.trim().slice(0, 120) : title,
    instructions,
    instructionsBn: typeof b.instructionsBn === 'string' && b.instructionsBn.trim() ? b.instructionsBn.trim().slice(0, 2000) : instructions,
    rewardPoints: splitPreview.userPoints,
    verifiedRevenueBdt,
    userSharePct,
    agentSharePct,
    platformSharePct,
    fundedBudgetBdt,
    spentBudgetBdt: 0,
    estimatedMinutes: Math.max(1, Math.floor(Number(b.estimatedMinutes) || 10)),
    quantity,
    completedCount: 0,
    deadline: typeof b.deadline === 'string' ? b.deadline : '',
    featured: Boolean(b.featured),
    allowFileUpload: b.allowFileUpload !== false,
    status: b.status === 'paused' ? 'paused' : 'active',
    videoUrl: safeVideoUrl || undefined,
    thumbnailUrl: safeThumbUrl || undefined,
    durationSeconds: category === 'watch_videos' ? Math.max(10, Math.floor(Number(b.durationSeconds) || 30)) : undefined,
    dailyLimitPerUser: category === 'watch_videos' ? Math.max(1, Math.floor(Number(b.dailyLimitPerUser) || 3)) : undefined,
    sponsorName: typeof b.sponsorName === 'string' ? b.sponsorName.trim().slice(0, 80) : undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  db.tasks.unshift(task);
  appendAuditLog(db, actorId, 'TASK_CREATE', task.id, `${task.title} (Budget: ৳${fundedBudgetBdt})`);
  persistDb();
  res.status(201).json({ task });
});

app.patch('/api/admin/tasks/:taskId', requireAdmin, (req, res) => {
  const db = getDb();
  const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
  const task = db.tasks.find((t) => t.id === req.params.taskId);
  if (!task) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }
  const b = req.body || {};
  if (b.status === 'active' || b.status === 'paused' || b.status === 'exhausted') {
    task.status = b.status;
  }
  if (typeof b.featured === 'boolean') task.featured = b.featured;
  if (typeof b.fundedBudgetBdt === 'number' && b.fundedBudgetBdt >= task.spentBudgetBdt) {
    task.fundedBudgetBdt = round2(b.fundedBudgetBdt);
  }
  if (typeof b.quantity === 'number' && b.quantity >= task.completedCount) {
    task.quantity = Math.floor(b.quantity);
  }
  task.updatedAt = new Date().toISOString();
  appendAuditLog(db, actorId, 'TASK_UPDATE', task.id, `Status: ${task.status}`);
  persistDb();
  res.json({ task });
});

app.delete('/api/admin/tasks/:taskId', requireAdmin, (req, res) => {
  const db = getDb();
  const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
  db.tasks = db.tasks.filter((t) => t.id !== req.params.taskId);
  appendAuditLog(db, actorId, 'TASK_DELETE', req.params.taskId, 'Task removed.');
  persistDb();
  res.json({ ok: true });
});

app.post('/api/admin/submissions/:submissionId/review', requireAdmin, (req, res) => {
  const db = getDb();
  const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
  const sub = db.submissions.find((s) => s.id === req.params.submissionId);
  if (!sub) {
    res.status(404).json({ error: 'Submission not found.' });
    return;
  }
  if (sub.status === 'approved') {
    res.status(409).json({ error: 'Submission is already approved.' });
    return;
  }
  const task = db.tasks.find((t) => t.id === sub.taskId);
  const user = db.users.find((u) => u.uid === sub.userId);
  if (!task || !user) {
    res.status(404).json({ error: 'Associated task or user not found.' });
    return;
  }

  const nextStatus = req.body?.status;
  const reviewNote = typeof req.body?.reviewNote === 'string' ? req.body.reviewNote.trim().slice(0, 400) : '';
  const nowIso = new Date().toISOString();

  if (nextStatus === 'approved') {
    const remainingBudget = round2(task.fundedBudgetBdt - task.spentBudgetBdt);
    if (remainingBudget < task.verifiedRevenueBdt) {
      res.status(400).json({ error: 'Insufficient funded task budget to approve this reward.' });
      return;
    }

    const eligibleAgent = user.referredByUid
      ? db.users.find((u) => u.uid === user.referredByUid && !u.blocked && u.uid !== user.uid)
      : undefined;
    const split = calculateRevenueSplit(
      task.verifiedRevenueBdt,
      task.userSharePct,
      task.agentSharePct,
      task.platformSharePct,
      Boolean(eligibleAgent),
      db.settings.conversionPointsPer10Bdt
    );

    user.pendingPoints = Math.max(0, user.pendingPoints - task.rewardPoints);
    user.availablePoints += split.userPoints;
    touchTodayEarnings(user, split.userBdt);
    creditAffiliateCommission(db, user, split.userBdt, 'task', sub.id);

    task.completedCount += 1;
    task.spentBudgetBdt = round2(task.spentBudgetBdt + task.verifiedRevenueBdt);
    if (task.completedCount >= task.quantity || task.spentBudgetBdt >= task.fundedBudgetBdt) {
      task.status = 'exhausted';
    }
    db.verifiedRevenueBdtTotal = round2(db.verifiedRevenueBdtTotal + task.verifiedRevenueBdt);

    sub.status = 'approved';
    sub.rewardedPoints = split.userPoints;
    sub.rewardedBdtValue = split.userBdt;
    sub.agentCommissionBdt = split.agentBdt;
    sub.platformShareBdt = split.platformBdt;
    sub.reviewNote = reviewNote;
    sub.reviewedBy = actorId;
    sub.reviewedAt = nowIso;
    sub.updatedAt = nowIso;

    appendTransaction(db, {
      userId: user.uid,
      type: 'task_reward',
      pointsDelta: split.userPoints,
      bdtDelta: 0,
      status: 'completed',
      referenceId: sub.id,
      idempotencyKey: `sub_ok_${sub.id}`,
      note: `Approved: ${task.title}`,
    });

    if (eligibleAgent && split.agentBdt > 0) {
      eligibleAgent.availableBdt = round2(eligibleAgent.availableBdt + split.agentBdt);
      eligibleAgent.totalEarnedBdt = round2(eligibleAgent.totalEarnedBdt + split.agentBdt);
      db.commissions.unshift({
        id: generateId('COM'),
        agentUserId: eligibleAgent.uid,
        sourceUserId: user.uid,
        sourceType: 'task',
        sourceId: sub.id,
        grossRevenueBdt: task.verifiedRevenueBdt,
        commissionPct: task.agentSharePct,
        commissionBdt: split.agentBdt,
        status: 'verified',
        createdAt: nowIso,
      });
      appendTransaction(db, {
        userId: eligibleAgent.uid,
        type: 'commission',
        pointsDelta: 0,
        bdtDelta: split.agentBdt,
        status: 'completed',
        referenceId: sub.id,
        idempotencyKey: `com_sub_${sub.id}`,
        note: `Agent commission (${task.agentSharePct}%) from verified task`,
      });
    }

    appendNotification(
      db,
      user.uid,
      'Submission approved',
      `"${task.title}" approved. +${split.userPoints} points added to your available balance.`,
      'success'
    );
    appendAuditLog(db, actorId, 'SUBMISSION_APPROVE', sub.id, `+${split.userPoints} pts`);
  } else if (nextStatus === 'rejected') {
    if (sub.status === 'pending_review') {
      user.pendingPoints = Math.max(0, user.pendingPoints - task.rewardPoints);
    }
    sub.status = 'rejected';
    sub.reviewNote = reviewNote;
    sub.reviewedBy = actorId;
    sub.reviewedAt = nowIso;
    sub.updatedAt = nowIso;
    appendNotification(
      db,
      user.uid,
      'Submission rejected',
      reviewNote || `"${task.title}" did not meet requirements.`,
      'warning'
    );
    appendAuditLog(db, actorId, 'SUBMISSION_REJECT', sub.id, reviewNote);
  } else if (nextStatus === 'revision_requested') {
    sub.status = 'revision_requested';
    sub.reviewNote = reviewNote;
    sub.reviewedBy = actorId;
    sub.reviewedAt = nowIso;
    sub.updatedAt = nowIso;
    appendNotification(
      db,
      user.uid,
      'Revision requested',
      reviewNote || `Please revise and resubmit "${task.title}".`,
      'warning'
    );
    appendAuditLog(db, actorId, 'SUBMISSION_REVISION', sub.id, reviewNote);
  } else {
    res.status(400).json({ error: 'Invalid review action.' });
    return;
  }

  persistDb();
  res.json({ submission: sub });
});

app.patch('/api/admin/withdrawals/:withdrawalId', requireAdmin, (req, res) => {
  const db = getDb();
  const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
  const wd = db.withdrawals.find((w) => w.id === req.params.withdrawalId);
  if (!wd) {
    res.status(404).json({ error: 'Withdrawal request not found.' });
    return;
  }
  const user = db.users.find((u) => u.uid === wd.userId);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const nextStatus = req.body?.status as WithdrawalStatus;
  const paymentRef = typeof req.body?.paymentRef === 'string' ? req.body.paymentRef.trim().slice(0, 80) : '';
  const adminNote = typeof req.body?.adminNote === 'string' ? req.body.adminNote.trim().slice(0, 300) : '';
  const nowIso = new Date().toISOString();

  if (wd.status === 'paid' || wd.status === 'rejected') {
    res.status(409).json({ error: 'Finalized withdrawals cannot be modified.' });
    return;
  }

  if (nextStatus === 'paid') {
    if (!paymentRef) {
      res.status(400).json({ error: 'Payment transaction reference is required to mark as Paid.' });
      return;
    }
    wd.status = 'paid';
    wd.paymentRef = paymentRef;
    wd.adminNote = adminNote;
    wd.updatedAt = nowIso;
    user.reservedBdt = round2(Math.max(0, user.reservedBdt - wd.amountBdt));
    user.totalWithdrawnBdt = round2(user.totalWithdrawnBdt + wd.netBdt);
    appendTransaction(db, {
      userId: user.uid,
      type: 'withdrawal_paid',
      pointsDelta: 0,
      bdtDelta: 0,
      status: 'paid',
      referenceId: paymentRef,
      note: `${wd.method} paid (Ref: ${paymentRef})`,
    });
    appendNotification(
      db,
      user.uid,
      'Withdrawal paid',
      `Your ${wd.method} withdrawal of ৳${wd.netBdt} has been paid (Ref: ${paymentRef}).`,
      'success'
    );
    appendAuditLog(db, actorId, 'WITHDRAW_PAID', wd.id, `Ref: ${paymentRef}`);
  } else if (nextStatus === 'rejected') {
    wd.status = 'rejected';
    wd.adminNote = adminNote;
    wd.updatedAt = nowIso;
    user.reservedBdt = round2(Math.max(0, user.reservedBdt - wd.amountBdt));
    user.availableBdt = round2(user.availableBdt + wd.amountBdt);
    appendTransaction(db, {
      userId: user.uid,
      type: 'withdrawal_refund',
      pointsDelta: 0,
      bdtDelta: wd.amountBdt,
      status: 'completed',
      referenceId: wd.id,
      note: adminNote || 'Withdrawal rejected — reserved balance returned',
    });
    appendNotification(
      db,
      user.uid,
      'Withdrawal rejected',
      `৳${wd.amountBdt} has been returned to your available BDT wallet. ${adminNote}`,
      'warning'
    );
    appendAuditLog(db, actorId, 'WITHDRAW_REJECT', wd.id, adminNote);
  } else if (nextStatus === 'under_review') {
    wd.status = 'under_review';
    wd.adminNote = adminNote;
    wd.updatedAt = nowIso;
    appendAuditLog(db, actorId, 'WITHDRAW_REVIEW', wd.id, adminNote);
  } else {
    res.status(400).json({ error: 'Invalid withdrawal status.' });
    return;
  }

  persistDb();
  res.json({ withdrawal: wd });
});

app.patch('/api/admin/partners/:partnerId', requireAdmin, (req, res) => {
  const db = getDb();
  const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
  const partner = db.partners.find((p) => p.id === req.params.partnerId);
  if (!partner) {
    res.status(404).json({ error: 'Partner not found.' });
    return;
  }
  if (typeof req.body?.enabledByAdmin === 'boolean') {
    partner.enabledByAdmin = req.body.enabledByAdmin;
  }
  if (typeof req.body?.cashConvertibleAllowed === 'boolean') {
    partner.cashConvertibleAllowed = req.body.cashConvertibleAllowed;
  }
  if (typeof req.body?.notes === 'string') {
    partner.notes = req.body.notes.trim().slice(0, 400);
  }
  appendAuditLog(db, actorId, 'PARTNER_UPDATE', partner.id, `enabled=${partner.enabledByAdmin}, cash=${partner.cashConvertibleAllowed}`);
  persistDb();
  res.json({ partner: { ...partner, ...isPartnerEnvConfigured(partner) } });
});

app.patch('/api/admin/settings', requireAdmin, (req, res) => {
  const db = getDb();
  const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
  const b = req.body || {};
  const s = db.settings;

  if (typeof b.conversionPointsPer10Bdt === 'number' && b.conversionPointsPer10Bdt >= 10) {
    s.conversionPointsPer10Bdt = Math.round(b.conversionPointsPer10Bdt);
  }
  if (typeof b.minWithdrawBdt === 'number' && b.minWithdrawBdt >= 10) {
    s.minWithdrawBdt = round2(b.minWithdrawBdt);
  }
  if (typeof b.withdrawFeeBdt === 'number' && b.withdrawFeeBdt >= 0) {
    s.withdrawFeeBdt = round2(b.withdrawFeeBdt);
  }
  if (typeof b.withdrawFeePct === 'number' && b.withdrawFeePct >= 0 && b.withdrawFeePct <= 25) {
    s.withdrawFeePct = round2(b.withdrawFeePct);
  }
  if (typeof b.withdrawWindowStartDay === 'number' && b.withdrawWindowStartDay >= 1 && b.withdrawWindowStartDay <= 28) {
    s.withdrawWindowStartDay = Math.floor(b.withdrawWindowStartDay);
  }
  if (typeof b.withdrawWindowEndDay === 'number' && b.withdrawWindowEndDay >= s.withdrawWindowStartDay && b.withdrawWindowEndDay <= 31) {
    s.withdrawWindowEndDay = Math.floor(b.withdrawWindowEndDay);
  }
  if (typeof b.withdrawEnabled === 'boolean') s.withdrawEnabled = b.withdrawEnabled;

  if (typeof b.userSharePct === 'number' && typeof b.agentSharePct === 'number') {
    const u = Math.max(0, Math.min(100, round2(b.userSharePct)));
    const a = Math.max(0, Math.min(100 - u, round2(b.agentSharePct)));
    s.userSharePct = u;
    s.agentSharePct = a;
    s.platformSharePct = round2(100 - u - a);
  }
  if (typeof b.platformExpensesBdt === 'number' && b.platformExpensesBdt >= 0) {
    s.platformExpensesBdt = round2(b.platformExpensesBdt);
  }
  if (typeof b.appNotice === 'string') s.appNotice = b.appNotice.trim().slice(0, 300);
  if (typeof b.appNoticeBn === 'string') s.appNoticeBn = b.appNoticeBn.trim().slice(0, 300);
  if (typeof b.bkashMerchantNumber === 'string') {
    const clean = b.bkashMerchantNumber.trim();
    const adminMobile = normalizeBdMobile(process.env.ADMIN_MOBILE || db.adminConfig.mobileLocal || '');
    s.bkashMerchantNumber = clean && normalizeBdMobile(clean) !== adminMobile ? clean : '';
  }
  if (typeof b.nagadMerchantNumber === 'string') {
    const clean = b.nagadMerchantNumber.trim();
    const adminMobile = normalizeBdMobile(process.env.ADMIN_MOBILE || db.adminConfig.mobileLocal || '');
    s.nagadMerchantNumber = clean && normalizeBdMobile(clean) !== adminMobile ? clean : '';
  }

  appendAuditLog(db, actorId, 'SETTINGS_UPDATE', 'platform', 'Updated platform settings.');
  persistDb();
  res.json({ settings: s });
});

app.post('/api/admin/notifications', requireAdmin, (req, res) => {
  const db = getDb();
  const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
  const userId = typeof req.body?.userId === 'string' && req.body.userId.trim() ? req.body.userId.trim() : 'all';
  const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 100) : '';
  const body = typeof req.body?.body === 'string' ? req.body.body.trim().slice(0, 400) : '';
  const kind = req.body?.kind === 'success' || req.body?.kind === 'warning' ? req.body.kind : 'info';
  if (!title || !body) {
    res.status(400).json({ error: 'Title and message are required.' });
    return;
  }
  appendNotification(db, userId, title, body, kind);
  appendAuditLog(db, actorId, 'NOTIFICATION_SEND', userId, title);
  persistDb();
  res.status(201).json({ ok: true });
});

app.post('/api/admin/notices', requireAdmin, (req, res) => {
  const db = getDb();
  const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
  const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 160) : '';
  const body = typeof req.body?.body === 'string' ? req.body.body.trim().slice(0, 3000) : '';
  const paymentDateText = typeof req.body?.paymentDateText === 'string' ? req.body.paymentDateText.trim().slice(0, 200) : '';
  const eligibilityText = typeof req.body?.eligibilityText === 'string' ? req.body.eligibilityText.trim().slice(0, 400) : '';
  const rawTarget = typeof req.body?.targetUserId === 'string' ? req.body.targetUserId.trim() : 'all';
  const targetUserId = rawTarget === 'all' || !rawTarget ? 'all' : rawTarget;
  const published = typeof req.body?.published === 'boolean' ? req.body.published : true;

  if (!title || !body) {
    res.status(400).json({ error: 'Notice title and message are required.' });
    return;
  }
  if (targetUserId !== 'all' && !db.users.some((u) => u.uid === targetUserId)) {
    res.status(404).json({ error: 'Selected user not found.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const notice: DbNotice = {
    id: generateId('ntc'),
    title,
    body,
    paymentDateText,
    eligibilityText,
    targetUserId,
    published,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  if (!Array.isArray(db.notices)) db.notices = [];
  db.notices.unshift(notice);
  appendAuditLog(db, actorId, 'NOTICE_CREATE', targetUserId, title);
  persistDb();
  res.status(201).json({ notice });
});

app.patch('/api/admin/notices/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
  if (!Array.isArray(db.notices)) db.notices = [];
  const notice = db.notices.find((n) => n.id === req.params.id);
  if (!notice) {
    res.status(404).json({ error: 'Notice not found.' });
    return;
  }

  const b = req.body || {};
  if (typeof b.title === 'string') {
    const t = b.title.trim().slice(0, 160);
    if (!t) {
      res.status(400).json({ error: 'Notice title cannot be empty.' });
      return;
    }
    notice.title = t;
  }
  if (typeof b.body === 'string') {
    const content = b.body.trim().slice(0, 3000);
    if (!content) {
      res.status(400).json({ error: 'Notice message cannot be empty.' });
      return;
    }
    notice.body = content;
  }
  if (typeof b.paymentDateText === 'string') {
    notice.paymentDateText = b.paymentDateText.trim().slice(0, 200);
  }
  if (typeof b.eligibilityText === 'string') {
    notice.eligibilityText = b.eligibilityText.trim().slice(0, 400);
  }
  if (typeof b.targetUserId === 'string') {
    const rawTarget = b.targetUserId.trim() || 'all';
    if (rawTarget !== 'all' && !db.users.some((u) => u.uid === rawTarget)) {
      res.status(404).json({ error: 'Selected user not found.' });
      return;
    }
    notice.targetUserId = rawTarget;
  }
  if (typeof b.published === 'boolean') {
    notice.published = b.published;
  }
  notice.updatedAt = new Date().toISOString();
  appendAuditLog(db, actorId, 'NOTICE_UPDATE', notice.id, `${notice.published ? 'published' : 'hidden'}: ${notice.title}`);
  persistDb();
  res.json({ notice });
});

app.delete('/api/admin/notices/:id', requireAdmin, (req, res) => {
  const db = getDb();
  const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
  if (!Array.isArray(db.notices)) db.notices = [];
  const idx = db.notices.findIndex((n) => n.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Notice not found.' });
    return;
  }
  const [removed] = db.notices.splice(idx, 1);
  appendAuditLog(db, actorId, 'NOTICE_DELETE', removed.id, removed.title);
  persistDb();
  res.json({ ok: true });
});

app.get('/api/admin/backup', requireAdmin, (req, res) => {
  const db = getDb();
  const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
  const safeSnapshot = {
    exportedAt: new Date().toISOString(),
    version: db.version,
    settings: db.settings,
    partners: db.partners,
    users: db.users.map(getPublicUser),
    tasks: db.tasks,
    submissions: db.submissions.map(({ attachmentDataUrl: _omit, ...rest }) => rest),
    transactions: db.transactions,
    conversions: db.conversions,
    withdrawals: db.withdrawals,
    commissions: db.commissions,
    partnerPostbacks: db.partnerPostbacks,
    auditLogs: db.auditLogs,
    verifiedRevenueBdtTotal: db.verifiedRevenueBdtTotal,
  };
  appendAuditLog(db, actorId, 'BACKUP_EXPORT', 'database', 'Exported sanitized database backup.');
  persistDb();
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="earnkoro-backup-${getDhakaNow().dateKey}.json"`);
  res.send(JSON.stringify(safeSnapshot, null, 2));
});

app.get('/api/admin/transactions.csv', requireAdmin, (_req, res) => {
  const db = getDb();
  const header = ['Transaction ID', 'Date', 'User ID', 'Type', 'Points', 'BDT', 'Status', 'Note'];
  const rows = db.transactions.map((t) =>
    [t.id, t.createdAt, t.userId, t.type, t.pointsDelta, t.bdtDelta, t.status, t.note]
      .map(sanitizeCsvCell)
      .join(',')
  );
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="earnkoro-transactions-${getDhakaNow().dateKey}.csv"`);
  res.send([header.join(','), ...rows].join('\n'));
});

// WebSocket client registry keyed by authenticated userId
const wsClients = new Map<string, Set<WebSocket>>();

const wsBroadcaster: WsBroadcaster = {
  emitToUser(userId, event, payload) {
    const sockets = wsClients.get(userId);
    if (!sockets) return;
    const msg = JSON.stringify({ event, payload });
    for (const sock of sockets) {
      if (sock.readyState === WebSocket.OPEN) {
        sock.send(msg);
      }
    }
  },
  emitToAll(event, payload) {
    const msg = JSON.stringify({ event, payload });
    for (const sockets of wsClients.values()) {
      for (const sock of sockets) {
        if (sock.readyState === WebSocket.OPEN) {
          sock.send(msg);
        }
      }
    }
  },
};

registerSocialRoutes(app, {
  requireUser,
  requireAdmin,
  getAuthUser,
  ws: wsBroadcaster,
});

registerAffiliateRoutes(app, { requireAdmin });

// =============================================================================
// Vite Dev Middleware / Production Static Serving
// =============================================================================
async function startServer() {
  getDb(); // Ensure DB initializes on boot

  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (socket, req) => {
    // Authenticate using HttpOnly session cookie or ?token= query param
    let rawToken = parseCookie(req.headers.cookie, SESSION_COOKIE_NAME);
    if (!rawToken && req.url) {
      try {
        const u = new URL(req.url, 'http://localhost');
        rawToken = u.searchParams.get('token');
      } catch {
        // ignore
      }
    }
    if (!rawToken) {
      socket.close(4401, 'Unauthorized');
      return;
    }
    const tokenHash = hashToken(rawToken);
    const db = getDb();
    const session = db.sessions.find((s) => s.tokenHash === tokenHash);
    if (!session || new Date(session.expiresAt).getTime() < Date.now()) {
      socket.close(4401, 'Unauthorized');
      return;
    }
    const uid = session.userId;
    let set = wsClients.get(uid);
    if (!set) {
      set = new Set<WebSocket>();
      wsClients.set(uid, set);
    }
    set.add(socket);

    socket.on('close', () => {
      const current = wsClients.get(uid);
      if (current) {
        current.delete(socket);
        if (current.size === 0) wsClients.delete(uid);
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`EarnKoro server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start EarnKoro server:', err);
  process.exit(1);
});

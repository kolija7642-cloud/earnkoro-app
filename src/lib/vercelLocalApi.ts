// Client-side localStorage backend adapter used automatically when deployed to
// static hosting (e.g. Vercel) where the Express /api/* server is unavailable.
// Preserves existing earnkoro_local_accounts, earnkoro_local_session, and
// earnkoro_user_data_<uid> localStorage keys so old accounts continue working.

import {
  formatBdMobileDisplay,
  matchesBdMobile,
  normalizeBdMobile,
  type StoredAccount,
} from './localAuth';

const ACCOUNTS_KEY = 'earnkoro_local_accounts';
const SESSION_KEY = 'earnkoro_local_session';
const USER_DATA_PREFIX = 'earnkoro_user_data_';
const ADMIN_SESSION_KEY = 'earnkoro_admin_session';
const STATE_KEY = 'earnkoro_local_platform_state_v1';
const AFFILIATE_SESSION_KEY = 'earnkoro_affiliate_session';

const SINGLE_ADMIN_MOBILE = '01970417711';
const SINGLE_ADMIN_SALT = 'ek_admin_locked_v1';
const SINGLE_ADMIN_SHA256 = '994344de7c24c56c35be1ac1f8a95845b4460d0886adffefd461ed93ad60703f';
const SINGLE_ADMIN_FNV = '4c26955d';

// Pre-hashed default user / affiliate seed (no plaintext password in code)
const AUTO_USER_MOBILE = '01354848807';
const AUTO_USER_NAME = 'EarnKoro Demo Member';
const AUTO_USER_AFFILIATE_CODE = 'EKDEMO10';
const AUTO_USER_SALT = 'ek_user_default_v1';
const AUTO_USER_SHA256 = '5b5d9d1d3a53a120d6454dcbda671d946022f7cdab5de53d3b0b22c05fa429d5';
const AUTO_USER_FNV = '7c2c65fa';

const MAX_AFFILIATES = 10;

interface LocalExtraUserMeta {
  city?: string;
  role?: 'user' | 'agent' | 'admin';
  referralCode?: string;
  referredByUid?: string | null;
  referredByAffiliateId?: string | null;
  referredByAffiliateCode?: string | null;
  deviceId?: string;
  availablePoints?: number;
  pendingPoints?: number;
  availableBdt?: number;
  reservedBdt?: number;
  totalWithdrawnBdt?: number;
  totalEarnedBdt?: number;
  todayEarningsBdt?: number;
  todayDateKey?: string;
  coinsBalance?: number;
  avatarUrl?: string;
  bio?: string;
  canGoLive?: boolean;
  lastActiveAt?: string;
  lastTaskAt?: string | null;
}

interface LocalNotice {
  id: string;
  title: string;
  body: string;
  paymentDateText: string;
  eligibilityText: string;
  targetUserId: string;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

interface LocalAffiliate {
  id: string;
  name: string;
  mobileLocal: string;
  mobileDisplay: string;
  code: string;
  salt: string;
  passwordHash: string;
  commissionPct: number;
  totalCommissionBdt: number;
  availableBalanceBdt: number;
  reservedBalanceBdt: number;
  totalWithdrawnBdt: number;
  active: boolean;
  notes?: string;
  createdAt: string;
  lastLoginAt: string | null;
}

interface LocalPlatformState {
  settings: {
    conversionPointsPer10Bdt: number;
    minWithdrawBdt: number;
    withdrawFeeBdt: number;
    withdrawFeePct: number;
    withdrawWindowStartDay: number;
    withdrawWindowEndDay: number;
    withdrawEnabled: boolean;
    userSharePct: number;
    agentSharePct: number;
    platformSharePct: number;
    platformExpensesBdt: number;
    appNotice: string;
    appNoticeBn: string;
    bkashMerchantNumber: string;
    nagadMerchantNumber: string;
    audioCallPointsPerMin: number;
    videoCallPointsPerMin: number;
    liveStreamMaxMinutes: number;
    liveStreamMaxConcurrent: number;
    paymentGuaranteeConfirmed: boolean;
    affiliateWhatsappNumber: string;
    affiliateMinWithdrawBdt: number;
  };
  userMeta: Record<string, LocalExtraUserMeta>;
  tasks: Record<string, unknown>[];
  submissions: Record<string, unknown>[];
  transactions: Record<string, unknown>[];
  conversions: Record<string, unknown>[];
  withdrawals: Record<string, unknown>[];
  notifications: {
    id: string;
    userId: string;
    title: string;
    body: string;
    kind: 'info' | 'success' | 'warning';
    readBy: string[];
    createdAt: string;
  }[];
  notices: LocalNotice[];
  partners: Record<string, unknown>[];
  auditLogs: Record<string, unknown>[];
  affiliatePartners: LocalAffiliate[];
  affiliateCommissions: Record<string, unknown>[];
  affiliateWithdrawals: Record<string, unknown>[];
  affiliateMessages: Record<string, unknown>[];
  dismissedAlerts: string[];
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function getDhakaToday() {
  const shifted = new Date(Date.now() + 6 * 60 * 60 * 1000);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const pad = (v: number) => String(v).padStart(2, '0');
  return { year, month, day, dateKey: `${year}-${pad(month)}-${pad(day)}`, monthKey: `${year}-${pad(month)}` };
}

function buildWindowInfo(settings: LocalPlatformState['settings']) {
  const d = getDhakaToday();
  const startDay = Math.max(1, Math.min(28, Math.floor(settings.withdrawWindowStartDay || 10)));
  const endDay = Math.max(startDay, Math.min(31, Math.floor(settings.withdrawWindowEndDay || 15)));
  const isOpen = settings.withdrawEnabled && d.day >= startDay && d.day <= endDay;
  let targetYear = d.year;
  let targetMonth = d.month;
  if (d.day >= startDay) {
    targetMonth += 1;
    if (targetMonth > 12) {
      targetMonth = 1;
      targetYear += 1;
    }
  }
  const pad = (v: number) => String(v).padStart(2, '0');
  const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthsBn = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  return {
    isOpen,
    monthKey: d.monthKey,
    startDay,
    endDay,
    dhakaNowIso: new Date().toISOString(),
    nextOpenIso: `${targetYear}-${pad(targetMonth)}-${pad(startDay)}T00:00:00+06:00`,
    currentCloseIso: isOpen ? `${d.year}-${pad(d.month)}-${pad(endDay)}T23:59:59+06:00` : null,
    nextOpenLabelEn: `${startDay} ${monthsEn[targetMonth - 1]} ${targetYear}, 12:00 AM BST`,
    nextOpenLabelBn: `${startDay} ${monthsBn[targetMonth - 1]} ${targetYear}, রাত ১২:০০ টা (BST)`,
  };
}

function defaultState(): LocalPlatformState {
  const nowIso = new Date().toISOString();
  return {
    settings: {
      conversionPointsPer10Bdt: 100,
      minWithdrawBdt: 100,
      withdrawFeeBdt: 0,
      withdrawFeePct: 0,
      withdrawWindowStartDay: 10,
      withdrawWindowEndDay: 15,
      withdrawEnabled: true,
      userSharePct: 40,
      agentSharePct: 5,
      platformSharePct: 55,
      platformExpensesBdt: 0,
      appNotice: '',
      appNoticeBn: '',
      bkashMerchantNumber: '',
      nagadMerchantNumber: '',
      audioCallPointsPerMin: 10,
      videoCallPointsPerMin: 25,
      liveStreamMaxMinutes: 60,
      liveStreamMaxConcurrent: 5,
      paymentGuaranteeConfirmed: false,
      affiliateWhatsappNumber: '',
      affiliateMinWithdrawBdt: 100,
    },
    userMeta: {},
    tasks: [],
    submissions: [],
    transactions: [],
    conversions: [],
    withdrawals: [],
    notifications: [],
    notices: [
      {
        id: 'notice_default_payment_trust',
        title: '📢 EarnKoro — পেমেন্ট ও আস্থা নিয়ে বিশেষ নোটিশ',
        body: 'প্রতি মাসের ১০ থেকে ১৫ তারিখের মধ্যে পেমেন্ট দেওয়ার পরিকল্পনা রয়েছে। নিয়ম মেনে কাজ করলে যাচাই শেষে আপনার প্রাপ্য পেমেন্ট দেওয়া হবে।',
        paymentDateText: 'প্রতি মাসের ১০ থেকে ১৫ তারিখ',
        eligibilityText: 'মাসে অন্তত ১০ দিন নিয়ম মেনে কাজ করলে যাচাই শেষে পেমেন্ট দেওয়া হবে।',
        targetUserId: 'all',
        published: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
    partners: [
      {
        id: 'theoremreach',
        name: 'TheoremReach',
        type: 'survey',
        status: 'disabled_unconfigured',
        enabledByAdmin: false,
        configured: false,
        missingVars: ['THEOREMREACH_API_KEY', 'THEOREMREACH_SECRET_KEY'],
        cashConvertibleAllowed: false,
        supportedCountries: ['BD', 'GB', 'US', 'CA', 'AU'],
        requiredEnvVars: ['THEOREMREACH_API_KEY', 'THEOREMREACH_SECRET_KEY'],
        missingVarsCount: 2,
        postbackUrlHint: '/api/postbacks/theoremreach',
        notes: 'Third-party survey partner integration.',
        surveys: [],
      },
      {
        id: 'bitlabs',
        name: 'BitLabs',
        type: 'survey',
        status: 'disabled_unconfigured',
        enabledByAdmin: false,
        configured: false,
        missingVars: ['BITLABS_API_TOKEN', 'BITLABS_SECRET_KEY', 'BITLABS_S2S_KEY'],
        cashConvertibleAllowed: false,
        supportedCountries: ['BD', 'IN', 'GB', 'US', 'CA', 'AU'],
        requiredEnvVars: ['BITLABS_API_TOKEN', 'BITLABS_SECRET_KEY', 'BITLABS_S2S_KEY'],
        missingVarsCount: 3,
        postbackUrlHint: '/api/postbacks/bitlabs',
        notes: 'Live surveys via BitLabs REST API v2 with HMAC-SHA1 S2S callback verification.',
        surveys: [],
      },
    ],
    auditLogs: [],
    affiliatePartners: [],
    affiliateCommissions: [],
    affiliateWithdrawals: [],
    affiliateMessages: [],
    dismissedAlerts: [],
  };
}

function loadState(): LocalPlatformState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw) as Partial<LocalPlatformState>;
    const base = defaultState();
    const savedPartners = Array.isArray(parsed.partners) && parsed.partners.length ? [...parsed.partners] : [...base.partners];
    for (const bp of base.partners) {
      if (!savedPartners.some((p) => p.id === bp.id)) {
        savedPartners.push(bp);
      }
    }
    return {
      ...base,
      ...parsed,
      settings: { ...base.settings, ...(parsed.settings || {}) },
      userMeta: parsed.userMeta || {},
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      conversions: Array.isArray(parsed.conversions) ? parsed.conversions : [],
      withdrawals: Array.isArray(parsed.withdrawals) ? parsed.withdrawals : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      notices: Array.isArray(parsed.notices) ? parsed.notices : base.notices,
      partners: savedPartners,
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      affiliatePartners: Array.isArray(parsed.affiliatePartners) ? parsed.affiliatePartners : [],
      affiliateCommissions: Array.isArray(parsed.affiliateCommissions) ? parsed.affiliateCommissions : [],
      affiliateWithdrawals: Array.isArray(parsed.affiliateWithdrawals) ? parsed.affiliateWithdrawals : [],
      affiliateMessages: Array.isArray(parsed.affiliateMessages) ? parsed.affiliateMessages : [],
      dismissedAlerts: Array.isArray(parsed.dismissedAlerts) ? parsed.dismissedAlerts : [],
    };
  } catch {
    return defaultState();
  }
}

function saveState(state: LocalPlatformState): void {
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

function loadAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredAccount[]) : [];
  } catch {
    return [];
  }
}

function saveAccounts(accounts: StoredAccount[]): void {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function fnvHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

async function hashLocalPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return fnvHash(input);
}

function createLocalSalt(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint8Array(12);
    crypto.getRandomValues(arr);
    return Array.from(arr)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return Math.random().toString(36).slice(2, 14);
}

async function verifyLocalPassword(password: string, salt: string, expectedHash: string): Promise<boolean> {
  const h = await hashLocalPassword(password, salt);
  if (h === expectedHash) return true;
  // Support legacy FNV fallback hash if created without SubtleCrypto
  return fnvHash(`${salt}:${password}`) === expectedHash;
}

async function verifyAutoSeedUser(rawMobile: unknown, rawPassword: unknown): Promise<boolean> {
  const mobile = typeof rawMobile === 'string' ? normalizeBdMobile(rawMobile) : null;
  const password = typeof rawPassword === 'string' ? rawPassword.trim() : '';
  if (!mobile || mobile !== AUTO_USER_MOBILE || !password) return false;
  const sha = await hashLocalPassword(password, AUTO_USER_SALT);
  if (sha === AUTO_USER_SHA256) return true;
  return fnvHash(`${AUTO_USER_SALT}:${password}`) === AUTO_USER_FNV;
}

async function verifySingleAdmin(rawMobile: unknown, rawPassword: unknown): Promise<boolean> {
  const mobile = typeof rawMobile === 'string' ? normalizeBdMobile(rawMobile) : null;
  const password = typeof rawPassword === 'string' ? rawPassword.trim() : '';
  if (!mobile || mobile !== SINGLE_ADMIN_MOBILE || !password) return false;
  const sha = await hashLocalPassword(password, SINGLE_ADMIN_SALT);
  if (sha === SINGLE_ADMIN_SHA256) return true;
  return fnvHash(`${SINGLE_ADMIN_SALT}:${password}`) === SINGLE_ADMIN_FNV;
}

function toServerUser(account: StoredAccount, state: LocalPlatformState) {
  const meta = state.userMeta[account.uid] || {};
  let legacyProfile: { pointsBalance?: number; availableTaka?: number; totalWithdrawnTaka?: number; coinsBalance?: number; city?: string } = {};
  try {
    const raw = localStorage.getItem(`${USER_DATA_PREFIX}${account.uid}`);
    if (raw) {
      const parsed = JSON.parse(raw) as { profile?: typeof legacyProfile };
      legacyProfile = parsed.profile || {};
    }
  } catch {
    // ignore
  }
  const today = getDhakaToday().dateKey;
  const cleanLocal = normalizeBdMobile(account.mobileLocal) || account.mobileLocal;
  return {
    uid: account.uid,
    name: account.name,
    mobileLocal: cleanLocal,
    mobileDisplay: formatBdMobileDisplay(cleanLocal),
    city: meta.city || legacyProfile.city || 'ঢাকা',
    role: meta.role || 'user',
    referralCode: meta.referralCode || `EK${account.uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6)}`,
    referredByUid: meta.referredByUid || null,
    referredByAffiliateCode: meta.referredByAffiliateCode || null,
    deviceId: meta.deviceId || 'DEV-LOCAL-WEB',
    availablePoints: meta.availablePoints ?? legacyProfile.pointsBalance ?? 0,
    pendingPoints: meta.pendingPoints ?? 0,
    availableBdt: round2(meta.availableBdt ?? legacyProfile.availableTaka ?? 0),
    reservedBdt: round2(meta.reservedBdt ?? 0),
    totalWithdrawnBdt: round2(meta.totalWithdrawnBdt ?? legacyProfile.totalWithdrawnTaka ?? 0),
    totalEarnedBdt: round2(meta.totalEarnedBdt ?? 0),
    todayEarningsBdt: meta.todayDateKey === today ? round2(meta.todayEarningsBdt ?? 0) : 0,
    coinsBalance: meta.coinsBalance ?? legacyProfile.coinsBalance ?? 0,
    blocked: Boolean(account.blocked),
    avatarUrl: meta.avatarUrl || '',
    bio: meta.bio || '',
    canGoLive: Boolean(meta.canGoLive),
    createdAt: account.createdAt || new Date().toISOString(),
    lastActiveAt: meta.lastActiveAt || new Date().toISOString(),
    lastTaskAt: meta.lastTaskAt || null,
  };
}

function getPublicAffiliate(aff: LocalAffiliate) {
  return {
    id: aff.id,
    name: aff.name,
    mobileLocal: aff.mobileLocal,
    mobileDisplay: aff.mobileDisplay,
    code: aff.code,
    commissionPct: aff.commissionPct,
    totalCommissionBdt: round2(aff.totalCommissionBdt),
    availableBalanceBdt: round2(aff.availableBalanceBdt),
    reservedBalanceBdt: round2(aff.reservedBalanceBdt),
    totalWithdrawnBdt: round2(aff.totalWithdrawnBdt),
    active: aff.active,
    notes: aff.notes || '',
    createdAt: aff.createdAt,
    lastLoginAt: aff.lastLoginAt || null,
  };
}

function makeError(message: string, status = 400): { status: number; data: Record<string, unknown> } {
  return { status, data: { error: message } };
}

function getActiveUser(state: LocalPlatformState): StoredAccount | null {
  const uid = localStorage.getItem(SESSION_KEY);
  if (!uid) return null;
  const account = loadAccounts().find((a) => a.uid === uid);
  if (!account || account.blocked) return null;
  void state;
  return account;
}

function getActiveAffiliate(state: LocalPlatformState): LocalAffiliate | null {
  const id = localStorage.getItem(AFFILIATE_SESSION_KEY);
  if (!id) return null;
  const aff = state.affiliatePartners.find((a) => a.id === id);
  if (!aff || !aff.active) return null;
  return aff;
}

function isAdminAuthed(): boolean {
  return localStorage.getItem(ADMIN_SESSION_KEY) === 'active';
}

export async function handleLocalApiRequest(
  rawPath: string,
  method = 'GET',
  bodyObj: Record<string, unknown> = {}
): Promise<{ status: number; data: Record<string, unknown> }> {
  const upperMethod = method.toUpperCase();
  const [pathname, queryStr = ''] = rawPath.split('?');
  const params = new URLSearchParams(queryStr);
  const state = loadState();
  const windowInfo = buildWindowInfo(state.settings);

  // Public bootstrap
  if (pathname === '/api/public/bootstrap') {
    const activeTasks = state.tasks.filter((t) => t.status === 'active');
    return {
      status: 200,
      data: {
        settings: state.settings,
        withdrawalWindow: windowInfo,
        availableCategories: [],
        activeTaskCount: activeTasks.length,
      },
    };
  }

  // User Auth
  if (pathname === '/api/auth/register' && upperMethod === 'POST') {
    const cleanName = typeof bodyObj.name === 'string' ? bodyObj.name.trim().slice(0, 80) : '';
    const mobileLocal = typeof bodyObj.mobile === 'string' ? normalizeBdMobile(bodyObj.mobile) : null;
    const cleanPassword = typeof bodyObj.password === 'string' ? bodyObj.password.trim() : '';
    const refCode = typeof bodyObj.referralCode === 'string' ? bodyObj.referralCode.trim().toUpperCase() : '';

    if (cleanName.length < 2) return makeError('Enter your full name (at least 2 characters).', 400);
    if (!mobileLocal) return makeError('Enter a valid Bangladesh mobile number (+880 1XXXXXXXXX).', 400);
    if (cleanPassword.length < 4) return makeError('Password must be at least 4 characters.', 400);

    const accounts = loadAccounts();
    if (accounts.some((a) => matchesBdMobile(a.mobileLocal, mobileLocal))) {
      return makeError('Account already exists, please Log In', 409);
    }

    const salt = createLocalSalt();
    const passwordHash = await hashLocalPassword(cleanPassword, salt);
    const uid = `ek_${mobileLocal}_${Date.now().toString(36)}`;
    const account: StoredAccount = {
      uid,
      name: cleanName,
      mobileLocal,
      mobileDisplay: formatBdMobileDisplay(mobileLocal),
      salt,
      passwordHash,
      createdAt: new Date().toISOString(),
    };
    saveAccounts([...accounts, account]);

    const affMatch = refCode
      ? state.affiliatePartners.find((a) => a.code.toUpperCase() === refCode && a.active && a.mobileLocal !== mobileLocal)
      : undefined;

    state.userMeta[uid] = {
      city: 'ঢাকা',
      role: 'user',
      referralCode: `EK${uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6)}`,
      referredByAffiliateId: affMatch?.id || null,
      referredByAffiliateCode: affMatch?.code || null,
      deviceId: typeof bodyObj.deviceId === 'string' ? bodyObj.deviceId : 'DEV-LOCAL-WEB',
      availablePoints: 0,
      pendingPoints: 0,
      availableBdt: 0,
      reservedBdt: 0,
      totalWithdrawnBdt: 0,
      totalEarnedBdt: 0,
      todayEarningsBdt: 0,
      todayDateKey: getDhakaToday().dateKey,
      coinsBalance: 0,
      lastActiveAt: new Date().toISOString(),
    };
    state.notifications.unshift({
      id: genId('NTF'),
      userId: uid,
      title: 'Welcome to EarnKoro',
      body: 'Your account is ready.',
      kind: 'success',
      readBy: [],
      createdAt: new Date().toISOString(),
    });
    saveState(state);
    localStorage.setItem(SESSION_KEY, uid);
    return { status: 201, data: { user: toServerUser(account, state), token: `local_${uid}` } };
  }

  if (pathname === '/api/auth/login' && upperMethod === 'POST') {
    const mobileLocal = typeof bodyObj.mobile === 'string' ? normalizeBdMobile(bodyObj.mobile) : null;
    const cleanPassword = typeof bodyObj.password === 'string' ? bodyObj.password.trim() : '';
    if (!mobileLocal || !cleanPassword) {
      return makeError('Enter your mobile number and password.', 400);
    }
    const accounts = loadAccounts();
    let account = accounts.find((a) => matchesBdMobile(a.mobileLocal, mobileLocal));
    if (!account && (await verifyAutoSeedUser(mobileLocal, cleanPassword))) {
      const uid = genId('usr');
      account = {
        uid,
        name: AUTO_USER_NAME,
        mobileLocal: AUTO_USER_MOBILE,
        mobileDisplay: formatBdMobileDisplay(AUTO_USER_MOBILE),
        salt: AUTO_USER_SALT,
        passwordHash: AUTO_USER_SHA256,
        createdAt: new Date().toISOString(),
        blocked: false,
      };
      accounts.push(account);
      saveAccounts(accounts);
      state.userMeta[uid] = {
        city: 'ঢাকা',
        role: 'user',
        referralCode: `EK${uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6).padEnd(6, '8')}`,
        referredByUid: null,
        availablePoints: 0,
        pendingPoints: 0,
        availableBdt: 0,
        reservedBdt: 0,
        totalWithdrawnBdt: 0,
        totalEarnedBdt: 0,
        todayEarningsBdt: 0,
        todayDateKey: getDhakaToday().dateKey,
        coinsBalance: 0,
        lastActiveAt: new Date().toISOString(),
      };
      state.notifications.unshift({
        id: genId('NTF'),
        userId: uid,
        title: 'Welcome to EarnKoro',
        body: 'Your account is ready.',
        kind: 'success',
        readBy: [],
        createdAt: new Date().toISOString(),
      });
    }
    if (!account) {
      return makeError('Incorrect mobile number or password.', 401);
    }
    const ok = await verifyLocalPassword(cleanPassword, account.salt, account.passwordHash);
    if (!ok) {
      return makeError('Incorrect mobile number or password.', 401);
    }
    if (account.blocked) {
      return makeError('Your account has been suspended.', 403);
    }
    state.userMeta[account.uid] = {
      ...(state.userMeta[account.uid] || {}),
      lastActiveAt: new Date().toISOString(),
    };
    saveState(state);
    localStorage.setItem(SESSION_KEY, account.uid);
    return { status: 200, data: { user: toServerUser(account, state), token: `local_${account.uid}` } };
  }

  if (pathname === '/api/auth/logout' && upperMethod === 'POST') {
    localStorage.removeItem(SESSION_KEY);
    return { status: 200, data: { ok: true } };
  }

  if (pathname === '/api/auth/me') {
    const account = getActiveUser(state);
    if (!account) return makeError('Please sign in to continue.', 401);
    const unread = state.notifications.filter(
      (n) => (n.userId === 'all' || n.userId === account.uid) && !n.readBy.includes(account.uid)
    ).length;
    return {
      status: 200,
      data: {
        user: toServerUser(account, state),
        unreadNotifications: unread,
        settings: state.settings,
        withdrawalWindow: windowInfo,
      },
    };
  }

  if (pathname === '/api/auth/profile' && upperMethod === 'PATCH') {
    const account = getActiveUser(state);
    if (!account) return makeError('Please sign in.', 401);
    const accounts = loadAccounts();
    const target = accounts.find((a) => a.uid === account.uid);
    if (target) {
      if (typeof bodyObj.name === 'string' && bodyObj.name.trim().length >= 2) {
        target.name = bodyObj.name.trim().slice(0, 80);
      }
      if (typeof bodyObj.phone === 'string' && bodyObj.phone.trim()) {
        const norm = normalizeBdMobile(bodyObj.phone);
        if (!norm) return makeError('Enter a valid Bangladesh mobile number.', 400);
        if (accounts.some((a) => a.uid !== target.uid && matchesBdMobile(a.mobileLocal, norm))) {
          return makeError('This mobile number is already registered.', 409);
        }
        target.mobileLocal = norm;
        target.mobileDisplay = formatBdMobileDisplay(norm);
      }
      saveAccounts(accounts);
    }
    if (typeof bodyObj.city === 'string' && bodyObj.city.trim()) {
      state.userMeta[account.uid] = { ...(state.userMeta[account.uid] || {}), city: bodyObj.city.trim() };
      saveState(state);
    }
    return { status: 200, data: { user: toServerUser(target || account, state) } };
  }

  if (pathname === '/api/auth/change-password' && upperMethod === 'POST') {
    const account = getActiveUser(state);
    if (!account) return makeError('Please sign in.', 401);
    const curr = typeof bodyObj.currentPassword === 'string' ? bodyObj.currentPassword.trim() : '';
    const next = typeof bodyObj.newPassword === 'string' ? bodyObj.newPassword.trim() : '';
    if (!(await verifyLocalPassword(curr, account.salt, account.passwordHash))) {
      return makeError('Current password is incorrect.', 400);
    }
    if (next.length < 4) return makeError('New password must be at least 4 characters.', 400);
    const accounts = loadAccounts();
    const target = accounts.find((a) => a.uid === account.uid);
    if (target) {
      target.salt = createLocalSalt();
      target.passwordHash = await hashLocalPassword(next, target.salt);
      saveAccounts(accounts);
    }
    return { status: 200, data: { ok: true } };
  }

  // Admin Auth (Locked Single Admin: 01970417711 / 764244)
  if (pathname === '/api/admin/status') {
    return {
      status: 200,
      data: {
        hasEnvAdmin: false,
        isClaimed: true,
        needsSetup: false,
        authenticated: isAdminAuthed(),
      },
    };
  }

  if (pathname === '/api/admin/login' && upperMethod === 'POST') {
    const valid = await verifySingleAdmin(bodyObj.mobile, bodyObj.password);
    if (!valid) return makeError('Wrong Password', 401);
    localStorage.setItem(ADMIN_SESSION_KEY, 'active');
    return { status: 200, data: { ok: true, token: 'local_admin_token' } };
  }

  if (pathname === '/api/admin/logout' && upperMethod === 'POST') {
    localStorage.removeItem(ADMIN_SESSION_KEY);
    return { status: 200, data: { ok: true } };
  }

  // Dashboard
  if (pathname === '/api/dashboard') {
    const account = getActiveUser(state);
    if (!account) return makeError('Please sign in.', 401);
    const notifications = state.notifications
      .filter((n) => n.userId === 'all' || n.userId === account.uid)
      .map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        kind: n.kind,
        read: n.readBy.includes(account.uid),
        createdAt: n.createdAt,
      }));
    const notices = state.notices.filter(
      (n) => n.published && (n.targetUserId === 'all' || n.targetUserId === account.uid)
    );
    return {
      status: 200,
      data: {
        user: toServerUser(account, state),
        settings: state.settings,
        withdrawalWindow: windowInfo,
        availableCategories: [],
        featuredTasks: state.tasks.filter((t) => t.status === 'active').slice(0, 6),
        recentTransactions: state.transactions.filter((t) => t.userId === account.uid).slice(0, 8),
        notifications,
        unreadCount: notifications.filter((n) => !n.read).length,
        activePartnerCount: 0,
        notices,
      },
    };
  }

  if (pathname === '/api/notifications/read' && upperMethod === 'POST') {
    const account = getActiveUser(state);
    if (!account) return makeError('Please sign in.', 401);
    for (const n of state.notifications) {
      if ((n.userId === 'all' || n.userId === account.uid) && !n.readBy.includes(account.uid)) {
        n.readBy.push(account.uid);
      }
    }
    saveState(state);
    return { status: 200, data: { ok: true } };
  }

  if (pathname === '/api/tasks') {
    const account = getActiveUser(state);
    if (!account) return makeError('Please sign in.', 401);
    return {
      status: 200,
      data: {
        tasks: state.tasks.filter((t) => t.status === 'active'),
        availableCategories: [],
        mySubmissions: state.submissions.filter((s) => s.userId === account.uid),
      },
    };
  }

  if (pathname === '/api/partners') {
    return { status: 200, data: { partners: state.partners } };
  }

  if (pathname === '/api/wallet') {
    const account = getActiveUser(state);
    if (!account) return makeError('Please sign in.', 401);
    return {
      status: 200,
      data: {
        user: toServerUser(account, state),
        settings: state.settings,
        transactions: state.transactions.filter((t) => t.userId === account.uid),
        conversions: state.conversions.filter((c) => c.userId === account.uid),
      },
    };
  }

  if (pathname === '/api/convert' && upperMethod === 'POST') {
    const account = getActiveUser(state);
    if (!account) return makeError('Please sign in.', 401);
    const pts = Math.floor(Number(bodyObj.points));
    const meta = state.userMeta[account.uid] || {};
    const availPts = meta.availablePoints ?? 0;
    if (!Number.isFinite(pts) || pts < 10) return makeError('Enter at least 10 points to convert.', 400);
    if (pts > availPts) return makeError('Insufficient available points.', 400);
    const rate = Math.max(1, state.settings.conversionPointsPer10Bdt || 100);
    const bdt = round2((pts / rate) * 10);
    meta.availablePoints = availPts - pts;
    meta.availableBdt = round2((meta.availableBdt ?? 0) + bdt);
    meta.totalEarnedBdt = round2((meta.totalEarnedBdt ?? 0) + bdt);
    state.userMeta[account.uid] = meta;
    const conv = {
      id: genId('CNV'),
      userId: account.uid,
      pointsDeducted: pts,
      bdtCredited: bdt,
      ratePointsPer10Bdt: rate,
      status: 'completed',
      createdAt: new Date().toISOString(),
    };
    state.conversions.unshift(conv);
    state.transactions.unshift({
      id: genId('TXN'),
      userId: account.uid,
      type: 'conversion',
      pointsDelta: -pts,
      bdtDelta: bdt,
      status: 'completed',
      note: `Converted ${pts} pts to ৳${bdt}`,
      createdAt: conv.createdAt,
    });
    saveState(state);
    return { status: 201, data: { conversion: conv, user: toServerUser(account, state) } };
  }

  if (pathname === '/api/withdrawals' && upperMethod === 'GET') {
    const account = getActiveUser(state);
    if (!account) return makeError('Please sign in.', 401);
    const mine = state.withdrawals.filter((w) => w.userId === account.uid);
    return {
      status: 200,
      data: {
        user: toServerUser(account, state),
        settings: state.settings,
        withdrawalWindow: windowInfo,
        hasThisMonthRequest: mine.some((w) => w.monthKey === windowInfo.monthKey && w.status !== 'rejected'),
        withdrawals: mine,
      },
    };
  }

  if (pathname === '/api/withdrawals' && upperMethod === 'POST') {
    const account = getActiveUser(state);
    if (!account) return makeError('Please sign in.', 401);
    if (!windowInfo.isOpen) return makeError(`Withdrawal window is closed. Next opens ${windowInfo.nextOpenLabelEn}.`, 403);
    const methodName = bodyObj.method === 'Nagad' ? 'Nagad' : 'bKash';
    const accNum = typeof bodyObj.accountNumber === 'string' ? normalizeBdMobile(bodyObj.accountNumber) : null;
    const amt = round2(Number(bodyObj.amountBdt));
    const meta = state.userMeta[account.uid] || {};
    if (!accNum) return makeError('Enter a valid recipient mobile number.', 400);
    if (!Number.isFinite(amt) || amt < state.settings.minWithdrawBdt) {
      return makeError(`Minimum withdrawal is ৳${state.settings.minWithdrawBdt}.`, 400);
    }
    if (amt > (meta.availableBdt ?? 0)) return makeError('Insufficient available BDT balance.', 400);
    meta.availableBdt = round2((meta.availableBdt ?? 0) - amt);
    meta.reservedBdt = round2((meta.reservedBdt ?? 0) + amt);
    state.userMeta[account.uid] = meta;
    const wd = {
      id: genId('WDR'),
      userId: account.uid,
      monthKey: windowInfo.monthKey,
      method: methodName,
      accountNumber: accNum,
      amountBdt: amt,
      feeBdt: 0,
      netBdt: amt,
      status: 'pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    state.withdrawals.unshift(wd);
    saveState(state);
    return { status: 201, data: { withdrawal: wd, user: toServerUser(account, state) } };
  }

  if (pathname === '/api/agent') {
    const account = getActiveUser(state);
    if (!account) return makeError('Please sign in.', 401);
    const u = toServerUser(account, state);
    return {
      status: 200,
      data: {
        referralCode: u.referralCode,
        referralLink: `/?ref=${u.referralCode}`,
        role: u.role,
        agentSharePct: state.settings.agentSharePct,
        referralCount: 0,
        totalCommissionBdt: 0,
        referrals: [],
        commissions: [],
      },
    };
  }

  // Affiliate Partner Auth & Portal (localStorage fallback)
  if (pathname === '/api/affiliate/login' && upperMethod === 'POST') {
    const mobileLocal = typeof bodyObj.mobile === 'string' ? normalizeBdMobile(bodyObj.mobile) : null;
    const password = typeof bodyObj.password === 'string' ? bodyObj.password.trim() : '';
    let aff = mobileLocal
      ? state.affiliatePartners.find((a) => matchesBdMobile(a.mobileLocal, mobileLocal))
      : undefined;
    if (
      !aff &&
      mobileLocal &&
      (await verifyAutoSeedUser(mobileLocal, password)) &&
      state.affiliatePartners.length < MAX_AFFILIATES
    ) {
      aff = {
        id: genId('AFF'),
        name: AUTO_USER_NAME,
        mobileLocal: AUTO_USER_MOBILE,
        mobileDisplay: formatBdMobileDisplay(AUTO_USER_MOBILE),
        code: AUTO_USER_AFFILIATE_CODE,
        salt: AUTO_USER_SALT,
        passwordHash: AUTO_USER_SHA256,
        commissionPct: 10,
        totalCommissionBdt: 0,
        availableBalanceBdt: 0,
        reservedBalanceBdt: 0,
        totalWithdrawnBdt: 0,
        active: true,
        notes: 'Auto-created default affiliate partner account',
        createdAt: new Date().toISOString(),
        lastLoginAt: null,
      };
      state.affiliatePartners.push(aff);
    }
    if (!aff || !(await verifyLocalPassword(password, aff.salt, aff.passwordHash))) {
      return makeError('মোবাইল নম্বর বা পাসওয়ার্ড ভুল। (Incorrect mobile number or password.)', 401);
    }
    if (!aff.active) return makeError('আপনার অ্যাফিলিয়েট অ্যাকাউন্টটি সাময়িকভাবে বন্ধ আছে।', 403);
    aff.lastLoginAt = new Date().toISOString();
    saveState(state);
    localStorage.setItem(AFFILIATE_SESSION_KEY, aff.id);
    return { status: 200, data: { affiliate: getPublicAffiliate(aff), token: `local_aff_${aff.id}` } };
  }

  if (pathname === '/api/affiliate/logout' && upperMethod === 'POST') {
    localStorage.removeItem(AFFILIATE_SESSION_KEY);
    return { status: 200, data: { ok: true } };
  }

  if (pathname === '/api/affiliate/me') {
    const aff = getActiveAffiliate(state);
    if (!aff) return makeError('Please sign in to your Affiliate Partner account.', 401);
    return {
      status: 200,
      data: {
        affiliate: getPublicAffiliate(aff),
        whatsappNumber: state.settings.affiliateWhatsappNumber || '',
        minWithdrawBdt: state.settings.affiliateMinWithdrawBdt || 100,
      },
    };
  }

  if (pathname === '/api/affiliate/dashboard') {
    const aff = getActiveAffiliate(state);
    if (!aff) return makeError('Unauthorized', 401);
    const members = loadAccounts().filter((acc) => state.userMeta[acc.uid]?.referredByAffiliateId === aff.id);
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const activeMembers = members.filter((m) => {
      const lt = state.userMeta[m.uid]?.lastTaskAt;
      return lt ? new Date(lt).getTime() >= cutoff : false;
    }).length;
    return {
      status: 200,
      data: {
        affiliate: getPublicAffiliate(aff),
        referralLink: `/?ref=${aff.code}`,
        stats: {
          totalMembers: members.length,
          activeMembers,
          inactiveMembers: members.length - activeMembers,
          totalCommissionBdt: round2(aff.totalCommissionBdt),
          availableBalanceBdt: round2(aff.availableBalanceBdt),
          reservedBalanceBdt: round2(aff.reservedBalanceBdt),
          totalWithdrawnBdt: round2(aff.totalWithdrawnBdt),
          commissionPct: aff.commissionPct,
        },
        recentCommissions: state.affiliateCommissions.filter((c) => c.affiliateId === aff.id).slice(0, 20),
        whatsappNumber: state.settings.affiliateWhatsappNumber || '',
        minWithdrawBdt: state.settings.affiliateMinWithdrawBdt || 100,
        unreadAdminReplies: state.affiliateMessages.filter((m) => m.affiliateId === aff.id && m.sender === 'admin' && !m.readByAffiliate).length,
      },
    };
  }

  if (pathname === '/api/affiliate/members') {
    const aff = getActiveAffiliate(state);
    if (!aff) return makeError('Unauthorized', 401);
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const rows = loadAccounts()
      .filter((acc) => state.userMeta[acc.uid]?.referredByAffiliateId === aff.id)
      .map((acc) => {
        const meta = state.userMeta[acc.uid] || {};
        const isActive = meta.lastTaskAt ? new Date(meta.lastTaskAt).getTime() >= cutoff : false;
        return {
          uid: acc.uid,
          name: acc.name,
          mobile: acc.mobileLocal,
          joinedAt: acc.createdAt,
          lastTaskAt: meta.lastTaskAt || null,
          totalEarnedBdt: round2(meta.totalEarnedBdt ?? 0),
          status: isActive ? 'active' : 'inactive',
        };
      });
    const statusFilter = params.get('status') || 'all';
    const q = (params.get('q') || '').trim().toLowerCase();
    const filtered = rows.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q && !r.name.toLowerCase().includes(q) && !r.mobile.includes(q)) return false;
      return true;
    });
    const active = rows.filter((r) => r.status === 'active').length;
    return { status: 200, data: { members: filtered, counts: { total: rows.length, active, inactive: rows.length - active } } };
  }

  if (pathname === '/api/affiliate/withdrawals' && upperMethod === 'GET') {
    const aff = getActiveAffiliate(state);
    if (!aff) return makeError('Unauthorized', 401);
    return {
      status: 200,
      data: {
        affiliate: getPublicAffiliate(aff),
        minWithdrawBdt: state.settings.affiliateMinWithdrawBdt || 100,
        withdrawals: state.affiliateWithdrawals.filter((w) => w.affiliateId === aff.id),
      },
    };
  }

  if (pathname === '/api/affiliate/withdrawals' && upperMethod === 'POST') {
    const aff = getActiveAffiliate(state);
    if (!aff) return makeError('Unauthorized', 401);
    const amt = round2(Number(bodyObj.amountBdt));
    const min = state.settings.affiliateMinWithdrawBdt || 100;
    const accNum = typeof bodyObj.accountNumber === 'string' ? normalizeBdMobile(bodyObj.accountNumber) : null;
    if (!accNum) return makeError('সঠিক মোবাইল নম্বর দিন।', 400);
    if (!Number.isFinite(amt) || amt < min) return makeError(`সর্বনিম্ন উত্তোলন ৳${min}।`, 400);
    if (amt > aff.availableBalanceBdt) return makeError('পর্যাপ্ত ব্যালেন্স নেই।', 400);
    aff.availableBalanceBdt = round2(aff.availableBalanceBdt - amt);
    aff.reservedBalanceBdt = round2(aff.reservedBalanceBdt + amt);
    const wd = {
      id: genId('AFWDR'),
      affiliateId: aff.id,
      method: bodyObj.method === 'Nagad' || bodyObj.method === 'Rocket' ? bodyObj.method : 'bKash',
      accountNumber: accNum,
      amountBdt: amt,
      status: 'pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    state.affiliateWithdrawals.unshift(wd);
    saveState(state);
    return { status: 201, data: { withdrawal: wd, affiliate: getPublicAffiliate(aff) } };
  }

  if (pathname === '/api/affiliate/support') {
    const aff = getActiveAffiliate(state);
    if (!aff) return makeError('Unauthorized', 401);
    const messages = state.affiliateMessages.filter((m) => m.affiliateId === aff.id);
    for (const m of messages) {
      if (m.sender === 'admin') m.readByAffiliate = true;
    }
    saveState(state);
    return {
      status: 200,
      data: {
        whatsappNumber: state.settings.affiliateWhatsappNumber || '',
        messages,
      },
    };
  }

  if (pathname === '/api/affiliate/support/messages' && upperMethod === 'POST') {
    const aff = getActiveAffiliate(state);
    if (!aff) return makeError('Unauthorized', 401);
    const text = typeof bodyObj.text === 'string' ? bodyObj.text.trim().slice(0, 1500) : '';
    if (!text) return makeError('মেসেজ লিখুন।', 400);
    const msg = {
      id: genId('AFMSG'),
      affiliateId: aff.id,
      sender: 'affiliate',
      text,
      readByAdmin: false,
      readByAffiliate: true,
      createdAt: new Date().toISOString(),
    };
    state.affiliateMessages.push(msg);
    saveState(state);
    return { status: 201, data: { message: msg } };
  }

  // Admin Overview & Management
  if (pathname.startsWith('/api/admin/')) {
    if (!isAdminAuthed()) return makeError('Admin authentication required.', 403);

    if (pathname === '/api/admin/overview') {
      const accounts = loadAccounts();
      const users = accounts.map((a) => toServerUser(a, state));
      return {
        status: 200,
        data: {
          stats: {
            totalUsers: users.length,
            activeUsers: users.filter((u) => !u.blocked).length,
            totalVerifiedRevenueBdt: 0,
            totalUserRewardsBdt: round2(users.reduce((s, u) => s + u.totalEarnedBdt, 0)),
            totalAgentCommissionsBdt: 0,
            pendingSubmissions: state.submissions.filter((s) => s.status === 'pending_review').length,
            pendingWithdrawals: state.withdrawals.filter((w) => w.status === 'pending').length,
            platformExpensesBdt: state.settings.platformExpensesBdt,
            netEarningsBdt: 0,
          },
          users,
          tasks: state.tasks,
          submissions: state.submissions,
          withdrawals: state.withdrawals,
          commissions: [],
          partners: state.partners,
          transactions: state.transactions,
          auditLogs: state.auditLogs,
          fraudFlags: {
            duplicateDevices: [],
            blockedUsers: users.filter((u) => u.blocked).map((u) => ({ uid: u.uid, name: u.name, mobileLocal: u.mobileLocal })),
            rejectedSubmissions: 0,
            reversedPostbacks: 0,
          },
          settings: state.settings,
          notices: state.notices,
          withdrawalWindow: windowInfo,
        },
      };
    }

    if (pathname === '/api/admin/social-overview') {
      return {
        status: 200,
        data: {
          posts: [],
          comments: [],
          reports: [],
          calls: [],
          callTransactions: [],
          liveStreams: [],
          mediaStatus: { rtcConfigured: false, rtcProvider: 'none', liveConfigured: false, liveProvider: 'none' },
          socialSettings: {
            audioCallPointsPerMin: state.settings.audioCallPointsPerMin,
            videoCallPointsPerMin: state.settings.videoCallPointsPerMin,
            liveStreamMaxMinutes: state.settings.liveStreamMaxMinutes,
            liveStreamMaxConcurrent: state.settings.liveStreamMaxConcurrent,
            paymentGuaranteeConfirmed: state.settings.paymentGuaranteeConfirmed,
          },
          dismissedAlerts: state.dismissedAlerts,
        },
      };
    }

    if (pathname === '/api/admin/affiliates' && upperMethod === 'GET') {
      return {
        status: 200,
        data: {
          partners: state.affiliatePartners.map((a) => ({
            ...getPublicAffiliate(a),
            totalMembers: loadAccounts().filter((acc) => state.userMeta[acc.uid]?.referredByAffiliateId === a.id).length,
            activeMembers: 0,
            inactiveMembers: 0,
            unreadMessages: state.affiliateMessages.filter((m) => m.affiliateId === a.id && m.sender === 'affiliate' && !m.readByAdmin).length,
          })),
          maxPartners: MAX_AFFILIATES,
          withdrawals: state.affiliateWithdrawals,
          messages: state.affiliateMessages,
          commissions: state.affiliateCommissions,
          settings: {
            affiliateWhatsappNumber: state.settings.affiliateWhatsappNumber || '',
            affiliateMinWithdrawBdt: state.settings.affiliateMinWithdrawBdt || 100,
          },
        },
      };
    }

    if (pathname === '/api/admin/affiliates' && upperMethod === 'POST') {
      if (state.affiliatePartners.length >= MAX_AFFILIATES) {
        return makeError(`Maximum ${MAX_AFFILIATES} Affiliate Partner accounts are allowed.`, 409);
      }
      const name = typeof bodyObj.name === 'string' ? bodyObj.name.trim() : '';
      const mobileLocal = typeof bodyObj.mobile === 'string' ? normalizeBdMobile(bodyObj.mobile) : null;
      const code = typeof bodyObj.code === 'string' ? bodyObj.code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
      const pw = typeof bodyObj.password === 'string' ? bodyObj.password.trim() : '';
      if (!name || !mobileLocal || code.length < 4 || pw.length < 6) {
        return makeError('Fill in name, valid mobile, code (4+ chars), and password (6+ chars).', 400);
      }
      const salt = createLocalSalt();
      const aff: LocalAffiliate = {
        id: genId('aff'),
        name,
        mobileLocal,
        mobileDisplay: formatBdMobileDisplay(mobileLocal),
        code,
        salt,
        passwordHash: await hashLocalPassword(pw, salt),
        commissionPct: Number(bodyObj.commissionPct) || 10,
        totalCommissionBdt: 0,
        availableBalanceBdt: 0,
        reservedBalanceBdt: 0,
        totalWithdrawnBdt: 0,
        active: true,
        notes: typeof bodyObj.notes === 'string' ? bodyObj.notes : '',
        createdAt: new Date().toISOString(),
        lastLoginAt: null,
      };
      state.affiliatePartners.push(aff);
      saveState(state);
      return { status: 201, data: { partner: getPublicAffiliate(aff) } };
    }

    if (pathname === '/api/admin/affiliates/settings' && upperMethod === 'PATCH') {
      if (typeof bodyObj.affiliateWhatsappNumber === 'string') {
        state.settings.affiliateWhatsappNumber = bodyObj.affiliateWhatsappNumber.replace(/\D/g, '');
      }
      if (bodyObj.affiliateMinWithdrawBdt !== undefined) {
        state.settings.affiliateMinWithdrawBdt = Math.max(10, Number(bodyObj.affiliateMinWithdrawBdt) || 100);
      }
      saveState(state);
      return {
        status: 200,
        data: {
          settings: {
            affiliateWhatsappNumber: state.settings.affiliateWhatsappNumber,
            affiliateMinWithdrawBdt: state.settings.affiliateMinWithdrawBdt,
          },
        },
      };
    }

    if (pathname === '/api/admin/settings' && upperMethod === 'PATCH') {
      state.settings = { ...state.settings, ...bodyObj };
      saveState(state);
      return { status: 200, data: { settings: state.settings } };
    }

    if (pathname === '/api/admin/notices' && upperMethod === 'POST') {
      const nowIso = new Date().toISOString();
      const notice: LocalNotice = {
        id: genId('ntc'),
        title: String(bodyObj.title || ''),
        body: String(bodyObj.body || ''),
        paymentDateText: String(bodyObj.paymentDateText || ''),
        eligibilityText: String(bodyObj.eligibilityText || ''),
        targetUserId: String(bodyObj.targetUserId || 'all'),
        published: Boolean(bodyObj.published ?? true),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      state.notices.unshift(notice);
      saveState(state);
      return { status: 201, data: { notice } };
    }

    if (pathname.startsWith('/api/admin/notices/') && upperMethod === 'PATCH') {
      const id = decodeURIComponent(pathname.split('/').pop() || '');
      const n = state.notices.find((x) => x.id === id);
      if (n) {
        Object.assign(n, bodyObj, { updatedAt: new Date().toISOString() });
        saveState(state);
        return { status: 200, data: { notice: n } };
      }
    }

    if (pathname.startsWith('/api/admin/notices/') && upperMethod === 'DELETE') {
      const id = decodeURIComponent(pathname.split('/').pop() || '');
      state.notices = state.notices.filter((x) => x.id !== id);
      saveState(state);
      return { status: 200, data: { ok: true } };
    }

    if (pathname === '/api/admin/notifications' && upperMethod === 'POST') {
      state.notifications.unshift({
        id: genId('NTF'),
        userId: String(bodyObj.userId || 'all'),
        title: String(bodyObj.title || ''),
        body: String(bodyObj.body || ''),
        kind: bodyObj.kind === 'warning' || bodyObj.kind === 'success' ? bodyObj.kind : 'info',
        readBy: [],
        createdAt: new Date().toISOString(),
      });
      saveState(state);
      return { status: 201, data: { ok: true } };
    }

    return { status: 200, data: { ok: true } };
  }

  // Safe empty fallbacks for social / messaging / calls / live on static hosting
  if (pathname === '/api/messages/unread-count') return { status: 200, data: { count: 0 } };
  if (pathname === '/api/messages/conversations') return { status: 200, data: { conversations: [] } };
  if (pathname === '/api/live') {
    return {
      status: 200,
      data: { liveConfigured: false, liveProvider: 'none', canGoLive: false, maxMinutes: 60, maxConcurrent: 5, streams: [] },
    };
  }
  if (pathname === '/api/calls/config') {
    return {
      status: 200,
      data: {
        audioCallPointsPerMin: state.settings.audioCallPointsPerMin,
        videoCallPointsPerMin: state.settings.videoCallPointsPerMin,
        rtcConfigured: false,
        rtcProvider: 'none',
        liveConfigured: false,
        liveProvider: 'none',
      },
    };
  }
  if (pathname === '/api/calls/history') return { status: 200, data: { calls: [] } };
  if (pathname === '/api/posts') return { status: 200, data: { posts: [], total: 0, hasMore: false } };
  if (pathname === '/api/users/directory') return { status: 200, data: { users: [] } };

  return { status: 200, data: { ok: true } };
}

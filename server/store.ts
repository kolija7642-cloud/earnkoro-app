import fs from 'fs';
import path from 'path';
import type {
  DbAffiliatePartner,
  DbNotice,
  DbPartnerConfig,
  DbSettings,
  DbTransaction,
  DbUser,
  EarnKoroDatabase,
} from './types';
import { generateId, getDhakaNow, round2 } from './security';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'earnkoro-db.json');

export const SINGLE_ADMIN_MOBILE = '01970417711';
export const SINGLE_ADMIN_CONFIG = {
  mobileLocal: SINGLE_ADMIN_MOBILE,
  salt: '71f3f2795d76b0d5777b8a60757a73ff',
  passwordHash:
    'bd3e6dab0cffdb04db25cc7d34486f2777194ff83cb63eba28ae38fffb56d4ae5a973cded3e9e7e8aa4f708785fb9fcaaea2eda59a719ac4f7ebaa535b65a087',
  claimedAt: '2026-12-21T00:00:00.000Z',
};

// Pre-hashed seed config for default user / affiliate account (no plaintext password in code)
export const AUTO_USER_SEED_CONFIG = {
  mobileLocal: '01354848807',
  name: 'EarnKoro Demo Member',
  affiliateCode: 'EKDEMO10',
  salt: '7901d275c072f28049882170aa42e69d',
  passwordHash:
    '66e2600ac2fedfe23896ce4835bc5831d3ae80305ba9a9ab0378d30fc8d2b66c76e6f96671a43240256b5c3962877d3ad5a6e5a4ef074810fc00adc6050046e9',
};

export const DEFAULT_PARTNERS: DbPartnerConfig[] = [
  {
    id: 'cpx_research',
    name: 'CPX Research',
    type: 'survey',
    enabledByAdmin: false,
    cashConvertibleAllowed: false,
    supportedCountries: ['BD', 'IN', 'GB', 'US', 'CA', 'AU'],
    requiredEnvVars: ['CPX_APP_ID', 'CPX_SECURE_HASH_SECRET'],
    notes: 'Requires approved publisher account. Verify cash-conversion permission in partner agreement.',
  },
  {
    id: 'bitlabs',
    name: 'BitLabs',
    type: 'survey',
    enabledByAdmin: false,
    cashConvertibleAllowed: false,
    supportedCountries: ['BD', 'IN', 'GB', 'US', 'CA', 'AU'],
    requiredEnvVars: ['BITLABS_API_TOKEN', 'BITLABS_SECRET_KEY', 'BITLABS_S2S_KEY'],
    notes: 'Live surveys via BitLabs REST API v2 with HMAC-SHA1 S2S callback verification.',
  },
  {
    id: 'theoremreach',
    name: 'TheoremReach',
    type: 'survey',
    enabledByAdmin: false,
    cashConvertibleAllowed: false,
    supportedCountries: ['BD', 'GB', 'US', 'CA', 'AU'],
    requiredEnvVars: ['THEOREMREACH_API_KEY', 'THEOREMREACH_SECRET_KEY'],
    notes: 'Supports completion and partial disqualification callbacks when approved.',
  },
  {
    id: 'inbrain',
    name: 'inBrain',
    type: 'survey',
    enabledByAdmin: false,
    cashConvertibleAllowed: false,
    supportedCountries: ['BD', 'GB', 'US', 'CA', 'AU'],
    requiredEnvVars: ['INBRAIN_API_KEY', 'INBRAIN_CALLBACK_SECRET'],
    notes: 'Enable only after written partner approval for rewards apps.',
  },
  {
    id: 'ayet_studios',
    name: 'ayeT Studios',
    type: 'offerwall',
    enabledByAdmin: false,
    cashConvertibleAllowed: false,
    supportedCountries: ['BD', 'IN', 'GB', 'US', 'CA', 'AU'],
    requiredEnvVars: ['AYET_API_KEY', 'AYET_POSTBACK_SECRET'],
    notes: 'Configure postback URL and IP allowlist after approval.',
  },
  {
    id: 'lootably',
    name: 'Lootably',
    type: 'offerwall',
    enabledByAdmin: false,
    cashConvertibleAllowed: false,
    supportedCountries: ['BD', 'IN', 'GB', 'US', 'CA', 'AU'],
    requiredEnvVars: ['LOOTABLY_PLACEMENT_ID', 'LOOTABLY_POSTBACK_SECRET'],
    notes: 'Verify SHA-256 hash on every postback and handle chargeback reversals.',
  },
  {
    id: 'adgem',
    name: 'AdGem',
    type: 'offerwall',
    enabledByAdmin: false,
    cashConvertibleAllowed: false,
    supportedCountries: ['BD', 'IN', 'GB', 'US', 'CA', 'AU'],
    requiredEnvVars: ['ADGEM_APP_ID', 'ADGEM_POSTBACK_SECRET'],
    notes: 'Supports offer conversions with deduplicated transaction IDs.',
  },
  {
    id: 'offerwall_gg',
    name: 'Offerwall.gg',
    type: 'hybrid',
    enabledByAdmin: false,
    cashConvertibleAllowed: false,
    supportedCountries: ['BD', 'IN', 'GB', 'US', 'CA', 'AU'],
    requiredEnvVars: ['OFFERWALL_GG_API_KEY', 'OFFERWALL_GG_SECRET'],
    notes: 'Review cash-out policy and approval status prior to enabling.',
  },
];

export const DEFAULT_SETTINGS: DbSettings = {
  conversionPointsPer10Bdt: 100, // 100 pts = 10 BDT (1 pt = 0.10 BDT)
  minWithdrawBdt: 100,
  withdrawFeeBdt: 0,
  withdrawFeePct: 0,
  withdrawWindowStartDay: 10,
  withdrawWindowEndDay: 15,
  withdrawEnabled: true,
  userSharePct: 40,
  agentSharePct: 5,
  platformSharePct: 55,
  noAgentPolicy: 'platform',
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
  affiliateWhatsappNumber: process.env.AFFILIATE_WHATSAPP_NUMBER || '',
  affiliateMinWithdrawBdt: 100,
};

export function createDefaultNotice(): DbNotice {
  const nowIso = new Date().toISOString();
  return {
    id: 'notice_default_payment_trust',
    title: '📢 EarnKoro — পেমেন্ট ও আস্থা নিয়ে বিশেষ নোটিশ',
    body: [
      'প্রিয় EarnKoro পরিবারের সদস্যরা,',
      '',
      'আপনাদের সময়, পরিশ্রম ও বিশ্বাস আমাদের কাছে অমূল্য। ইনশাআল্লাহ, আপনাদের সহযোগিতায় EarnKoro-কে বাংলাদেশের একটি বড় ও বিশ্বস্ত আয়ের প্ল্যাটফর্ম হিসেবে গড়ে তুলতে চাই।',
      '',
      'প্রতি মাসের ১০ থেকে ১৫ তারিখের মধ্যে পেমেন্ট দেওয়ার পরিকল্পনা রয়েছে। মাসে অন্তত ১০ দিন নিয়ম মেনে কাজ করলে এবং পেমেন্টের শর্ত পূরণ করলে যাচাই শেষে আপনার প্রাপ্য পেমেন্ট দেওয়া হবে।',
      '',
      'আমরা চাই না কোনো সৎ ব্যবহারকারী পরিশ্রম করে নিজের প্রাপ্য না পেয়ে ফিরে যান। পেমেন্টে সমস্যা হলে এডমিন সাপোর্টে জানান।',
      '',
      'ধন্যবাদান্তে,',
      'EarnKoro Admin Team',
    ].join('\n'),
    paymentDateText: 'প্রতি মাসের ১০ থেকে ১৫ তারিখ',
    eligibilityText: 'মাসে অন্তত ১০ দিন নিয়ম মেনে কাজ করলে এবং পেমেন্টের শর্ত পূরণ করলে যাচাই শেষে পেমেন্ট দেওয়া হবে।',
    targetUserId: 'all',
    published: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function createEmptyDb(): EarnKoroDatabase {
  return {
    version: 1,
    users: [],
    sessions: [],
    tasks: [],
    submissions: [],
    videoViews: [],
    transactions: [],
    conversions: [],
    withdrawals: [],
    commissions: [],
    notifications: [],
    notices: [createDefaultNotice()],
    deviceLogins: [],
    posts: [],
    postComments: [],
    reports: [],
    blocks: [],
    messages: [],
    calls: [],
    liveStreams: [],
    liveComments: [],
    dismissedAlerts: [],
    partnerPostbacks: [],
    auditLogs: [],
    partners: DEFAULT_PARTNERS.map((p) => ({ ...p, supportedCountries: [...p.supportedCountries], requiredEnvVars: [...p.requiredEnvVars] })),
    adminConfig: { ...SINGLE_ADMIN_CONFIG },
    settings: { ...DEFAULT_SETTINGS },
    verifiedRevenueBdtTotal: 0,
    affiliatePartners: [],
    affiliateSessions: [],
    affiliateCommissions: [],
    affiliateWithdrawals: [],
    affiliateMessages: [],
  };
}

let cachedDb: EarnKoroDatabase | null = null;

export function getDb(): EarnKoroDatabase {
  if (cachedDb) return cachedDb;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<EarnKoroDatabase>;
      const base = createEmptyDb();
      cachedDb = {
        ...base,
        ...parsed,
        notices: Array.isArray(parsed.notices) ? parsed.notices : [createDefaultNotice()],
        deviceLogins: Array.isArray(parsed.deviceLogins) ? parsed.deviceLogins : [],
        posts: Array.isArray(parsed.posts) ? parsed.posts : [],
        postComments: Array.isArray(parsed.postComments) ? parsed.postComments : [],
        reports: Array.isArray(parsed.reports) ? parsed.reports : [],
        blocks: Array.isArray(parsed.blocks) ? parsed.blocks : [],
        messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        calls: Array.isArray(parsed.calls) ? parsed.calls : [],
        liveStreams: Array.isArray(parsed.liveStreams) ? parsed.liveStreams : [],
        liveComments: Array.isArray(parsed.liveComments) ? parsed.liveComments : [],
        dismissedAlerts: Array.isArray(parsed.dismissedAlerts) ? parsed.dismissedAlerts : [],
        affiliatePartners: Array.isArray(parsed.affiliatePartners) ? parsed.affiliatePartners : [],
        affiliateSessions: Array.isArray(parsed.affiliateSessions) ? parsed.affiliateSessions : [],
        affiliateCommissions: Array.isArray(parsed.affiliateCommissions) ? parsed.affiliateCommissions : [],
        affiliateWithdrawals: Array.isArray(parsed.affiliateWithdrawals) ? parsed.affiliateWithdrawals : [],
        affiliateMessages: Array.isArray(parsed.affiliateMessages) ? parsed.affiliateMessages : [],
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
        partners: Array.isArray(parsed.partners) && parsed.partners.length > 0
          ? DEFAULT_PARTNERS.map((def) => {
              const saved = parsed.partners!.find((p) => p.id === def.id);
              return saved ? { ...def, ...saved, requiredEnvVars: def.requiredEnvVars } : { ...def };
            })
          : base.partners,
        adminConfig: { ...SINGLE_ADMIN_CONFIG },
      };
      return cachedDb;
    }
  } catch (err) {
    console.error('Failed to read database file, starting fresh:', err);
  }
  cachedDb = createEmptyDb();
  persistDb();
  return cachedDb;
}

export function persistDb(): void {
  const db = cachedDb || createEmptyDb();
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function isPartnerEnvConfigured(partner: DbPartnerConfig): {
  configured: boolean;
  missingVars: string[];
} {
  const missingVars = partner.requiredEnvVars.filter((envName) => {
    const val = process.env[envName];
    return !val || val.trim().length === 0;
  });
  return { configured: missingVars.length === 0, missingVars };
}

export function getPublicUser(user: DbUser) {
  const d = getDhakaNow();
  const todayEarningsBdt = user.todayDateKey === d.dateKey ? user.todayEarningsBdt : 0;
  return {
    uid: user.uid,
    name: user.name,
    mobileLocal: user.mobileLocal,
    mobileDisplay: user.mobileDisplay,
    city: user.city,
    role: user.role,
    referralCode: user.referralCode,
    referredByUid: user.referredByUid,
    referredByAffiliateCode: user.referredByAffiliateCode || null,
    deviceId: user.deviceId,
    availablePoints: user.availablePoints,
    pendingPoints: user.pendingPoints,
    availableBdt: round2(user.availableBdt),
    reservedBdt: round2(user.reservedBdt),
    totalWithdrawnBdt: round2(user.totalWithdrawnBdt),
    totalEarnedBdt: round2(user.totalEarnedBdt),
    todayEarningsBdt: round2(todayEarningsBdt),
    coinsBalance: user.coinsBalance,
    blocked: user.blocked,
    avatarUrl: user.avatarUrl || '',
    bio: user.bio || '',
    canGoLive: Boolean(user.canGoLive),
    createdAt: user.createdAt,
    lastActiveAt: user.lastActiveAt,
    lastTaskAt: user.lastTaskAt || null,
  };
}

export function getPublicProfileSummary(user: DbUser) {
  return {
    uid: user.uid,
    name: user.name,
    avatarUrl: user.avatarUrl || '',
    bio: user.bio || '',
    canGoLive: Boolean(user.canGoLive),
    blocked: user.blocked,
    createdAt: user.createdAt,
  };
}

export function getConversationKey(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('__');
}

export function isBlockedEitherWay(db: EarnKoroDatabase, uidA: string, uidB: string): {
  blocked: boolean;
  byMe: boolean;
  byOther: boolean;
} {
  const byMe = db.blocks.some((b) => b.blockerId === uidA && b.blockedId === uidB);
  const byOther = db.blocks.some((b) => b.blockerId === uidB && b.blockedId === uidA);
  return { blocked: byMe || byOther, byMe, byOther };
}

export function getMediaProviderStatus(): {
  rtcConfigured: boolean;
  rtcProvider: string;
  liveConfigured: boolean;
  liveProvider: string;
} {
  const hasLiveKit = Boolean(
    process.env.LIVEKIT_URL?.trim() &&
      process.env.LIVEKIT_API_KEY?.trim() &&
      process.env.LIVEKIT_API_SECRET?.trim()
  );
  const hasAgora = Boolean(
    process.env.AGORA_APP_ID?.trim() && process.env.AGORA_APP_CERTIFICATE?.trim()
  );
  const hasTurn = Boolean(
    process.env.TURN_SERVER_URL?.trim() &&
      process.env.TURN_SERVER_USERNAME?.trim() &&
      process.env.TURN_SERVER_CREDENTIAL?.trim()
  );
  const hasMux = Boolean(process.env.MUX_TOKEN_ID?.trim() && process.env.MUX_TOKEN_SECRET?.trim());

  const rtcProvider = hasLiveKit ? 'LiveKit' : hasAgora ? 'Agora' : hasTurn ? 'TURN/WebRTC' : 'none';
  const liveProvider = hasLiveKit ? 'LiveKit' : hasAgora ? 'Agora' : hasMux ? 'Mux' : 'none';

  return {
    rtcConfigured: hasLiveKit || hasAgora || hasTurn,
    rtcProvider,
    liveConfigured: hasLiveKit || hasAgora || hasMux,
    liveProvider,
  };
}

export function calculateRevenueSplit(
  grossRevenueBdt: number,
  userSharePct: number,
  agentSharePct: number,
  platformSharePct: number,
  hasEligibleAgent: boolean,
  conversionPointsPer10Bdt: number
): {
  userBdt: number;
  userPoints: number;
  agentBdt: number;
  platformBdt: number;
} {
  const revenue = Math.max(0, round2(grossRevenueBdt));
  const safeUserPct = Math.max(0, Math.min(100, userSharePct));
  const safeAgentPct = Math.max(0, Math.min(100 - safeUserPct, agentSharePct));
  const userBdt = round2((revenue * safeUserPct) / 100);
  const pointsPerBdt = conversionPointsPer10Bdt / 10; // default 100/10 = 10 pts per 1 BDT
  const userPoints = Math.floor(userBdt * pointsPerBdt);
  const agentBdt = hasEligibleAgent ? round2((revenue * safeAgentPct) / 100) : 0;
  // Unassigned agent share stays in platform account
  const platformBdt = round2(Math.max(0, revenue - userBdt - agentBdt));
  return { userBdt, userPoints, agentBdt, platformBdt };
}

export function appendTransaction(
  db: EarnKoroDatabase,
  tx: Omit<DbTransaction, 'id' | 'createdAt'>
): DbTransaction {
  const entry: DbTransaction = {
    ...tx,
    id: generateId('TXN'),
    createdAt: new Date().toISOString(),
  };
  db.transactions.unshift(entry);
  return entry;
}

export function appendNotification(
  db: EarnKoroDatabase,
  userId: string,
  title: string,
  body: string,
  kind: 'info' | 'success' | 'warning' = 'info'
) {
  db.notifications.unshift({
    id: generateId('NTF'),
    userId,
    title,
    body,
    kind,
    readBy: [],
    createdAt: new Date().toISOString(),
  });
}

export function appendAuditLog(
  db: EarnKoroDatabase,
  actorId: string,
  action: string,
  target: string,
  details: string
) {
  db.auditLogs.unshift({
    id: generateId('AUD'),
    actorId,
    action,
    target,
    details,
    createdAt: new Date().toISOString(),
  });
  if (db.auditLogs.length > 500) {
    db.auditLogs = db.auditLogs.slice(0, 500);
  }
}

export function touchTodayEarnings(user: DbUser, addedBdt: number) {
  const d = getDhakaNow();
  if (user.todayDateKey !== d.dateKey) {
    user.todayDateKey = d.dateKey;
    user.todayEarningsBdt = 0;
  }
  user.todayEarningsBdt = round2(Math.max(0, user.todayEarningsBdt + addedBdt));
}

export function getPublicAffiliate(aff: DbAffiliatePartner) {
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

/**
 * Automatically credits 10% (or partner's configured commissionPct) to the
 * Affiliate Partner whenever a referred EarnKoro user earns money from a task.
 * Idempotent per (affiliateId, sourceType, sourceId).
 */
export function creditAffiliateCommission(
  db: EarnKoroDatabase,
  user: DbUser,
  userEarnedBdt: number,
  sourceType: 'task' | 'video' | 'partner',
  sourceId: string
): number {
  const nowIso = new Date().toISOString();
  user.lastTaskAt = nowIso;

  const earned = round2(Math.max(0, userEarnedBdt));
  if (earned <= 0) return 0;

  if (!Array.isArray(db.affiliatePartners)) db.affiliatePartners = [];
  if (!Array.isArray(db.affiliateCommissions)) db.affiliateCommissions = [];

  const affiliate =
    (user.referredByAffiliateId
      ? db.affiliatePartners.find((a) => a.id === user.referredByAffiliateId)
      : undefined) ||
    (user.referredByAffiliateCode
      ? db.affiliatePartners.find(
          (a) => a.code.toUpperCase() === user.referredByAffiliateCode!.toUpperCase()
        )
      : undefined);

  if (!affiliate || !affiliate.active) return 0;

  // Idempotency guard so a task/video/postback can never credit twice
  const alreadyCredited = db.affiliateCommissions.some(
    (c) => c.affiliateId === affiliate.id && c.sourceType === sourceType && c.sourceId === sourceId
  );
  if (alreadyCredited) return 0;

  const pct = Math.max(0, Math.min(50, affiliate.commissionPct || 10));
  const commissionBdt = round2((earned * pct) / 100);
  if (commissionBdt <= 0) return 0;

  affiliate.totalCommissionBdt = round2(affiliate.totalCommissionBdt + commissionBdt);
  affiliate.availableBalanceBdt = round2(affiliate.availableBalanceBdt + commissionBdt);

  db.affiliateCommissions.unshift({
    id: generateId('AFCOM'),
    affiliateId: affiliate.id,
    sourceUserId: user.uid,
    sourceType,
    sourceId,
    userEarnedBdt: earned,
    commissionPct: pct,
    commissionBdt,
    createdAt: nowIso,
  });

  return commissionBdt;
}

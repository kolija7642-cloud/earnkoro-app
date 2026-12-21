import fs from 'fs';
import path from 'path';
import type {
  DbPartnerConfig,
  DbSettings,
  DbTransaction,
  DbUser,
  EarnKoroDatabase,
} from './types';
import { generateId, getDhakaNow, round2 } from './security';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'earnkoro-db.json');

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
    requiredEnvVars: ['BITLABS_API_TOKEN', 'BITLABS_SECRET_KEY'],
    notes: 'Server-to-server callback must verify HMAC signature before crediting points.',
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
};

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
    partnerPostbacks: [],
    auditLogs: [],
    partners: DEFAULT_PARTNERS.map((p) => ({ ...p, supportedCountries: [...p.supportedCountries], requiredEnvVars: [...p.requiredEnvVars] })),
    adminConfig: {},
    settings: { ...DEFAULT_SETTINGS },
    verifiedRevenueBdtTotal: 0,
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
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
        partners: Array.isArray(parsed.partners) && parsed.partners.length > 0
          ? DEFAULT_PARTNERS.map((def) => {
              const saved = parsed.partners!.find((p) => p.id === def.id);
              return saved ? { ...def, ...saved, requiredEnvVars: def.requiredEnvVars } : { ...def };
            })
          : base.partners,
        adminConfig: parsed.adminConfig || {},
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
    createdAt: user.createdAt,
    lastActiveAt: user.lastActiveAt,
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

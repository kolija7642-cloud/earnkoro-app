import {
  generateReferralCode,
  getNextPayoutInfo,
  getOrCreateDeviceId,
  getTodayKey,
  POINTS_PER_100_TAKA,
} from './catalog';
import type { TransactionRecord, UserProfile, WithdrawalRecord } from './dataService';

const ACCOUNTS_KEY = 'earnkoro_local_accounts';
const SESSION_KEY = 'earnkoro_local_session';
const USER_DATA_PREFIX = 'earnkoro_user_data_';

export interface StoredAccount {
  uid: string;
  name: string;
  mobileLocal: string; // 01XXXXXXXXX
  mobileDisplay: string; // +880 1XXXXXXXXX
  salt: string;
  passwordHash: string;
  createdAt: string;
  blocked?: boolean;
}

export interface LocalUserData {
  profile: UserProfile;
  transactions: TransactionRecord[];
  withdrawals: WithdrawalRecord[];
}

export function normalizeBdMobile(raw: string): string | null {
  let cleaned = raw.trim().replace(/[\s\-+]/g, '');
  if (!/^\d+$/.test(cleaned)) {
    cleaned = cleaned.replace(/\D/g, '');
  }
  if (cleaned.startsWith('8801') && cleaned.length === 13) {
    cleaned = `0${cleaned.slice(3)}`;
  } else if (cleaned.startsWith('880')) {
    cleaned = `0${cleaned.slice(3)}`;
  } else if (cleaned.startsWith('88') && cleaned.slice(2).startsWith('01')) {
    cleaned = cleaned.slice(2);
  }
  if (cleaned.length === 12 && cleaned.startsWith('001')) {
    cleaned = cleaned.slice(1);
  }
  if (cleaned.length === 10 && cleaned.startsWith('1')) {
    cleaned = `0${cleaned}`;
  }
  if (/^01[3-9][0-9]{8}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

export function matchesBdMobile(stored: string | undefined, inputNormalized: string): boolean {
  if (!stored) return false;
  if (stored === inputNormalized) return true;
  if (stored === `+88${inputNormalized}` || stored === `88${inputNormalized}`) return true;
  return normalizeBdMobile(stored) === inputNormalized;
}

export function formatBdMobileDisplay(local: string): string {
  const clean = normalizeBdMobile(local);
  if (!clean) return local;
  return `+880 ${clean.slice(1)}`;
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic digest if Web Crypto subtle API is unavailable
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function createSalt(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint8Array(12);
    crypto.getRandomValues(arr);
    return Array.from(arr)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return Math.random().toString(36).slice(2, 14);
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

function saveSession(uid: string): void {
  localStorage.setItem(SESSION_KEY, uid);
}

export function clearLocalSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

export function findAccountByMobile(rawMobile: string): StoredAccount | null {
  const local = normalizeBdMobile(rawMobile);
  if (!local) return null;
  const accounts = loadAccounts();
  return accounts.find((a) => matchesBdMobile(a.mobileLocal, local)) || null;
}

function createDefaultUserData(account: StoredAccount): LocalUserData {
  const today = getTodayKey();
  const profile: UserProfile = {
    uid: account.uid,
    displayName: account.name,
    email: '',
    phone: account.mobileLocal,
    city: 'ঢাকা',
    referralCode: generateReferralCode(account.uid),
    referredBy: '',
    pointsBalance: 0,
    pendingTaka: 0,
    availableTaka: 0,
    totalWithdrawnTaka: 0,
    withdrawCount: 0,
    coinsBalance: 0,
    hostEarningsCoins: 0,
    singerEarningsCoins: 0,
    referralCount: 0,
    referralEarningsTaka: 0,
    streakDays: 0,
    lastCheckInDate: '',
    dailyDate: today,
    boroSurveyCount: 0,
    chotoSurveyCount: 0,
    quizSpinCount: 0,
    gamePlayCount: 0,
    videoWatchCount: 0,
    deviceBound: true,
    deviceId: getOrCreateDeviceId(),
  };
  return { profile, transactions: [], withdrawals: [] };
}

export function loadLocalUserData(account: StoredAccount): LocalUserData {
  const key = `${USER_DATA_PREFIX}${account.uid}`;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      const fresh = createDefaultUserData(account);
      saveLocalUserData(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as LocalUserData;
    const today = getTodayKey();
    const isToday = parsed.profile.dailyDate === today;
    return {
      profile: {
        ...parsed.profile,
        dailyDate: today,
        boroSurveyCount: isToday ? parsed.profile.boroSurveyCount ?? 0 : 0,
        chotoSurveyCount: isToday ? parsed.profile.chotoSurveyCount ?? 0 : 0,
        quizSpinCount: isToday ? parsed.profile.quizSpinCount ?? 0 : 0,
      },
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      withdrawals: Array.isArray(parsed.withdrawals) ? parsed.withdrawals : [],
    };
  } catch {
    return createDefaultUserData(account);
  }
}

export function saveLocalUserData(data: LocalUserData): void {
  const key = `${USER_DATA_PREFIX}${data.profile.uid}`;
  localStorage.setItem(key, JSON.stringify(data));
}

export function getActiveLocalSession(): { account: StoredAccount; data: LocalUserData } | null {
  try {
    const uid = localStorage.getItem(SESSION_KEY);
    if (!uid) return null;
    const account = loadAccounts().find((a) => a.uid === uid);
    if (!account || account.blocked) {
      clearLocalSession();
      return null;
    }
    return { account, data: loadLocalUserData(account) };
  } catch {
    return null;
  }
}

export async function createLocalAccount(input: {
  name: string;
  mobile: string;
  password: string;
}): Promise<{ ok: true; account: StoredAccount; data: LocalUserData } | { ok: false; error: string }> {
  const cleanName = input.name.trim();
  if (cleanName.length < 2) {
    return { ok: false, error: 'Enter your name (minimum 2 characters).' };
  }
  const local = normalizeBdMobile(input.mobile);
  if (!local) {
    return { ok: false, error: 'Enter a valid Bangladesh mobile number (+880 1XXXXXXXXX).' };
  }
  const cleanPassword = input.password.trim();
  if (cleanPassword.length < 4) {
    return { ok: false, error: 'Password must be at least 4 characters.' };
  }

  const accounts = loadAccounts();
  if (accounts.some((a) => matchesBdMobile(a.mobileLocal, local))) {
    return { ok: false, error: 'Account already exists, please Log In' };
  }

  const salt = createSalt();
  const passwordHash = await hashPassword(cleanPassword, salt);
  const account: StoredAccount = {
    uid: `ek_${local}_${Date.now().toString(36)}`,
    name: cleanName.slice(0, 80),
    mobileLocal: local,
    mobileDisplay: formatBdMobileDisplay(local),
    salt,
    passwordHash,
    createdAt: new Date().toISOString(),
  };

  saveAccounts([...accounts, account]);
  const data = createDefaultUserData(account);
  saveLocalUserData(data);
  saveSession(account.uid);
  return { ok: true, account, data };
}

export async function loginWithLocalAccount(
  rawMobile: string,
  password: string
): Promise<{ ok: true; account: StoredAccount; data: LocalUserData } | { ok: false; error: string }> {
  const account = findAccountByMobile(rawMobile);
  if (!account) {
    return { ok: false, error: 'No account found for this mobile number. Create an account first.' };
  }
  if (account.blocked) {
    return { ok: false, error: 'This account has been blocked.' };
  }
  const cleanPassword = password.trim();
  const hash = await hashPassword(cleanPassword, account.salt);
  if (hash !== account.passwordHash) {
    return { ok: false, error: 'Wrong password. Please try again.' };
  }
  const data = loadLocalUserData(account);
  saveSession(account.uid);
  return { ok: true, account, data };
}

export async function resetLocalPassword(
  rawMobile: string,
  newPassword: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const local = normalizeBdMobile(rawMobile);
  if (!local) {
    return { ok: false, error: 'Enter a valid mobile number (+880 1XXXXXXXXX).' };
  }
  if (newPassword.length < 4) {
    return { ok: false, error: 'Password must be at least 4 characters.' };
  }
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.mobileLocal === local);
  if (idx === -1) {
    return { ok: false, error: 'No account found with this mobile number.' };
  }
  const salt = createSalt();
  const passwordHash = await hashPassword(newPassword, salt);
  accounts[idx] = { ...accounts[idx], salt, passwordHash };
  saveAccounts(accounts);
  return { ok: true };
}

export function applyLocalReward(
  data: LocalUserData,
  opts: {
    taskKey: string;
    txType: TransactionRecord['type'];
    title: string;
    pointsDelta: number;
    directTakaDelta?: number;
    counterField?:
      | 'boroSurveyCount'
      | 'chotoSurveyCount'
      | 'quizSpinCount'
      | 'gamePlayCount'
      | 'videoWatchCount';
    isReferral?: boolean;
    referralCodeUsed?: string;
  }
): LocalUserData {
  const today = getTodayKey();
  const base = data.profile;
  const takaFromPoints = (opts.pointsDelta / POINTS_PER_100_TAKA) * 100;
  const addedTaka = Number(((opts.directTakaDelta ?? 0) + takaFromPoints).toFixed(2));
  const nextProfile: UserProfile = {
    ...base,
    dailyDate: today,
    pointsBalance: Math.round(base.pointsBalance + opts.pointsDelta),
    pendingTaka: Number((base.pendingTaka + addedTaka).toFixed(2)),
    referralCount: opts.isReferral ? base.referralCount + 1 : base.referralCount,
    referralEarningsTaka: opts.isReferral
      ? Number((base.referralEarningsTaka + (opts.directTakaDelta ?? 0)).toFixed(2))
      : base.referralEarningsTaka,
    referredBy: opts.referralCodeUsed ? opts.referralCodeUsed.toUpperCase() : base.referredBy,
    ...(opts.counterField ? { [opts.counterField]: (base[opts.counterField] || 0) + 1 } : {}),
  };
  const tx: TransactionRecord = {
    id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    ownerId: base.uid,
    type: opts.txType,
    taskKey: opts.taskKey,
    title: opts.title,
    pointsDelta: Math.round(opts.pointsDelta),
    takaDelta: addedTaka,
    status: 'pending',
  };
  const next: LocalUserData = {
    profile: nextProfile,
    transactions: [tx, ...data.transactions].slice(0, 40),
    withdrawals: data.withdrawals,
  };
  saveLocalUserData(next);
  return next;
}

export function applyLocalWithdrawal(
  data: LocalUserData,
  method: 'bKash' | 'Nagad',
  accountNumber: string,
  amountTaka: number
): LocalUserData {
  const payout = getNextPayoutInfo();
  const nextProfile: UserProfile = {
    ...data.profile,
    availableTaka: Number((data.profile.availableTaka - amountTaka).toFixed(2)),
    totalWithdrawnTaka: Number((data.profile.totalWithdrawnTaka + amountTaka).toFixed(2)),
    withdrawCount: data.profile.withdrawCount + 1,
  };
  const wd: WithdrawalRecord = {
    id: `wd_${Date.now()}`,
    userId: data.profile.uid,
    method,
    accountNumber,
    amountTaka,
    payoutDateLabel: payout.dateLabel,
    status: 'scheduled',
  };
  const tx: TransactionRecord = {
    id: `tx_${Date.now()}`,
    ownerId: data.profile.uid,
    type: 'withdraw',
    taskKey: `withdraw_${method.toLowerCase()}`,
    title: `${method} উত্তোলন (${accountNumber})`,
    pointsDelta: 0,
    takaDelta: -amountTaka,
    status: 'scheduled',
  };
  const next: LocalUserData = {
    profile: nextProfile,
    transactions: [tx, ...data.transactions].slice(0, 40),
    withdrawals: [wd, ...data.withdrawals].slice(0, 20),
  };
  saveLocalUserData(next);
  return next;
}

export function applyLocalCoinBuy(
  data: LocalUserData,
  coins: number,
  takaAmount: number,
  bkashNumber: string
): LocalUserData {
  const nextProfile: UserProfile = {
    ...data.profile,
    coinsBalance: data.profile.coinsBalance + coins,
  };
  const tx: TransactionRecord = {
    id: `tx_${Date.now()}`,
    ownerId: data.profile.uid,
    type: 'coin_buy',
    taskKey: 'bkash_coin_buy',
    title: `${coins} কয়েন কেনা (${bkashNumber})`,
    pointsDelta: 0,
    takaDelta: -takaAmount,
    status: 'paid',
  };
  const next: LocalUserData = {
    profile: nextProfile,
    transactions: [tx, ...data.transactions].slice(0, 40),
    withdrawals: data.withdrawals,
  };
  saveLocalUserData(next);
  return next;
}

export function applyLocalProfileUpdate(
  data: LocalUserData,
  details: { displayName: string; phone: string; city: string }
): LocalUserData {
  const nextProfile: UserProfile = {
    ...data.profile,
    displayName: details.displayName.trim().slice(0, 80) || data.profile.displayName,
    phone: details.phone.trim(),
    city: details.city.trim().slice(0, 40) || data.profile.city,
  };
  const next: LocalUserData = { ...data, profile: nextProfile };
  saveLocalUserData(next);
  // Keep account display name in sync
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.uid === data.profile.uid);
  if (idx >= 0) {
    accounts[idx] = { ...accounts[idx], name: nextProfile.displayName };
    saveAccounts(accounts);
  }
  return next;
}

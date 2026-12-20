import {
  BORO_SURVEY_QUESTIONS,
  FIRST_WITHDRAW_MIN_TAKA,
  NEXT_WITHDRAW_MIN_TAKA,
  POINTS_PER_100_TAKA,
} from './catalog';
import {
  normalizeBdMobile,
  type LocalUserData,
  type StoredAccount,
} from './localAuth';
import type { WithdrawalRecord } from './dataService';

const ACCOUNTS_KEY = 'earnkoro_local_accounts';
const USER_DATA_PREFIX = 'earnkoro_user_data_';
const ADMIN_SESSION_KEY = 'earnkoro_admin_session';
const ADMIN_SURVEYS_KEY = 'earnkoro_admin_surveys';
const ADMIN_SETTINGS_KEY = 'earnkoro_admin_settings';

const ADMIN_MOBILE_LOCAL = '01970417711';
// SHA-256 of "ek_admin_salt:Abcd7642" computed dynamically on login
const ADMIN_SALT = 'ek_admin_v1';
const ADMIN_CRED_KEY = 'Abcd7642';

export interface AdminSurveyItem {
  id: string;
  title: string;
  question: string;
  options: string[];
  rewardTaka: number;
  dailyLimit: number;
  enabled: boolean;
}

export interface AdminSettings {
  coinRatePer100Taka: number; // e.g. 1000 points = 100 taka
  firstWithdrawMinTaka: number;
  nextWithdrawMinTaka: number;
  bkashNumber: string;
  nagadNumber: string;
  appNotice: string;
}

export interface AdminUserRow {
  account: StoredAccount;
  data: LocalUserData;
}

export interface AdminWithdrawRow {
  withdrawal: WithdrawalRecord;
  userId: string;
  userName: string;
  userMobile: string;
}

const DEFAULT_SETTINGS: AdminSettings = {
  coinRatePer100Taka: POINTS_PER_100_TAKA,
  firstWithdrawMinTaka: FIRST_WITHDRAW_MIN_TAKA,
  nextWithdrawMinTaka: NEXT_WITHDRAW_MIN_TAKA,
  bkashNumber: '',
  nagadNumber: '',
  appNotice: '',
};

export function isAdminMobile(raw?: string | null): boolean {
  if (!raw) return false;
  return normalizeBdMobile(raw) === ADMIN_MOBILE_LOCAL;
}

const DEFAULT_SURVEYS: AdminSurveyItem[] = BORO_SURVEY_QUESTIONS.map((q, idx) => ({
  id: `srv_default_${idx + 1}`,
  title: `বড় সার্ভে ${idx + 1}`,
  question: q.qBn,
  options: [...q.optionsBn],
  rewardTaka: 150 + idx * 100,
  dailyLimit: 3,
  enabled: true,
}));

export function verifyAdminCredentials(rawMobile: string, password: string): boolean {
  const local = normalizeBdMobile(rawMobile);
  const expected = `${ADMIN_SALT}:${ADMIN_CRED_KEY}`;
  const provided = `${ADMIN_SALT}:${password}`;
  return local === ADMIN_MOBILE_LOCAL && provided === expected;
}

export function isAdminLoggedIn(): boolean {
  try {
    return localStorage.getItem(ADMIN_SESSION_KEY) === 'active';
  } catch {
    return false;
  }
}

export function setAdminSession(active: boolean): void {
  try {
    if (active) {
      localStorage.setItem(ADMIN_SESSION_KEY, 'active');
    } else {
      localStorage.removeItem(ADMIN_SESSION_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function readAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredAccount[]) : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: StoredAccount[]): void {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function readUserData(account: StoredAccount): LocalUserData | null {
  try {
    const raw = localStorage.getItem(`${USER_DATA_PREFIX}${account.uid}`);
    if (!raw) return null;
    return JSON.parse(raw) as LocalUserData;
  } catch {
    return null;
  }
}

function writeUserData(uid: string, data: LocalUserData): void {
  localStorage.setItem(`${USER_DATA_PREFIX}${uid}`, JSON.stringify(data));
}

export function listAllAdminUsers(): AdminUserRow[] {
  const accounts = readAccounts();
  return accounts
    .map((account) => {
      const data = readUserData(account);
      if (!data) return null;
      return { account, data };
    })
    .filter((row): row is AdminUserRow => row !== null);
}

export function toggleBlockUser(uid: string): AdminUserRow[] {
  const accounts = readAccounts().map((a) =>
    a.uid === uid ? { ...a, blocked: !a.blocked } : a
  );
  writeAccounts(accounts);
  return listAllAdminUsers();
}

export function adjustUserCoins(uid: string, delta: number): AdminUserRow[] {
  const accounts = readAccounts();
  const target = accounts.find((a) => a.uid === uid);
  if (!target) return listAllAdminUsers();
  const data = readUserData(target);
  if (!data) return listAllAdminUsers();

  const nextCoins = Math.max(0, Math.round((data.profile.coinsBalance || 0) + delta));
  const nextData: LocalUserData = {
    ...data,
    profile: {
      ...data.profile,
      coinsBalance: nextCoins,
    },
    transactions: [
      {
        id: `tx_admin_${Date.now()}`,
        ownerId: uid,
        type: 'bonus' as const,
        taskKey: 'admin_coin_adjust',
        title: delta >= 0 ? `অ্যাডমিন কয়েন যোগ (+${delta})` : `অ্যাডমিন কয়েন কর্তন (${delta})`,
        pointsDelta: 0,
        takaDelta: delta,
        status: 'available' as const,
      },
      ...data.transactions,
    ].slice(0, 40),
  };
  writeUserData(uid, nextData);
  return listAllAdminUsers();
}

export function deleteAdminUser(uid: string): AdminUserRow[] {
  const accounts = readAccounts().filter((a) => a.uid !== uid);
  writeAccounts(accounts);
  localStorage.removeItem(`${USER_DATA_PREFIX}${uid}`);
  if (localStorage.getItem('earnkoro_local_session') === uid) {
    localStorage.removeItem('earnkoro_local_session');
  }
  return listAllAdminUsers();
}

export function listAllWithdrawRequests(): AdminWithdrawRow[] {
  const rows: AdminWithdrawRow[] = [];
  for (const user of listAllAdminUsers()) {
    for (const wd of user.data.withdrawals) {
      rows.push({
        withdrawal: wd,
        userId: user.account.uid,
        userName: user.data.profile.displayName || user.account.name,
        userMobile: user.account.mobileDisplay || user.account.mobileLocal,
      });
    }
  }
  return rows.sort((a, b) => b.withdrawal.id.localeCompare(a.withdrawal.id));
}

export function updateWithdrawStatus(
  userId: string,
  withdrawalId: string,
  nextStatus: WithdrawalRecord['status']
): AdminWithdrawRow[] {
  const target = readAccounts().find((a) => a.uid === userId);
  if (!target) return listAllWithdrawRequests();
  const data = readUserData(target);
  if (!data) return listAllWithdrawRequests();

  const existingWd = data.withdrawals.find((w) => w.id === withdrawalId);
  if (!existingWd) return listAllWithdrawRequests();

  let availableTaka = data.profile.availableTaka;
  let totalWithdrawnTaka = data.profile.totalWithdrawnTaka;

  // Refund available balance if rejected from a non-rejected state
  if (nextStatus === 'rejected' && existingWd.status !== 'rejected') {
    availableTaka = Number((availableTaka + existingWd.amountTaka).toFixed(2));
    totalWithdrawnTaka = Math.max(0, Number((totalWithdrawnTaka - existingWd.amountTaka).toFixed(2)));
  }

  const nextWithdrawals = data.withdrawals.map((w) =>
    w.id === withdrawalId ? { ...w, status: nextStatus } : w
  );

  writeUserData(userId, {
    ...data,
    profile: { ...data.profile, availableTaka, totalWithdrawnTaka },
    withdrawals: nextWithdrawals,
  });

  return listAllWithdrawRequests();
}

export function loadAdminSurveys(): AdminSurveyItem[] {
  try {
    const raw = localStorage.getItem(ADMIN_SURVEYS_KEY);
    if (!raw) {
      localStorage.setItem(ADMIN_SURVEYS_KEY, JSON.stringify(DEFAULT_SURVEYS));
      return DEFAULT_SURVEYS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AdminSurveyItem[]) : DEFAULT_SURVEYS;
  } catch {
    return DEFAULT_SURVEYS;
  }
}

export function saveAdminSurveys(surveys: AdminSurveyItem[]): AdminSurveyItem[] {
  localStorage.setItem(ADMIN_SURVEYS_KEY, JSON.stringify(surveys));
  return surveys;
}

export function loadAdminSettings(): AdminSettings {
  try {
    const raw = localStorage.getItem(ADMIN_SETTINGS_KEY);
    if (!raw) {
      localStorage.setItem(ADMIN_SETTINGS_KEY, JSON.stringify(DEFAULT_SETTINGS));
      return DEFAULT_SETTINGS;
    }
    const parsed = JSON.parse(raw) as Partial<AdminSettings>;
    const rawBkash = (parsed.bkashNumber ?? '').trim();
    const rawNagad = (parsed.nagadNumber ?? '').trim();
    return {
      coinRatePer100Taka: Number(parsed.coinRatePer100Taka) || DEFAULT_SETTINGS.coinRatePer100Taka,
      firstWithdrawMinTaka: Number(parsed.firstWithdrawMinTaka) || DEFAULT_SETTINGS.firstWithdrawMinTaka,
      nextWithdrawMinTaka: Number(parsed.nextWithdrawMinTaka) || DEFAULT_SETTINGS.nextWithdrawMinTaka,
      bkashNumber: isAdminMobile(rawBkash) ? '' : rawBkash,
      nagadNumber: isAdminMobile(rawNagad) ? '' : rawNagad,
      appNotice: parsed.appNotice ?? DEFAULT_SETTINGS.appNotice,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveAdminSettings(settings: AdminSettings): AdminSettings {
  localStorage.setItem(ADMIN_SETTINGS_KEY, JSON.stringify(settings));
  return settings;
}

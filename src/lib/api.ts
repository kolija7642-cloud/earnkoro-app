// Client API layer using in-memory Bearer token + HttpOnly session cookie

let userBearerToken: string | null = null;
let adminBearerToken: string | null = null;

export function setUserToken(token: string | null) {
  userBearerToken = token;
}

export function setAdminToken(token: string | null) {
  adminBearerToken = token;
}

export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;
  constructor(message: string, status: number, data: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  mode: 'user' | 'admin' | 'public' = 'user'
): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'EarnKoro',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const token = mode === 'admin' ? adminBearerToken : mode === 'user' ? userBearerToken : null;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = {};
  }
  if (!res.ok) {
    throw new ApiError(
      typeof json.error === 'string' ? json.error : `Request failed (${res.status})`,
      res.status,
      json
    );
  }
  return json as T;
}

export interface ServerUser {
  uid: string;
  name: string;
  mobileLocal: string;
  mobileDisplay: string;
  city: string;
  role: 'user' | 'agent' | 'admin';
  referralCode: string;
  referredByUid: string | null;
  deviceId: string;
  availablePoints: number;
  pendingPoints: number;
  availableBdt: number;
  reservedBdt: number;
  totalWithdrawnBdt: number;
  totalEarnedBdt: number;
  todayEarningsBdt: number;
  coinsBalance: number;
  blocked: boolean;
  createdAt: string;
  lastActiveAt: string;
}

export interface PublicSettings {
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
  appNotice: string;
  appNoticeBn: string;
  bkashMerchantNumber: string;
  nagadMerchantNumber: string;
}

export interface WithdrawalWindowInfo {
  isOpen: boolean;
  monthKey: string;
  startDay: number;
  endDay: number;
  dhakaNowIso: string;
  nextOpenIso: string;
  currentCloseIso: string | null;
  nextOpenLabelEn: string;
  nextOpenLabelBn: string;
}

export interface TaskItem {
  id: string;
  category: string;
  title: string;
  titleBn: string;
  instructions: string;
  instructionsBn: string;
  rewardPoints: number;
  verifiedRevenueBdt: number;
  userSharePct: number;
  agentSharePct: number;
  platformSharePct: number;
  fundedBudgetBdt: number;
  spentBudgetBdt: number;
  estimatedMinutes: number;
  quantity: number;
  completedCount: number;
  remainingQuantity?: number;
  deadline: string;
  featured: boolean;
  allowFileUpload: boolean;
  status: 'active' | 'paused' | 'exhausted';
  videoUrl?: string;
  thumbnailUrl?: string;
  durationSeconds?: number;
  dailyLimitPerUser?: number;
  sponsorName?: string;
  todayViewsByUser?: number;
  userSubmission?: {
    id: string;
    status: 'pending_review' | 'approved' | 'rejected' | 'revision_requested';
    reviewNote: string;
    createdAt: string;
    updatedAt: string;
  } | null;
}

export interface TransactionItem {
  id: string;
  userId: string;
  type: string;
  pointsDelta: number;
  bdtDelta: number;
  status: string;
  referenceId?: string;
  note: string;
  createdAt: string;
}

export interface ConversionItem {
  id: string;
  pointsDeducted: number;
  bdtCredited: number;
  ratePointsPer10Bdt: number;
  status: 'completed';
  createdAt: string;
}

export interface WithdrawalItem {
  id: string;
  userId: string;
  monthKey: string;
  method: 'bKash' | 'Nagad';
  accountNumber: string;
  amountBdt: number;
  feeBdt: number;
  netBdt: number;
  status: 'pending' | 'under_review' | 'paid' | 'rejected';
  paymentRef?: string;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
  userName?: string;
  userMobile?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  kind: 'info' | 'success' | 'warning';
  read: boolean;
  createdAt: string;
}

export interface PartnerItem {
  id: string;
  name: string;
  type: 'survey' | 'offerwall' | 'hybrid';
  status: 'active' | 'disabled_by_admin' | 'disabled_unconfigured';
  cashConvertibleAllowed: boolean;
  supportedCountries: string[];
  requiredEnvVars: string[];
  missingVarsCount: number;
  postbackUrlHint: string;
  notes: string;
  surveys: unknown[];
}

export const api = {
  // Public
  bootstrap: () =>
    request<{
      settings: PublicSettings;
      withdrawalWindow: WithdrawalWindowInfo;
      availableCategories: { category: string; count: number }[];
      activeTaskCount: number;
    }>('/api/public/bootstrap', {}, 'public'),

  // Auth
  register: (body: { name: string; mobile: string; password: string; referralCode?: string; deviceId?: string }) =>
    request<{ user: ServerUser; token: string }>('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }, 'public'),

  login: (body: { mobile: string; password: string }) =>
    request<{ user: ServerUser; token: string }>('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }, 'public'),

  migrateLocal: (body: { name: string; mobile: string; city: string; deviceId: string; password: string }) =>
    request<{ user: ServerUser; token: string }>('/api/auth/migrate-local', { method: 'POST', body: JSON.stringify(body) }, 'public'),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, 'user'),

  me: () =>
    request<{
      user: ServerUser;
      unreadNotifications: number;
      settings: PublicSettings;
      withdrawalWindow: WithdrawalWindowInfo;
    }>('/api/auth/me', {}, 'user'),

  updateProfile: (body: { name: string; phone: string; city: string }) =>
    request<{ user: ServerUser }>('/api/auth/profile', { method: 'PATCH', body: JSON.stringify(body) }, 'user'),

  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    request<{ ok: boolean }>('/api/auth/change-password', { method: 'POST', body: JSON.stringify(body) }, 'user'),

  // Dashboard & Tasks
  dashboard: () =>
    request<{
      user: ServerUser;
      settings: PublicSettings;
      withdrawalWindow: WithdrawalWindowInfo;
      availableCategories: { category: string; count: number }[];
      featuredTasks: TaskItem[];
      recentTransactions: TransactionItem[];
      notifications: NotificationItem[];
      unreadCount: number;
      activePartnerCount: number;
    }>('/api/dashboard', {}, 'user'),

  tasks: (params?: { category?: string; type?: string }) => {
    const q = new URLSearchParams();
    if (params?.category) q.set('category', params.category);
    if (params?.type) q.set('type', params.type);
    const suffix = q.toString() ? `?${q.toString()}` : '';
    return request<{
      tasks: TaskItem[];
      availableCategories: { category: string; count: number }[];
      mySubmissions: {
        id: string;
        taskId: string;
        taskTitle: string;
        taskTitleBn: string;
        status: string;
        reviewNote: string;
        rewardedPoints: number;
        attachmentName?: string;
        createdAt: string;
        updatedAt: string;
      }[];
    }>(`/api/tasks${suffix}`, {}, 'user');
  },

  submitTask: (
    taskId: string,
    body: { textContent: string; attachmentName?: string; attachmentMime?: string; attachmentDataUrl?: string }
  ) =>
    request<{ submission: unknown; user?: ServerUser }>(
      `/api/tasks/${encodeURIComponent(taskId)}/submit`,
      { method: 'POST', body: JSON.stringify(body) },
      'user'
    ),

  startVideo: (taskId: string) =>
    request<{ sessionId: string; requiredSeconds: number }>(
      `/api/videos/${encodeURIComponent(taskId)}/start`,
      { method: 'POST' },
      'user'
    ),

  completeVideo: (taskId: string, sessionId: string) =>
    request<{ rewardedPoints: number; user: ServerUser }>(
      `/api/videos/${encodeURIComponent(taskId)}/complete`,
      { method: 'POST', body: JSON.stringify({ sessionId }) },
      'user'
    ),

  partners: () => request<{ partners: PartnerItem[] }>('/api/partners', {}, 'user'),

  // Wallet, Convert & Withdrawals
  wallet: (type = 'all') =>
    request<{
      user: ServerUser;
      settings: PublicSettings;
      transactions: TransactionItem[];
      conversions: ConversionItem[];
    }>(`/api/wallet?type=${encodeURIComponent(type)}`, {}, 'user'),

  convertPoints: (points: number, idempotencyKey: string) =>
    request<{ conversion: ConversionItem; user: ServerUser; deduplicated?: boolean }>(
      '/api/convert',
      { method: 'POST', body: JSON.stringify({ points, idempotencyKey }) },
      'user'
    ),

  withdrawals: () =>
    request<{
      user: ServerUser;
      settings: PublicSettings;
      withdrawalWindow: WithdrawalWindowInfo;
      hasThisMonthRequest: boolean;
      withdrawals: WithdrawalItem[];
    }>('/api/withdrawals', {}, 'user'),

  requestWithdrawal: (body: { method: 'bKash' | 'Nagad'; accountNumber: string; amountBdt: number }) =>
    request<{ withdrawal: WithdrawalItem; user: ServerUser }>(
      '/api/withdrawals',
      { method: 'POST', body: JSON.stringify(body) },
      'user'
    ),

  // Agent & Notifications
  agent: () =>
    request<{
      referralCode: string;
      referralLink: string;
      role: string;
      agentSharePct: number;
      referralCount: number;
      totalCommissionBdt: number;
      referrals: { uid: string; name: string; joinedAt: string; blocked: boolean }[];
      commissions: {
        id: string;
        sourceType: string;
        grossRevenueBdt: number;
        commissionPct: number;
        commissionBdt: number;
        status: string;
        createdAt: string;
      }[];
    }>('/api/agent', {}, 'user'),

  markNotificationsRead: () =>
    request<{ ok: boolean }>('/api/notifications/read', { method: 'POST' }, 'user'),

  // Admin
  adminStatus: () =>
    request<{
      hasEnvAdmin: boolean;
      isClaimed: boolean;
      needsSetup: boolean;
      authenticated: boolean;
    }>('/api/admin/status', {}, 'admin'),

  adminSetup: (body: { mobile: string; password: string }) =>
    request<{ ok: boolean; token: string }>('/api/admin/setup', { method: 'POST', body: JSON.stringify(body) }, 'public'),

  adminLogin: (body: { mobile: string; password: string }) =>
    request<{ ok: boolean; token: string }>('/api/admin/login', { method: 'POST', body: JSON.stringify(body) }, 'public'),

  adminLogout: () => request<{ ok: boolean }>('/api/admin/logout', { method: 'POST' }, 'admin'),

  adminOverview: () =>
    request<{
      stats: {
        totalUsers: number;
        activeUsers: number;
        totalVerifiedRevenueBdt: number;
        totalUserRewardsBdt: number;
        totalAgentCommissionsBdt: number;
        pendingSubmissions: number;
        pendingWithdrawals: number;
        platformExpensesBdt: number;
        netEarningsBdt: number;
      };
      users: ServerUser[];
      tasks: TaskItem[];
      submissions: {
        id: string;
        taskId: string;
        taskTitle: string;
        userId: string;
        userName: string;
        userMobile: string;
        textContent: string;
        attachmentName?: string;
        attachmentMime?: string;
        attachmentDataUrl?: string;
        status: string;
        reviewNote?: string;
        rewardedPoints: number;
        createdAt: string;
      }[];
      withdrawals: WithdrawalItem[];
      commissions: {
        id: string;
        agentUserId: string;
        sourceUserId: string;
        sourceType: string;
        grossRevenueBdt: number;
        commissionPct: number;
        commissionBdt: number;
        status: string;
        createdAt: string;
      }[];
      partners: (PartnerItem & { configured: boolean; missingVars: string[]; enabledByAdmin: boolean })[];
      transactions: TransactionItem[];
      auditLogs: { id: string; actorId: string; action: string; target: string; details: string; createdAt: string }[];
      fraudFlags: {
        duplicateDevices: { deviceId: string; userIds: string[] }[];
        blockedUsers: { uid: string; name: string; mobileLocal: string }[];
        rejectedSubmissions: number;
        reversedPostbacks: number;
      };
      settings: PublicSettings & { platformExpensesBdt: number };
      withdrawalWindow: WithdrawalWindowInfo;
    }>('/api/admin/overview', {}, 'admin'),

  adminUpdateUser: (uid: string, body: Record<string, unknown>) =>
    request<{ user: ServerUser }>(`/api/admin/users/${encodeURIComponent(uid)}`, { method: 'PATCH', body: JSON.stringify(body) }, 'admin'),

  adminDeleteUser: (uid: string) =>
    request<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(uid)}`, { method: 'DELETE' }, 'admin'),

  adminCreateTask: (body: Record<string, unknown>) =>
    request<{ task: TaskItem }>('/api/admin/tasks', { method: 'POST', body: JSON.stringify(body) }, 'admin'),

  adminUpdateTask: (taskId: string, body: Record<string, unknown>) =>
    request<{ task: TaskItem }>(`/api/admin/tasks/${encodeURIComponent(taskId)}`, { method: 'PATCH', body: JSON.stringify(body) }, 'admin'),

  adminDeleteTask: (taskId: string) =>
    request<{ ok: boolean }>(`/api/admin/tasks/${encodeURIComponent(taskId)}`, { method: 'DELETE' }, 'admin'),

  adminReviewSubmission: (submissionId: string, body: { status: string; reviewNote?: string }) =>
    request<{ submission: unknown }>(
      `/api/admin/submissions/${encodeURIComponent(submissionId)}/review`,
      { method: 'POST', body: JSON.stringify(body) },
      'admin'
    ),

  adminUpdateWithdrawal: (withdrawalId: string, body: { status: string; paymentRef?: string; adminNote?: string }) =>
    request<{ withdrawal: WithdrawalItem }>(
      `/api/admin/withdrawals/${encodeURIComponent(withdrawalId)}`,
      { method: 'PATCH', body: JSON.stringify(body) },
      'admin'
    ),

  adminUpdatePartner: (partnerId: string, body: { enabledByAdmin?: boolean; cashConvertibleAllowed?: boolean; notes?: string }) =>
    request<{ partner: unknown }>(
      `/api/admin/partners/${encodeURIComponent(partnerId)}`,
      { method: 'PATCH', body: JSON.stringify(body) },
      'admin'
    ),

  adminUpdateSettings: (body: Record<string, unknown>) =>
    request<{ settings: unknown }>('/api/admin/settings', { method: 'PATCH', body: JSON.stringify(body) }, 'admin'),

  adminSendNotification: (body: { userId: string; title: string; body: string; kind: string }) =>
    request<{ ok: boolean }>('/api/admin/notifications', { method: 'POST', body: JSON.stringify(body) }, 'admin'),
};

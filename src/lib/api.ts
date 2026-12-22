// Client API layer using in-memory Bearer token + HttpOnly session cookie.
// Automatically falls back to localStorage (vercelLocalApi.ts) when deployed
// to static hosting (such as Vercel) where /api/* server routes return 404.
import { handleLocalApiRequest } from './vercelLocalApi';

let userBearerToken: string | null = null;
let adminBearerToken: string | null = null;
let affiliateBearerToken: string | null = null;
let useLocalBackend = false;

export function setUserToken(token: string | null) {
  userBearerToken = token;
}

export function getUserToken(): string | null {
  return userBearerToken;
}

export function setAdminToken(token: string | null) {
  adminBearerToken = token;
}

export function setAffiliateToken(token: string | null) {
  affiliateBearerToken = token;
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

async function runLocalFallback<T>(path: string, options: RequestInit): Promise<T> {
  let bodyObj: Record<string, unknown> = {};
  if (typeof options.body === 'string' && options.body.trim()) {
    try {
      bodyObj = JSON.parse(options.body) as Record<string, unknown>;
    } catch {
      bodyObj = {};
    }
  }
  const result = await handleLocalApiRequest(path, options.method || 'GET', bodyObj);
  if (result.status >= 400) {
    throw new ApiError(
      typeof result.data.error === 'string' ? result.data.error : `Request failed (${result.status})`,
      result.status,
      result.data
    );
  }
  return result.data as T;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  mode: 'user' | 'admin' | 'affiliate' | 'public' = 'user'
): Promise<T> {
  if (useLocalBackend) {
    return runLocalFallback<T>(path, options);
  }

  const headers: Record<string, string> = {
    'X-Requested-With': 'EarnKoro',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const token =
    mode === 'admin'
      ? adminBearerToken
      : mode === 'affiliate'
        ? affiliateBearerToken
        : mode === 'user'
          ? userBearerToken
          : null;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(path, {
      ...options,
      headers,
      credentials: 'include',
    });
  } catch {
    useLocalBackend = true;
    return runLocalFallback<T>(path, options);
  }

  const text = await res.text();
  const contentType = res.headers.get('content-type') || '';
  const looksLikeHtml = !contentType.includes('application/json') && /^\s*<!doctype|^\s*<html/i.test(text);

  // If deployed as a static site (e.g. Vercel without Express backend), switch seamlessly to localStorage
  if (res.status === 404 || res.status === 405 || looksLikeHtml) {
    const coreAlwaysPresent =
      path.startsWith('/api/public/bootstrap') ||
      path.startsWith('/api/auth/login') ||
      path.startsWith('/api/auth/register') ||
      path.startsWith('/api/auth/me') ||
      path.startsWith('/api/admin/status') ||
      path.startsWith('/api/admin/login') ||
      path.startsWith('/api/affiliate/login');
    let isRealApiJsonError = false;
    if (!coreAlwaysPresent && !looksLikeHtml && contentType.includes('application/json')) {
      try {
        const parsed = JSON.parse(text) as Record<string, unknown>;
        if (typeof parsed.error === 'string' && parsed.error.length > 0) {
          isRealApiJsonError = true;
        }
      } catch {
        isRealApiJsonError = false;
      }
    }
    if (!isRealApiJsonError) {
      useLocalBackend = true;
      return runLocalFallback<T>(path, options);
    }
  }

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
  avatarUrl?: string;
  bio?: string;
  canGoLive?: boolean;
  createdAt: string;
  lastActiveAt: string;
}

export interface PublicProfileSummary {
  uid: string;
  name: string;
  avatarUrl: string;
  bio: string;
  canGoLive: boolean;
  blocked: boolean;
  createdAt: string;
  blockedByMe?: boolean;
  blockedByOther?: boolean;
}

export interface SocialPostItem {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  content: string;
  mediaType: 'none' | 'image' | 'video';
  mediaDataUrl: string;
  mediaMime: string;
  likesCount: number;
  likedByMe: boolean;
  commentsCount: number;
  shareCount: number;
  isMine: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PostCommentItem {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  content: string;
  isMine: boolean;
  createdAt: string;
}

export interface ConversationItem {
  otherUser: PublicProfileSummary;
  lastMessage: { text: string; createdAt: string; fromMe: boolean };
  unreadCount: number;
  blockedByMe: boolean;
  blockedByOther: boolean;
}

export interface ChatMessageItem {
  id: string;
  senderId: string;
  recipientId: string;
  text: string;
  imageDataUrl: string;
  fromMe: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface CallItem {
  id: string;
  callerId: string;
  receiverId: string;
  callType: 'audio' | 'video';
  ratePointsPerMin: number;
  status: 'ringing' | 'answered' | 'ended' | 'missed' | 'rejected' | 'cancelled' | 'failed';
  startedAt: string;
  answeredAt?: string;
  endedAt?: string;
  durationSeconds: number;
  pointsCharged: number;
  billed: boolean;
  endReason?: string;
  direction?: 'outgoing' | 'incoming';
  otherName?: string;
  callerName?: string;
  callerAvatar?: string;
  pointsChargedToMe?: number;
}

export interface LiveStreamItem {
  id: string;
  hostId: string;
  hostName: string;
  hostAvatar: string;
  title: string;
  description: string;
  status: 'live' | 'ended' | 'ended_by_admin';
  viewerCount: number;
  maxViewers: number;
  isHost: boolean;
  startedAt: string;
  endedAt: string | null;
  endReason: string;
}

export interface LiveCommentItem {
  id: string;
  streamId: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAt: string;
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
  audioCallPointsPerMin?: number;
  videoCallPointsPerMin?: number;
  liveStreamMaxMinutes?: number;
  liveStreamMaxConcurrent?: number;
  paymentGuaranteeConfirmed?: boolean;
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

export interface NoticeItem {
  id: string;
  title: string;
  body: string;
  paymentDateText: string;
  eligibilityText: string;
  targetUserId: string; // 'all' or specific uid
  targetUserName?: string;
  targetUserMobile?: string;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PartnerItem {
  id: string;
  name: string;
  type: 'survey' | 'offerwall' | 'hybrid';
  status: 'active' | 'disabled_by_admin' | 'disabled_unconfigured';
  configured?: boolean;
  callbackSecretConfigured?: boolean;
  cashConvertibleAllowed: boolean;
  supportedCountries: string[];
  requiredEnvVars: string[];
  missingVars?: string[];
  missingVarsCount: number;
  postbackUrlHint: string;
  notes: string;
  surveys: unknown[];
}

export interface TheoremReachStatus {
  configured: boolean;
  callbackSecretConfigured: boolean;
  hashAlgo: string;
  pointsPerUsd: number;
  postbackUrlHint: string;
  missingVars: string[];
  enabledByAdmin: boolean;
  cashConvertibleAllowed: boolean;
  persistedStorage?: boolean;
  runtime?: string;
}

export interface TheoremReachLaunchResult {
  launchUrl: string;
  mode: 'session_redirect' | 'server_redirect';
  apiKeyHiddenFromJson: boolean;
  callbackSecretConfigured: boolean;
  userId: string;
}

export interface BitLabsStatus {
  configured: boolean;
  secretConfigured: boolean;
  s2sConfigured: boolean;
  callbackSecretConfigured: boolean;
  postbackUrlHint: string;
  missingVars: string[];
  enabledByAdmin?: boolean;
  cashConvertibleAllowed?: boolean;
  persistedStorage?: boolean;
  runtime?: string;
}

export interface BitLabsSurveyItem {
  id: string;
  type: string;
  clickUrl: string;
  cpi: string;
  value: string;
  loi: number;
  rating: number;
  categoryName: string;
  categoryIconUrl: string;
}

export interface BitLabsSurveysResponse {
  configured: boolean;
  surveys: BitLabsSurveyItem[];
  restrictionReason: string | null;
  launchUrl: string | null;
  s2sConfigured?: boolean;
  error?: string;
}

export interface AffiliatePartner {
  id: string;
  name: string;
  mobileLocal: string;
  mobileDisplay: string;
  code: string;
  commissionPct: number;
  totalCommissionBdt: number;
  availableBalanceBdt: number;
  reservedBalanceBdt: number;
  totalWithdrawnBdt: number;
  active: boolean;
  notes?: string;
  createdAt: string;
  lastLoginAt: string | null;
  totalMembers?: number;
  activeMembers?: number;
  inactiveMembers?: number;
  unreadMessages?: number;
}

export interface AffiliateMemberItem {
  uid: string;
  name: string;
  mobile: string;
  joinedAt: string;
  lastTaskAt: string | null;
  totalEarnedBdt: number;
  status: 'active' | 'inactive';
}

export interface AffiliateCommissionItem {
  id: string;
  affiliateId: string;
  affiliateName?: string;
  affiliateCode?: string;
  sourceUserId: string;
  sourceUserName?: string;
  sourceUserMobile?: string;
  sourceType: 'task' | 'video' | 'partner';
  sourceId: string;
  userEarnedBdt: number;
  commissionPct: number;
  commissionBdt: number;
  createdAt: string;
}

export interface AffiliateWithdrawalItem {
  id: string;
  affiliateId: string;
  affiliateName?: string;
  affiliateCode?: string;
  affiliateMobile?: string;
  method: 'bKash' | 'Nagad' | 'Rocket';
  accountNumber: string;
  amountBdt: number;
  status: 'pending' | 'under_review' | 'paid' | 'rejected';
  paymentRef?: string;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AffiliateMessageItem {
  id: string;
  affiliateId: string;
  affiliateName?: string;
  affiliateCode?: string;
  sender: 'affiliate' | 'admin';
  text: string;
  readByAdmin: boolean;
  readByAffiliate: boolean;
  createdAt: string;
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

  login: (body: { mobile: string; password: string; deviceId?: string }) =>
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
      notices: NoticeItem[];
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

  // Always call real server / Vercel serverless endpoints for TheoremReach so env vars are read server-side
  theoremReachStatus: async (): Promise<TheoremReachStatus | null> => {
    const headers: Record<string, string> = { 'X-Requested-With': 'EarnKoro' };
    if (userBearerToken) headers.Authorization = `Bearer ${userBearerToken}`;
    try {
      const res = await fetch('/api/partners/theoremreach/status', {
        method: 'GET',
        headers,
        credentials: 'include',
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return null;
      if (!res.ok) return null;
      return (await res.json()) as TheoremReachStatus;
    } catch {
      return null;
    }
  },

  launchTheoremReach: async (userId?: string): Promise<TheoremReachLaunchResult> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'EarnKoro',
    };
    if (userBearerToken) headers.Authorization = `Bearer ${userBearerToken}`;
    const res = await fetch('/api/partners/theoremreach/launch', {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(userId ? { userId } : {}),
    });
    const text = await res.text();
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      throw new ApiError(
        'TheoremReach server endpoint is not deployed yet on this host.',
        res.status || 503
      );
    }
    let json: Record<string, unknown> = {};
    try {
      json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      json = {};
    }
    if (!res.ok) {
      throw new ApiError(
        typeof json.error === 'string' ? json.error : `Unable to launch TheoremReach (${res.status})`,
        res.status,
        json
      );
    }
    return json as unknown as TheoremReachLaunchResult;
  },

  bitLabsStatus: async (): Promise<BitLabsStatus | null> => {
    const headers: Record<string, string> = { 'X-Requested-With': 'EarnKoro' };
    if (userBearerToken) headers.Authorization = `Bearer ${userBearerToken}`;
    try {
      const res = await fetch('/api/partners/bitlabs/status', {
        method: 'GET',
        headers,
        credentials: 'include',
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json') || !res.ok) return null;
      return (await res.json()) as BitLabsStatus;
    } catch {
      return null;
    }
  },

  bitLabsSurveys: async (userId?: string): Promise<BitLabsSurveysResponse> => {
    const headers: Record<string, string> = { 'X-Requested-With': 'EarnKoro' };
    if (userBearerToken) headers.Authorization = `Bearer ${userBearerToken}`;
    const qs = userId ? `?userId=${encodeURIComponent(userId)}&platform=WEB&sdk=CUSTOM` : '?platform=WEB&sdk=CUSTOM';
    const res = await fetch(`/api/bitlabs/surveys${qs}`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
    const text = await res.text();
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      throw new ApiError('BitLabs server endpoint is not deployed yet on this host.', res.status || 503);
    }
    let json: Record<string, unknown> = {};
    try {
      json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      json = {};
    }
    if (!res.ok) {
      throw new ApiError(
        typeof json.error === 'string' ? json.error : `Unable to load BitLabs surveys (${res.status})`,
        res.status,
        json
      );
    }
    return json as unknown as BitLabsSurveysResponse;
  },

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
        duplicateDevices: {
          deviceId: string;
          userIds: string[];
          lastSeenAt?: string;
          accounts?: {
            uid: string;
            name: string;
            mobileLocal: string;
            blocked: boolean;
            createdAt: string;
            lastLoginAt: string;
            loginTimes: string[];
          }[];
        }[];
        blockedUsers: { uid: string; name: string; mobileLocal: string }[];
        rejectedSubmissions: number;
        reversedPostbacks: number;
      };
      settings: PublicSettings & { platformExpensesBdt: number };
      notices: NoticeItem[];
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

  adminCreateNotice: (body: {
    title: string;
    body: string;
    paymentDateText: string;
    eligibilityText: string;
    targetUserId: string;
    published: boolean;
  }) => request<{ notice: NoticeItem }>('/api/admin/notices', { method: 'POST', body: JSON.stringify(body) }, 'admin'),

  adminUpdateNotice: (
    noticeId: string,
    body: Partial<{
      title: string;
      body: string;
      paymentDateText: string;
      eligibilityText: string;
      targetUserId: string;
      published: boolean;
    }>
  ) => request<{ notice: NoticeItem }>(`/api/admin/notices/${encodeURIComponent(noticeId)}`, { method: 'PATCH', body: JSON.stringify(body) }, 'admin'),

  adminDeleteNotice: (noticeId: string) =>
    request<{ ok: boolean }>(`/api/admin/notices/${encodeURIComponent(noticeId)}`, { method: 'DELETE' }, 'admin'),

  // Social Home Feed, Profiles, Blocks & Reports
  posts: (params?: { limit?: number; offset?: number; authorId?: string }) => {
    const q = new URLSearchParams();
    if (params?.limit) q.set('limit', String(params.limit));
    if (params?.offset) q.set('offset', String(params.offset));
    if (params?.authorId) q.set('authorId', params.authorId);
    const suffix = q.toString() ? `?${q.toString()}` : '';
    return request<{ posts: SocialPostItem[]; total: number; hasMore: boolean }>(`/api/posts${suffix}`, {}, 'user');
  },

  createPost: (body: { content: string; mediaDataUrl?: string; mediaMime?: string; mediaName?: string }) =>
    request<{ post: SocialPostItem }>('/api/posts', { method: 'POST', body: JSON.stringify(body) }, 'user'),

  editPost: (postId: string, content: string) =>
    request<{ post: SocialPostItem }>(`/api/posts/${encodeURIComponent(postId)}`, { method: 'PATCH', body: JSON.stringify({ content }) }, 'user'),

  deletePost: (postId: string) =>
    request<{ ok: boolean }>(`/api/posts/${encodeURIComponent(postId)}`, { method: 'DELETE' }, 'user'),

  togglePostLike: (postId: string) =>
    request<{ likesCount: number; likedByMe: boolean }>(`/api/posts/${encodeURIComponent(postId)}/like`, { method: 'POST' }, 'user'),

  sharePost: (postId: string) =>
    request<{ shareCount: number }>(`/api/posts/${encodeURIComponent(postId)}/share`, { method: 'POST' }, 'user'),

  postComments: (postId: string) =>
    request<{ comments: PostCommentItem[] }>(`/api/posts/${encodeURIComponent(postId)}/comments`, {}, 'user'),

  addPostComment: (postId: string, content: string) =>
    request<{ comment: PostCommentItem }>(`/api/posts/${encodeURIComponent(postId)}/comments`, { method: 'POST', body: JSON.stringify({ content }) }, 'user'),

  deletePostComment: (commentId: string) =>
    request<{ ok: boolean }>(`/api/comments/${encodeURIComponent(commentId)}`, { method: 'DELETE' }, 'user'),

  userDirectory: (q = '') =>
    request<{ users: PublicProfileSummary[] }>(`/api/users/directory?q=${encodeURIComponent(q)}`, {}, 'user'),

  userProfile: (uid: string) =>
    request<{
      profile: PublicProfileSummary;
      isMe: boolean;
      blockedByMe: boolean;
      blockedByOther: boolean;
      posts: SocialPostItem[];
    }>(`/api/users/${encodeURIComponent(uid)}/profile`, {}, 'user'),

  updateProfileMedia: (body: { bio?: string; avatarDataUrl?: string; avatarMime?: string; avatarName?: string; clearAvatar?: boolean }) =>
    request<{ user: ServerUser }>('/api/auth/profile-media', { method: 'PATCH', body: JSON.stringify(body) }, 'user'),

  blockUser: (uid: string) =>
    request<{ ok: boolean; blocked: boolean }>(`/api/blocks/${encodeURIComponent(uid)}`, { method: 'POST' }, 'user'),

  unblockUser: (uid: string) =>
    request<{ ok: boolean; blocked: boolean }>(`/api/blocks/${encodeURIComponent(uid)}`, { method: 'DELETE' }, 'user'),

  submitReport: (body: { targetType: 'post' | 'user' | 'live'; targetId: string; reason: string }) =>
    request<{ ok: boolean; reportId: string }>('/api/reports', { method: 'POST', body: JSON.stringify(body) }, 'user'),

  // Private Messaging
  unreadMessagesCount: () =>
    request<{ count: number }>('/api/messages/unread-count', {}, 'user'),

  conversations: () =>
    request<{ conversations: ConversationItem[] }>('/api/messages/conversations', {}, 'user'),

  chatMessages: (otherUid: string) =>
    request<{
      otherUser: PublicProfileSummary;
      blockedByMe: boolean;
      blockedByOther: boolean;
      messages: ChatMessageItem[];
    }>(`/api/messages/${encodeURIComponent(otherUid)}`, {}, 'user'),

  sendMessage: (otherUid: string, body: { text: string; imageDataUrl?: string; imageMime?: string; imageName?: string }) =>
    request<{ message: ChatMessageItem }>(`/api/messages/${encodeURIComponent(otherUid)}`, { method: 'POST', body: JSON.stringify(body) }, 'user'),

  // Point-Based Calls
  callConfig: () =>
    request<{
      audioCallPointsPerMin: number;
      videoCallPointsPerMin: number;
      rtcConfigured: boolean;
      rtcProvider: string;
      liveConfigured: boolean;
      liveProvider: string;
    }>('/api/calls/config', {}, 'user'),

  callHistory: () =>
    request<{ calls: CallItem[] }>('/api/calls/history', {}, 'user'),

  initiateCall: (body: { receiverId: string; callType: 'audio' | 'video'; confirmedRate: boolean }) =>
    request<{ call: CallItem }>('/api/calls/initiate', { method: 'POST', body: JSON.stringify(body) }, 'user'),

  answerCall: (callId: string) =>
    request<{ call: CallItem }>(`/api/calls/${encodeURIComponent(callId)}/answer`, { method: 'POST' }, 'user'),

  rejectCall: (callId: string) =>
    request<{ call: CallItem }>(`/api/calls/${encodeURIComponent(callId)}/reject`, { method: 'POST' }, 'user'),

  cancelCall: (callId: string) =>
    request<{ call: CallItem }>(`/api/calls/${encodeURIComponent(callId)}/cancel`, { method: 'POST' }, 'user'),

  tickCall: (callId: string) =>
    request<{
      status: string;
      durationSeconds: number;
      pointsUsed: number;
      callerRemainingPoints?: number;
      lowBalance: boolean;
      mustEnd: boolean;
    }>(`/api/calls/${encodeURIComponent(callId)}/tick`, { method: 'POST' }, 'user'),

  endCall: (callId: string, reason = 'hangup') =>
    request<{
      call: CallItem;
      durationSeconds: number;
      pointsCharged: number;
      callerRemainingPoints: number;
    }>(`/api/calls/${encodeURIComponent(callId)}/end`, { method: 'POST', body: JSON.stringify({ reason }) }, 'user'),

  // Live Streaming
  liveStreams: () =>
    request<{
      liveConfigured: boolean;
      liveProvider: string;
      canGoLive: boolean;
      maxMinutes: number;
      maxConcurrent: number;
      streams: LiveStreamItem[];
    }>('/api/live', {}, 'user'),

  startLive: (body: { title: string; description: string }) =>
    request<{ stream: LiveStreamItem }>('/api/live/start', { method: 'POST', body: JSON.stringify(body) }, 'user'),

  joinLive: (streamId: string) =>
    request<{ stream: LiveStreamItem }>(`/api/live/${encodeURIComponent(streamId)}/join`, { method: 'POST' }, 'user'),

  leaveLive: (streamId: string) =>
    request<{ ok: boolean }>(`/api/live/${encodeURIComponent(streamId)}/leave`, { method: 'POST' }, 'user'),

  endLive: (streamId: string) =>
    request<{ ok: boolean }>(`/api/live/${encodeURIComponent(streamId)}/end`, { method: 'POST' }, 'user'),

  liveComments: (streamId: string) =>
    request<{ comments: LiveCommentItem[] }>(`/api/live/${encodeURIComponent(streamId)}/comments`, {}, 'user'),

  addLiveComment: (streamId: string, content: string) =>
    request<{ comment: LiveCommentItem }>(`/api/live/${encodeURIComponent(streamId)}/comments`, { method: 'POST', body: JSON.stringify({ content }) }, 'user'),

  // Admin Social, Calls, Live & Reports Moderation
  adminSocialOverview: () =>
    request<{
      posts: {
        id: string;
        authorId: string;
        authorName: string;
        authorMobile: string;
        content: string;
        mediaType: string;
        likesCount: number;
        commentsCount: number;
        removedByAdmin: boolean;
        createdAt: string;
      }[];
      comments: {
        id: string;
        postId: string;
        authorId: string;
        authorName: string;
        content: string;
        removedByAdmin?: boolean;
        createdAt: string;
      }[];
      reports: {
        id: string;
        reporterId: string;
        reporterName: string;
        targetType: 'post' | 'user' | 'live';
        targetId: string;
        reason: string;
        status: 'open' | 'resolved' | 'dismissed';
        adminNote?: string;
        createdAt: string;
      }[];
      calls: (CallItem & { callerName: string; receiverName: string })[];
      callTransactions: TransactionItem[];
      liveStreams: {
        id: string;
        hostId: string;
        hostName: string;
        title: string;
        status: string;
        viewerCount: number;
        maxViewers: number;
        startedAt: string;
        endedAt?: string;
      }[];
      mediaStatus: {
        rtcConfigured: boolean;
        rtcProvider: string;
        liveConfigured: boolean;
        liveProvider: string;
      };
      socialSettings: {
        audioCallPointsPerMin: number;
        videoCallPointsPerMin: number;
        liveStreamMaxMinutes: number;
        liveStreamMaxConcurrent: number;
        paymentGuaranteeConfirmed: boolean;
      };
      dismissedAlerts: string[];
    }>('/api/admin/social-overview', {}, 'admin'),

  adminRemovePost: (postId: string) =>
    request<{ ok: boolean }>(`/api/admin/posts/${encodeURIComponent(postId)}`, { method: 'DELETE' }, 'admin'),

  adminRemoveComment: (commentId: string) =>
    request<{ ok: boolean }>(`/api/admin/comments/${encodeURIComponent(commentId)}`, { method: 'DELETE' }, 'admin'),

  adminUpdateReport: (reportId: string, body: { status: 'open' | 'resolved' | 'dismissed'; adminNote?: string }) =>
    request<{ report: unknown }>(`/api/admin/reports/${encodeURIComponent(reportId)}`, { method: 'PATCH', body: JSON.stringify(body) }, 'admin'),

  adminSetLivePermission: (uid: string, canGoLive: boolean) =>
    request<{ user: ServerUser }>(`/api/admin/users/${encodeURIComponent(uid)}/live-permission`, { method: 'PATCH', body: JSON.stringify({ canGoLive }) }, 'admin'),

  adminEndLive: (streamId: string, reason = '') =>
    request<{ ok: boolean }>(`/api/admin/live/${encodeURIComponent(streamId)}/end`, { method: 'POST', body: JSON.stringify({ reason }) }, 'admin'),

  adminDismissAlert: (deviceId: string) =>
    request<{ ok: boolean }>('/api/admin/alerts/dismiss', { method: 'POST', body: JSON.stringify({ deviceId }) }, 'admin'),

  adminUpdateSocialSettings: (body: {
    audioCallPointsPerMin?: number;
    videoCallPointsPerMin?: number;
    liveStreamMaxMinutes?: number;
    liveStreamMaxConcurrent?: number;
    paymentGuaranteeConfirmed?: boolean;
  }) => request<{ socialSettings: unknown }>('/api/admin/social-settings', { method: 'PATCH', body: JSON.stringify(body) }, 'admin'),

  // Affiliate Partner App API (Login only — max 10 admin-created partners)
  affiliateLogin: (body: { mobile: string; password: string }) =>
    request<{ affiliate: AffiliatePartner; token: string }>(
      '/api/affiliate/login',
      { method: 'POST', body: JSON.stringify(body) },
      'public'
    ),

  affiliateLogout: () =>
    request<{ ok: boolean }>('/api/affiliate/logout', { method: 'POST' }, 'affiliate'),

  affiliateMe: () =>
    request<{ affiliate: AffiliatePartner; whatsappNumber: string; minWithdrawBdt: number }>(
      '/api/affiliate/me',
      {},
      'affiliate'
    ),

  affiliateDashboard: () =>
    request<{
      affiliate: AffiliatePartner;
      referralLink: string;
      stats: {
        totalMembers: number;
        activeMembers: number;
        inactiveMembers: number;
        totalCommissionBdt: number;
        availableBalanceBdt: number;
        reservedBalanceBdt: number;
        totalWithdrawnBdt: number;
        commissionPct: number;
      };
      recentCommissions: AffiliateCommissionItem[];
      whatsappNumber: string;
      minWithdrawBdt: number;
      unreadAdminReplies: number;
    }>('/api/affiliate/dashboard', {}, 'affiliate'),

  affiliateMembers: (params?: { q?: string; status?: 'all' | 'active' | 'inactive' }) => {
    const q = new URLSearchParams();
    if (params?.q) q.set('q', params.q);
    if (params?.status && params.status !== 'all') q.set('status', params.status);
    const suffix = q.toString() ? `?${q.toString()}` : '';
    return request<{
      members: AffiliateMemberItem[];
      counts: { total: number; active: number; inactive: number };
    }>(`/api/affiliate/members${suffix}`, {}, 'affiliate');
  },

  affiliateWithdrawals: () =>
    request<{
      affiliate: AffiliatePartner;
      minWithdrawBdt: number;
      withdrawals: AffiliateWithdrawalItem[];
    }>('/api/affiliate/withdrawals', {}, 'affiliate'),

  affiliateRequestWithdrawal: (body: {
    method: 'bKash' | 'Nagad' | 'Rocket';
    accountNumber: string;
    amountBdt: number;
  }) =>
    request<{ withdrawal: AffiliateWithdrawalItem; affiliate: AffiliatePartner }>(
      '/api/affiliate/withdrawals',
      { method: 'POST', body: JSON.stringify(body) },
      'affiliate'
    ),

  affiliateSupport: () =>
    request<{ whatsappNumber: string; messages: AffiliateMessageItem[] }>(
      '/api/affiliate/support',
      {},
      'affiliate'
    ),

  affiliateSendSupportMessage: (text: string) =>
    request<{ message: AffiliateMessageItem }>(
      '/api/affiliate/support/messages',
      { method: 'POST', body: JSON.stringify({ text }) },
      'affiliate'
    ),

  // Admin Affiliate Management
  adminAffiliates: () =>
    request<{
      partners: AffiliatePartner[];
      maxPartners: number;
      withdrawals: AffiliateWithdrawalItem[];
      messages: AffiliateMessageItem[];
      commissions: AffiliateCommissionItem[];
      settings: { affiliateWhatsappNumber: string; affiliateMinWithdrawBdt: number };
    }>('/api/admin/affiliates', {}, 'admin'),

  adminCreateAffiliate: (body: {
    name: string;
    mobile: string;
    code: string;
    password: string;
    commissionPct?: number;
    notes?: string;
  }) =>
    request<{ partner: AffiliatePartner }>(
      '/api/admin/affiliates',
      { method: 'POST', body: JSON.stringify(body) },
      'admin'
    ),

  adminUpdateAffiliate: (
    id: string,
    body: {
      name?: string;
      mobile?: string;
      code?: string;
      commissionPct?: number;
      active?: boolean;
      notes?: string;
      newPassword?: string;
    }
  ) =>
    request<{ partner: AffiliatePartner }>(
      `/api/admin/affiliates/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(body) },
      'admin'
    ),

  adminDeleteAffiliate: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/affiliates/${encodeURIComponent(id)}`, { method: 'DELETE' }, 'admin'),

  adminUpdateAffiliateWithdrawal: (
    wid: string,
    body: { status: 'under_review' | 'paid' | 'rejected'; paymentRef?: string; adminNote?: string }
  ) =>
    request<{ withdrawal: AffiliateWithdrawalItem }>(
      `/api/admin/affiliates/withdrawals/${encodeURIComponent(wid)}`,
      { method: 'PATCH', body: JSON.stringify(body) },
      'admin'
    ),

  adminReplyAffiliate: (id: string, text: string) =>
    request<{ message: AffiliateMessageItem }>(
      `/api/admin/affiliates/${encodeURIComponent(id)}/reply`,
      { method: 'POST', body: JSON.stringify({ text }) },
      'admin'
    ),

  adminUpdateAffiliateSettings: (body: {
    affiliateWhatsappNumber?: string;
    affiliateMinWithdrawBdt?: number;
  }) =>
    request<{ settings: { affiliateWhatsappNumber: string; affiliateMinWithdrawBdt: number } }>(
      '/api/admin/affiliates/settings',
      { method: 'PATCH', body: JSON.stringify(body) },
      'admin'
    ),
};

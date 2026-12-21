export type UserRole = 'user' | 'agent' | 'admin';

export type TaskCategory =
  | 'surveys'
  | 'typing'
  | 'data_entry'
  | 'watch_videos'
  | 'offers'
  | 'transcription'
  | 'pdf_to_word'
  | 'image_to_text'
  | 'excel_formatting'
  | 'text_correction'
  | 'document_formatting'
  | 'verification';

export type SubmissionStatus =
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'revision_requested';

export type WithdrawalStatus = 'pending' | 'under_review' | 'paid' | 'rejected';

export type TransactionType =
  | 'task_reward'
  | 'partner_credit'
  | 'partner_pending'
  | 'partner_reversal'
  | 'video_reward'
  | 'conversion'
  | 'commission'
  | 'withdrawal_request'
  | 'withdrawal_refund'
  | 'withdrawal_paid'
  | 'admin_adjustment'
  | 'coin_buy'
  | 'gift'
  | 'call_charge';

export type TransactionStatus =
  | 'pending'
  | 'completed'
  | 'under_review'
  | 'paid'
  | 'rejected'
  | 'reversed';

export interface DbUser {
  uid: string;
  name: string;
  mobileLocal: string;
  mobileDisplay: string;
  city: string;
  role: UserRole;
  salt: string;
  passwordHash: string;
  referralCode: string;
  referredByUid: string | null;
  referredByAffiliateId?: string | null;
  referredByAffiliateCode?: string | null;
  deviceId: string;
  availablePoints: number;
  pendingPoints: number;
  availableBdt: number;
  reservedBdt: number;
  totalWithdrawnBdt: number;
  totalEarnedBdt: number;
  todayEarningsBdt: number;
  todayDateKey: string;
  coinsBalance: number;
  blocked: boolean;
  blockReason?: string;
  avatarUrl?: string;
  bio?: string;
  canGoLive?: boolean;
  createdAt: string;
  lastActiveAt: string;
  lastTaskAt?: string | null;
}

export interface DbSession {
  tokenHash: string;
  userId: string;
  role: UserRole;
  createdAt: string;
  expiresAt: string;
}

export interface DbTask {
  id: string;
  category: TaskCategory;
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
  deadline: string;
  featured: boolean;
  allowFileUpload: boolean;
  status: 'active' | 'paused' | 'exhausted';
  videoUrl?: string;
  thumbnailUrl?: string;
  durationSeconds?: number;
  dailyLimitPerUser?: number;
  sponsorName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DbSubmission {
  id: string;
  taskId: string;
  userId: string;
  textContent: string;
  attachmentName?: string;
  attachmentMime?: string;
  attachmentDataUrl?: string;
  status: SubmissionStatus;
  reviewNote?: string;
  rewardedPoints: number;
  rewardedBdtValue: number;
  agentCommissionBdt: number;
  platformShareBdt: number;
  createdAt: string;
  updatedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface DbVideoView {
  id: string;
  taskId: string;
  userId: string;
  dateKey: string;
  startedAt: string;
  requiredSeconds: number;
  completedAt?: string;
  rewarded: boolean;
  rewardPoints: number;
}

export interface DbTransaction {
  id: string;
  userId: string;
  type: TransactionType;
  pointsDelta: number;
  bdtDelta: number;
  status: TransactionStatus;
  referenceId?: string;
  idempotencyKey?: string;
  note: string;
  createdAt: string;
}

export interface DbConversion {
  id: string;
  userId: string;
  pointsDeducted: number;
  bdtCredited: number;
  ratePointsPer10Bdt: number;
  idempotencyKey: string;
  status: 'completed';
  createdAt: string;
}

export interface DbWithdrawal {
  id: string;
  userId: string;
  monthKey: string;
  method: 'bKash' | 'Nagad';
  accountNumber: string;
  amountBdt: number;
  feeBdt: number;
  netBdt: number;
  status: WithdrawalStatus;
  paymentRef?: string;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DbCommission {
  id: string;
  agentUserId: string;
  sourceUserId: string;
  sourceType: 'task' | 'video' | 'partner';
  sourceId: string;
  grossRevenueBdt: number;
  commissionPct: number;
  commissionBdt: number;
  status: 'verified' | 'reversed';
  createdAt: string;
}

export interface DbNotification {
  id: string;
  userId: string; // specific uid or 'all'
  title: string;
  body: string;
  kind: 'info' | 'success' | 'warning';
  readBy: string[];
  createdAt: string;
}

export interface DbNotice {
  id: string;
  title: string;
  body: string;
  paymentDateText: string;
  eligibilityText: string;
  targetUserId: string; // 'all' or specific uid
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DbDeviceLogin {
  id: string;
  deviceId: string;
  userId: string;
  loggedInAt: string;
}

export interface DbPost {
  id: string;
  authorId: string;
  content: string;
  mediaType: 'none' | 'image' | 'video';
  mediaDataUrl?: string;
  mediaMime?: string;
  mediaName?: string;
  likes: string[];
  shareCount: number;
  removedByAdmin?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DbPostComment {
  id: string;
  postId: string;
  authorId: string;
  content: string;
  removedByAdmin?: boolean;
  createdAt: string;
}

export interface DbReport {
  id: string;
  reporterId: string;
  targetType: 'post' | 'user' | 'live';
  targetId: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  adminNote?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface DbBlock {
  id: string;
  blockerId: string;
  blockedId: string;
  createdAt: string;
}

export interface DbMessage {
  id: string;
  conversationKey: string;
  senderId: string;
  recipientId: string;
  text: string;
  imageDataUrl?: string;
  imageMime?: string;
  readAt?: string;
  createdAt: string;
}

export type CallStatus =
  | 'ringing'
  | 'answered'
  | 'ended'
  | 'missed'
  | 'rejected'
  | 'cancelled'
  | 'failed';

export interface DbCall {
  id: string;
  callerId: string;
  receiverId: string;
  callType: 'audio' | 'video';
  ratePointsPerMin: number;
  status: CallStatus;
  startedAt: string;
  answeredAt?: string;
  endedAt?: string;
  durationSeconds: number;
  pointsCharged: number;
  billed: boolean;
  endReason?: string;
}

export interface DbLiveStream {
  id: string;
  hostId: string;
  title: string;
  description: string;
  status: 'live' | 'ended' | 'ended_by_admin';
  viewerIds: string[];
  maxViewers: number;
  startedAt: string;
  endedAt?: string;
  endReason?: string;
}

export interface DbLiveComment {
  id: string;
  streamId: string;
  authorId: string;
  content: string;
  createdAt: string;
}

export interface DbPartnerPostback {
  id: string;
  partnerId: string;
  externalTxId: string;
  userId: string;
  outcome: 'completed' | 'pending' | 'rejected' | 'disqualified' | 'reversed';
  grossRevenueBdt: number;
  userPoints: number;
  agentCommissionBdt: number;
  platformShareBdt: number;
  rawSummary: string;
  createdAt: string;
}

export interface DbAuditLog {
  id: string;
  actorId: string;
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

export interface DbAdminConfig {
  mobileLocal?: string;
  salt?: string;
  passwordHash?: string;
  claimedAt?: string;
}

export interface DbPartnerConfig {
  id: string;
  name: string;
  type: 'survey' | 'offerwall' | 'hybrid';
  enabledByAdmin: boolean;
  cashConvertibleAllowed: boolean;
  supportedCountries: string[];
  requiredEnvVars: string[];
  notes: string;
}

export interface DbAffiliatePartner {
  id: string;
  name: string;
  mobileLocal: string;
  mobileDisplay: string;
  code: string; // e.g. RAHIM10 (unique uppercase)
  salt: string;
  passwordHash: string;
  commissionPct: number; // default 10
  totalCommissionBdt: number;
  availableBalanceBdt: number;
  reservedBalanceBdt: number;
  totalWithdrawnBdt: number;
  active: boolean;
  notes?: string;
  createdAt: string;
  lastLoginAt?: string;
}

export interface DbAffiliateSession {
  tokenHash: string;
  affiliateId: string;
  createdAt: string;
  expiresAt: string;
}

export interface DbAffiliateCommission {
  id: string;
  affiliateId: string;
  sourceUserId: string;
  sourceType: 'task' | 'video' | 'partner';
  sourceId: string;
  userEarnedBdt: number;
  commissionPct: number;
  commissionBdt: number;
  createdAt: string;
}

export interface DbAffiliateWithdrawal {
  id: string;
  affiliateId: string;
  method: 'bKash' | 'Nagad' | 'Rocket';
  accountNumber: string;
  amountBdt: number;
  status: WithdrawalStatus;
  paymentRef?: string;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DbAffiliateMessage {
  id: string;
  affiliateId: string;
  sender: 'affiliate' | 'admin';
  text: string;
  readByAdmin: boolean;
  readByAffiliate: boolean;
  createdAt: string;
}

export interface DbSettings {
  conversionPointsPer10Bdt: number; // default 100 => 1 pt = 0.10 BDT
  minWithdrawBdt: number;
  withdrawFeeBdt: number;
  withdrawFeePct: number;
  withdrawWindowStartDay: number; // default 10
  withdrawWindowEndDay: number; // default 15
  withdrawEnabled: boolean;
  userSharePct: number; // default 40
  agentSharePct: number; // default 5
  platformSharePct: number; // default 55
  noAgentPolicy: 'platform';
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
  affiliateWhatsappNumber?: string;
  affiliateMinWithdrawBdt?: number;
}

export interface EarnKoroDatabase {
  version: number;
  users: DbUser[];
  sessions: DbSession[];
  tasks: DbTask[];
  submissions: DbSubmission[];
  videoViews: DbVideoView[];
  transactions: DbTransaction[];
  conversions: DbConversion[];
  withdrawals: DbWithdrawal[];
  commissions: DbCommission[];
  notifications: DbNotification[];
  notices: DbNotice[];
  deviceLogins: DbDeviceLogin[];
  posts: DbPost[];
  postComments: DbPostComment[];
  reports: DbReport[];
  blocks: DbBlock[];
  messages: DbMessage[];
  calls: DbCall[];
  liveStreams: DbLiveStream[];
  liveComments: DbLiveComment[];
  dismissedAlerts: string[];
  partnerPostbacks: DbPartnerPostback[];
  auditLogs: DbAuditLog[];
  partners: DbPartnerConfig[];
  adminConfig: DbAdminConfig;
  settings: DbSettings;
  verifiedRevenueBdtTotal: number;
  affiliatePartners: DbAffiliatePartner[];
  affiliateSessions: DbAffiliateSession[];
  affiliateCommissions: DbAffiliateCommission[];
  affiliateWithdrawals: DbAffiliateWithdrawal[];
  affiliateMessages: DbAffiliateMessage[];
}

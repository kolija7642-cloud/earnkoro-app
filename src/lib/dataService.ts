import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  ADDA_GIFTS,
  generateReferralCode,
  getNextPayoutInfo,
  getOrCreateDeviceId,
  getTodayKey,
  POINTS_PER_100_TAKA,
} from './catalog';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  city: string;
  referralCode: string;
  referredBy: string;
  pointsBalance: number;
  pendingTaka: number;
  availableTaka: number;
  totalWithdrawnTaka: number;
  withdrawCount: number;
  coinsBalance: number;
  hostEarningsCoins: number;
  singerEarningsCoins: number;
  referralCount: number;
  referralEarningsTaka: number;
  streakDays: number;
  lastCheckInDate: string;
  dailyDate: string;
  boroSurveyCount: number;
  chotoSurveyCount: number;
  quizSpinCount: number;
  gamePlayCount: number;
  videoWatchCount: number;
  deviceBound: boolean;
  deviceId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  city: string;
  totalPoints: number;
  totalEarnedTaka: number;
  referralCount: number;
  streakDays: number;
  updatedAt?: Timestamp;
}

export interface TransactionRecord {
  id: string;
  ownerId: string;
  type: 'earn' | 'checkin' | 'referral' | 'video' | 'withdraw' | 'bonus' | 'coin_buy' | 'gift';
  taskKey: string;
  title: string;
  pointsDelta: number;
  takaDelta: number;
  status: 'pending' | 'available' | 'scheduled' | 'paid';
  createdAt?: Timestamp;
}

export interface WithdrawalRecord {
  id: string;
  userId: string;
  method: 'bKash' | 'Nagad';
  accountNumber: string;
  amountTaka: number;
  payoutDateLabel: string;
  status: 'pending' | 'scheduled' | 'paid' | 'rejected';
  createdAt?: Timestamp;
}

export interface CreatorVideoRecord {
  id: string;
  creatorId: string;
  creatorName: string;
  title: string;
  category: string;
  caption: string;
  themeIndex: number;
  views: number;
  likes: number;
  shares: number;
  estimatedPayTaka: number;
  createdAt?: Timestamp;
}

export interface VideoCommentRecord {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt?: Timestamp;
}

export interface ChatMessageRecord {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  msgType: 'text' | 'image' | 'voice' | 'call_audio' | 'call_video';
  text: string;
  mediaLabel: string;
  durationSec: number;
  createdAt?: Timestamp;
}

export interface ModerationReportRecord {
  id: string;
  reporterId: string;
  targetName: string;
  action: 'block' | 'report';
  reason: string;
  createdAt?: Timestamp;
}

export interface AddaRoomRecord {
  id: string;
  hostId: string;
  hostName: string;
  title: string;
  topic: string;
  singerName: string;
  mode: 'audio' | 'video' | 'mixed';
  maxParticipants: number;
  publicHostConsent: boolean;
  noPrivatePaidCall: boolean;
  participantNames: string[];
  kickedNames: string[];
  totalGiftCoins: number;
  hostCoins: number;
  singerCoins: number;
  ownerCoins: number;
  createdAt?: Timestamp;
}

export interface AddaMessageRecord {
  id: string;
  senderId: string;
  senderName: string;
  kind: 'message' | 'gift' | 'system';
  text: string;
  createdAt?: Timestamp;
}

export interface AddaGiftRecord {
  id: string;
  senderId: string;
  senderName: string;
  giftType: 'Flower' | 'Love' | 'Diamond';
  coins: number;
  hostShare: number;
  singerShare: number;
  ownerShare: number;
  createdAt?: Timestamp;
}

function normalizeUserProfile(raw: Partial<UserProfile>): UserProfile {
  const today = getTodayKey();
  const isToday = raw.dailyDate === today;
  return {
    uid: raw.uid || '',
    displayName: raw.displayName || 'EarnKoro Member',
    email: raw.email || '',
    phone: raw.phone || '',
    city: raw.city || 'Dhaka',
    referralCode: raw.referralCode || 'EARNKORO',
    referredBy: raw.referredBy || '',
    pointsBalance: raw.pointsBalance ?? 0,
    pendingTaka: raw.pendingTaka ?? 0,
    availableTaka: raw.availableTaka ?? 0,
    totalWithdrawnTaka: raw.totalWithdrawnTaka ?? 0,
    withdrawCount: raw.withdrawCount ?? 0,
    coinsBalance: raw.coinsBalance ?? 0,
    hostEarningsCoins: raw.hostEarningsCoins ?? 0,
    singerEarningsCoins: raw.singerEarningsCoins ?? 0,
    referralCount: raw.referralCount ?? 0,
    referralEarningsTaka: raw.referralEarningsTaka ?? 0,
    streakDays: raw.streakDays ?? 0,
    lastCheckInDate: raw.lastCheckInDate || '',
    dailyDate: today,
    boroSurveyCount: isToday ? raw.boroSurveyCount ?? 0 : 0,
    chotoSurveyCount: isToday ? raw.chotoSurveyCount ?? 0 : 0,
    quizSpinCount: isToday ? raw.quizSpinCount ?? 0 : 0,
    gamePlayCount: raw.gamePlayCount ?? 0,
    videoWatchCount: raw.videoWatchCount ?? 0,
    deviceBound: raw.deviceBound ?? true,
    deviceId: raw.deviceId || getOrCreateDeviceId(),
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const userRef = doc(db, 'users', user.uid);
  const path = `users/${user.uid}`;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return normalizeUserProfile(snap.data() as Partial<UserProfile>);
    }
    const today = getTodayKey();
    const safeName = (user.displayName || user.email?.split('@')[0] || 'EarnKoro Member').slice(0, 80);
    const referralCode = generateReferralCode(user.uid);
    const deviceId = getOrCreateDeviceId().slice(0, 80);

    const newProfilePayload = {
      uid: user.uid,
      displayName: safeName,
      email: (user.email || '').slice(0, 120),
      phone: '',
      city: 'Dhaka',
      referralCode,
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
      deviceId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userRef, newProfilePayload);
    await syncLeaderboard({
      uid: user.uid,
      displayName: safeName.slice(0, 60),
      city: 'Dhaka',
      totalPoints: 0,
      totalEarnedTaka: 0,
      referralCount: 0,
      streakDays: 0,
    });

    const created = await getDoc(userRef);
    return normalizeUserProfile(created.data() as Partial<UserProfile>);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncLeaderboard(entry: Omit<LeaderboardEntry, 'updatedAt'>): Promise<void> {
  const ref = doc(db, 'leaderboard', entry.uid);
  try {
    await setDoc(ref, {
      uid: entry.uid,
      displayName: entry.displayName.slice(0, 60),
      city: entry.city.slice(0, 40),
      totalPoints: Math.max(0, Math.round(entry.totalPoints)),
      totalEarnedTaka: Math.max(0, Number(entry.totalEarnedTaka.toFixed(2))),
      referralCount: Math.max(0, Math.round(entry.referralCount)),
      streakDays: Math.max(0, Math.round(entry.streakDays)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leaderboard/${entry.uid}`);
  }
}

export type DailyCounterField =
  | 'boroSurveyCount'
  | 'chotoSurveyCount'
  | 'quizSpinCount'
  | 'gamePlayCount'
  | 'videoWatchCount';

export interface RewardGrantParams {
  profile: UserProfile;
  taskKey: string;
  txType: TransactionRecord['type'];
  title: string;
  pointsDelta: number;
  directTakaDelta?: number;
  counterField?: DailyCounterField;
  isCheckIn?: boolean;
  isReferral?: boolean;
  referralCodeUsed?: string;
}

export async function grantTaskReward(params: RewardGrantParams): Promise<UserProfile> {
  const {
    profile,
    taskKey,
    txType,
    title,
    pointsDelta,
    directTakaDelta = 0,
    counterField,
    isCheckIn = false,
    isReferral = false,
    referralCodeUsed,
  } = params;

  const today = getTodayKey();
  const base = normalizeUserProfile(profile);
  const takaFromPoints = (pointsDelta / POINTS_PER_100_TAKA) * 100;
  const addedTaka = Number((directTakaDelta + takaFromPoints).toFixed(2));

  const nextPoints = Math.round(base.pointsBalance + pointsDelta);
  const nextPendingTaka = Number((base.pendingTaka + addedTaka).toFixed(2));
  const nextStreak = isCheckIn ? base.streakDays + 1 : base.streakDays;
  const nextReferralCount = isReferral ? base.referralCount + 1 : base.referralCount;
  const nextReferralEarnings = isReferral
    ? Number((base.referralEarningsTaka + directTakaDelta).toFixed(2))
    : base.referralEarningsTaka;

  const updatePayload: Record<string, unknown> = {
    pointsBalance: nextPoints,
    pendingTaka: nextPendingTaka,
    dailyDate: today,
    streakDays: nextStreak,
    referralCount: nextReferralCount,
    referralEarningsTaka: nextReferralEarnings,
    boroSurveyCount: base.boroSurveyCount,
    chotoSurveyCount: base.chotoSurveyCount,
    quizSpinCount: base.quizSpinCount,
    updatedAt: serverTimestamp(),
  };

  if (isCheckIn) updatePayload.lastCheckInDate = today;
  if (counterField) updatePayload[counterField] = (base[counterField] || 0) + 1;
  if (referralCodeUsed && referralCodeUsed.length <= 16) {
    updatePayload.referredBy = referralCodeUsed.toUpperCase();
  }

  try {
    await updateDoc(doc(db, 'users', profile.uid), updatePayload);
    await addDoc(collection(db, 'users', profile.uid, 'transactions'), {
      ownerId: profile.uid,
      type: txType,
      taskKey: taskKey.slice(0, 40),
      title: title.slice(0, 120),
      pointsDelta: Math.round(pointsDelta),
      takaDelta: addedTaka,
      status: 'pending',
      createdAt: serverTimestamp(),
    });

    await syncLeaderboard({
      uid: profile.uid,
      displayName: base.displayName.slice(0, 60),
      city: base.city.slice(0, 40),
      totalPoints: nextPoints + Math.round(nextPendingTaka * 10),
      totalEarnedTaka: Number((nextPendingTaka + base.availableTaka + base.totalWithdrawnTaka).toFixed(2)),
      referralCount: nextReferralCount,
      streakDays: nextStreak,
    });

    return {
      ...base,
      pointsBalance: nextPoints,
      pendingTaka: nextPendingTaka,
      streakDays: nextStreak,
      lastCheckInDate: isCheckIn ? today : base.lastCheckInDate,
      referralCount: nextReferralCount,
      referralEarningsTaka: nextReferralEarnings,
      referredBy: referralCodeUsed ? referralCodeUsed.toUpperCase() : base.referredBy,
      ...(counterField ? { [counterField]: (base[counterField] || 0) + 1 } : {}),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${profile.uid}`);
  }
}

export async function buyCoinsWithBkash(
  profile: UserProfile,
  coins: number,
  takaAmount: number,
  bkashNumber: string
): Promise<UserProfile> {
  const nextCoins = profile.coinsBalance + coins;
  try {
    await updateDoc(doc(db, 'users', profile.uid), {
      coinsBalance: nextCoins,
      updatedAt: serverTimestamp(),
    });
    await addDoc(collection(db, 'users', profile.uid, 'transactions'), {
      ownerId: profile.uid,
      type: 'coin_buy',
      taskKey: 'bkash_coin_buy',
      title: `${coins} কয়েন কেনা (${bkashNumber})`,
      pointsDelta: 0,
      takaDelta: -takaAmount,
      status: 'paid',
      createdAt: serverTimestamp(),
    });
    return { ...profile, coinsBalance: nextCoins };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${profile.uid}`);
  }
}

export async function updateUserAccountDetails(
  profile: UserProfile,
  details: { displayName: string; phone: string; city: string }
): Promise<UserProfile> {
  const cleanName = details.displayName.trim().slice(0, 80) || profile.displayName;
  const cleanPhone = details.phone.trim();
  const cleanCity = details.city.trim().slice(0, 40) || profile.city;

  try {
    await updateDoc(doc(db, 'users', profile.uid), {
      displayName: cleanName,
      phone: cleanPhone,
      city: cleanCity,
      updatedAt: serverTimestamp(),
    });
    await syncLeaderboard({
      uid: profile.uid,
      displayName: cleanName.slice(0, 60),
      city: cleanCity,
      totalPoints: profile.pointsBalance + Math.round(profile.pendingTaka * 10),
      totalEarnedTaka: Number((profile.pendingTaka + profile.availableTaka + profile.totalWithdrawnTaka).toFixed(2)),
      referralCount: profile.referralCount,
      streakDays: profile.streakDays,
    });
    return { ...profile, displayName: cleanName, phone: cleanPhone, city: cleanCity };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${profile.uid}`);
  }
}

export async function submitWithdrawal(
  profile: UserProfile,
  method: 'bKash' | 'Nagad',
  accountNumber: string,
  amountTaka: number
): Promise<{ profile: UserProfile; withdrawal: WithdrawalRecord }> {
  const payout = getNextPayoutInfo();
  const userRef = doc(db, 'users', profile.uid);
  const newAvailable = Number((profile.availableTaka - amountTaka).toFixed(2));
  const newTotalWithdrawn = Number((profile.totalWithdrawnTaka + amountTaka).toFixed(2));
  const newCount = profile.withdrawCount + 1;

  try {
    await updateDoc(userRef, {
      availableTaka: newAvailable,
      totalWithdrawnTaka: newTotalWithdrawn,
      withdrawCount: newCount,
      updatedAt: serverTimestamp(),
    });
    const wRef = await addDoc(collection(db, 'withdrawals'), {
      userId: profile.uid,
      method,
      accountNumber,
      amountTaka,
      payoutDateLabel: payout.dateLabel,
      status: 'scheduled',
      createdAt: serverTimestamp(),
    });
    await addDoc(collection(db, 'users', profile.uid, 'transactions'), {
      ownerId: profile.uid,
      type: 'withdraw',
      taskKey: `withdraw_${method.toLowerCase()}`,
      title: `${method} উত্তোলন (${accountNumber})`,
      pointsDelta: 0,
      takaDelta: -amountTaka,
      status: 'scheduled',
      createdAt: serverTimestamp(),
    });

    return {
      profile: {
        ...profile,
        availableTaka: newAvailable,
        totalWithdrawnTaka: newTotalWithdrawn,
        withdrawCount: newCount,
      },
      withdrawal: {
        id: wRef.id,
        userId: profile.uid,
        method,
        accountNumber,
        amountTaka,
        payoutDateLabel: payout.dateLabel,
        status: 'scheduled',
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'withdrawals');
  }
}

export async function fetchTransactions(uid: string): Promise<TransactionRecord[]> {
  const path = `users/${uid}/transactions`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TransactionRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchWithdrawals(uid: string): Promise<WithdrawalRecord[]> {
  try {
    const q = query(
      collection(db, 'withdrawals'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WithdrawalRecord, 'id'>) }));
  } catch {
    try {
      const qSimple = query(collection(db, 'withdrawals'), where('userId', '==', uid), limit(20));
      const snap = await getDocs(qSimple);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WithdrawalRecord, 'id'>) }));
    } catch (err2) {
      handleFirestoreError(err2, OperationType.LIST, 'withdrawals');
    }
  }
}

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  try {
    const q = query(collection(db, 'leaderboard'), orderBy('totalPoints', 'desc'), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LeaderboardEntry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'leaderboard');
  }
}

// Creator short videos (Pay per view only. No view = 0 Taka.)
export async function fetchCreatorVideos(): Promise<CreatorVideoRecord[]> {
  try {
    const q = query(collection(db, 'videos'), orderBy('createdAt', 'desc'), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const raw = d.data() as Partial<CreatorVideoRecord>;
      return {
        id: d.id,
        creatorId: raw.creatorId || '',
        creatorName: raw.creatorName || 'Creator',
        title: raw.title || '',
        category: raw.category || 'Tips',
        caption: raw.caption || '',
        themeIndex: raw.themeIndex ?? 0,
        views: raw.views ?? 0,
        likes: raw.likes ?? 0,
        shares: raw.shares ?? 0,
        estimatedPayTaka: raw.estimatedPayTaka ?? 0,
        createdAt: raw.createdAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'videos');
  }
}

export async function publishCreatorVideo(
  profile: UserProfile,
  input: { title: string; category: string; caption: string; themeIndex: number }
): Promise<CreatorVideoRecord> {
  const payload = {
    creatorId: profile.uid,
    creatorName: profile.displayName.slice(0, 60),
    title: input.title.trim().slice(0, 120),
    category: input.category.trim().slice(0, 30),
    caption: input.caption.trim().slice(0, 280),
    themeIndex: Math.min(3, Math.max(0, input.themeIndex)),
    views: 0,
    likes: 0,
    shares: 0,
    estimatedPayTaka: 0,
    createdAt: serverTimestamp(),
  };
  try {
    const ref = await addDoc(collection(db, 'videos'), payload);
    return {
      id: ref.id,
      creatorId: payload.creatorId,
      creatorName: payload.creatorName,
      title: payload.title,
      category: payload.category,
      caption: payload.caption,
      themeIndex: payload.themeIndex,
      views: 0,
      likes: 0,
      shares: 0,
      estimatedPayTaka: 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'videos');
  }
}

export async function recordVideoView(videoId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'videos', videoId), {
      views: increment(1),
      estimatedPayTaka: increment(0.2),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `videos/${videoId}`);
  }
}

export async function recordVideoLike(videoId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'videos', videoId), {
      likes: increment(1),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `videos/${videoId}`);
  }
}

export async function recordVideoShare(videoId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'videos', videoId), {
      shares: increment(1),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `videos/${videoId}`);
  }
}

export async function fetchVideoComments(videoId: string): Promise<VideoCommentRecord[]> {
  try {
    const q = query(collection(db, 'videos', videoId, 'comments'), orderBy('createdAt', 'desc'), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VideoCommentRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `videos/${videoId}/comments`);
  }
}

export async function postVideoComment(
  videoId: string,
  profile: UserProfile,
  text: string
): Promise<VideoCommentRecord> {
  const clean = text.trim().slice(0, 300);
  try {
    const ref = await addDoc(collection(db, 'videos', videoId, 'comments'), {
      authorId: profile.uid,
      authorName: profile.displayName.slice(0, 60),
      text: clean,
      createdAt: serverTimestamp(),
    });
    return {
      id: ref.id,
      authorId: profile.uid,
      authorName: profile.displayName.slice(0, 60),
      text: clean,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `videos/${videoId}/comments`);
  }
}

export async function deleteCreatorVideo(videoId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'videos', videoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `videos/${videoId}`);
  }
}

// Chat messages & safety moderation
export async function fetchChatMessages(roomId: string): Promise<ChatMessageRecord[]> {
  try {
    const q = query(
      collection(db, 'chatMessages'),
      where('roomId', '==', roomId),
      limit(50)
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessageRecord, 'id'>) }));
    return rows.sort((a, b) => (a.createdAt?.toMillis() ?? 0) - (b.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'chatMessages');
  }
}

export async function sendChatMessage(
  profile: UserProfile,
  input: {
    roomId: string;
    msgType: ChatMessageRecord['msgType'];
    text: string;
    mediaLabel?: string;
    durationSec?: number;
  }
): Promise<ChatMessageRecord> {
  const payload = {
    roomId: input.roomId.slice(0, 60),
    senderId: profile.uid,
    senderName: profile.displayName.slice(0, 60),
    msgType: input.msgType,
    text: input.text.trim().slice(0, 500),
    mediaLabel: (input.mediaLabel || '').slice(0, 120),
    durationSec: Math.max(0, Math.min(7200, Math.round(input.durationSec ?? 0))),
    createdAt: serverTimestamp(),
  };
  try {
    const ref = await addDoc(collection(db, 'chatMessages'), payload);
    return { id: ref.id, ...payload, createdAt: undefined };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'chatMessages');
  }
}

export async function fetchMyModerationReports(uid: string): Promise<ModerationReportRecord[]> {
  try {
    const q = query(
      collection(db, 'moderationReports'),
      where('reporterId', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ModerationReportRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'moderationReports');
  }
}

export async function submitModerationReport(
  profile: UserProfile,
  targetName: string,
  action: 'block' | 'report',
  reason: string
): Promise<ModerationReportRecord> {
  const payload = {
    reporterId: profile.uid,
    targetName: targetName.trim().slice(0, 80),
    action,
    reason: reason.trim().slice(0, 240) || (action === 'block' ? 'User blocked' : 'Reported abuse'),
    createdAt: serverTimestamp(),
  };
  try {
    const ref = await addDoc(collection(db, 'moderationReports'), payload);
    return { id: ref.id, ...payload, createdAt: undefined };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'moderationReports');
  }
}

// Public Adda Rooms (10-20 members, Audio/Video/Text, Host Consent, Kick, 30/30/40 Gift Split)
export async function fetchAddaRooms(): Promise<AddaRoomRecord[]> {
  try {
    const q = query(collection(db, 'addaRooms'), orderBy('createdAt', 'desc'), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AddaRoomRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'addaRooms');
  }
}

export async function createPublicAddaRoom(
  profile: UserProfile,
  input: {
    title: string;
    topic: string;
    singerName: string;
    mode: 'audio' | 'video' | 'mixed';
    maxParticipants: number;
  }
): Promise<AddaRoomRecord> {
  const cap = Math.max(10, Math.min(20, Math.round(input.maxParticipants)));
  const payload = {
    hostId: profile.uid,
    hostName: profile.displayName.slice(0, 60),
    title: input.title.trim().slice(0, 80),
    topic: input.topic.trim().slice(0, 60),
    singerName: input.singerName.trim().slice(0, 60),
    mode: input.mode,
    maxParticipants: cap,
    publicHostConsent: true,
    noPrivatePaidCall: true,
    participantNames: [profile.displayName.slice(0, 60)],
    kickedNames: [],
    totalGiftCoins: 0,
    hostCoins: 0,
    singerCoins: 0,
    ownerCoins: 0,
    createdAt: serverTimestamp(),
  };
  try {
    const ref = await addDoc(collection(db, 'addaRooms'), payload);
    return { id: ref.id, ...payload, createdAt: undefined };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'addaRooms');
  }
}

export async function joinAddaRoom(roomId: string, participantName: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'addaRooms', roomId), {
      participantNames: arrayUnion(participantName.slice(0, 60)),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `addaRooms/${roomId}`);
  }
}

export async function kickAddaParticipant(roomId: string, targetName: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'addaRooms', roomId), {
      participantNames: arrayRemove(targetName),
      kickedNames: arrayUnion(targetName),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `addaRooms/${roomId}`);
  }
}

export async function fetchAddaMessages(roomId: string): Promise<AddaMessageRecord[]> {
  try {
    const q = query(collection(db, 'addaRooms', roomId, 'messages'), orderBy('createdAt', 'asc'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AddaMessageRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `addaRooms/${roomId}/messages`);
  }
}

export async function sendAddaMessage(
  roomId: string,
  profile: UserProfile,
  text: string,
  kind: 'message' | 'gift' | 'system' = 'message'
): Promise<AddaMessageRecord> {
  const clean = text.trim().slice(0, 240);
  try {
    const ref = await addDoc(collection(db, 'addaRooms', roomId, 'messages'), {
      senderId: profile.uid,
      senderName: profile.displayName.slice(0, 60),
      kind,
      text: clean,
      createdAt: serverTimestamp(),
    });
    return {
      id: ref.id,
      senderId: profile.uid,
      senderName: profile.displayName.slice(0, 60),
      kind,
      text: clean,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `addaRooms/${roomId}/messages`);
  }
}

export async function fetchAddaGifts(roomId: string): Promise<AddaGiftRecord[]> {
  try {
    const q = query(collection(db, 'addaRooms', roomId, 'gifts'), orderBy('createdAt', 'desc'), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AddaGiftRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `addaRooms/${roomId}/gifts`);
  }
}

export async function sendAddaGift(
  profile: UserProfile,
  room: AddaRoomRecord,
  giftType: 'Flower' | 'Love' | 'Diamond'
): Promise<{ profile: UserProfile; gift: AddaGiftRecord; roomDelta: { host: number; singer: number; owner: number; total: number } }> {
  const giftDef = ADDA_GIFTS.find((g) => g.id === giftType)!;
  const nextCoins = profile.coinsBalance - giftDef.coins;

  try {
    // 1. Deduct coins from sender (if user is host/singer, add split transparently)
    const nextHostEarn =
      room.hostId === profile.uid ? profile.hostEarningsCoins + giftDef.hostShare : profile.hostEarningsCoins;
    const nextSingerEarn =
      room.singerName === profile.displayName
        ? profile.singerEarningsCoins + giftDef.singerShare
        : profile.singerEarningsCoins;

    await updateDoc(doc(db, 'users', profile.uid), {
      coinsBalance: nextCoins,
      hostEarningsCoins: nextHostEarn,
      singerEarningsCoins: nextSingerEarn,
      updatedAt: serverTimestamp(),
    });

    // 2. Update Adda Room 30/30/40 counters
    await updateDoc(doc(db, 'addaRooms', room.id), {
      totalGiftCoins: room.totalGiftCoins + giftDef.coins,
      hostCoins: room.hostCoins + giftDef.hostShare,
      singerCoins: room.singerCoins + giftDef.singerShare,
      ownerCoins: room.ownerCoins + giftDef.ownerShare,
    });

    // 3. Immutable gift record
    const gRef = await addDoc(collection(db, 'addaRooms', room.id, 'gifts'), {
      senderId: profile.uid,
      senderName: profile.displayName.slice(0, 60),
      giftType,
      coins: giftDef.coins,
      hostShare: giftDef.hostShare,
      singerShare: giftDef.singerShare,
      ownerShare: giftDef.ownerShare,
      createdAt: serverTimestamp(),
    });

    // 4. Announce in room feed
    await sendAddaMessage(
      room.id,
      profile,
      `${giftDef.labelBn} গিফট (${giftDef.coins} কয়েন)`,
      'gift'
    );

    // 5. Sender wallet ledger entry
    await addDoc(collection(db, 'users', profile.uid, 'transactions'), {
      ownerId: profile.uid,
      type: 'gift',
      taskKey: `gift_${giftType.toLowerCase()}`,
      title: `${giftDef.labelBn} গিফট পাঠানো`,
      pointsDelta: 0,
      takaDelta: -giftDef.coins,
      status: 'paid',
      createdAt: serverTimestamp(),
    });

    return {
      profile: {
        ...profile,
        coinsBalance: nextCoins,
        hostEarningsCoins: nextHostEarn,
        singerEarningsCoins: nextSingerEarn,
      },
      gift: {
        id: gRef.id,
        senderId: profile.uid,
        senderName: profile.displayName.slice(0, 60),
        giftType,
        coins: giftDef.coins,
        hostShare: giftDef.hostShare,
        singerShare: giftDef.singerShare,
        ownerShare: giftDef.ownerShare,
      },
      roomDelta: {
        host: giftDef.hostShare,
        singer: giftDef.singerShare,
        owner: giftDef.ownerShare,
        total: giftDef.coins,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `addaRooms/${room.id}/gifts`);
  }
}

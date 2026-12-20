export type PageId = 'home' | 'earn' | 'adda' | 'wallet' | 'profile';

export const HERO_BANNER_IMG = '/src/assets/images/hero_earnkoro_banner_1797765313484.jpg';
export const ADDA_BANNER_IMG = '/src/assets/images/adda_room_banner_1797766820904.jpg';
export const CREATOR_THUMB_1_IMG = '/src/assets/images/video_creator_thumb_1_1797765311039.jpg';
export const CREATOR_THUMB_2_IMG = '/src/assets/images/video_creator_thumb_2_1797765313389.jpg';
export const SURVEY_CARD_IMG = '/src/assets/images/survey_community_card_1797765311920.jpg';

export const POINTS_PER_100_TAKA = 1000;
export const FIRST_WITHDRAW_MIN_TAKA = 1000;
export const NEXT_WITHDRAW_MIN_TAKA = 5000;
export const PAYOUT_DAY_OF_MONTH = 10;
export const BORO_SURVEY_DAILY_LIMIT = 3;
export const APP_INSTALL_REWARD_TAKA = 80;

export const BD_CITIES = [
  'ঢাকা',
  'চট্টগ্রাম',
  'সিলেট',
  'রাজশাহী',
  'খুলনা',
  'বরিশাল',
  'রংপুর',
  'ময়মনসিংহ',
  'কুমিল্লা',
  'গাজীপুর',
];

export interface EarnMethodDef {
  id: 'boro_survey' | 'app_install' | 'game_task' | 'refer';
  order: number;
  titleBn: string;
  limitBn: string;
  rewardBn: string;
}

export const EARN_METHODS: EarnMethodDef[] = [
  {
    id: 'boro_survey',
    order: 1,
    titleBn: 'বড় সার্ভে',
    limitBn: 'দৈনিক ৩টি',
    rewardBn: '১৫০ – ৪০০ টাকা',
  },
  {
    id: 'app_install',
    order: 2,
    titleBn: 'অ্যাপ ইনস্টল',
    limitBn: 'প্রতি অ্যাপ',
    rewardBn: '৮০ টাকা',
  },
  {
    id: 'game_task',
    order: 3,
    titleBn: 'গেম টাস্ক',
    limitBn: 'লেভেল সম্পন্ন',
    rewardBn: 'লেভেল = টাকা',
  },
  {
    id: 'refer',
    order: 4,
    titleBn: 'রেফার',
    limitBn: '৭ দিন ৫% কমিশন',
    rewardBn: '৫০ টাকা',
  },
];

export const BORO_SURVEY_QUESTIONS = [
  {
    qBn: 'আপনি কোন মোবাইল ব্যাংকিং বেশি ব্যবহার করেন?',
    optionsBn: ['bKash', 'Nagad', 'রকেট', 'উপায়'],
  },
  {
    qBn: 'প্রতিদিন কত ঘণ্টা ফোনে থাকেন?',
    optionsBn: ['১ ঘণ্টার কম', '১ – ২ ঘণ্টা', '২ – ৪ ঘণ্টা', '৪+ ঘণ্টা'],
  },
  {
    qBn: 'কোন ধরনের টাস্ক আপনার বেশি পছন্দ?',
    optionsBn: ['বড় সার্ভে', 'অ্যাপ ইনস্টল', 'গেম টাস্ক', 'রেফার'],
  },
];

export const APP_INSTALL_OFFERS = [
  { id: 'app_pay', nameBn: 'স্মার্ট পে ওয়ালেট', sizeBn: '২৪ MB', rewardTaka: 80 },
  { id: 'app_news', nameBn: 'বাংলা নিউজ ডেইলি', sizeBn: '১৮ MB', rewardTaka: 80 },
  { id: 'app_shop', nameBn: 'বাজার শপিং', sizeBn: '৩২ MB', rewardTaka: 80 },
  { id: 'app_music', nameBn: 'সুর মিউজিক প্লেয়ার', sizeBn: '২১ MB', rewardTaka: 80 },
];

export const GAME_LEVELS = [
  { level: 1, titleBn: 'লেভেল ১', targetTaps: 8, rewardTaka: 20 },
  { level: 2, titleBn: 'লেভেল ২', targetTaps: 12, rewardTaka: 35 },
  { level: 3, titleBn: 'লেভেল ৩', targetTaps: 16, rewardTaka: 50 },
];

export const FEED_THEMES = [
  { id: 0, labelBn: 'ঢাকা ক্রিয়েটর', image: CREATOR_THUMB_1_IMG },
  { id: 1, labelBn: 'চায়ের আড্ডা', image: CREATOR_THUMB_2_IMG },
  { id: 2, labelBn: 'স্মার্ট আয়', image: SURVEY_CARD_IMG },
  { id: 3, labelBn: 'ছাদের আড্ডা', image: ADDA_BANNER_IMG },
];

export const CURATED_SHORT_VIDEOS = [
  {
    id: 'curated_1',
    creatorId: 'earnkoro_official',
    creatorName: 'নুসরাত জাহান',
    title: 'দৈনিক বড় সার্ভে থেকে আয়',
    category: 'টিপস',
    caption: 'প্রতিদিন ৩টি বড় সার্ভে সম্পন্ন করে ১৫০–৪০০ টাকা আয়।',
    themeIndex: 0,
    views: 14280,
    likes: 1840,
    shares: 312,
    estimatedPayTaka: 0,
  },
  {
    id: 'curated_2',
    creatorId: 'earnkoro_official',
    creatorName: 'রফিক হাসান',
    title: 'সন্ধ্যার পাবলিক আড্ডা রুম',
    category: 'আড্ডা',
    caption: 'অডিও + ভিডিও আড্ডা ও গিফট শেয়ারিং।',
    themeIndex: 1,
    views: 9840,
    likes: 1120,
    shares: 208,
    estimatedPayTaka: 0,
  },
  {
    id: 'curated_3',
    creatorId: 'earnkoro_official',
    creatorName: 'সাদিয়া ইসলাম',
    title: 'পেমেন্ট নিয়ম ও তারিখ',
    category: 'তথ্য',
    caption: 'পরের মাসের ১০ তারিখে bKash / Nagad পেমেন্ট।',
    themeIndex: 2,
    views: 21500,
    likes: 3290,
    shares: 845,
    estimatedPayTaka: 0,
  },
];

export interface GiftDef {
  id: 'Flower' | 'Love' | 'Diamond';
  labelBn: string;
  coins: number;
  hostShare: number;
  singerShare: number;
  ownerShare: number;
}

export const ADDA_GIFTS: GiftDef[] = [
  { id: 'Flower', labelBn: 'ফুল', coins: 10, hostShare: 3, singerShare: 3, ownerShare: 4 },
  { id: 'Love', labelBn: 'লাভ', coins: 50, hostShare: 15, singerShare: 15, ownerShare: 20 },
  { id: 'Diamond', labelBn: 'ডায়মন্ড', coins: 200, hostShare: 60, singerShare: 60, ownerShare: 80 },
];

export const COIN_PACKAGES = [
  { id: 'pkg_50', coins: 50, taka: 50, labelBn: 'স্টার্টার' },
  { id: 'pkg_150', coins: 150, taka: 140, labelBn: 'জনপ্রিয়' },
  { id: 'pkg_500', coins: 500, taka: 450, labelBn: 'আড্ডা প্যাক' },
  { id: 'pkg_1200', coins: 1200, taka: 1000, labelBn: 'ভিআইপি' },
];

export function getTodayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getNextPayoutInfo(): { dateLabel: string; bnDateLabel: string; daysRemaining: number } {
  const now = new Date();
  let targetYear = now.getFullYear();
  let targetMonth = now.getMonth() + 1;
  if (now.getDate() < PAYOUT_DAY_OF_MONTH) {
    targetMonth = now.getMonth();
  }
  if (targetMonth > 11) {
    targetMonth = 0;
    targetYear += 1;
  }
  const target = new Date(targetYear, targetMonth, PAYOUT_DAY_OF_MONTH);
  const diffMs = target.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const daysRemaining = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthsBn = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  return {
    dateLabel: `10 ${monthsEn[targetMonth]} ${targetYear}`,
    bnDateLabel: `১০ ${monthsBn[targetMonth]} ${targetYear}`,
    daysRemaining,
  };
}

export function formatTaka(value: number): string {
  return `৳${Math.round(value).toLocaleString('en-US')}`;
}

export function generateReferralCode(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6);
  return `EK${clean.padEnd(6, '8')}`;
}

export function getOrCreateDeviceId(): string {
  const key = 'earnkoro_device_id';
  try {
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    const generated = `DEV-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
    localStorage.setItem(key, generated);
    return generated;
  } catch {
    return 'DEV-WEB-SINGLE';
  }
}

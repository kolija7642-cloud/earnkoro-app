export type Lang = 'en' | 'bn';

const LANG_KEY = 'earnkoro_lang';

export function loadSavedLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === 'bn' ? 'bn' : 'en';
  } catch {
    return 'en';
  }
}

export function saveLang(lang: Lang): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export const CATEGORY_LABELS: Record<string, { en: string; bn: string }> = {
  surveys: { en: 'Surveys', bn: 'সার্ভে' },
  typing: { en: 'Typing Jobs', bn: 'টাইপিং কাজ' },
  data_entry: { en: 'Data Entry', bn: 'ডেটা এন্ট্রি' },
  watch_videos: { en: 'Watch Videos', bn: 'ভিডিও দেখুন' },
  offers: { en: 'Offers', bn: 'অফার' },
  transcription: { en: 'Transcription', bn: 'ট্রান্সক্রিপশন' },
  pdf_to_word: { en: 'PDF to Word', bn: 'পিডিএফ থেকে ওয়ার্ড' },
  image_to_text: { en: 'Image to Text', bn: 'ইমেজ থেকে টেক্সট' },
  excel_formatting: { en: 'Excel Formatting', bn: 'এক্সেল ফরম্যাটিং' },
  text_correction: { en: 'Text Correction', bn: 'টেক্সট সংশোধন' },
  document_formatting: { en: 'Document Formatting', bn: 'ডকুমেন্ট ফরম্যাটিং' },
  verification: { en: 'Manual Verification', bn: 'ম্যানুয়াল যাচাই' },
};

export function categoryLabel(category: string, lang: Lang): string {
  const entry = CATEGORY_LABELS[category];
  if (!entry) return category.replace(/_/g, ' ');
  return lang === 'bn' ? entry.bn : entry.en;
}

export function formatBdt(amount: number): string {
  return `৳${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPts(points: number): string {
  return `${Math.round(Number(points || 0)).toLocaleString('en-US')} pts`;
}

export function formatDateTime(iso: string, lang: Lang): string {
  try {
    return new Date(iso).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const SUBMISSION_STATUS_LABEL: Record<string, { en: string; bn: string; tone: string }> = {
  pending_review: { en: 'Pending Review', bn: 'পর্যালোচনাধীন', tone: 'text-amber-400' },
  approved: { en: 'Approved', bn: 'অনুমোদিত', tone: 'text-emerald-400' },
  rejected: { en: 'Rejected', bn: 'প্রত্যাখ্যাত', tone: 'text-rose-400' },
  revision_requested: { en: 'Revision Requested', bn: 'সংশোধন প্রয়োজন', tone: 'text-[#E8C158]' },
};

export const WITHDRAWAL_STATUS_LABEL: Record<string, { en: string; bn: string; tone: string }> = {
  pending: { en: 'Pending', bn: 'অপেক্ষমাণ', tone: 'text-amber-400' },
  under_review: { en: 'Under Review', bn: 'যাচাই চলছে', tone: 'text-[#E8C158]' },
  paid: { en: 'Paid', bn: 'পরিশোধিত', tone: 'text-emerald-400' },
  rejected: { en: 'Rejected', bn: 'প্রত্যাখ্যাত', tone: 'text-rose-400' },
};

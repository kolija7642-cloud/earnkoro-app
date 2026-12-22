import React, { useState } from 'react';
import { Calendar, ChevronDown, ChevronUp, Megaphone, ShieldCheck } from 'lucide-react';
import type { NoticeItem } from '../lib/api';
import { formatDateTime, type Lang } from '../lib/i18n';

interface NoticeBoardProps {
  notices: NoticeItem[];
  lang: Lang;
  paymentGuaranteeConfirmed?: boolean;
}

const PREVIEW_LENGTH = 260;

export const NoticeBoard: React.FC<NoticeBoardProps> = ({
  notices,
  lang,
  paymentGuaranteeConfirmed = false,
}) => {
  const bn = lang === 'bn';
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const latest = notices[0];

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <section
      aria-label={bn ? 'নোটিশ বোর্ড' : 'Notice Board'}
      className="bg-[#171719] rounded-2xl border border-[#26262B] overflow-hidden"
    >
      <div className="bg-[#111114] border-b border-[#26262B] px-5 sm:px-6 py-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 text-[#D4AF37] flex items-center justify-center shrink-0">
            <Megaphone className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-[#F5F5F5]">
              {bn ? 'নোটিশ বোর্ড' : 'Notice Board'}
            </h2>
            <p className="text-[11px] text-[#A1A1AA]">
              {bn ? 'অফিশিয়াল ঘোষণা ও পেমেন্ট আপডেট' : 'Official announcements & payment updates'}
            </p>
          </div>
        </div>
        {latest && (
          <span className="text-[11px] text-[#A1A1AA] whitespace-nowrap shrink-0 hidden sm:inline">
            {formatDateTime(latest.updatedAt, lang)}
          </span>
        )}
      </div>

      <div className="p-5 sm:p-6">
        {notices.length === 0 ? (
          <p className="text-xs text-[#A1A1AA] text-center py-6">
            {bn
              ? 'এই মুহূর্তে কোনো সক্রিয় নোটিশ নেই। নতুন ঘোষণা এখানে প্রকাশ করা হবে।'
              : 'No active notices right now. New announcements will appear here.'}
          </p>
        ) : (
          <div className="divide-y divide-[#26262B]">
            {notices.map((notice, index) => {
              const isPersonal = notice.targetUserId !== 'all';
              const isLong = notice.body.length > PREVIEW_LENGTH;
              const isExpanded = Boolean(expandedIds[notice.id]);
              const bodyToShow =
                isLong && !isExpanded ? `${notice.body.slice(0, PREVIEW_LENGTH).trim()}…` : notice.body;

              return (
                <article
                  key={notice.id}
                  className={index === 0 ? 'pb-4 last:pb-0 space-y-3' : 'py-4 first:pt-0 last:pb-0 space-y-3'}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0 flex-1">
                      {isPersonal && (
                        <p className="text-[11px] font-bold text-[#D4AF37]">
                          {bn ? 'আপনার জন্য বিশেষ নোটিশ' : 'Personal notice'}
                        </p>
                      )}
                      <h3 className="text-sm sm:text-[15px] font-bold text-[#F5F5F5] leading-snug">
                        {notice.title}
                      </h3>
                    </div>
                  </div>

                  <p className="text-[13px] sm:text-sm text-[#D4D4D8] leading-relaxed whitespace-pre-line break-words">
                    {bodyToShow}
                  </p>

                  {isLong && (
                    <button
                      type="button"
                      onClick={() => toggleExpand(notice.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#D4AF37] hover:text-[#E8C158] hover:underline"
                    >
                      {isExpanded ? (
                        <>
                          {bn ? 'সংক্ষেপে দেখুন' : 'Show less'}
                          <ChevronUp className="w-3.5 h-3.5" />
                        </>
                      ) : (
                        <>
                          {bn ? 'বিস্তারিত দেখুন' : 'Read more'}
                          <ChevronDown className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  )}

                  {(notice.paymentDateText || notice.eligibilityText) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1 text-xs">
                      {notice.paymentDateText && (
                        <div className="flex items-start gap-2 text-[#D4D4D8]">
                          <Calendar className="w-3.5 h-3.5 text-[#D4AF37] mt-0.5 shrink-0" />
                          <span>
                            <span className="font-semibold text-[#F5F5F5]">
                              {bn ? 'পেমেন্টের তারিখ:' : 'Payment:'}
                            </span>{' '}
                            {notice.paymentDateText}
                          </span>
                        </div>
                      )}
                      {notice.eligibilityText && (
                        <div className="flex items-start gap-2 text-[#D4D4D8]">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF37] mt-0.5 shrink-0" />
                          <span>
                            <span className="font-semibold text-[#F5F5F5]">
                              {bn ? 'শর্ত:' : 'Eligibility:'}
                            </span>{' '}
                            {notice.eligibilityText}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {!paymentGuaranteeConfirmed && (
          <p className="mt-4 pt-3 border-t border-[#26262B] text-[11px] text-[#A1A1AA]">
            {bn
              ? 'বি.দ্র.: পেমেন্টের সময় ও যোগ্যতার শর্ত যাচাই সাপেক্ষে প্রযোজ্য।'
              : 'Note: Payment timing and eligibility are subject to verification and platform rules.'}
          </p>
        )}
      </div>
    </section>
  );
};

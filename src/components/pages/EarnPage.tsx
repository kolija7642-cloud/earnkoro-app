import React from 'react';
import {
  ChevronRight,
  ClipboardList,
  Download,
  Gamepad2,
  Users,
} from 'lucide-react';
import {
  BORO_SURVEY_DAILY_LIMIT,
  EARN_METHODS,
  EarnMethodDef,
  SURVEY_CARD_IMG,
} from '../../lib/catalog';
import type { UserProfile } from '../../lib/dataService';
import type { ActiveModalType } from '../EarnModals';

interface EarnPageProps {
  profile: UserProfile | null;
  onOpenModal: (modal: ActiveModalType) => void;
}

const ICONS: Record<EarnMethodDef['id'], React.ElementType> = {
  boro_survey: ClipboardList,
  app_install: Download,
  game_task: Gamepad2,
  refer: Users,
};

export const EarnPage: React.FC<EarnPageProps> = ({ profile, onOpenModal }) => {
  const getProgressText = (m: EarnMethodDef): string | null => {
    if (!profile) return null;
    if (m.id === 'boro_survey') {
      return `${Math.min(profile.boroSurveyCount, BORO_SURVEY_DAILY_LIMIT)}/${BORO_SURVEY_DAILY_LIMIT}`;
    }
    if (m.id === 'app_install') return `${profile.videoWatchCount} টি`;
    if (m.id === 'game_task') return `${profile.gamePlayCount} লেভেল`;
    if (m.id === 'refer') return `${profile.referralCount} জন`;
    return null;
  };

  return (
    <div className="space-y-6 ek-page-enter">
      <section className="bg-white rounded-3xl border border-[#E0E8E3] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-2.5">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0E241C] tracking-tight">
            আয়ের ৪টি মাধ্যম
          </h1>
          <ul className="space-y-1 text-xs sm:text-sm text-[#4A6359]">
            <li>• ১০০০ পয়েন্ট = ১০০ টাকা</li>
            <li>• পেমেন্ট: পরের মাসের ১০ তারিখ</li>
          </ul>
        </div>
        <div className="lg:col-span-5 relative min-h-[160px] bg-[#E8F0EC]">
          <img
            src={SURVEY_CARD_IMG}
            alt="EarnKoro"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {EARN_METHODS.map((m) => {
          const Icon = ICONS[m.id];
          const progress = getProgressText(m);
          return (
            <button
              key={m.id}
              onClick={() => onOpenModal(m.id)}
              className="group bg-white rounded-3xl border border-[#E0E8E3] p-7 text-left hover:border-[#047857] transition-colors flex flex-col justify-between gap-5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] text-[#064E3B] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg font-extrabold text-[#0E241C] truncate">
                      {m.order}. {m.titleBn}
                    </h2>
                    <p className="text-xs text-[#4A6359] mt-0.5">{m.limitBn}</p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#8BA097] group-hover:text-[#047857] shrink-0 transition-colors" />
              </div>

              <div className="flex items-center justify-between pt-3.5 border-t border-[#F0F4F2]">
                <span className="text-base font-extrabold font-mono tabular-nums text-[#B8860B]">
                  {m.rewardBn}
                </span>
                {progress && (
                  <span className="text-xs font-mono tabular-nums font-semibold text-[#047857]">
                    {progress}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </section>
    </div>
  );
};

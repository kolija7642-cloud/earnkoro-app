import React, { useState } from 'react';
import {
  ClipboardList,
  Download,
  Gamepad2,
  Heart,
  MessageCircle,
  Play,
  Radio,
  Send,
  Share2,
  Users,
  X,
} from 'lucide-react';
import {
  EARN_METHODS,
  FEED_THEMES,
  HERO_BANNER_IMG,
  PageId,
  formatTaka,
  getNextPayoutInfo,
} from '../../lib/catalog';
import type { CreatorVideoRecord, UserProfile, VideoCommentRecord } from '../../lib/dataService';
import type { ActiveModalType } from '../EarnModals';

interface HomePageProps {
  profile: UserProfile | null;
  videos: CreatorVideoRecord[];
  onNavigate: (page: PageId) => void;
  onOpenModal: (modal: ActiveModalType, video?: CreatorVideoRecord) => void;
  onVideoLike: (videoId: string) => Promise<void>;
  onVideoShare: (video: CreatorVideoRecord) => Promise<void>;
  onLoadComments: (videoId: string) => Promise<VideoCommentRecord[]>;
  onAddComment: (videoId: string, text: string) => Promise<VideoCommentRecord | null>;
  onRequireAuth: () => void;
}

const EARN_ICONS = {
  boro_survey: ClipboardList,
  app_install: Download,
  game_task: Gamepad2,
  refer: Users,
};

export const HomePage: React.FC<HomePageProps> = ({
  profile,
  videos,
  onNavigate,
  onOpenModal,
  onVideoLike,
  onVideoShare,
  onLoadComments,
  onAddComment,
  onRequireAuth,
}) => {
  const payout = getNextPayoutInfo();
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [commentVideo, setCommentVideo] = useState<CreatorVideoRecord | null>(null);
  const [comments, setComments] = useState<VideoCommentRecord[]>([]);
  const [commentInput, setCommentInput] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);

  const openComments = async (vid: CreatorVideoRecord) => {
    setCommentVideo(vid);
    setCommentInput('');
    if (vid.id.startsWith('curated_')) {
      setComments([
        { id: 'c1', authorId: 'u1', authorName: 'সাদিয়া ইসলাম', text: 'খুব ভালো তথ্য।' },
        { id: 'c2', authorId: 'u2', authorName: 'তারিক আহমেদ', text: 'পরের মাসের ১০ তারিখের অপেক্ষায়।' },
      ]);
      return;
    }
    setLoadingComments(true);
    try {
      const list = await onLoadComments(vid.id);
      setComments(list);
    } finally {
      setLoadingComments(false);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentVideo || !commentInput.trim()) return;
    if (!profile) {
      onRequireAuth();
      return;
    }
    const text = commentInput.trim();
    if (commentVideo.id.startsWith('curated_')) {
      setComments((prev) => [
        { id: `local_${Date.now()}`, authorId: profile.uid, authorName: profile.displayName, text },
        ...prev,
      ]);
      setCommentInput('');
      return;
    }
    const saved = await onAddComment(commentVideo.id, text);
    if (saved) {
      setComments((prev) => [saved, ...prev]);
      setCommentInput('');
    }
  };

  return (
    <div className="space-y-7 ek-page-enter">
      {/* Hero Strip */}
      <section className="relative overflow-hidden rounded-3xl bg-[#042A1F] border border-[#0D4434]">
        <img
          src={HERO_BANNER_IMG}
          alt="EarnKoro"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#021E16]/95 via-[#03261C]/82 to-[#03261C]/40" />
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 p-6 sm:p-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
              আয় • আড্ডা • শর্ট ভিডিও
            </h1>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => onNavigate('earn')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C8961E] text-[#052218] font-bold text-xs sm:text-sm hover:bg-[#E8C158] min-h-[42px]"
              >
                আয় শুরু করুন
              </button>
              <button
                onClick={() => onNavigate('adda')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/12 text-white border border-white/25 font-semibold text-xs sm:text-sm hover:bg-white/20 min-h-[42px]"
              >
                <Radio className="w-4 h-4" />
                আড্ডা রুম
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-3 gap-2.5 text-white font-mono tabular-nums">
            <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-3.5">
              <p className="text-[11px] font-sans text-white/75">পেন্ডিং</p>
              <p className="text-lg font-extrabold text-[#F3D174] mt-0.5">{formatTaka(profile?.pendingTaka ?? 0)}</p>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-3.5">
              <p className="text-[11px] font-sans text-white/75">উত্তোলনযোগ্য</p>
              <p className="text-lg font-extrabold mt-0.5">{formatTaka(profile?.availableTaka ?? 0)}</p>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-3.5">
              <p className="text-[11px] font-sans text-white/75">পেমেন্ট</p>
              <p className="text-lg font-extrabold text-[#F3D174] mt-0.5">{payout.daysRemaining} দিন</p>
            </div>
          </div>
        </div>
      </section>

      {/* Quick 4 Earn Shortcuts */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {EARN_METHODS.map((m) => {
          const Icon = EARN_ICONS[m.id];
          return (
            <button
              key={m.id}
              onClick={() => onOpenModal(m.id)}
              className="bg-white rounded-2xl border border-[#E0E8E3] p-4 text-left hover:border-[#047857] transition-colors space-y-2"
            >
              <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#064E3B] flex items-center justify-center">
                <Icon className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#0E241C]">{m.titleBn}</p>
                <p className="text-xs font-mono font-bold text-[#B8860B] mt-0.5">{m.rewardBn}</p>
              </div>
            </button>
          );
        })}
      </section>

      {/* Short Video Feed */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#0E241C]">শর্ট ভিডিও</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {videos.map((vid) => {
            const theme = FEED_THEMES[vid.themeIndex % FEED_THEMES.length];
            const isLiked = likedIds.includes(vid.id);
            return (
              <article
                key={vid.id}
                className="bg-white rounded-3xl border border-[#E0E8E3] overflow-hidden flex flex-col"
              >
                <button
                  onClick={() => onOpenModal('video_watch', vid)}
                  className="group relative aspect-[4/5] w-full bg-[#06241B] text-left overflow-hidden"
                >
                  <img
                    src={theme.image}
                    alt={vid.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-sm text-white flex items-center justify-center border border-white/30">
                      <Play className="w-5 h-5 fill-white ml-0.5" />
                    </div>
                  </div>
                  <div className="absolute bottom-3.5 left-4 right-4 text-white space-y-1">
                    <p className="text-[11px] font-medium text-[#E8C158] font-mono tabular-nums">
                      {vid.views.toLocaleString()} ভিউ
                    </p>
                    <h3 className="text-sm font-bold leading-snug line-clamp-2">{vid.title}</h3>
                    <p className="text-xs text-white/75 truncate">{vid.creatorName}</p>
                  </div>
                </button>

                <div className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={async () => {
                        if (isLiked) return;
                        setLikedIds((prev) => [...prev, vid.id]);
                        if (profile && !vid.id.startsWith('curated_')) {
                          await onVideoLike(vid.id);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-[#0E241C] hover:bg-[#F2F6F4] min-h-[40px]"
                    >
                      <Heart className={`w-4 h-4 ${isLiked ? 'fill-rose-500 text-rose-500' : 'text-[#4A6359]'}`} />
                      <span className="font-mono tabular-nums">{(vid.likes + (isLiked ? 1 : 0)).toLocaleString()}</span>
                    </button>
                    <button
                      onClick={() => void openComments(vid)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-[#0E241C] hover:bg-[#F2F6F4] min-h-[40px]"
                    >
                      <MessageCircle className="w-4 h-4 text-[#4A6359]" />
                      <span>কমেন্ট</span>
                    </button>
                  </div>
                  <button
                    onClick={() => void onVideoShare(vid)}
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold text-[#064E3B] hover:bg-[#ECFDF5] min-h-[40px]"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Comments Drawer */}
      {commentVideo && (
        <div
          className="fixed inset-0 z-50 bg-[#041A13]/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setCommentVideo(null)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-[#E0E8E3] max-h-[80vh] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E9F0EC]">
              <h3 className="text-base font-bold text-[#0E241C] truncate">কমেন্ট</h3>
              <button
                onClick={() => setCommentVideo(null)}
                aria-label="বন্ধ করুন"
                className="w-10 h-10 rounded-xl flex items-center justify-center text-[#4A6359] hover:bg-[#F2F6F4]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {loadingComments ? (
                <p className="text-xs text-[#4A6359] text-center py-4">লোড হচ্ছে...</p>
              ) : comments.length === 0 ? (
                <p className="text-xs text-[#4A6359] text-center py-6">কোনো কমেন্ট নেই</p>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="pb-3 border-b border-[#F0F4F2] last:border-0">
                    <p className="text-xs font-bold text-[#064E3B]">{c.authorName}</p>
                    <p className="text-sm text-[#0E241C] mt-0.5">{c.text}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleCommentSubmit} className="p-4 border-t border-[#E9F0EC] flex items-center gap-2">
              <input
                type="text"
                maxLength={300}
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="কমেন্ট লিখুন..."
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#DCE6E0] text-sm focus:outline-none focus:border-[#047857]"
              />
              <button
                type="submit"
                disabled={!commentInput.trim()}
                className="w-11 h-11 rounded-xl bg-[#064E3B] text-white flex items-center justify-center hover:bg-[#047857] disabled:opacity-45 shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

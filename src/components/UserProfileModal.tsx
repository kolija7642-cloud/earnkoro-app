import React, { useCallback, useEffect, useState } from 'react';
import { Ban, Flag, MessageCircle, Phone, Video, X } from 'lucide-react';
import { api, type PublicProfileSummary, type SocialPostItem } from '../lib/api';
import { formatDateTime, type Lang } from '../lib/i18n';

interface UserProfileModalProps {
  targetUid: string;
  lang: Lang;
  onClose: () => void;
  onMessage: (user: PublicProfileSummary) => void;
  onStartCall: (user: PublicProfileSummary, callType: 'audio' | 'video') => void;
  onToast: (msg: string) => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  targetUid,
  lang,
  onClose,
  onMessage,
  onStartCall,
  onToast,
}) => {
  const bn = lang === 'bn';
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<PublicProfileSummary | null>(null);
  const [posts, setPosts] = useState<SocialPostItem[]>([]);
  const [isMe, setIsMe] = useState(false);
  const [blockedByMe, setBlockedByMe] = useState(false);
  const [blockedByOther, setBlockedByOther] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.userProfile(targetUid);
      setProfile(res.profile);
      setPosts(res.posts);
      setIsMe(res.isMe);
      setBlockedByMe(res.blockedByMe);
      setBlockedByOther(res.blockedByOther);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load profile.');
      onClose();
    } finally {
      setLoading(false);
    }
  }, [targetUid, onToast, onClose]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleToggleBlock = async () => {
    if (!profile) return;
    try {
      if (blockedByMe) {
        await api.unblockUser(profile.uid);
        setBlockedByMe(false);
        onToast(bn ? 'আনব্লক করা হয়েছে।' : 'User unblocked.');
      } else {
        await api.blockUser(profile.uid);
        setBlockedByMe(true);
        onToast(bn ? 'ব্যবহারকারীকে ব্লক করা হয়েছে।' : 'User blocked.');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !reportReason.trim()) return;
    try {
      await api.submitReport({ targetType: 'user', targetId: profile.uid, reason: reportReason.trim() });
      onToast(bn ? 'রিপোর্ট জমা হয়েছে।' : 'User reported.');
      setReportOpen(false);
      setReportReason('');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to submit report.');
    }
  };

  const initials = (profile?.name || 'EK')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl border border-[#E2E8F0] shadow-2xl max-h-[88vh] flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[#F1F5F9] flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#0F172A]">
            {bn ? 'ব্যবহারকারীর প্রোফাইল' : 'User Profile'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9]"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {loading || !profile ? (
            <p className="text-xs text-[#64748B] text-center py-8">{bn ? 'লোড হচ্ছে...' : 'Loading profile...'}</p>
          ) : (
            <>
              {/* Public info ONLY — never displays balance, phone, or payment info */}
              <div className="flex items-start gap-4">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.name}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-2xl object-cover shrink-0 border border-[#E2E8F0]"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-[#1D4ED8] text-white flex items-center justify-center text-lg font-bold shrink-0">
                    {initials}
                  </div>
                )}
                <div className="min-w-0 space-y-1">
                  <h2 className="text-lg font-bold text-[#0F172A] truncate">{profile.name}</h2>
                  <p className="text-xs text-[#475569] leading-relaxed">
                    {profile.bio || (bn ? 'কোনো পরিচিতি যোগ করা হয়নি।' : 'No bio added yet.')}
                  </p>
                </div>
              </div>

              {!isMe && (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={blockedByMe || blockedByOther}
                      onClick={() => {
                        onMessage(profile);
                        onClose();
                      }}
                      className="h-10 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#1E40AF] disabled:opacity-50"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      {bn ? 'মেসেজ' : 'Message'}
                    </button>
                    <button
                      type="button"
                      disabled={blockedByMe || blockedByOther}
                      onClick={() => {
                        onStartCall(profile, 'audio');
                        onClose();
                      }}
                      className="h-10 rounded-xl bg-[#059669] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#047857] disabled:opacity-50"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      {bn ? 'অডিও' : 'Audio'}
                    </button>
                    <button
                      type="button"
                      disabled={blockedByMe || blockedByOther}
                      onClick={() => {
                        onStartCall(profile, 'video');
                        onClose();
                      }}
                      className="h-10 rounded-xl border border-[#CBD5E1] text-[#0F172A] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#F8FAFC] disabled:opacity-50"
                    >
                      <Video className="w-3.5 h-3.5" />
                      {bn ? 'ভিডিও' : 'Video'}
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleToggleBlock}
                      className="flex-1 h-9 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC] inline-flex items-center justify-center gap-1.5"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      {blockedByMe ? (bn ? 'আনব্লক' : 'Unblock') : (bn ? 'ব্লক' : 'Block')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportOpen((v) => !v)}
                      className="flex-1 h-9 rounded-xl border border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50 inline-flex items-center justify-center gap-1.5"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      {bn ? 'রিপোর্ট' : 'Report'}
                    </button>
                  </div>

                  {reportOpen && (
                    <form onSubmit={handleReport} className="flex gap-2">
                      <input
                        type="text"
                        required
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                        placeholder={bn ? 'রিপোর্টের কারণ...' : 'Reason for report...'}
                        className="flex-1 h-9 px-3 rounded-lg border border-rose-200 text-xs"
                      />
                      <button type="submit" className="px-3 h-9 rounded-lg bg-rose-600 text-white text-xs font-semibold">
                        {bn ? 'পাঠান' : 'Send'}
                      </button>
                    </form>
                  )}
                </div>
              )}

              <div className="space-y-3 pt-2 border-t border-[#F1F5F9]">
                <h4 className="text-xs font-bold text-[#64748B]">
                  {bn ? `পোস্ট (${posts.length})` : `Posts (${posts.length})`}
                </h4>
                {posts.length === 0 ? (
                  <p className="text-xs text-[#64748B] text-center py-6">
                    {bn ? 'এখনো কোনো পোস্ট নেই।' : 'No posts yet.'}
                  </p>
                ) : (
                  posts.map((p) => (
                    <article key={p.id} className="pb-4 border-b border-[#F1F5F9] last:border-0 space-y-2 text-xs">
                      <p className="text-[11px] text-[#64748B]">{formatDateTime(p.createdAt, lang)}</p>
                      {p.content && <p className="text-[#0F172A] whitespace-pre-line leading-relaxed">{p.content}</p>}
                      {p.mediaType === 'image' && p.mediaDataUrl && (
                        <img
                          src={p.mediaDataUrl}
                          alt={p.authorName}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full max-h-64 object-cover rounded-2xl border border-[#E2E8F0]"
                        />
                      )}
                      {p.mediaType === 'video' && p.mediaDataUrl && (
                        <video
                          src={p.mediaDataUrl}
                          controls
                          preload="metadata"
                          className="w-full max-h-64 rounded-2xl bg-black"
                        />
                      )}
                    </article>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

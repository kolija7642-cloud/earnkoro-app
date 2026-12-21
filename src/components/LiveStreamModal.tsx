import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Eye, Flag, Radio, Send, Square, X } from 'lucide-react';
import { api, type LiveCommentItem, type LiveStreamItem } from '../lib/api';
import { formatDateTime, type Lang } from '../lib/i18n';

interface LiveStreamModalProps {
  stream: LiveStreamItem;
  lang: Lang;
  liveConfigured: boolean;
  onClose: () => void;
  onEnded: () => void;
  onToast: (msg: string) => void;
}

export const LiveStreamModal: React.FC<LiveStreamModalProps> = ({
  stream,
  lang,
  liveConfigured,
  onClose,
  onEnded,
  onToast,
}) => {
  const bn = lang === 'bn';
  const [viewerCount, setViewerCount] = useState(stream.viewerCount);
  const [comments, setComments] = useState<LiveCommentItem[]>([]);
  const [draft, setDraft] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');

  const loadComments = useCallback(async () => {
    try {
      const res = await api.liveComments(stream.id);
      setComments(res.comments);
    } catch {
      // non-fatal
    }
  }, [stream.id]);

  useEffect(() => {
    void api.joinLive(stream.id).then((res) => setViewerCount(res.stream.viewerCount)).catch(() => {});
    void loadComments();
    const timer = window.setInterval(() => void loadComments(), 5000);
    return () => {
      window.clearInterval(timer);
      void api.leaveLive(stream.id).catch(() => {});
    };
  }, [stream.id, loadComments]);

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    try {
      const res = await api.addLiveComment(stream.id, draft.trim());
      setComments((prev) => [...prev, res.comment]);
      setDraft('');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to send comment.');
    }
  };

  const handleEndLive = async () => {
    try {
      await api.endLive(stream.id);
      onToast(bn ? 'লাইভ শেষ হয়েছে।' : 'Live stream ended.');
      onEnded();
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to end live stream.');
    }
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportReason.trim()) return;
    try {
      await api.submitReport({ targetType: 'live', targetId: stream.id, reason: reportReason.trim() });
      onToast(bn ? 'রিপোর্ট জমা হয়েছে।' : 'Report submitted.');
      setReportOpen(false);
      setReportReason('');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to submit report.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl border border-[#E2E8F0] overflow-hidden shadow-2xl max-h-[88vh] flex flex-col"
      >
        <div className="bg-[#0F172A] text-white p-5 flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
              <Radio className="w-4 h-4" />
              <span>{stream.hostName}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-white">
                <Eye className="w-3.5 h-3.5" />
                {viewerCount}
              </span>
            </div>
            <h3 className="text-base font-bold truncate">{stream.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-300 hover:bg-white/10"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {!liveConfigured && (
          <div className="bg-amber-50 border-b border-amber-200 px-5 py-3 text-xs text-amber-900 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {bn
                ? 'ভিডিও স্ট্রিমিং প্রোভাইডার (LiveKit/Agora/Mux) এখনো কনফিগার করা হয়নি। শুধু লাইভ কমেন্ট ও দর্শক সংখ্যা সক্রিয়।'
                : 'Video broadcast provider (LiveKit/Agora/Mux) is not configured yet. Comments and viewer count are active.'}
            </span>
          </div>
        )}

        <div className="px-5 py-3 border-b border-[#F1F5F9] flex items-center justify-between gap-2 text-xs">
          <span className="text-[#64748B] truncate">{stream.description || (bn ? 'লাইভ সেশন' : 'Live session')}</span>
          <div className="flex items-center gap-2 shrink-0">
            {stream.isHost ? (
              <button
                type="button"
                onClick={handleEndLive}
                className="inline-flex items-center gap-1 px-3 h-8 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700"
              >
                <Square className="w-3 h-3" />
                {bn ? 'লাইভ শেষ করুন' : 'End Live'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setReportOpen((v) => !v)}
                className="inline-flex items-center gap-1 px-3 h-8 rounded-lg border border-[#CBD5E1] text-[#334155] font-semibold hover:bg-[#F8FAFC]"
              >
                <Flag className="w-3 h-3" />
                {bn ? 'রিপোর্ট' : 'Report'}
              </button>
            )}
          </div>
        </div>

        {reportOpen && (
          <form onSubmit={handleReport} className="px-5 py-3 bg-rose-50 border-b border-rose-100 flex gap-2">
            <input
              type="text"
              required
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder={bn ? 'রিপোর্টের কারণ লিখুন...' : 'Reason for reporting...'}
              className="flex-1 h-9 px-3 rounded-lg border border-rose-200 bg-white text-xs"
            />
            <button type="submit" className="px-3 h-9 rounded-lg bg-rose-600 text-white text-xs font-semibold">
              {bn ? 'পাঠান' : 'Send'}
            </button>
          </form>
        )}

        <div className="flex-1 overflow-y-auto p-5 space-y-3 min-h-[200px]">
          {comments.length === 0 ? (
            <p className="text-xs text-[#64748B] text-center py-6">
              {bn ? 'এখনো কোনো কমেন্ট নেই।' : 'No comments yet.'}
            </p>
          ) : (
            comments.map((c) => (
              <div key={c.id} className="text-xs space-y-0.5">
                <p className="font-bold text-[#0F172A]">
                  {c.authorName}{' '}
                  <span className="font-normal text-[#94A3B8] text-[10px]">
                    {formatDateTime(c.createdAt, lang)}
                  </span>
                </p>
                <p className="text-[#334155]">{c.content}</p>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleComment} className="p-4 border-t border-[#E2E8F0] flex items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={bn ? 'কমেন্ট লিখুন...' : 'Write a live comment...'}
            className="flex-1 h-10 px-3.5 rounded-xl border border-[#CBD5E1] text-xs"
          />
          <button
            type="submit"
            aria-label="Send comment"
            className="w-10 h-10 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center shrink-0 hover:bg-[#1E40AF]"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};

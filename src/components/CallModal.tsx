import React, { useEffect, useState } from 'react';
import { AlertTriangle, Phone, PhoneOff, Video, X } from 'lucide-react';
import { api, type CallItem, type ServerUser } from '../lib/api';
import type { Lang } from '../lib/i18n';

interface CallModalProps {
  user: ServerUser;
  lang: Lang;
  mode: 'confirm' | 'active' | 'incoming' | 'summary';
  targetUser?: { uid: string; name: string; avatarUrl?: string };
  callType: 'audio' | 'video';
  call?: CallItem | null;
  summary?: { durationSeconds: number; pointsCharged: number; reason?: string } | null;
  onClose: () => void;
  onUserUpdated: (user: ServerUser) => void;
  onCallStarted: (call: CallItem) => void;
  onCallEnded: (summary: { durationSeconds: number; pointsCharged: number; reason?: string }) => void;
  onToast: (msg: string) => void;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const CallModal: React.FC<CallModalProps> = ({
  user,
  lang,
  mode,
  targetUser,
  callType,
  call,
  summary,
  onClose,
  onUserUpdated,
  onCallStarted,
  onCallEnded,
  onToast,
}) => {
  const bn = lang === 'bn';
  const [config, setConfig] = useState<{
    audioCallPointsPerMin: number;
    videoCallPointsPerMin: number;
    rtcConfigured: boolean;
    rtcProvider: string;
  } | null>(null);
  const [loadingCfg, setLoadingCfg] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [pointsUsed, setPointsUsed] = useState(0);
  const [lowBalance, setLowBalance] = useState(false);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const res = await api.callConfig();
        if (mounted) setConfig(res);
      } catch {
        if (mounted) setError(bn ? 'কল তথ্য লোড করা যায়নি।' : 'Unable to load call settings.');
      } finally {
        if (mounted) setLoadingCfg(false);
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, [bn]);

  // Server-authoritative call tick timer when answered
  useEffect(() => {
    if (mode !== 'active' || !call || call.status !== 'answered') return;
    const timer = window.setInterval(async () => {
      try {
        const tick = await api.tickCall(call.id);
        setElapsed(tick.durationSeconds);
        setPointsUsed(tick.pointsUsed);
        setLowBalance(tick.lowBalance);
        if (tick.mustEnd || tick.status === 'ended') {
          window.clearInterval(timer);
          if (typeof tick.callerRemainingPoints === 'number') {
            onUserUpdated({ ...user, availablePoints: tick.callerRemainingPoints });
          }
          onCallEnded({
            durationSeconds: tick.durationSeconds,
            pointsCharged: tick.pointsUsed,
            reason: 'points_exhausted',
          });
        }
      } catch {
        // ignore transient tick errors
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [mode, call, user, onUserUpdated, onCallEnded]);

  const rate =
    callType === 'video'
      ? config?.videoCallPointsPerMin ?? 25
      : config?.audioCallPointsPerMin ?? 10;
  const maxMinutes = rate > 0 ? Math.floor(user.availablePoints / rate) : 0;

  const handleConfirmStart = async () => {
    if (!targetUser) return;
    setError('');
    setBusy(true);
    try {
      const res = await api.initiateCall({
        receiverId: targetUser.uid,
        callType,
        confirmedRate: true,
      });
      onCallStarted(res.call);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start call.');
    } finally {
      setBusy(false);
    }
  };

  const handleAnswer = async () => {
    if (!call) return;
    setBusy(true);
    try {
      const res = await api.answerCall(call.id);
      onCallStarted(res.call);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to answer call.');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (!call) return;
    setBusy(true);
    try {
      await api.rejectCall(call.id);
    } finally {
      setBusy(false);
      onClose();
    }
  };

  const handleEnd = async () => {
    if (!call) return;
    setBusy(true);
    try {
      if (call.status === 'ringing' && call.callerId === user.uid) {
        await api.cancelCall(call.id);
        onCallEnded({ durationSeconds: 0, pointsCharged: 0, reason: 'cancelled' });
      } else {
        const res = await api.endCall(call.id, 'hangup');
        if (call.callerId === user.uid) {
          onUserUpdated({ ...user, availablePoints: res.callerRemainingPoints });
        }
        onCallEnded({
          durationSeconds: res.durationSeconds,
          pointsCharged: call.callerId === user.uid ? res.pointsCharged : 0,
          reason: 'ended',
        });
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to end call.');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const isCaller = call ? call.callerId === user.uid : true;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={mode === 'confirm' || mode === 'summary' ? onClose : undefined}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white rounded-3xl border border-[#E2E8F0] p-6 shadow-2xl space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${callType === 'video' ? 'bg-[#EFF6FF] text-[#1D4ED8]' : 'bg-[#ECFDF5] text-[#059669]'}`}>
              {callType === 'video' ? <Video className="w-5 h-5" /> : <Phone className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-[#0F172A] truncate">
                {callType === 'video' ? (bn ? 'ভিডিও কল' : 'Video Call') : (bn ? 'অডিও কল' : 'Audio Call')}
              </h3>
              <p className="text-xs text-[#64748B] truncate">
                {targetUser?.name || call?.callerName || call?.otherName || ''}
              </p>
            </div>
          </div>
          {(mode === 'confirm' || mode === 'summary') && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F9]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {mode === 'confirm' && (
          <>
            {loadingCfg ? (
              <p className="text-xs text-[#64748B] text-center py-4">
                {bn ? 'লোড হচ্ছে...' : 'Loading call rate...'}
              </p>
            ) : (
              <div className="space-y-4">
                {!config?.rtcConfigured && (
                  <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 space-y-1">
                    <p className="font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      {bn ? 'মিডিয়া সেবা কনফিগার করা হয়নি' : 'Media service not configured'}
                    </p>
                    <p className="leading-relaxed">
                      {bn
                        ? 'অডিও/ভিডিও কলের জন্য সার্ভারে LiveKit, Agora অথবা TURN সার্ভারের কী সেটআপ করতে হবে। কনফিগার না হওয়া পর্যন্ত লাইভ কল চালু হবে না এবং কোনো পয়েন্ট কাটা হবে না।'
                        : 'Configure LiveKit, Agora, or TURN server credentials on the server to enable live audio/video calls. No points will be charged while unconfigured.'}
                    </p>
                  </div>
                )}

                <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#64748B]">{bn ? 'প্রতি মিনিট রেট' : 'Rate per minute'}</span>
                    <span className="font-mono font-bold text-[#0F172A] tabular-nums">
                      {rate} {bn ? 'পয়েন্ট/মিনিট' : 'pts/min'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#64748B]">{bn ? 'আপনার বর্তমান পয়েন্ট' : 'Your available points'}</span>
                    <span className="font-mono font-bold text-[#059669] tabular-nums">
                      {user.availablePoints.toLocaleString()} pts
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#64748B]">{bn ? 'সর্বোচ্চ কথা বলার সময়' : 'Estimated max time'}</span>
                    <span className="font-mono font-semibold text-[#334155] tabular-nums">
                      ~{maxMinutes} min
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-[#64748B] leading-relaxed">
                  {bn
                    ? 'শুধুমাত্র কলকারী পয়েন্ট পরিশোধ করবেন। কল গ্রহণ করার পর থেকেই সময় গণনা শুরু হবে। কল না ধরলে বা বাতিল হলে কোনো পয়েন্ট কাটা হবে না।'
                    : 'Only the caller is charged. Billing starts only after the call is answered. Missed, rejected, or cancelled calls cost 0 points.'}
                </p>

                {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 h-11 rounded-xl border border-[#CBD5E1] text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                  >
                    {bn ? 'বাতিল' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    disabled={busy || !config?.rtcConfigured || user.availablePoints < rate}
                    onClick={handleConfirmStart}
                    className="flex-1 h-11 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {busy ? (bn ? 'শুরু হচ্ছে...' : 'Calling...') : bn ? 'নিশ্চিত করে কল দিন' : 'Confirm & Call'}
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {mode === 'incoming' && call && (
          <div className="space-y-4 text-center">
            <p className="text-sm font-semibold text-[#0F172A]">
              {bn ? 'আপনাকে কল করা হচ্ছে...' : 'Incoming call...'}
            </p>
            <p className="text-xs text-[#059669] font-medium">
              {bn ? 'কল গ্রহণ করলে আপনার কোনো পয়েন্ট কাটা হবে না।' : 'Answering this call is free for you (0 points).'}
            </p>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleReject}
                className="flex-1 h-11 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
              >
                {bn ? 'কেটে দিন' : 'Decline'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleAnswer}
                className="flex-1 h-11 rounded-xl bg-[#059669] text-white text-xs font-semibold hover:bg-[#047857]"
              >
                {bn ? 'রিসিভ করুন' : 'Answer'}
              </button>
            </div>
          </div>
        )}

        {mode === 'active' && call && (
          <div className="space-y-4 text-center">
            <p className="text-xs font-semibold text-[#475569]">
              {call.status === 'ringing'
                ? bn ? 'রিং হচ্ছে...' : 'Ringing...'
                : bn ? 'কল সংযুক্ত (সময় ও পয়েন্ট হিসাব চলছে)' : 'Call active (server billing)'}
            </p>
            <p className="text-4xl font-extrabold font-mono tabular-nums text-[#0F172A]">
              {formatDuration(elapsed)}
            </p>
            {isCaller && (
              <p className="text-xs font-mono text-[#1D4ED8] tabular-nums">
                {bn ? 'ব্যবহৃত পয়েন্ট:' : 'Points used:'} {pointsUsed} pts
              </p>
            )}
            {isCaller && lowBalance && (
              <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                {bn
                  ? 'সতর্কতা: আপনার পয়েন্ট প্রায় শেষ হয়ে গেছে। পয়েন্ট শেষ হলে কল স্বয়ংক্রিয়ভাবে বন্ধ হবে।'
                  : 'Low balance warning: call will end automatically when points reach 0.'}
              </p>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={handleEnd}
              className="w-full h-11 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
            >
              <PhoneOff className="w-4 h-4" />
              {bn ? 'কল শেষ করুন' : 'End Call'}
            </button>
          </div>
        )}

        {mode === 'summary' && (
          <div className="space-y-4 text-center">
            <p className="text-sm font-bold text-[#0F172A]">
              {bn ? 'কল শেষ হয়েছে' : 'Call Ended'}
            </p>
            <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">{bn ? 'মোট সময়' : 'Duration'}</span>
                <span className="font-mono font-bold tabular-nums">
                  {formatDuration(summary?.durationSeconds ?? 0)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">{bn ? 'কাটা পয়েন্ট' : 'Points deducted'}</span>
                <span className="font-mono font-bold text-[#1D4ED8] tabular-nums">
                  {summary?.pointsCharged ?? 0} pts
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full h-11 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-[#1E40AF]"
            >
              {bn ? 'ঠিক আছে' : 'Done'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

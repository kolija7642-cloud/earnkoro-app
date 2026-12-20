import React, { useEffect, useState } from 'react';
import {
  Coins,
  Flower2,
  Gem,
  Heart,
  Mic,
  Plus,
  Send,
  UserX,
  Users,
  Video,
  X,
} from 'lucide-react';
import { ADDA_BANNER_IMG, ADDA_GIFTS, COIN_PACKAGES, formatTaka } from '../../lib/catalog';
import type {
  AddaGiftRecord,
  AddaMessageRecord,
  AddaRoomRecord,
  UserProfile,
} from '../../lib/dataService';

interface AddaRoomPageProps {
  profile: UserProfile | null;
  rooms: AddaRoomRecord[];
  busy: boolean;
  onCreateRoom: (input: {
    title: string;
    topic: string;
    singerName: string;
    mode: 'audio' | 'video' | 'mixed';
    maxParticipants: number;
  }) => Promise<void>;
  onJoinRoom: (room: AddaRoomRecord) => Promise<void>;
  onKickUser: (roomId: string, targetName: string) => Promise<void>;
  onLoadRoomFeed: (roomId: string) => Promise<{ messages: AddaMessageRecord[]; gifts: AddaGiftRecord[] }>;
  onSendRoomMessage: (roomId: string, text: string) => Promise<AddaMessageRecord | null>;
  onSendGift: (room: AddaRoomRecord, giftType: 'Flower' | 'Love' | 'Diamond') => Promise<void>;
  onBuyCoinsBkash: (coins: number, takaAmount: number, bkashNumber: string) => Promise<void>;
  onRequireAuth: () => void;
}

const GIFT_ICONS = {
  Flower: Flower2,
  Love: Heart,
  Diamond: Gem,
};

export const AddaRoomPage: React.FC<AddaRoomPageProps> = ({
  profile,
  rooms,
  busy,
  onCreateRoom,
  onJoinRoom,
  onKickUser,
  onLoadRoomFeed,
  onSendRoomMessage,
  onSendGift,
  onBuyCoinsBkash,
  onRequireAuth,
}) => {
  const [selectedRoom, setSelectedRoom] = useState<AddaRoomRecord | null>(null);
  const [roomMessages, setRoomMessages] = useState<AddaMessageRecord[]>([]);
  const [roomGifts, setRoomGifts] = useState<AddaGiftRecord[]>([]);
  const [msgInput, setMsgInput] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('গান ও আড্ডা');
  const [singerName, setSingerName] = useState('');
  const [mode, setMode] = useState<'audio' | 'video' | 'mixed'>('mixed');
  const [capacity, setCapacity] = useState(15);
  const [hostConsent, setHostConsent] = useState(false);

  const [showCoinShop, setShowCoinShop] = useState(false);
  const [selectedPack, setSelectedPack] = useState(COIN_PACKAGES[1]);
  const [bkashNum, setBkashNum] = useState(profile?.phone || '');
  const [coinMsg, setCoinMsg] = useState('');

  useEffect(() => {
    if (!selectedRoom) return;
    const fresh = rooms.find((r) => r.id === selectedRoom.id);
    if (fresh) setSelectedRoom(fresh);
  }, [rooms, selectedRoom]);

  const openRoom = async (room: AddaRoomRecord) => {
    setSelectedRoom(room);
    if (profile && !room.participantNames.includes(profile.displayName) && !room.kickedNames.includes(profile.displayName)) {
      if (room.participantNames.length < room.maxParticipants) {
        await onJoinRoom(room);
      }
    }
    const feed = await onLoadRoomFeed(room.id);
    setRoomMessages(feed.messages);
    setRoomGifts(feed.gifts);
  };

  const handleRoomChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoom || !msgInput.trim()) return;
    if (!profile) {
      onRequireAuth();
      return;
    }
    const saved = await onSendRoomMessage(selectedRoom.id, msgInput.trim());
    if (saved) {
      setRoomMessages((prev) => [...prev, saved]);
      setMsgInput('');
    }
  };

  const handleSendGiftClick = async (giftType: 'Flower' | 'Love' | 'Diamond') => {
    if (!selectedRoom) return;
    if (!profile) {
      onRequireAuth();
      return;
    }
    const def = ADDA_GIFTS.find((g) => g.id === giftType)!;
    if (profile.coinsBalance < def.coins) {
      setShowCoinShop(true);
      return;
    }
    await onSendGift(selectedRoom, giftType);
    const feed = await onLoadRoomFeed(selectedRoom.id);
    setRoomMessages(feed.messages);
    setRoomGifts(feed.gifts);
  };

  return (
    <div className="space-y-6 ek-page-enter">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-[#04241A] border border-[#0E3F30]">
        <img
          src={ADDA_BANNER_IMG}
          alt="আড্ডা রুম"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#021911]/95 via-[#032117]/80 to-[#032117]/30" />
        <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              আড্ডা রুম
            </h1>
            <ul className="space-y-1 text-xs sm:text-sm text-white/85">
              <li>• শুধু পাবলিক রুম</li>
              <li>• অডিও + ভিডিও আড্ডা</li>
              <li>• প্রাইভেট পেইড কল নিষেধ</li>
            </ul>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                onClick={() => (profile ? setShowCreate(true) : onRequireAuth())}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C8961E] text-[#052218] text-xs font-bold hover:bg-[#E8C158] min-h-[42px]"
              >
                <Plus className="w-4 h-4" />
                রুম খুলুন
              </button>
              <button
                onClick={() => (profile ? setShowCoinShop(true) : onRequireAuth())}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/12 text-white border border-white/25 text-xs font-semibold hover:bg-white/20 min-h-[42px]"
              >
                <Coins className="w-4 h-4 text-[#F3D174]" />
                কয়েন কিনুন
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 px-5 py-3.5 text-white font-mono tabular-nums shrink-0">
            <p className="text-[11px] font-sans text-white/75">কয়েন</p>
            <p className="text-2xl font-extrabold text-[#F3D174]">{profile?.coinsBalance ?? 0}</p>
          </div>
        </div>
      </section>

      {/* Gift Split Bar */}
      <section className="bg-white rounded-2xl border border-[#E0E8E3] p-4 grid grid-cols-3 gap-4 text-center">
        <div>
          <p className="text-xs text-[#4A6359]">Host</p>
          <p className="text-lg font-extrabold font-mono text-[#064E3B] tabular-nums">30%</p>
        </div>
        <div>
          <p className="text-xs text-[#4A6359]">Singer</p>
          <p className="text-lg font-extrabold font-mono text-[#B8860B] tabular-nums">30%</p>
        </div>
        <div>
          <p className="text-xs text-[#4A6359]">App</p>
          <p className="text-lg font-extrabold font-mono text-[#0E241C] tabular-nums">40%</p>
        </div>
      </section>

      {/* Rooms Grid */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[#0E241C]">পাবলিক রুম</h2>
        {rooms.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E0E8E3] p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-[#0E241C]">কোনো রুম চালু নেই</p>
            <button
              onClick={() => (profile ? setShowCreate(true) : onRequireAuth())}
              className="px-5 py-2.5 rounded-xl bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#047857]"
            >
              রুম তৈরি করুন
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rooms.map((room) => (
              <div
                key={room.id}
                className="bg-white rounded-2xl border border-[#E0E8E3] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-[#4A6359]">
                    <span className="inline-flex items-center gap-1 font-medium text-[#047857]">
                      {room.mode === 'video' ? <Video className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                      {room.mode === 'video'
                        ? 'ভিডিও'
                        : room.mode === 'audio'
                        ? 'অডিও'
                        : 'অডিও + ভিডিও'}
                    </span>
                    <span className="font-mono tabular-nums inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {room.participantNames.length}/{room.maxParticipants}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#0E241C]">{room.title}</h3>
                  <p className="text-xs text-[#4A6359]">
                    হোস্ট: {room.hostName}
                  </p>
                </div>

                <button
                  onClick={() => void openRoom(room)}
                  className="w-full py-2.5 rounded-xl bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#047857] min-h-[42px]"
                >
                  যোগ দিন
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Active Room Modal */}
      {selectedRoom && (
        <div
          className="fixed inset-0 z-50 bg-[#021711]/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedRoom(null)}
        >
          <div
            className="w-full sm:max-w-2xl max-h-[92vh] bg-white rounded-t-3xl sm:rounded-3xl border border-[#E0E8E3] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#064E3B] text-white flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[11px] text-[#E8C158] font-medium">
                  পাবলিক রুম • {selectedRoom.participantNames.length}/{selectedRoom.maxParticipants}
                </p>
                <h3 className="text-lg font-bold truncate">{selectedRoom.title}</h3>
              </div>
              <button
                onClick={() => setSelectedRoom(null)}
                className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center hover:bg-white/25 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="grid grid-cols-3 gap-2 text-center bg-[#F8FBFA] border border-[#E9F0EC] rounded-2xl p-3 font-mono tabular-nums text-xs">
                <div>
                  <span className="text-[#4A6359] block font-sans">Host 30%</span>
                  <strong className="text-[#064E3B]">{selectedRoom.hostCoins}</strong>
                </div>
                <div>
                  <span className="text-[#4A6359] block font-sans">Singer 30%</span>
                  <strong className="text-[#B8860B]">{selectedRoom.singerCoins}</strong>
                </div>
                <div>
                  <span className="text-[#4A6359] block font-sans">App 40%</span>
                  <strong className="text-[#0E241C]">{selectedRoom.ownerCoins}</strong>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-[#0E241C]">
                  সদস্য ({selectedRoom.participantNames.length}/{selectedRoom.maxParticipants})
                </p>
                <div className="flex flex-wrap gap-2">
                  {selectedRoom.participantNames.map((name) => {
                    const isHost = profile?.uid === selectedRoom.hostId;
                    const canKick = isHost && name !== selectedRoom.hostName;
                    return (
                      <span
                        key={name}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F2F6F4] text-xs font-medium text-[#0E241C]"
                      >
                        {name}
                        {canKick && (
                          <button
                            onClick={() => void onKickUser(selectedRoom.id, name)}
                            className="text-rose-600 hover:text-rose-800"
                          >
                            <UserX className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-[#0E241C]">গিফট পাঠান</p>
                  <button
                    onClick={() => setShowCoinShop(true)}
                    className="text-xs font-semibold text-[#B8860B] hover:underline"
                  >
                    + কয়েন ({profile?.coinsBalance ?? 0})
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {ADDA_GIFTS.map((gift) => {
                    const Icon = GIFT_ICONS[gift.id];
                    return (
                      <button
                        key={gift.id}
                        disabled={busy}
                        onClick={() => void handleSendGiftClick(gift.id)}
                        className="rounded-2xl border border-[#DCE6E0] p-3 text-center hover:border-[#C8961E] hover:bg-[#FEF9EB]/60 transition-colors space-y-1"
                      >
                        <Icon className="w-5 h-5 mx-auto text-[#B8860B]" />
                        <p className="text-xs font-bold text-[#0E241C]">{gift.labelBn}</p>
                        <p className="text-[11px] font-mono tabular-nums text-[#047857] font-semibold">
                          {gift.coins} কয়েন
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 border-t border-[#E9F0EC] pt-3">
                <div className="max-h-40 overflow-y-auto space-y-2">
                  {roomMessages.length === 0 && roomGifts.length === 0 && (
                    <p className="text-xs text-[#4A6359]">কোনো মেসেজ নেই</p>
                  )}
                  {roomMessages.map((m) => (
                    <p key={m.id} className={`text-xs ${m.kind === 'gift' ? 'text-[#8C6308] font-semibold' : 'text-[#0E241C]'}`}>
                      <strong className="text-[#064E3B]">{m.senderName}:</strong> {m.text}
                    </p>
                  ))}
                </div>
              </div>
            </div>

            <form onSubmit={handleRoomChatSubmit} className="p-3 border-t border-[#E9F0EC] flex items-center gap-2">
              <input
                type="text"
                maxLength={240}
                value={msgInput}
                onChange={(e) => setMsgInput(e.target.value)}
                placeholder="মেসেজ লিখুন..."
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#DCE6E0] text-sm focus:outline-none focus:border-[#047857]"
              />
              <button
                type="submit"
                disabled={!msgInput.trim() || busy}
                className="w-10 h-10 rounded-xl bg-[#064E3B] text-white flex items-center justify-center hover:bg-[#047857] disabled:opacity-45"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Create Room Modal */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 bg-[#041A13]/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowCreate(false)}
        >
          <form
            className="w-full max-w-lg bg-white rounded-3xl border border-[#E0E8E3] p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!hostConsent || title.trim().length < 2) return;
              await onCreateRoom({
                title,
                topic,
                singerName: singerName.trim(),
                mode,
                maxParticipants: capacity,
              });
              setTitle('');
              setSingerName('');
              setHostConsent(false);
              setShowCreate(false);
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#0E241C]">পাবলিক রুম খুলুন</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-[#F2F6F4]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="রুমের নাম"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6E0] text-sm focus:outline-none focus:border-[#047857]"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                maxLength={60}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="বিষয়"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6E0] text-sm focus:outline-none focus:border-[#047857]"
              />
              <input
                type="text"
                maxLength={60}
                value={singerName}
                onChange={(e) => setSingerName(e.target.value)}
                placeholder="গায়ক (ঐচ্ছিক)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6E0] text-sm focus:outline-none focus:border-[#047857]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as 'audio' | 'video' | 'mixed')}
                className="w-full px-3 py-2.5 rounded-xl border border-[#DCE6E0] text-sm bg-white"
              >
                <option value="mixed">অডিও + ভিডিও</option>
                <option value="audio">শুধু অডিও</option>
                <option value="video">শুধু ভিডিও</option>
              </select>
              <div>
                <p className="text-[11px] text-[#4A6359] mb-1">সদস্য: {capacity}</p>
                <input
                  type="range"
                  min={10}
                  max={20}
                  value={capacity}
                  onChange={(e) => setCapacity(Number(e.target.value))}
                  className="w-full accent-[#047857]"
                />
              </div>
            </div>
            <label className="flex items-start gap-2.5 bg-[#ECFDF5] rounded-xl p-3 text-xs text-[#064E3B] cursor-pointer">
              <input
                type="checkbox"
                checked={hostConsent}
                onChange={(e) => setHostConsent(e.target.checked)}
                className="mt-0.5 accent-[#064E3B]"
              />
              <span>শুধু পাবলিক রুম • প্রাইভেট পেইড কল নিষেধ</span>
            </label>
            <button
              disabled={!hostConsent || title.trim().length < 2 || busy}
              type="submit"
              className="w-full py-3 rounded-xl bg-[#064E3B] text-white text-sm font-semibold hover:bg-[#047857] disabled:opacity-45"
            >
              চালু করুন
            </button>
          </form>
        </div>
      )}

      {/* Buy Coins Modal */}
      {showCoinShop && (
        <div
          className="fixed inset-0 z-50 bg-[#041A13]/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowCoinShop(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl border border-[#E0E8E3] p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#0E241C]">কয়েন কিনুন</h3>
              <button onClick={() => setShowCoinShop(false)} className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-[#F2F6F4]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {COIN_PACKAGES.map((pack) => (
                <button
                  key={pack.id}
                  onClick={() => setSelectedPack(pack)}
                  className={`rounded-2xl border p-3 text-left transition-colors ${
                    selectedPack.id === pack.id ? 'border-[#E2136E] bg-[#E2136E]/6' : 'border-[#DCE6E0]'
                  }`}
                >
                  <p className="text-xs text-[#4A6359]">{pack.labelBn}</p>
                  <p className="text-base font-extrabold font-mono text-[#0E241C] tabular-nums">{pack.coins}</p>
                  <p className="text-xs font-mono text-[#E2136E] font-bold">{formatTaka(pack.taka)}</p>
                </button>
              ))}
            </div>
            <input
              type="tel"
              maxLength={11}
              value={bkashNum}
              onChange={(e) => setBkashNum(e.target.value.replace(/\D/g, ''))}
              placeholder="bKash নম্বর"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6E0] font-mono text-sm focus:outline-none focus:border-[#E2136E]"
            />
            {coinMsg && <p className="text-xs font-medium text-[#047857]">{coinMsg}</p>}
            <button
              disabled={busy}
              onClick={async () => {
                if (!profile) {
                  onRequireAuth();
                  return;
                }
                if (!/^01[3-9][0-9]{8}$/.test(bkashNum)) {
                  setCoinMsg('সঠিক নম্বর দিন।');
                  return;
                }
                await onBuyCoinsBkash(selectedPack.coins, selectedPack.taka, bkashNum);
                setCoinMsg(`+${selectedPack.coins} কয়েন যোগ হয়েছে।`);
              }}
              className="w-full py-3 rounded-xl bg-[#E2136E] text-white text-sm font-bold hover:bg-[#C40E5E]"
            >
              bKash পেমেন্ট {formatTaka(selectedPack.taka)}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Image as ImageIcon,
  MessageCircle,
  Phone,
  Search,
  Send,
  Video,
  X,
} from 'lucide-react';
import {
  api,
  type ChatMessageItem,
  type ConversationItem,
  type PublicProfileSummary,
  type ServerUser,
} from '../../lib/api';
import { formatDateTime, type Lang } from '../../lib/i18n';

interface MessagesPageProps {
  user: ServerUser;
  lang: Lang;
  initialTarget?: PublicProfileSummary | null;
  incomingMessageTick: number;
  onStartCall: (target: PublicProfileSummary, callType: 'audio' | 'video') => void;
  onOpenProfile: (uid: string) => void;
  onUnreadChanged: (count: number) => void;
  onToast: (msg: string) => void;
}

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMG_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

export const MessagesPage: React.FC<MessagesPageProps> = ({
  user,
  lang,
  initialTarget,
  incomingMessageTick,
  onStartCall,
  onOpenProfile,
  onUnreadChanged,
  onToast,
}) => {
  const bn = lang === 'bn';
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [directory, setDirectory] = useState<PublicProfileSummary[]>([]);
  const [searchQ, setSearchQ] = useState('');
  const [loadingList, setLoadingList] = useState(true);

  const [activeUser, setActiveUser] = useState<PublicProfileSummary | null>(initialTarget ?? null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [loadingChat, setLoadingChat] = useState(false);
  const [blockedByMe, setBlockedByMe] = useState(false);
  const [blockedByOther, setBlockedByOther] = useState(false);

  const [draft, setDraft] = useState('');
  const [imagePreview, setImagePreview] = useState<{
    dataUrl: string;
    mime: string;
    name: string;
  } | null>(null);
  const [sending, setSending] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadList = useCallback(async () => {
    try {
      const [convRes, unreadRes] = await Promise.all([
        api.conversations(),
        api.unreadMessagesCount(),
      ]);
      setConversations(convRes.conversations);
      onUnreadChanged(unreadRes.count);
    } catch {
      // non-fatal
    } finally {
      setLoadingList(false);
    }
  }, [onUnreadChanged]);

  const loadDirectory = useCallback(async (q: string) => {
    try {
      const res = await api.userDirectory(q);
      setDirectory(res.users);
    } catch {
      // non-fatal
    }
  }, []);

  const loadThread = useCallback(
    async (otherUid: string, scrollDown = true) => {
      setLoadingChat(true);
      try {
        const res = await api.chatMessages(otherUid);
        setActiveUser(res.otherUser);
        setMessages(res.messages);
        setBlockedByMe(res.blockedByMe);
        setBlockedByOther(res.blockedByOther);
        const unreadRes = await api.unreadMessagesCount();
        onUnreadChanged(unreadRes.count);
        if (scrollDown) {
          window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
        }
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Unable to load chat.');
      } finally {
        setLoadingChat(false);
      }
    },
    [onUnreadChanged, onToast]
  );

  useEffect(() => {
    void loadList();
    void loadDirectory('');
  }, [loadList, loadDirectory]);

  useEffect(() => {
    const t = window.setTimeout(() => void loadDirectory(searchQ.trim()), 250);
    return () => window.clearTimeout(t);
  }, [searchQ, loadDirectory]);

  useEffect(() => {
    if (initialTarget) {
      setActiveUser(initialTarget);
      void loadThread(initialTarget.uid);
    }
  }, [initialTarget, loadThread]);

  useEffect(() => {
    if (incomingMessageTick === 0) return;
    void loadList();
    if (activeUser) {
      void loadThread(activeUser.uid, true);
    }
  }, [incomingMessageTick, activeUser, loadList, loadThread]);

  const handleSelectImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    if (!ALLOWED_IMG_MIMES.has(file.type)) {
      onToast(bn ? 'শুধুমাত্র PNG, JPG, WebP বা GIF ছবি নির্বাচন করুন।' : 'Only PNG, JPG, WebP, or GIF images are allowed.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      onToast(bn ? 'ছবির সাইজ সর্বোচ্চ ২MB হতে পারবে।' : 'Image must be 2MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImagePreview({ dataUrl: reader.result, mime: file.type, name: file.name });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUser || (!draft.trim() && !imagePreview)) return;
    setSending(true);
    try {
      const res = await api.sendMessage(activeUser.uid, {
        text: draft.trim(),
        imageDataUrl: imagePreview?.dataUrl,
        imageMime: imagePreview?.mime,
        imageName: imagePreview?.name,
      });
      setMessages((prev) => [...prev, res.message]);
      setDraft('');
      setImagePreview(null);
      void loadList();
      window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleToggleBlock = async () => {
    if (!activeUser) return;
    try {
      if (blockedByMe) {
        await api.unblockUser(activeUser.uid);
        setBlockedByMe(false);
        onToast(bn ? 'আনব্লক করা হয়েছে।' : 'User unblocked.');
      } else {
        await api.blockUser(activeUser.uid);
        setBlockedByMe(true);
        onToast(bn ? 'ব্যবহারকারীকে ব্লক করা হয়েছে।' : 'User blocked.');
      }
      void loadList();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const renderAvatar = (u: { name: string; avatarUrl?: string }, sizeClass = 'w-10 h-10') => {
    const initials = (u.name || 'EK')
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    if (u.avatarUrl) {
      return (
        <img
          src={u.avatarUrl}
          alt={u.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          className={`${sizeClass} rounded-2xl object-cover shrink-0 border border-[#26262B]`}
        />
      );
    }
    return (
      <div
        className={`${sizeClass} rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#D4AF37] font-bold text-xs flex items-center justify-center shrink-0`}
      >
        {initials}
      </div>
    );
  };

  const filteredDirectory = directory.filter((u) => u.uid !== user.uid);

  return (
    <div className="ek-page-enter">
      <div className="bg-[#171719] rounded-2xl border border-[#26262B] overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[68vh] max-h-[80vh]">
        {/* Conversations & Directory Sidebar */}
        <aside
          className={`lg:col-span-4 border-r border-[#26262B] flex flex-col min-h-0 ${
            activeUser ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-4 border-b border-[#26262B] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-base font-bold text-[#F5F5F5] flex items-center gap-2">
                <MessageCircle className="w-4.5 h-4.5 text-[#D4AF37]" />
                {bn ? 'মেসেজ' : 'Messages'}
              </h1>
              <span className="text-[11px] font-semibold text-[#D4AF37]">
                {bn ? 'ফ্রি চ্যাট' : 'Free chat'}
              </span>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder={bn ? 'সদস্য খুঁজুন...' : 'Search members...'}
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#111114] border border-[#26262B] text-xs text-[#F5F5F5] placeholder-[#71717A] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#26262B]">
            {loadingList ? (
              <p className="text-xs text-[#A1A1AA] text-center py-8">
                {bn ? 'লোড হচ্ছে...' : 'Loading...'}
              </p>
            ) : searchQ.trim() ? (
              filteredDirectory.length === 0 ? (
                <p className="text-xs text-[#A1A1AA] text-center py-8">
                  {bn ? 'কোনো সদস্য পাওয়া যায়নি।' : 'No members found.'}
                </p>
              ) : (
                filteredDirectory.map((member) => (
                  <button
                    key={member.uid}
                    type="button"
                    onClick={() => {
                      setSearchQ('');
                      void loadThread(member.uid);
                    }}
                    className="w-full p-3.5 flex items-center gap-3 text-left hover:bg-[#1E1E22] transition-colors"
                  >
                    {renderAvatar(member)}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#F5F5F5] truncate">{member.name}</p>
                      <p className="text-[11px] text-[#A1A1AA] truncate">
                        {member.bio || (bn ? 'চ্যাট শুরু করুন' : 'Start a conversation')}
                      </p>
                    </div>
                  </button>
                ))
              )
            ) : (
              <>
                {conversations.map((conv) => {
                  const selected = activeUser?.uid === conv.otherUser.uid;
                  return (
                    <button
                      key={conv.otherUser.uid}
                      type="button"
                      onClick={() => void loadThread(conv.otherUser.uid)}
                      className={`w-full p-3.5 flex items-center gap-3 text-left transition-colors ${
                        selected ? 'bg-[#D4AF37]/12' : 'hover:bg-[#1E1E22]'
                      }`}
                    >
                      {renderAvatar(conv.otherUser)}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-[#F5F5F5] truncate">
                            {conv.otherUser.name}
                          </p>
                          {conv.unreadCount > 0 && (
                            <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#D4AF37] text-[#0B0B0D] text-[10px] font-bold font-mono flex items-center justify-center shrink-0">
                              {conv.unreadCount}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#A1A1AA] truncate mt-0.5">
                          {conv.lastMessage.fromMe ? (bn ? 'আপনি: ' : 'You: ') : ''}
                          {conv.lastMessage.text || (bn ? 'ছবি পাঠিয়েছেন' : 'Sent an image')}
                        </p>
                      </div>
                    </button>
                  );
                })}

                {conversations.length === 0 && (
                  <div className="p-5 space-y-4">
                    <p className="text-xs text-[#A1A1AA] text-center">
                      {bn ? 'এখনো কোনো কথোপকথন নেই। নিচের সদস্যদের সাথে চ্যাট শুরু করুন:' : 'No conversations yet. Start chatting with a member:'}
                    </p>
                    <div className="space-y-2">
                      {filteredDirectory.slice(0, 8).map((member) => (
                        <button
                          key={member.uid}
                          type="button"
                          onClick={() => void loadThread(member.uid)}
                          className="w-full p-2.5 rounded-xl border border-[#26262B] bg-[#111114] hover:border-[#D4AF37]/50 flex items-center gap-3 text-left transition-colors"
                        >
                          {renderAvatar(member, 'w-9 h-9')}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-[#F5F5F5] truncate">{member.name}</p>
                            <p className="text-[10px] text-[#A1A1AA] truncate">{member.bio || (bn ? 'মেসেজ পাঠান' : 'Tap to message')}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </aside>

        {/* Active Chat Thread */}
        <section
          className={`lg:col-span-8 flex flex-col min-h-0 ${
            !activeUser ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {!activeUser ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-[#D4AF37]/15 text-[#D4AF37] flex items-center justify-center">
                <MessageCircle className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-[#F5F5F5]">
                {bn ? 'একটি কথোপকথন নির্বাচন করুন' : 'Select a conversation'}
              </h2>
              <p className="text-xs text-[#A1A1AA] max-w-xs">
                {bn
                  ? 'বাম দিক থেকে কোনো সদস্যের নামে ক্লিক করে ফ্রি টেক্সট ও ছবি পাঠান অথবা অডিও/ভিডিও কল করুন।'
                  : 'Choose a member to send free text & image messages, or place a point-based audio or video call.'}
              </p>
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="px-4 py-3 border-b border-[#26262B] bg-[#111114] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setActiveUser(null)}
                    aria-label="Back"
                    className="lg:hidden w-9 h-9 rounded-xl flex items-center justify-center text-[#F5F5F5] hover:bg-[#1E1E22] shrink-0"
                  >
                    <ArrowLeft className="w-4.5 h-4.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenProfile(activeUser.uid)}
                    className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-85"
                  >
                    {renderAvatar(activeUser, 'w-9 h-9')}
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#F5F5F5] truncate">{activeUser.name}</p>
                      <p className="text-[11px] text-[#A1A1AA] truncate">
                        {bn ? 'প্রোফাইল দেখুন' : 'View profile'}
                      </p>
                    </div>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={blockedByMe || blockedByOther}
                    onClick={() => onStartCall(activeUser, 'audio')}
                    aria-label="Audio Call"
                    title={bn ? 'অডিও কল' : 'Audio Call'}
                    className="w-9 h-9 rounded-xl border border-[#26262B] bg-[#171719] text-[#D4AF37] flex items-center justify-center hover:border-[#D4AF37] disabled:opacity-40"
                  >
                    <Phone className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={blockedByMe || blockedByOther}
                    onClick={() => onStartCall(activeUser, 'video')}
                    aria-label="Video Call"
                    title={bn ? 'ভিডিও কল' : 'Video Call'}
                    className="w-9 h-9 rounded-xl border border-[#26262B] bg-[#171719] text-[#D4AF37] flex items-center justify-center hover:border-[#D4AF37] disabled:opacity-40"
                  >
                    <Video className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleBlock}
                    title={blockedByMe ? (bn ? 'আনব্লক' : 'Unblock') : bn ? 'ব্লক' : 'Block'}
                    className={`h-9 px-2.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                      blockedByMe
                        ? 'border-[#D4AF37]/40 text-[#D4AF37] hover:bg-[#D4AF37]/10'
                        : 'border-[#26262B] text-[#A1A1AA] hover:text-rose-400 hover:border-rose-500/40'
                    }`}
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">
                      {blockedByMe ? (bn ? 'আনব্লক' : 'Unblock') : bn ? 'ব্লক' : 'Block'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Messages Area */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#0B0B0D]">
                {loadingChat ? (
                  <p className="text-xs text-[#A1A1AA] text-center py-8">
                    {bn ? 'মেসেজ লোড হচ্ছে...' : 'Loading messages...'}
                  </p>
                ) : messages.length === 0 ? (
                  <p className="text-xs text-[#A1A1AA] text-center py-10">
                    {bn ? 'প্রথম মেসেজ পাঠিয়ে কথোপকথন শুরু করুন।' : 'Say hi to start the conversation.'}
                  </p>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex ${m.fromMe ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[78%] sm:max-w-[70%] rounded-2xl px-3.5 py-2.5 text-xs space-y-1.5 ${
                          m.fromMe
                            ? 'bg-[#D4AF37] text-[#0B0B0D] rounded-br-md font-medium'
                            : 'bg-[#171719] border border-[#26262B] text-[#F5F5F5] rounded-bl-md'
                        }`}
                      >
                        {m.imageDataUrl && (
                          <img
                            src={m.imageDataUrl}
                            alt="Chat attachment"
                            loading="lazy"
                            className="rounded-xl max-h-60 object-cover border border-black/15"
                          />
                        )}
                        {m.text && <p className="leading-relaxed whitespace-pre-wrap break-words">{m.text}</p>}
                        <p
                          className={`text-[10px] ${
                            m.fromMe ? 'text-[#0B0B0D]/70 text-right' : 'text-[#A1A1AA]'
                          }`}
                        >
                          {formatDateTime(m.createdAt, lang)}
                        </p>
                      </div>
                    </div>
                  ))
                )}
                <div ref={bottomRef} />
              </div>

              {/* Composer */}
              {blockedByMe || blockedByOther ? (
                <div className="p-4 border-t border-[#26262B] bg-rose-500/10 text-center text-xs font-semibold text-rose-400">
                  {blockedByMe
                    ? bn
                      ? 'আপনি এই ব্যবহারকারীকে ব্লক করেছেন। মেসেজ বা কল করতে আনব্লক করুন।'
                      : 'You blocked this user. Unblock to message or call.'
                    : bn
                      ? 'এই ব্যবহারকারীর সাথে মেসেজ বা কল করা যাবে না।'
                      : 'You cannot message or call this user.'}
                </div>
              ) : (
                <form onSubmit={handleSend} className="p-3 border-t border-[#26262B] bg-[#171719] space-y-2">
                  {imagePreview && (
                    <div className="relative inline-block">
                      <img
                        src={imagePreview.dataUrl}
                        alt={imagePreview.name}
                        className="h-20 w-auto rounded-xl border border-[#26262B] object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setImagePreview(null)}
                        aria-label="Remove image"
                        className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#0B0B0D] border border-[#26262B] text-[#F5F5F5] flex items-center justify-center"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleSelectImage}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      aria-label={bn ? 'ছবি যোগ করুন' : 'Attach image'}
                      className="w-10 h-10 rounded-xl border border-[#26262B] bg-[#111114] text-[#D4D4D8] flex items-center justify-center hover:border-[#D4AF37] hover:text-[#D4AF37] shrink-0"
                    >
                      <ImageIcon className="w-4.5 h-4.5" />
                    </button>
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder={bn ? 'মেসেজ লিখুন...' : 'Type a message...'}
                      className="flex-1 h-10 px-3.5 rounded-xl bg-[#111114] border border-[#26262B] text-xs text-[#F5F5F5] placeholder-[#71717A] focus:outline-none focus:border-[#D4AF37]"
                    />
                    <button
                      type="submit"
                      disabled={sending || (!draft.trim() && !imagePreview)}
                      aria-label="Send"
                      className="w-10 h-10 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] flex items-center justify-center shrink-0 disabled:opacity-50"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
};

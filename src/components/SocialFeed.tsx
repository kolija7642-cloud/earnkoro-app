import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Edit3,
  Flag,
  Heart,
  Image as ImageIcon,
  MessageSquare,
  Send,
  Share2,
  Trash2,
  Video as VideoIcon,
  X,
} from 'lucide-react';
import {
  api,
  type PostCommentItem,
  type ServerUser,
  type SocialPostItem,
} from '../lib/api';
import { formatDateTime, type Lang } from '../lib/i18n';

interface SocialFeedProps {
  user: ServerUser;
  lang: Lang;
  refreshTick?: number;
  onOpenProfile: (uid: string) => void;
  onToast: (msg: string) => void;
}

const PAGE_SIZE = 10;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_VIDEO_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const ALLOWED_VIDEO_MIMES = new Set(['video/mp4', 'video/webm']);

export const SocialFeed: React.FC<SocialFeedProps> = ({
  user,
  lang,
  refreshTick = 0,
  onOpenProfile,
  onToast,
}) => {
  const bn = lang === 'bn';
  const [posts, setPosts] = useState<SocialPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);

  // Composer state
  const [composerText, setComposerText] = useState('');
  const [mediaPreview, setMediaPreview] = useState<{
    dataUrl: string;
    mime: string;
    name: string;
    kind: 'image' | 'video';
  } | null>(null);
  const [posting, setPosting] = useState(false);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  // Edit own post
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  // Comments drawers
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentsMap, setCommentsMap] = useState<Record<string, PostCommentItem[]>>({});
  const [commentDraftMap, setCommentDraftMap] = useState<Record<string, string>>({});
  const [loadingCommentsId, setLoadingCommentsId] = useState<string | null>(null);

  // Report inline form
  const [reportingPostId, setReportingPostId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');

  const loadFeed = useCallback(async (offset = 0, append = false) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const res = await api.posts({ limit: PAGE_SIZE, offset });
      setPosts((prev) => (append ? [...prev, ...res.posts] : res.posts));
      setHasMore(res.hasMore);
    } catch {
      // non-fatal
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    void loadFeed(0, false);
  }, [loadFeed, refreshTick]);

  const handlePickMedia = (e: React.ChangeEvent<HTMLInputElement>, kind: 'image' | 'video') => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    const allowed = kind === 'video' ? ALLOWED_VIDEO_MIMES : ALLOWED_IMAGE_MIMES;
    const maxBytes = kind === 'video' ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (!allowed.has(file.type)) {
      onToast(
        kind === 'video'
          ? bn ? 'শুধুমাত্র MP4 বা WebM ভিডিও আপলোড করুন।' : 'Only MP4 or WebM videos are allowed.'
          : bn ? 'শুধুমাত্র PNG, JPG, WebP বা GIF ছবি আপলোড করুন।' : 'Only PNG, JPG, WebP, or GIF images are allowed.'
      );
      return;
    }
    if (file.size > maxBytes) {
      onToast(
        kind === 'video'
          ? bn ? 'ভিডিও সর্বোচ্চ ৫MB হতে পারবে।' : 'Video must be 5MB or smaller.'
          : bn ? 'ছবি সর্বোচ্চ ২MB হতে পারবে।' : 'Image must be 2MB or smaller.'
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setMediaPreview({ dataUrl: reader.result, mime: file.type, name: file.name, kind });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!composerText.trim() && !mediaPreview) return;
    setPosting(true);
    try {
      const res = await api.createPost({
        content: composerText.trim(),
        mediaDataUrl: mediaPreview?.dataUrl,
        mediaMime: mediaPreview?.mime,
        mediaName: mediaPreview?.name,
      });
      setPosts((prev) => [res.post, ...prev]);
      setComposerText('');
      setMediaPreview(null);
      onToast(bn ? 'পোস্ট প্রকাশ হয়েছে!' : 'Post published!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to publish post.');
    } finally {
      setPosting(false);
    }
  };

  const handleLike = async (postId: string) => {
    try {
      const res = await api.togglePostLike(postId);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? { ...p, likesCount: res.likesCount, likedByMe: res.likedByMe }
            : p
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to update like.');
    }
  };

  const handleShare = async (post: SocialPostItem) => {
    try {
      const res = await api.sharePost(post.id);
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? { ...p, shareCount: res.shareCount } : p))
      );
      const snippet = `${post.authorName}: ${post.content.slice(0, 100)} — ${window.location.origin}`;
      void navigator.clipboard?.writeText(snippet);
      onToast(bn ? 'পোস্ট লিংক কপি হয়েছে!' : 'Post shared & link copied!');
    } catch {
      onToast(bn ? 'শেয়ার করা যায়নি।' : 'Unable to share post.');
    }
  };

  const handleToggleComments = async (postId: string) => {
    if (openCommentsId === postId) {
      setOpenCommentsId(null);
      return;
    }
    setOpenCommentsId(postId);
    setLoadingCommentsId(postId);
    try {
      const res = await api.postComments(postId);
      setCommentsMap((prev) => ({ ...prev, [postId]: res.comments }));
    } catch {
      // non-fatal
    } finally {
      setLoadingCommentsId(null);
    }
  };

  const handleAddComment = async (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    const text = (commentDraftMap[postId] || '').trim();
    if (!text) return;
    try {
      const res = await api.addPostComment(postId, text);
      setCommentsMap((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] || []), res.comment],
      }));
      setCommentDraftMap((prev) => ({ ...prev, [postId]: '' }));
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, commentsCount: p.commentsCount + 1 } : p))
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to add comment.');
    }
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    try {
      await api.deletePostComment(commentId);
      setCommentsMap((prev) => ({
        ...prev,
        [postId]: (prev[postId] || []).filter((c) => c.id !== commentId),
      }));
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, commentsCount: Math.max(0, p.commentsCount - 1) } : p
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to delete comment.');
    }
  };

  const handleSaveEdit = async (postId: string) => {
    if (!editingText.trim()) return;
    try {
      const res = await api.editPost(postId, editingText.trim());
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
      setEditingPostId(null);
      setEditingText('');
      onToast(bn ? 'পোস্ট আপডেট হয়েছে।' : 'Post updated.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to edit post.');
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await api.deletePost(postId);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      onToast(bn ? 'পোস্ট মুছে ফেলা হয়েছে।' : 'Post deleted.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to delete post.');
    }
  };

  const handleReportPost = async (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    if (!reportReason.trim()) return;
    try {
      await api.submitReport({ targetType: 'post', targetId: postId, reason: reportReason.trim() });
      setReportingPostId(null);
      setReportReason('');
      onToast(bn ? 'পোস্টটি রিপোর্ট করা হয়েছে।' : 'Post reported to admin.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to report post.');
    }
  };

  const renderAvatar = (name: string, avatarUrl?: string, sizeClass = 'w-10 h-10') => {
    const initials = (name || 'EK')
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    if (avatarUrl) {
      return (
        <img
          src={avatarUrl}
          alt={name}
          loading="lazy"
          referrerPolicy="no-referrer"
          className={`${sizeClass} rounded-2xl object-cover shrink-0 border border-[#26262B]`}
        />
      );
    }
    return (
      <div
        className={`${sizeClass} rounded-2xl bg-[#D4AF37] text-[#0B0B0D] font-bold text-xs flex items-center justify-center shrink-0`}
      >
        {initials}
      </div>
    );
  };

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-[#F5F5F5]">
          {bn ? 'সোশ্যাল ফিড' : 'Community Feed'}
        </h2>
        <span className="text-xs text-[#A1A1AA]">
          {bn ? 'সব সদস্যের পোস্ট' : 'Posts from all members'}
        </span>
      </div>

      {/* Post Composer */}
      <form
        onSubmit={handleCreatePost}
        className="bg-[#171719] rounded-2xl border border-[#26262B] p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex items-start gap-3">
          {renderAvatar(user.name, user.avatarUrl)}
          <textarea
            rows={2}
            value={composerText}
            onChange={(e) => setComposerText(e.target.value)}
            placeholder={
              bn
                ? `${user.name.split(' ')[0]}, আপনার মনে কী চলছে?`
                : `What's on your mind, ${user.name.split(' ')[0]}?`
            }
            className="flex-1 rounded-2xl bg-[#111114] border border-[#26262B] px-3.5 py-2.5 text-sm text-[#F5F5F5] focus:outline-none focus:border-[#D4AF37] resize-none"
          />
        </div>

        {/* Media Preview BEFORE Posting */}
        {mediaPreview && (
          <div className="relative rounded-2xl overflow-hidden border border-[#26262B] bg-[#111114]">
            {mediaPreview.kind === 'image' ? (
              <img
                src={mediaPreview.dataUrl}
                alt="Post preview"
                className="w-full max-h-80 object-contain bg-[#111114]"
              />
            ) : (
              <video
                src={mediaPreview.dataUrl}
                controls
                preload="metadata"
                className="w-full max-h-80 bg-black"
              />
            )}
            <button
              type="button"
              onClick={() => setMediaPreview(null)}
              aria-label="Remove media"
              className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-[#0B0B0D]/90 text-white flex items-center justify-center hover:bg-[#0B0B0D]"
            >
              <X className="w-4 h-4" />
            </button>
            <p className="px-3 py-1.5 text-[11px] text-[#A1A1AA] bg-[#171719] border-t border-[#26262B] truncate">
              {bn ? 'প্রিভিউ:' : 'Preview:'} {mediaPreview.name}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#26262B]">
          <div className="flex items-center gap-2">
            <input
              ref={imageInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(e) => handlePickMedia(e, 'image')}
              className="hidden"
            />
            <input
              ref={videoInputRef}
              type="file"
              accept="video/mp4,video/webm"
              onChange={(e) => handlePickMedia(e, 'video')}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#26262B] text-xs font-semibold text-emerald-400 hover:bg-[#D4AF37]/12 whitespace-nowrap shrink-0"
            >
              <ImageIcon className="w-4 h-4" />
              {bn ? 'ছবি' : 'Photo'}
            </button>
            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#26262B] text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37]/12 whitespace-nowrap shrink-0"
            >
              <VideoIcon className="w-4 h-4" />
              {bn ? 'ভিডিও' : 'Video'}
            </button>
          </div>

          <button
            type="submit"
            disabled={posting || (!composerText.trim() && !mediaPreview)}
            className="inline-flex items-center gap-1.5 h-9 px-5 rounded-xl bg-[#D4AF37] hover:bg-[#E8C158] text-[#0B0B0D] text-xs font-semibold disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            {posting ? (bn ? 'পোস্ট হচ্ছে...' : 'Posting...') : bn ? 'পোস্ট করুন' : 'Post'}
          </button>
        </div>
      </form>

      {/* Feed List */}
      {loading ? (
        <div className="space-y-4">
          <div className="h-36 bg-[#171719] rounded-2xl border border-[#26262B] animate-pulse" />
          <div className="h-36 bg-[#171719] rounded-2xl border border-[#26262B] animate-pulse" />
        </div>
      ) : posts.length === 0 ? (
        <div className="bg-[#171719] rounded-2xl border border-[#26262B] p-8 text-center text-xs text-[#A1A1AA]">
          {bn
            ? 'এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি করে সবার সাথে শেয়ার করুন!'
            : 'No community posts yet. Share the first update with EarnKoro members!'}
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => {
            const isEditing = editingPostId === post.id;
            const commentsOpen = openCommentsId === post.id;
            const comments = commentsMap[post.id] || [];
            return (
              <article
                key={post.id}
                className="bg-[#171719] rounded-2xl border border-[#26262B] p-4 sm:p-5 space-y-3.5"
              >
                {/* Post Header */}
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(post.authorId)}
                    className="flex items-center gap-3 min-w-0 text-left hover:opacity-85"
                  >
                    {renderAvatar(post.authorName, post.authorAvatar)}
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#F5F5F5] truncate">
                        {post.authorName}
                      </p>
                      <p className="text-[11px] text-[#A1A1AA]">
                        {formatDateTime(post.createdAt, lang)}
                        {post.updatedAt !== post.createdAt
                          ? bn
                            ? ' · সম্পাদিত'
                            : ' · edited'
                          : ''}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {post.isMine ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPostId(post.id);
                            setEditingText(post.content);
                          }}
                          aria-label={bn ? 'সম্পাদনা' : 'Edit post'}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#A1A1AA] hover:bg-[#0B0B0D] hover:text-[#D4AF37]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePost(post.id)}
                          aria-label={bn ? 'মুছে ফেলুন' : 'Delete post'}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#A1A1AA] hover:bg-rose-500/10 hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setReportingPostId((cur) => (cur === post.id ? null : post.id))
                        }
                        aria-label={bn ? 'রিপোর্ট' : 'Report post'}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-[#A1A1AA] hover:bg-rose-500/10 hover:text-rose-400"
                      >
                        <Flag className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Content or Edit Form */}
                {isEditing ? (
                  <div className="space-y-2">
                    <textarea
                      rows={3}
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      className="w-full rounded-xl border border-[#D4AF37] p-3 text-sm focus:outline-none"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingPostId(null)}
                        className="h-8 px-3 rounded-lg border border-[#26262B] text-xs font-semibold text-[#D4D4D8]"
                      >
                        {bn ? 'বাতিল' : 'Cancel'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(post.id)}
                        className="h-8 px-3 rounded-lg bg-[#D4AF37] text-[#0B0B0D] text-xs font-semibold"
                      >
                        {bn ? 'সংরক্ষণ' : 'Save'}
                      </button>
                    </div>
                  </div>
                ) : (
                  post.content && (
                    <p className="text-sm text-[#F5F5F5] leading-relaxed whitespace-pre-line break-words">
                      {post.content}
                    </p>
                  )
                )}

                {/* Media */}
                {post.mediaType === 'image' && post.mediaDataUrl && (
                  <img
                    src={post.mediaDataUrl}
                    alt={post.authorName}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-[460px] object-cover rounded-2xl border border-[#26262B]"
                  />
                )}
                {post.mediaType === 'video' && post.mediaDataUrl && (
                  <video
                    src={post.mediaDataUrl}
                    controls
                    preload="metadata"
                    className="w-full max-h-[460px] rounded-2xl bg-black"
                  />
                )}

                {/* Inline Report Box */}
                {reportingPostId === post.id && (
                  <form
                    onSubmit={(e) => handleReportPost(e, post.id)}
                    className="flex gap-2 bg-rose-500/10 p-3 rounded-2xl border border-rose-500/25"
                  >
                    <input
                      type="text"
                      required
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      placeholder={bn ? 'রিপোর্টের কারণ লিখুন...' : 'Why are you reporting this post?'}
                      className="flex-1 h-9 px-3 rounded-lg border border-rose-500/30 bg-[#171719] text-xs"
                    />
                    <button
                      type="submit"
                      className="h-9 px-3 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-400 text-xs font-semibold shrink-0"
                    >
                      {bn ? 'পাঠান' : 'Send'}
                    </button>
                  </form>
                )}

                {/* Actions Row */}
                <div className="pt-2.5 border-t border-[#26262B] grid grid-cols-3 gap-2 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => handleLike(post.id)}
                    className={`h-9 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors ${
                      post.likedByMe
                        ? 'text-rose-400 bg-rose-500/10'
                        : 'text-[#A1A1AA] hover:bg-[#111114]'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${post.likedByMe ? 'fill-rose-600' : ''}`} />
                    <span className="font-mono tabular-nums">{post.likesCount}</span>
                    <span className="hidden sm:inline">{bn ? 'লাইক' : 'Like'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleComments(post.id)}
                    className={`h-9 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors ${
                      commentsOpen
                        ? 'text-[#D4AF37] bg-[#D4AF37]/12'
                        : 'text-[#A1A1AA] hover:bg-[#111114]'
                    }`}
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span className="font-mono tabular-nums">{post.commentsCount}</span>
                    <span className="hidden sm:inline">{bn ? 'কমেন্ট' : 'Comment'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleShare(post)}
                    className="h-9 rounded-xl inline-flex items-center justify-center gap-1.5 text-[#A1A1AA] hover:bg-[#111114] transition-colors"
                  >
                    <Share2 className="w-4 h-4" />
                    <span className="font-mono tabular-nums">{post.shareCount}</span>
                    <span className="hidden sm:inline">{bn ? 'শেয়ার' : 'Share'}</span>
                  </button>
                </div>

                {/* Comments Drawer */}
                {commentsOpen && (
                  <div className="pt-3 border-t border-[#26262B] space-y-3">
                    {loadingCommentsId === post.id ? (
                      <p className="text-xs text-[#A1A1AA] text-center py-2">
                        {bn ? 'কমেন্ট লোড হচ্ছে...' : 'Loading comments...'}
                      </p>
                    ) : comments.length === 0 ? (
                      <p className="text-xs text-[#A1A1AA] text-center py-2">
                        {bn ? 'এখনো কোনো কমেন্ট নেই।' : 'No comments yet.'}
                      </p>
                    ) : (
                      <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                        {comments.map((c) => (
                          <div key={c.id} className="flex items-start gap-2.5 text-xs">
                            <button
                              type="button"
                              onClick={() => onOpenProfile(c.authorId)}
                              className="shrink-0"
                            >
                              {renderAvatar(c.authorName, c.authorAvatar, 'w-7 h-7')}
                            </button>
                            <div className="flex-1 min-w-0 bg-[#111114] rounded-2xl px-3 py-2">
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => onOpenProfile(c.authorId)}
                                  className="font-bold text-[#F5F5F5] hover:underline truncate"
                                >
                                  {c.authorName}
                                </button>
                                {c.isMine && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteComment(post.id, c.id)}
                                    aria-label="Delete comment"
                                    className="text-[#A1A1AA] hover:text-rose-400"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                              <p className="text-[#D4D4D8] mt-0.5 break-words">{c.content}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <form onSubmit={(e) => handleAddComment(e, post.id)} className="flex gap-2">
                      <input
                        type="text"
                        value={commentDraftMap[post.id] || ''}
                        onChange={(e) =>
                          setCommentDraftMap((prev) => ({ ...prev, [post.id]: e.target.value }))
                        }
                        placeholder={bn ? 'একটি কমেন্ট লিখুন...' : 'Write a comment...'}
                        className="flex-1 h-9 px-3.5 rounded-xl border border-[#26262B] text-xs focus:outline-none focus:border-[#D4AF37]"
                      />
                      <button
                        type="submit"
                        aria-label="Send comment"
                        className="w-9 h-9 rounded-xl bg-[#D4AF37] text-[#0B0B0D] flex items-center justify-center shrink-0 hover:bg-[#E8C158]"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  </div>
                )}
              </article>
            );
          })}

          {hasMore && (
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => void loadFeed(posts.length, true)}
              className="w-full h-11 rounded-2xl bg-[#171719] border border-[#26262B] hover:border-[#D4AF37] text-xs font-bold text-[#D4AF37] transition-colors disabled:opacity-60"
            >
              {loadingMore
                ? bn
                  ? 'লোড হচ্ছে...'
                  : 'Loading...'
                : bn
                  ? 'আরো পোস্ট দেখুন'
                  : 'Load more posts'}
            </button>
          )}
        </div>
      )}
    </section>
  );
};

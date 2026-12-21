import type { Express, Request, Response, NextFunction } from 'express';
import {
  appendAuditLog,
  appendNotification,
  appendTransaction,
  getConversationKey,
  getDb,
  getMediaProviderStatus,
  getPublicProfileSummary,
  getPublicUser,
  isBlockedEitherWay,
  persistDb,
} from './store';
import { generateId, validateMediaUpload } from './security';
import type { DbCall, DbLiveStream, DbPost, DbSession, DbUser } from './types';

export type WsBroadcaster = {
  emitToUser: (userId: string, event: string, payload: unknown) => void;
  emitToAll: (event: string, payload: unknown) => void;
};

interface SocialRouteDeps {
  requireUser: (req: Request, res: Response, next: NextFunction) => void;
  requireAdmin: (req: Request, res: Response, next: NextFunction) => void;
  getAuthUser: (req: Request) => DbUser;
  ws: WsBroadcaster;
}

function serializePost(post: DbPost, viewerUid: string) {
  const db = getDb();
  const author = db.users.find((u) => u.uid === post.authorId);
  const commentsCount = db.postComments.filter((c) => c.postId === post.id && !c.removedByAdmin).length;
  return {
    id: post.id,
    authorId: post.authorId,
    authorName: author?.name || 'EarnKoro User',
    authorAvatar: author?.avatarUrl || '',
    content: post.content,
    mediaType: post.mediaType,
    mediaDataUrl: post.mediaDataUrl || '',
    mediaMime: post.mediaMime || '',
    likesCount: post.likes.length,
    likedByMe: post.likes.includes(viewerUid),
    commentsCount,
    shareCount: post.shareCount,
    isMine: post.authorId === viewerUid,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
  };
}

function settleCallBilling(call: DbCall, endReason: string): {
  pointsCharged: number;
  durationSeconds: number;
  callerRemainingPoints: number;
} {
  const db = getDb();
  const caller = db.users.find((u) => u.uid === call.callerId);
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  if (!call.endedAt) {
    call.endedAt = nowIso;
  }
  if (!call.endReason) {
    call.endReason = endReason;
  }

  // Only answered calls are billed — missed, rejected, cancelled, or failed = 0 points
  if (!call.answeredAt) {
    call.durationSeconds = 0;
    call.pointsCharged = 0;
    call.billed = true;
    return {
      pointsCharged: 0,
      durationSeconds: 0,
      callerRemainingPoints: caller?.availablePoints ?? 0,
    };
  }

  const startMs = new Date(call.answeredAt).getTime();
  const endMs = new Date(call.endedAt).getTime();
  const elapsedSec = Math.max(0, Math.floor((endMs - startMs) / 1000));
  call.durationSeconds = elapsedSec;

  // Idempotent guard — NEVER charge the same call twice
  if (call.billed) {
    return {
      pointsCharged: call.pointsCharged,
      durationSeconds: call.durationSeconds,
      callerRemainingPoints: caller?.availablePoints ?? 0,
    };
  }

  const billedMinutes = elapsedSec > 0 ? Math.max(1, Math.ceil(elapsedSec / 60)) : 0;
  const computedCost = billedMinutes * call.ratePointsPerMin;
  const available = caller ? Math.max(0, Math.floor(caller.availablePoints)) : 0;
  const actualCharge = Math.min(available, computedCost);

  if (caller && actualCharge > 0) {
    caller.availablePoints = Math.max(0, caller.availablePoints - actualCharge);
    appendTransaction(db, {
      userId: caller.uid,
      type: 'call_charge',
      pointsDelta: -actualCharge,
      bdtDelta: 0,
      status: 'completed',
      referenceId: call.id,
      idempotencyKey: `call_charge_${call.id}`,
      note: `${call.callType === 'video' ? 'Video' : 'Audio'} call (${elapsedSec}s @ ${call.ratePointsPerMin} pts/min)`,
    });
  }

  call.pointsCharged = actualCharge;
  call.billed = true;
  return {
    pointsCharged: actualCharge,
    durationSeconds: elapsedSec,
    callerRemainingPoints: caller?.availablePoints ?? 0,
  };
}

function serializeLiveStream(stream: DbLiveStream, viewerUid: string) {
  const db = getDb();
  const host = db.users.find((u) => u.uid === stream.hostId);
  return {
    id: stream.id,
    hostId: stream.hostId,
    hostName: host?.name || 'EarnKoro Host',
    hostAvatar: host?.avatarUrl || '',
    title: stream.title,
    description: stream.description,
    status: stream.status,
    viewerCount: stream.viewerIds.length,
    maxViewers: stream.maxViewers,
    isHost: stream.hostId === viewerUid,
    startedAt: stream.startedAt,
    endedAt: stream.endedAt || null,
    endReason: stream.endReason || '',
  };
}

export function registerSocialRoutes(app: Express, deps: SocialRouteDeps): void {
  const { requireUser, requireAdmin, getAuthUser, ws } = deps;

  // =========================================================================
  // 1. Public Profile & User Directory (NO private balance/phone/payment data!)
  // =========================================================================
  app.get('/api/users/directory', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const users = db.users
      .filter((u) => u.uid !== me.uid && !u.blocked)
      .filter((u) => !q || u.name.toLowerCase().includes(q))
      .slice(0, 40)
      .map((u) => {
        const blk = isBlockedEitherWay(db, me.uid, u.uid);
        return {
          ...getPublicProfileSummary(u),
          blockedByMe: blk.byMe,
          blockedByOther: blk.byOther,
        };
      });
    res.json({ users });
  });

  app.get('/api/users/:uid/profile', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const target = db.users.find((u) => u.uid === req.params.uid);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const blk = isBlockedEitherWay(db, me.uid, target.uid);
    const posts = db.posts
      .filter((p) => p.authorId === target.uid && !p.removedByAdmin)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 30)
      .map((p) => serializePost(p, me.uid));

    res.json({
      profile: getPublicProfileSummary(target),
      isMe: target.uid === me.uid,
      blockedByMe: blk.byMe,
      blockedByOther: blk.byOther,
      posts,
    });
  });

  app.patch('/api/auth/profile-media', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const { bio, avatarDataUrl, avatarMime, avatarName, clearAvatar } = req.body || {};

    if (typeof bio === 'string') {
      me.bio = bio.trim().slice(0, 200);
    }
    if (clearAvatar === true) {
      me.avatarUrl = '';
    } else if (avatarDataUrl) {
      const check = validateMediaUpload(avatarDataUrl, avatarMime, avatarName, false);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }
      me.avatarUrl = check.dataUrl;
    }
    persistDb();
    res.json({ user: getPublicUser(me) });
  });

  // =========================================================================
  // 2. Social Home Feed (Posts, Likes, Comments, Share, Edit, Delete)
  // =========================================================================
  app.get('/api/posts', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 10));
    const offset = Math.max(0, Number(req.query.offset) || 0);
    const authorId = typeof req.query.authorId === 'string' ? req.query.authorId.trim() : '';

    const blockedSet = new Set<string>();
    for (const b of db.blocks) {
      if (b.blockerId === me.uid) blockedSet.add(b.blockedId);
      if (b.blockedId === me.uid) blockedSet.add(b.blockerId);
    }

    const filtered = db.posts
      .filter((p) => !p.removedByAdmin)
      .filter((p) => !blockedSet.has(p.authorId))
      .filter((p) => !authorId || p.authorId === authorId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const slice = filtered.slice(offset, offset + limit).map((p) => serializePost(p, me.uid));
    res.json({
      posts: slice,
      total: filtered.length,
      hasMore: offset + limit < filtered.length,
    });
  });

  app.post('/api/posts', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const content = typeof req.body?.content === 'string' ? req.body.content.trim().slice(0, 2000) : '';
    const { mediaDataUrl, mediaMime, mediaName } = req.body || {};

    let mediaType: 'none' | 'image' | 'video' = 'none';
    let cleanDataUrl: string | undefined;
    let cleanMime: string | undefined;
    let cleanName: string | undefined;

    if (mediaDataUrl) {
      const check = validateMediaUpload(mediaDataUrl, mediaMime, mediaName, true);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }
      mediaType = check.mediaType;
      cleanDataUrl = check.dataUrl;
      cleanMime = check.mime;
      cleanName = check.name;
    }

    if (!content && mediaType === 'none') {
      res.status(400).json({ error: 'Write something or attach a photo/video to post.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const post: DbPost = {
      id: generateId('pst'),
      authorId: me.uid,
      content,
      mediaType,
      mediaDataUrl: cleanDataUrl,
      mediaMime: cleanMime,
      mediaName: cleanName,
      likes: [],
      shareCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.posts.unshift(post);
    persistDb();

    const dto = serializePost(post, me.uid);
    ws.emitToAll('post:created', { id: post.id, authorId: me.uid });
    res.status(201).json({ post: dto });
  });

  app.patch('/api/posts/:id', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const post = db.posts.find((p) => p.id === req.params.id && !p.removedByAdmin);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    if (post.authorId !== me.uid) {
      res.status(403).json({ error: 'You can only edit your own posts.' });
      return;
    }
    const content = typeof req.body?.content === 'string' ? req.body.content.trim().slice(0, 2000) : '';
    if (!content && post.mediaType === 'none') {
      res.status(400).json({ error: 'Post cannot be empty.' });
      return;
    }
    post.content = content;
    post.updatedAt = new Date().toISOString();
    persistDb();
    res.json({ post: serializePost(post, me.uid) });
  });

  app.delete('/api/posts/:id', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const idx = db.posts.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    if (db.posts[idx].authorId !== me.uid) {
      res.status(403).json({ error: 'You can only delete your own posts.' });
      return;
    }
    const [removed] = db.posts.splice(idx, 1);
    db.postComments = db.postComments.filter((c) => c.postId !== removed.id);
    persistDb();
    ws.emitToAll('post:deleted', { id: removed.id });
    res.json({ ok: true });
  });

  app.post('/api/posts/:id/like', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const post = db.posts.find((p) => p.id === req.params.id && !p.removedByAdmin);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const exists = post.likes.includes(me.uid);
    if (exists) {
      post.likes = post.likes.filter((id) => id !== me.uid);
    } else {
      post.likes.push(me.uid);
      if (post.authorId !== me.uid) {
        appendNotification(db, post.authorId, `${me.name} liked your post`, post.content.slice(0, 60) || 'Photo/Video post', 'info');
        ws.emitToUser(post.authorId, 'notification:new', {});
      }
    }
    persistDb();
    res.json({ likesCount: post.likes.length, likedByMe: !exists });
  });

  app.post('/api/posts/:id/share', requireUser, (req, res) => {
    const db = getDb();
    const post = db.posts.find((p) => p.id === req.params.id && !p.removedByAdmin);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    post.shareCount += 1;
    persistDb();
    res.json({ shareCount: post.shareCount });
  });

  app.get('/api/posts/:id/comments', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const comments = db.postComments
      .filter((c) => c.postId === req.params.id && !c.removedByAdmin)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .map((c) => {
        const author = db.users.find((u) => u.uid === c.authorId);
        return {
          id: c.id,
          postId: c.postId,
          authorId: c.authorId,
          authorName: author?.name || 'EarnKoro User',
          authorAvatar: author?.avatarUrl || '',
          content: c.content,
          isMine: c.authorId === me.uid,
          createdAt: c.createdAt,
        };
      });
    res.json({ comments });
  });

  app.post('/api/posts/:id/comments', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const post = db.posts.find((p) => p.id === req.params.id && !p.removedByAdmin);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const content = typeof req.body?.content === 'string' ? req.body.content.trim().slice(0, 600) : '';
    if (!content) {
      res.status(400).json({ error: 'Comment cannot be empty.' });
      return;
    }
    const comment = {
      id: generateId('cmt'),
      postId: post.id,
      authorId: me.uid,
      content,
      createdAt: new Date().toISOString(),
    };
    db.postComments.push(comment);
    if (post.authorId !== me.uid) {
      appendNotification(db, post.authorId, `${me.name} commented on your post`, content.slice(0, 80), 'info');
      ws.emitToUser(post.authorId, 'notification:new', {});
    }
    persistDb();
    res.status(201).json({
      comment: {
        ...comment,
        authorName: me.name,
        authorAvatar: me.avatarUrl || '',
        isMine: true,
      },
    });
  });

  app.delete('/api/comments/:id', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const idx = db.postComments.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Comment not found.' });
      return;
    }
    if (db.postComments[idx].authorId !== me.uid) {
      res.status(403).json({ error: 'You can only delete your own comments.' });
      return;
    }
    db.postComments.splice(idx, 1);
    persistDb();
    res.json({ ok: true });
  });

  // =========================================================================
  // 3. Block & Report
  // =========================================================================
  app.get('/api/blocks', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const list = db.blocks
      .filter((b) => b.blockerId === me.uid)
      .map((b) => {
        const u = db.users.find((x) => x.uid === b.blockedId);
        return {
          uid: b.blockedId,
          name: u?.name || 'User',
          avatarUrl: u?.avatarUrl || '',
          createdAt: b.createdAt,
        };
      });
    res.json({ blocks: list });
  });

  app.post('/api/blocks/:uid', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const targetId = req.params.uid;
    if (targetId === me.uid) {
      res.status(400).json({ error: 'You cannot block yourself.' });
      return;
    }
    if (!db.users.some((u) => u.uid === targetId)) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (!db.blocks.some((b) => b.blockerId === me.uid && b.blockedId === targetId)) {
      db.blocks.push({
        id: generateId('blk'),
        blockerId: me.uid,
        blockedId: targetId,
        createdAt: new Date().toISOString(),
      });
      persistDb();
    }
    res.json({ ok: true, blocked: true });
  });

  app.delete('/api/blocks/:uid', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    db.blocks = db.blocks.filter((b) => !(b.blockerId === me.uid && b.blockedId === req.params.uid));
    persistDb();
    res.json({ ok: true, blocked: false });
  });

  app.post('/api/reports', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const targetType = req.body?.targetType;
    const targetId = typeof req.body?.targetId === 'string' ? req.body.targetId.trim() : '';
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 400) : '';
    if (!['post', 'user', 'live'].includes(targetType) || !targetId || !reason) {
      res.status(400).json({ error: 'Target and reason are required.' });
      return;
    }
    const report = {
      id: generateId('rpt'),
      reporterId: me.uid,
      targetType: targetType as 'post' | 'user' | 'live',
      targetId,
      reason,
      status: 'open' as const,
      createdAt: new Date().toISOString(),
    };
    db.reports.unshift(report);
    persistDb();
    res.status(201).json({ ok: true, reportId: report.id });
  });

  // =========================================================================
  // 4. Private Messaging (Free Text + Image, Server-Persisted + WS Push)
  // =========================================================================
  app.get('/api/messages/unread-count', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const count = db.messages.filter((m) => m.recipientId === me.uid && !m.readAt).length;
    res.json({ count });
  });

  app.get('/api/messages/conversations', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const map = new Map<string, { otherUid: string; lastMsg: typeof db.messages[number]; unread: number }>();

    for (const msg of db.messages) {
      if (msg.senderId !== me.uid && msg.recipientId !== me.uid) continue;
      const otherUid = msg.senderId === me.uid ? msg.recipientId : msg.senderId;
      const existing = map.get(otherUid);
      const isUnread = msg.recipientId === me.uid && !msg.readAt;
      if (!existing) {
        map.set(otherUid, { otherUid, lastMsg: msg, unread: isUnread ? 1 : 0 });
      } else {
        if (new Date(msg.createdAt).getTime() > new Date(existing.lastMsg.createdAt).getTime()) {
          existing.lastMsg = msg;
        }
        if (isUnread) existing.unread += 1;
      }
    }

    const conversations = Array.from(map.values())
      .map((entry) => {
        const other = db.users.find((u) => u.uid === entry.otherUid);
        const blk = isBlockedEitherWay(db, me.uid, entry.otherUid);
        return {
          otherUser: other
            ? getPublicProfileSummary(other)
            : { uid: entry.otherUid, name: 'Deleted User', avatarUrl: '', bio: '', canGoLive: false, blocked: true, createdAt: '' },
          lastMessage: {
            text: entry.lastMsg.text || (entry.lastMsg.imageDataUrl ? 'Photo' : ''),
            createdAt: entry.lastMsg.createdAt,
            fromMe: entry.lastMsg.senderId === me.uid,
          },
          unreadCount: entry.unread,
          blockedByMe: blk.byMe,
          blockedByOther: blk.byOther,
        };
      })
      .sort((a, b) => new Date(b.lastMessage.createdAt).getTime() - new Date(a.lastMessage.createdAt).getTime());

    res.json({ conversations });
  });

  app.get('/api/messages/:otherUid', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const otherUid = req.params.otherUid;
    const other = db.users.find((u) => u.uid === otherUid);
    if (!other) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const key = getConversationKey(me.uid, otherUid);
    const nowIso = new Date().toISOString();
    let changed = false;

    const messages = db.messages
      .filter((m) => m.conversationKey === key)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .map((m) => {
        if (m.recipientId === me.uid && !m.readAt) {
          m.readAt = nowIso;
          changed = true;
        }
        return {
          id: m.id,
          senderId: m.senderId,
          recipientId: m.recipientId,
          text: m.text,
          imageDataUrl: m.imageDataUrl || '',
          fromMe: m.senderId === me.uid,
          readAt: m.readAt || null,
          createdAt: m.createdAt,
        };
      });

    if (changed) persistDb();
    const blk = isBlockedEitherWay(db, me.uid, otherUid);
    res.json({
      otherUser: getPublicProfileSummary(other),
      blockedByMe: blk.byMe,
      blockedByOther: blk.byOther,
      messages,
    });
  });

  app.post('/api/messages/:otherUid', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const otherUid = req.params.otherUid;
    if (otherUid === me.uid) {
      res.status(400).json({ error: 'Cannot message yourself.' });
      return;
    }
    const other = db.users.find((u) => u.uid === otherUid);
    if (!other) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const blk = isBlockedEitherWay(db, me.uid, otherUid);
    if (blk.blocked) {
      res.status(403).json({
        error: blk.byMe
          ? 'You blocked this user. Unblock to send messages.'
          : 'You cannot send messages to this user.',
      });
      return;
    }
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 1500) : '';
    const { imageDataUrl, imageMime, imageName } = req.body || {};
    let cleanImg: string | undefined;
    let cleanMime: string | undefined;

    if (imageDataUrl) {
      const check = validateMediaUpload(imageDataUrl, imageMime, imageName, false);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }
      cleanImg = check.dataUrl;
      cleanMime = check.mime;
    }
    if (!text && !cleanImg) {
      res.status(400).json({ error: 'Enter a message or attach a photo.' });
      return;
    }

    const msg = {
      id: generateId('msg'),
      conversationKey: getConversationKey(me.uid, otherUid),
      senderId: me.uid,
      recipientId: otherUid,
      text,
      imageDataUrl: cleanImg,
      imageMime: cleanMime,
      createdAt: new Date().toISOString(),
    };
    db.messages.push(msg);
    appendNotification(db, otherUid, `New message from ${me.name}`, text || 'Sent a photo', 'info');
    persistDb();

    const dto = {
      id: msg.id,
      senderId: msg.senderId,
      recipientId: msg.recipientId,
      text: msg.text,
      imageDataUrl: msg.imageDataUrl || '',
      fromMe: false,
      readAt: null,
      createdAt: msg.createdAt,
    };
    ws.emitToUser(otherUid, 'message:new', { message: dto, fromUserId: me.uid, fromName: me.name });
    ws.emitToUser(otherUid, 'notification:new', {});
    res.status(201).json({ message: { ...dto, fromMe: true } });
  });

  // =========================================================================
  // 5. Point-Based Audio & Video Calls (Server-Authoritative Billing!)
  // =========================================================================
  app.get('/api/calls/config', requireUser, (_req, res) => {
    const db = getDb();
    const media = getMediaProviderStatus();
    res.json({
      audioCallPointsPerMin: db.settings.audioCallPointsPerMin,
      videoCallPointsPerMin: db.settings.videoCallPointsPerMin,
      rtcConfigured: media.rtcConfigured,
      rtcProvider: media.rtcProvider,
      liveConfigured: media.liveConfigured,
      liveProvider: media.liveProvider,
    });
  });

  app.get('/api/calls/history', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const calls = db.calls
      .filter((c) => c.callerId === me.uid || c.receiverId === me.uid)
      .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
      .slice(0, 40)
      .map((c) => {
        const isCaller = c.callerId === me.uid;
        const otherId = isCaller ? c.receiverId : c.callerId;
        const other = db.users.find((u) => u.uid === otherId);
        return {
          ...c,
          direction: isCaller ? 'outgoing' : 'incoming',
          otherName: other?.name || 'User',
          pointsChargedToMe: isCaller ? c.pointsCharged : 0,
        };
      });
    res.json({ calls });
  });

  app.post('/api/calls/initiate', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const receiverId = typeof req.body?.receiverId === 'string' ? req.body.receiverId.trim() : '';
    const callType: 'audio' | 'video' = req.body?.callType === 'video' ? 'video' : 'audio';
    const confirmedRate = req.body?.confirmedRate === true;

    const media = getMediaProviderStatus();
    if (!media.rtcConfigured) {
      res.status(503).json({
        error: 'Audio/Video media service is not configured yet. Configure LiveKit, Agora, or TURN credentials on the server before starting live calls.',
        rtcConfigured: false,
      });
      return;
    }
    if (!confirmedRate) {
      res.status(400).json({ error: 'Please confirm the per-minute point rate before calling.' });
      return;
    }
    if (!receiverId || receiverId === me.uid) {
      res.status(400).json({ error: 'Invalid call recipient.' });
      return;
    }
    const receiver = db.users.find((u) => u.uid === receiverId && !u.blocked);
    if (!receiver) {
      res.status(404).json({ error: 'User is unavailable.' });
      return;
    }
    const blk = isBlockedEitherWay(db, me.uid, receiverId);
    if (blk.blocked) {
      res.status(403).json({ error: 'Cannot call this user due to block settings.' });
      return;
    }

    const rate = callType === 'video' ? db.settings.videoCallPointsPerMin : db.settings.audioCallPointsPerMin;
    if (me.availablePoints < rate) {
      res.status(400).json({
        error: `Insufficient points. You need at least ${rate} pts for 1 minute of ${callType} call.`,
      });
      return;
    }

    const call: DbCall = {
      id: generateId('cal'),
      callerId: me.uid,
      receiverId,
      callType,
      ratePointsPerMin: rate,
      status: 'ringing',
      startedAt: new Date().toISOString(),
      durationSeconds: 0,
      pointsCharged: 0,
      billed: false,
    };
    db.calls.unshift(call);
    persistDb();

    ws.emitToUser(receiverId, 'call:incoming', {
      call: {
        ...call,
        callerName: me.name,
        callerAvatar: me.avatarUrl || '',
      },
    });
    res.status(201).json({ call });
  });

  app.post('/api/calls/:id/answer', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const call = db.calls.find((c) => c.id === req.params.id);
    if (!call) {
      res.status(404).json({ error: 'Call not found.' });
      return;
    }
    if (call.receiverId !== me.uid) {
      res.status(403).json({ error: 'Only the recipient can answer this call.' });
      return;
    }
    if (call.status !== 'ringing') {
      res.status(400).json({ error: 'Call is no longer ringing.' });
      return;
    }
    call.status = 'answered';
    call.answeredAt = new Date().toISOString();
    persistDb();
    ws.emitToUser(call.callerId, 'call:answered', { call });
    res.json({ call });
  });

  app.post('/api/calls/:id/reject', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const call = db.calls.find((c) => c.id === req.params.id);
    if (!call || (call.receiverId !== me.uid && call.callerId !== me.uid)) {
      res.status(404).json({ error: 'Call not found.' });
      return;
    }
    if (call.status === 'ringing') {
      call.status = 'rejected';
      settleCallBilling(call, 'rejected');
      persistDb();
      const other = me.uid === call.callerId ? call.receiverId : call.callerId;
      ws.emitToUser(other, 'call:ended', { call });
    }
    res.json({ call });
  });

  app.post('/api/calls/:id/cancel', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const call = db.calls.find((c) => c.id === req.params.id);
    if (!call || call.callerId !== me.uid) {
      res.status(404).json({ error: 'Call not found.' });
      return;
    }
    if (call.status === 'ringing') {
      call.status = 'cancelled';
      settleCallBilling(call, 'cancelled');
      persistDb();
      ws.emitToUser(call.receiverId, 'call:ended', { call });
    }
    res.json({ call });
  });

  app.post('/api/calls/:id/tick', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const call = db.calls.find((c) => c.id === req.params.id);
    if (!call || (call.callerId !== me.uid && call.receiverId !== me.uid)) {
      res.status(404).json({ error: 'Call not found.' });
      return;
    }
    if (call.status !== 'answered' || !call.answeredAt) {
      res.json({ status: call.status, durationSeconds: call.durationSeconds, pointsUsed: call.pointsCharged, lowBalance: false, mustEnd: false });
      return;
    }
    const caller = db.users.find((u) => u.uid === call.callerId);
    const elapsedSec = Math.max(0, Math.floor((Date.now() - new Date(call.answeredAt).getTime()) / 1000));
    const minutesBilled = elapsedSec > 0 ? Math.max(1, Math.ceil(elapsedSec / 60)) : 0;
    const projectedCost = minutesBilled * call.ratePointsPerMin;
    const callerBalance = caller?.availablePoints ?? 0;
    const remainingAfter = callerBalance - projectedCost;

    if (remainingAfter <= 0) {
      call.status = 'ended';
      const settled = settleCallBilling(call, 'points_exhausted');
      persistDb();
      ws.emitToUser(call.callerId, 'call:ended', { call });
      ws.emitToUser(call.receiverId, 'call:ended', { call });
      res.json({
        status: 'ended',
        durationSeconds: settled.durationSeconds,
        pointsUsed: settled.pointsCharged,
        callerRemainingPoints: settled.callerRemainingPoints,
        lowBalance: true,
        mustEnd: true,
      });
      return;
    }

    res.json({
      status: 'answered',
      durationSeconds: elapsedSec,
      pointsUsed: projectedCost,
      callerRemainingPoints: remainingAfter,
      lowBalance: remainingAfter < call.ratePointsPerMin * 2,
      mustEnd: false,
    });
  });

  app.post('/api/calls/:id/end', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const call = db.calls.find((c) => c.id === req.params.id);
    if (!call || (call.callerId !== me.uid && call.receiverId !== me.uid)) {
      res.status(404).json({ error: 'Call not found.' });
      return;
    }
    if (call.status === 'ringing') {
      call.status = 'missed';
    } else if (call.status === 'answered') {
      call.status = 'ended';
    }
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 60) : 'hangup';
    const settled = settleCallBilling(call, reason);
    persistDb();

    const other = me.uid === call.callerId ? call.receiverId : call.callerId;
    ws.emitToUser(other, 'call:ended', { call });

    res.json({
      call,
      durationSeconds: settled.durationSeconds,
      pointsCharged: settled.pointsCharged,
      callerRemainingPoints: settled.callerRemainingPoints,
    });
  });

  // =========================================================================
  // 6. Live Streaming (Permissioned + Honest Provider Status + Moderation)
  // =========================================================================
  app.get('/api/live', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const media = getMediaProviderStatus();
    const active = db.liveStreams
      .filter((s) => s.status === 'live')
      .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
      .map((s) => serializeLiveStream(s, me.uid));

    res.json({
      liveConfigured: media.liveConfigured,
      liveProvider: media.liveProvider,
      canGoLive: Boolean(me.canGoLive),
      maxMinutes: db.settings.liveStreamMaxMinutes,
      maxConcurrent: db.settings.liveStreamMaxConcurrent,
      streams: active,
    });
  });

  app.post('/api/live/start', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const media = getMediaProviderStatus();
    if (!media.liveConfigured) {
      res.status(503).json({
        error: 'Live streaming service is not configured yet. Configure LiveKit, Agora, or Mux credentials on the server before starting a live broadcast.',
        liveConfigured: false,
      });
      return;
    }
    if (!me.canGoLive) {
      res.status(403).json({ error: 'Live streaming permission is required. Request approval from EarnKoro Admin.' });
      return;
    }
    const activeCount = db.liveStreams.filter((s) => s.status === 'live').length;
    if (activeCount >= db.settings.liveStreamMaxConcurrent) {
      res.status(429).json({ error: 'Maximum concurrent live streams reached. Please try again later.' });
      return;
    }
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 120) : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 400) : '';
    if (!title) {
      res.status(400).json({ error: 'Live stream title is required.' });
      return;
    }

    const stream: DbLiveStream = {
      id: generateId('liv'),
      hostId: me.uid,
      title,
      description,
      status: 'live',
      viewerIds: [me.uid],
      maxViewers: 1,
      startedAt: new Date().toISOString(),
    };
    db.liveStreams.unshift(stream);
    persistDb();
    ws.emitToAll('live:updated', { id: stream.id, status: 'live' });
    res.status(201).json({ stream: serializeLiveStream(stream, me.uid) });
  });

  app.post('/api/live/:id/join', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const stream = db.liveStreams.find((s) => s.id === req.params.id && s.status === 'live');
    if (!stream) {
      res.status(404).json({ error: 'Live stream has ended.' });
      return;
    }
    if (!stream.viewerIds.includes(me.uid)) {
      stream.viewerIds.push(me.uid);
      stream.maxViewers = Math.max(stream.maxViewers, stream.viewerIds.length);
      persistDb();
      ws.emitToAll('live:viewers', { id: stream.id, viewerCount: stream.viewerIds.length });
    }
    res.json({ stream: serializeLiveStream(stream, me.uid) });
  });

  app.post('/api/live/:id/leave', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const stream = db.liveStreams.find((s) => s.id === req.params.id);
    if (stream && stream.viewerIds.includes(me.uid)) {
      stream.viewerIds = stream.viewerIds.filter((id) => id !== me.uid);
      persistDb();
      ws.emitToAll('live:viewers', { id: stream.id, viewerCount: stream.viewerIds.length });
    }
    res.json({ ok: true });
  });

  app.post('/api/live/:id/end', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const stream = db.liveStreams.find((s) => s.id === req.params.id);
    if (!stream) {
      res.status(404).json({ error: 'Live stream not found.' });
      return;
    }
    if (stream.hostId !== me.uid) {
      res.status(403).json({ error: 'Only the host can end this live stream.' });
      return;
    }
    stream.status = 'ended';
    stream.endedAt = new Date().toISOString();
    stream.endReason = 'ended_by_host';
    persistDb();
    ws.emitToAll('live:updated', { id: stream.id, status: 'ended' });
    res.json({ ok: true });
  });

  app.get('/api/live/:id/comments', requireUser, (req, res) => {
    const db = getDb();
    const comments = db.liveComments
      .filter((c) => c.streamId === req.params.id)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .slice(-80)
      .map((c) => {
        const author = db.users.find((u) => u.uid === c.authorId);
        return {
          id: c.id,
          streamId: c.streamId,
          authorId: c.authorId,
          authorName: author?.name || 'User',
          content: c.content,
          createdAt: c.createdAt,
        };
      });
    res.json({ comments });
  });

  app.post('/api/live/:id/comments', requireUser, (req, res) => {
    const me = getAuthUser(req);
    const db = getDb();
    const stream = db.liveStreams.find((s) => s.id === req.params.id && s.status === 'live');
    if (!stream) {
      res.status(404).json({ error: 'Live stream has ended.' });
      return;
    }
    const content = typeof req.body?.content === 'string' ? req.body.content.trim().slice(0, 300) : '';
    if (!content) {
      res.status(400).json({ error: 'Comment cannot be empty.' });
      return;
    }
    const comment = {
      id: generateId('lcm'),
      streamId: stream.id,
      authorId: me.uid,
      content,
      createdAt: new Date().toISOString(),
    };
    db.liveComments.push(comment);
    persistDb();
    const dto = { ...comment, authorName: me.name };
    ws.emitToAll('live:comment', dto);
    res.status(201).json({ comment: dto });
  });

  // =========================================================================
  // 7. Admin Moderation Controls (Social, Reports, Calls, Live, Alert Dismiss)
  // =========================================================================
  app.get('/api/admin/social-overview', requireAdmin, (_req, res) => {
    const db = getDb();
    const media = getMediaProviderStatus();
    const posts = db.posts
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 100)
      .map((p) => {
        const author = db.users.find((u) => u.uid === p.authorId);
        return {
          id: p.id,
          authorId: p.authorId,
          authorName: author?.name || 'User',
          authorMobile: author?.mobileLocal || '',
          content: p.content,
          mediaType: p.mediaType,
          likesCount: p.likes.length,
          commentsCount: db.postComments.filter((c) => c.postId === p.id && !c.removedByAdmin).length,
          removedByAdmin: Boolean(p.removedByAdmin),
          createdAt: p.createdAt,
        };
      });

    const comments = db.postComments
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 100)
      .map((c) => {
        const author = db.users.find((u) => u.uid === c.authorId);
        return {
          ...c,
          authorName: author?.name || 'User',
        };
      });

    const reports = db.reports
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((r) => {
        const reporter = db.users.find((u) => u.uid === r.reporterId);
        return {
          ...r,
          reporterName: reporter?.name || 'User',
        };
      });

    const calls = db.calls
      .slice()
      .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
      .slice(0, 100)
      .map((c) => {
        const caller = db.users.find((u) => u.uid === c.callerId);
        const receiver = db.users.find((u) => u.uid === c.receiverId);
        return {
          ...c,
          callerName: caller?.name || 'User',
          receiverName: receiver?.name || 'User',
        };
      });

    const liveStreams = db.liveStreams
      .slice()
      .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
      .slice(0, 50)
      .map((s) => {
        const host = db.users.find((u) => u.uid === s.hostId);
        return {
          ...s,
          hostName: host?.name || 'User',
          viewerCount: s.viewerIds.length,
        };
      });

    const callTransactions = db.transactions
      .filter((t) => t.type === 'call_charge')
      .slice(0, 100);

    res.json({
      posts,
      comments,
      reports,
      calls,
      callTransactions,
      liveStreams,
      mediaStatus: media,
      socialSettings: {
        audioCallPointsPerMin: db.settings.audioCallPointsPerMin,
        videoCallPointsPerMin: db.settings.videoCallPointsPerMin,
        liveStreamMaxMinutes: db.settings.liveStreamMaxMinutes,
        liveStreamMaxConcurrent: db.settings.liveStreamMaxConcurrent,
        paymentGuaranteeConfirmed: Boolean(db.settings.paymentGuaranteeConfirmed),
      },
      dismissedAlerts: db.dismissedAlerts || [],
    });
  });

  app.delete('/api/admin/posts/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
    const post = db.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    post.removedByAdmin = true;
    appendAuditLog(db, actorId, 'POST_REMOVE', post.id, post.content.slice(0, 80));
    persistDb();
    ws.emitToAll('post:deleted', { id: post.id });
    res.json({ ok: true });
  });

  app.delete('/api/admin/comments/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
    const comment = db.postComments.find((c) => c.id === req.params.id);
    if (!comment) {
      res.status(404).json({ error: 'Comment not found.' });
      return;
    }
    comment.removedByAdmin = true;
    appendAuditLog(db, actorId, 'COMMENT_REMOVE', comment.id, comment.content.slice(0, 80));
    persistDb();
    res.json({ ok: true });
  });

  app.patch('/api/admin/reports/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
    const report = db.reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    const status = req.body?.status;
    if (status === 'resolved' || status === 'dismissed' || status === 'open') {
      report.status = status;
      report.resolvedAt = status === 'open' ? undefined : new Date().toISOString();
    }
    if (typeof req.body?.adminNote === 'string') {
      report.adminNote = req.body.adminNote.trim().slice(0, 300);
    }
    appendAuditLog(db, actorId, 'REPORT_UPDATE', report.id, `${report.status}: ${report.targetType}/${report.targetId}`);
    persistDb();
    res.json({ report });
  });

  app.patch('/api/admin/users/:uid/live-permission', requireAdmin, (req, res) => {
    const db = getDb();
    const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
    const user = db.users.find((u) => u.uid === req.params.uid);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    user.canGoLive = Boolean(req.body?.canGoLive);
    appendAuditLog(db, actorId, 'USER_LIVE_PERMISSION', user.uid, `canGoLive=${user.canGoLive}`);
    persistDb();
    res.json({ user: getPublicUser(user) });
  });

  app.post('/api/admin/live/:id/end', requireAdmin, (req, res) => {
    const db = getDb();
    const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
    const stream = db.liveStreams.find((s) => s.id === req.params.id);
    if (!stream) {
      res.status(404).json({ error: 'Live stream not found.' });
      return;
    }
    stream.status = 'ended_by_admin';
    stream.endedAt = new Date().toISOString();
    const endReason = typeof req.body?.reason === 'string' && req.body.reason.trim()
      ? req.body.reason.trim().slice(0, 120)
      : 'Stopped by admin moderation';
    stream.endReason = endReason;
    appendAuditLog(db, actorId, 'LIVE_END_ADMIN', stream.id, endReason);
    persistDb();
    ws.emitToAll('live:updated', { id: stream.id, status: 'ended_by_admin' });
    res.json({ ok: true });
  });

  app.post('/api/admin/alerts/dismiss', requireAdmin, (req, res) => {
    const db = getDb();
    const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
    const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId.trim() : '';
    if (!deviceId) {
      res.status(400).json({ error: 'Device ID is required.' });
      return;
    }
    if (!Array.isArray(db.dismissedAlerts)) db.dismissedAlerts = [];
    if (!db.dismissedAlerts.includes(deviceId)) {
      db.dismissedAlerts.push(deviceId);
    }
    appendAuditLog(db, actorId, 'MULTI_ACCOUNT_ALERT_DISMISS', deviceId, 'Dismissed false-positive alert');
    persistDb();
    res.json({ ok: true });
  });

  app.patch('/api/admin/social-settings', requireAdmin, (req, res) => {
    const db = getDb();
    const actorId = (req as Request & { authSession: DbSession }).authSession.userId;
    const b = req.body || {};
    const s = db.settings;

    if (typeof b.audioCallPointsPerMin === 'number' && Number.isFinite(b.audioCallPointsPerMin) && b.audioCallPointsPerMin >= 1) {
      s.audioCallPointsPerMin = Math.min(1000, Math.round(b.audioCallPointsPerMin));
    }
    if (typeof b.videoCallPointsPerMin === 'number' && Number.isFinite(b.videoCallPointsPerMin) && b.videoCallPointsPerMin >= 1) {
      s.videoCallPointsPerMin = Math.min(2000, Math.round(b.videoCallPointsPerMin));
    }
    if (typeof b.liveStreamMaxMinutes === 'number' && Number.isFinite(b.liveStreamMaxMinutes) && b.liveStreamMaxMinutes >= 5) {
      s.liveStreamMaxMinutes = Math.min(240, Math.round(b.liveStreamMaxMinutes));
    }
    if (typeof b.liveStreamMaxConcurrent === 'number' && Number.isFinite(b.liveStreamMaxConcurrent) && b.liveStreamMaxConcurrent >= 1) {
      s.liveStreamMaxConcurrent = Math.min(100, Math.round(b.liveStreamMaxConcurrent));
    }
    if (typeof b.paymentGuaranteeConfirmed === 'boolean') {
      s.paymentGuaranteeConfirmed = b.paymentGuaranteeConfirmed;
    }
    appendAuditLog(db, actorId, 'SOCIAL_SETTINGS_UPDATE', 'platform', `audio=${s.audioCallPointsPerMin}, video=${s.videoCallPointsPerMin}, guarantee=${s.paymentGuaranteeConfirmed}`);
    persistDb();
    res.json({
      socialSettings: {
        audioCallPointsPerMin: s.audioCallPointsPerMin,
        videoCallPointsPerMin: s.videoCallPointsPerMin,
        liveStreamMaxMinutes: s.liveStreamMaxMinutes,
        liveStreamMaxConcurrent: s.liveStreamMaxConcurrent,
        paymentGuaranteeConfirmed: Boolean(s.paymentGuaranteeConfirmed),
      },
    });
  });
}

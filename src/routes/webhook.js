import { Router } from 'express';
import { getConfig } from '../config.js';
import { store } from '../store.js';
import { evaluatePostComment, handleMessengerMessage } from '../services/botEngine.js';
import {
  hideComment,
  replyToComment,
  sendMessengerMessage,
  sendPrivateReplyForComment,
  verifyMetaSignature
} from '../services/meta.js';

export const webhookRouter = Router();

// Meta Webhook Verification (GET /webhook)
webhookRouter.get('/', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  const cfg = getConfig();

  if (mode === 'subscribe' && token === cfg.metaVerifyToken) {
    store.addLog('webhook_verify', 'Meta webhook verified successfully');
    return res.status(200).send(String(challenge || ''));
  }

  return res.status(403).json({ ok: false, error: 'Invalid verify token' });
});

// Meta Webhook Event Receiver (POST /webhook)
webhookRouter.post('/', async (req, res) => {
  const signature = req.headers['x-hub-signature-256'];
  const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
  const verification = verifyMetaSignature(rawBody, signature);

  if (!verification.valid) {
    store.addLog('webhook_rejected', `Invalid Meta signature: ${verification.reason}`);
    return res.status(401).json({ ok: false, error: 'Invalid X-Hub-Signature-256 signature' });
  }

  const payload = req.body || {};
  if (payload.object !== 'page') {
    return res.status(200).json({ ok: true, ignored: true });
  }

  const results = [];
  const entries = Array.isArray(payload.entry) ? payload.entry : [];

  for (const entry of entries) {
    // 1. Messenger Inbox Events
    if (Array.isArray(entry.messaging)) {
      for (const event of entry.messaging) {
        if (event.message && !event.message.is_echo && event.message.text && event.sender?.id) {
          const senderId = event.sender.id;
          const outcome = await handleMessengerMessage(senderId, event.message.text);
          const sent = await sendMessengerMessage(senderId, outcome.reply);
          results.push({ type: 'messenger', senderId, mode: outcome.mode, sent: sent.mode });
        }
      }
    }

    // 2. Page Post Comment Events (feed)
    if (Array.isArray(entry.changes)) {
      for (const change of entry.changes) {
        const val = change.value || {};
        const isNewComment =
          change.field === 'feed' &&
          val.item === 'comment' &&
          val.verb === 'add' &&
          val.comment_id &&
          val.message;

        if (!isNewComment) continue;

        // Ignore comments made by the page itself
        const cfg = getConfig();
        if (val.from?.id && cfg.metaPageId && String(val.from.id) === String(cfg.metaPageId)) {
          continue;
        }

        const decision = evaluatePostComment(val.message);
        if (decision.action === 'hide') {
          const hidden = await hideComment(val.comment_id);
          store.addLog('comment_hidden', `Auto-hid comment ${val.comment_id}`, { text: val.message });
          results.push({ type: 'comment_hide', commentId: val.comment_id, mode: hidden.mode });
        } else {
          const pub = await replyToComment(val.comment_id, decision.publicReply);
          const priv = await sendPrivateReplyForComment(val.comment_id, decision.privateReply);
          store.addLog('comment_replied', `Replied & DM'd comment ${val.comment_id}`, { text: val.message });
          results.push({
            type: 'comment_reply',
            commentId: val.comment_id,
            publicMode: pub.mode,
            privateMode: priv.mode
          });
        }
      }
    }
  }

  return res.status(200).json({ ok: true, processed: results.length, results });
});

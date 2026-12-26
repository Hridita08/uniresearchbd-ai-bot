import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { getConfig } from './config.js';
import { JsonStore } from './store.js';
import {
  verifyMetaSignature,
  sendMessengerText,
  replyToComment,
  sendPrivateReply,
  hideComment
} from './services/facebook.js';
import { evaluateComment, handleMessengerMessage } from './services/botEngine.js';

export function createApp(overrides = {}) {
  const config = { ...getConfig(), ...overrides };
  const store = overrides.store || new JsonStore(config.dataFile);
  const app = express();

  app.use(cors());
  app.use(
    express.json({
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      }
    })
  );

  app.use(express.static(path.join(config.rootDir, 'public')));

  app.get('/health', (_req, res) => {
    const settings = store.getSettings();
    res.json({
      ok: true,
      service: 'uniresearchbd-ai-bot',
      pageName: settings.pageName,
      integrations: {
        gemini: Boolean(config.geminiApiKey),
        facebook: Boolean(config.fbPageAccessToken),
        metaSignature: Boolean(config.fbAppSecret),
        bulkSms: Boolean(config.bulkSmsApiKey && config.bulkSmsSenderId),
        telegram: Boolean(config.telegramBotToken && config.telegramChatId),
        adminPinProtected: Boolean(config.adminPin)
      }
    });
  });

  app.get('/api/auth/status', (_req, res) => {
    res.json({ pinRequired: Boolean(config.adminPin) });
  });

  app.post('/api/auth/verify', (req, res) => {
    if (!config.adminPin) {
      return res.json({ ok: true, pinRequired: false });
    }
    const provided = String(req.body?.pin || '').trim();
    if (provided === config.adminPin) {
      return res.json({ ok: true, pinRequired: true });
    }
    return res.status(401).json({ ok: false, error: 'ভুল অ্যাডমিন পিন (Invalid ADMIN_PIN)' });
  });

  function requireAdminPin(req, res, next) {
    if (!config.adminPin) return next();
    const pin = String(req.headers['x-admin-pin'] || '').trim();
    if (pin !== config.adminPin) {
      return res.status(401).json({ error: 'অনুমোদিত নয় — সঠিক ADMIN_PIN দিন।' });
    }
    return next();
  }

  // ==================== FACEBOOK WEBHOOK ====================
  app.get('/webhook', (req, res) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && token === config.fbVerifyToken) {
      store.appendLog('webhook', 'Meta Webhook verified successfully');
      return res.status(200).send(String(challenge || ''));
    }
    return res.status(403).send('Forbidden');
  });

  app.post('/webhook', async (req, res) => {
    const sigHeader = req.headers['x-hub-signature-256'];
    const sigCheck = verifyMetaSignature(req.rawBody, sigHeader, config.fbAppSecret);
    if (!sigCheck.valid) {
      store.appendLog('webhook', `Rejected invalid X-Hub-Signature-256 (${sigCheck.mode})`);
      return res.status(403).json({ error: 'Invalid X-Hub-Signature-256' });
    }

    const body = req.body || {};
    if (body.object !== 'page') {
      return res.status(200).json({ ok: true, ignored: true });
    }

    const processed = [];

    for (const entry of body.entry || []) {
      for (const event of entry.messaging || []) {
        const senderId = event.sender?.id;
        const text = event.message?.text;
        if (senderId && text && !event.message?.is_echo) {
          const result = await handleMessengerMessage({
            config,
            store,
            senderId,
            text,
            source: 'messenger'
          });
          const delivery = await sendMessengerText({
            config,
            store,
            psid: senderId,
            text: result.reply
          });
          processed.push({ type: 'messaging', senderId, result, delivery });
        }
      }

      for (const change of entry.changes || []) {
        const value = change.value || {};
        if (
          change.field === 'feed' &&
          value.item === 'comment' &&
          value.verb === 'add' &&
          value.comment_id &&
          value.from?.id !== config.fbPageId
        ) {
          const commentResult = evaluateComment({
            store,
            commentId: value.comment_id,
            message: value.message || '',
            senderName: value.from?.name || 'শিক্ষার্থী'
          });

          if (commentResult.isSpam) {
            const hideRes = await hideComment({
              config,
              store,
              commentId: value.comment_id
            });
            processed.push({ type: 'comment_hide', commentResult, hideRes });
          } else {
            const pubRes = await replyToComment({
              config,
              store,
              commentId: value.comment_id,
              message: commentResult.publicReply
            });
            const privRes = await sendPrivateReply({
              config,
              store,
              commentId: value.comment_id,
              message: commentResult.privateReply
            });
            processed.push({ type: 'comment_reply', commentResult, pubRes, privRes });
          }
        }
      }
    }

    return res.status(200).json({ ok: true, processed });
  });

  // ==================== ADMIN API ====================
  app.use('/api/admin', requireAdminPin);

  app.get('/api/admin/bootstrap', (_req, res) => {
    res.json({
      settings: store.getSettings(),
      products: store.listProducts(),
      orders: store.listOrders(),
      logs: store.listLogs(),
      integrations: {
        gemini: Boolean(config.geminiApiKey),
        facebook: Boolean(config.fbPageAccessToken),
        metaSignature: Boolean(config.fbAppSecret),
        bulkSms: Boolean(config.bulkSmsApiKey && config.bulkSmsSenderId),
        telegram: Boolean(config.telegramBotToken && config.telegramChatId),
        verifyToken: config.fbVerifyToken
      }
    });
  });

  app.get('/api/admin/products', (_req, res) => {
    res.json({ products: store.listProducts() });
  });

  app.post('/api/admin/products', (req, res) => {
    const { name } = req.body || {};
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'সার্ভিস/পণ্যের নাম দেওয়া আবশ্যক।' });
    }
    const product = store.createProduct(req.body);
    return res.status(201).json({ product });
  });

  app.put('/api/admin/products/:id', (req, res) => {
    const updated = store.updateProduct(req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ error: 'আইটেম পাওয়া যায়নি।' });
    return res.json({ product: updated });
  });

  app.patch('/api/admin/products/:id/stock', (req, res) => {
    const updated = store.toggleProductStock(req.params.id, req.body?.inStock);
    if (!updated) return res.status(404).json({ error: 'আইটেম পাওয়া যায়নি।' });
    return res.json({ product: updated });
  });

  app.delete('/api/admin/products/:id', (req, res) => {
    const ok = store.deleteProduct(req.params.id);
    if (!ok) return res.status(404).json({ error: 'আইটেম পাওয়া যায়নি।' });
    return res.json({ ok: true });
  });

  app.get('/api/admin/orders', (_req, res) => {
    res.json({ orders: store.listOrders() });
  });

  app.patch('/api/admin/orders/:id/status', (req, res) => {
    const updated = store.updateOrderStatus(req.params.id, req.body?.status);
    if (!updated) return res.status(400).json({ error: 'অর্ডার বা স্ট্যাটাস সঠিক নয়।' });
    return res.json({ order: updated });
  });

  app.put('/api/admin/settings', (req, res) => {
    const settings = store.updateSettings(req.body || {});
    return res.json({ settings });
  });

  app.post('/api/admin/test/chat', async (req, res) => {
    const { senderId = 'dashboard-tester', text = '', reset = false } = req.body || {};
    if (reset) {
      store.resetSession(senderId);
      return res.json({ ok: true, reset: true });
    }
    const result = await handleMessengerMessage({
      config,
      store,
      senderId,
      text,
      source: 'live-tester'
    });
    return res.json(result);
  });

  app.post('/api/admin/test/comment', (req, res) => {
    const { message = '', senderName = 'রাফি (টেস্ট)' } = req.body || {};
    const result = evaluateComment({
      store,
      commentId: `test-comment-${Date.now()}`,
      message,
      senderName
    });
    store.appendLog(
      'comment_test',
      result.isSpam ? `[TEST] Spam hidden: ${message}` : `[TEST] Comment replied: ${message}`,
      result
    );
    return res.json(result);
  });

  return { app, config, store };
}

import { Router } from 'express';
import { getConfig, getIntegrationStatus } from '../config.js';
import { store } from '../store.js';
import { requireAdminPin } from '../middleware/adminAuth.js';
import { evaluatePostComment, handleMessengerMessage } from '../services/botEngine.js';

export const apiRouter = Router();

// Public auth status check (so UI knows whether to show PIN lock screen)
apiRouter.get('/auth/status', (req, res) => {
  const { adminPin } = getConfig();
  const provided = String(req.headers['x-admin-pin'] || '').trim();
  res.json({
    ok: true,
    pinRequired: Boolean(adminPin),
    authenticated: !adminPin || provided === adminPin
  });
});

// Protect all remaining admin APIs if ADMIN_PIN is configured
apiRouter.use(requireAdminPin);

apiRouter.get('/bootstrap', (req, res) => {
  res.json({
    ok: true,
    settings: store.getSettings(),
    services: store.listServices(),
    faqs: store.listFaqs(),
    orders: store.listOrders(),
    logs: store.listLogs().slice(0, 30),
    integrations: getIntegrationStatus(),
    webhookVerifyToken: getConfig().metaVerifyToken
  });
});

// Services / Courses CRUD + 1-click toggle
apiRouter.get('/services', (req, res) => {
  res.json({ ok: true, services: store.listServices() });
});

apiRouter.post('/services', (req, res) => {
  if (!req.body?.banglaName && !req.body?.name) {
    return res.status(400).json({ ok: false, error: 'সার্ভিস বা কোর্সের নাম আবশ্যক।' });
  }
  const created = store.addService(req.body);
  res.status(201).json({ ok: true, service: created });
});

apiRouter.patch('/services/:id', (req, res) => {
  const updated = store.updateService(req.params.id, req.body || {});
  if (!updated) {
    return res.status(404).json({ ok: false, error: 'সার্ভিস পাওয়া যায়নি।' });
  }
  res.json({ ok: true, service: updated });
});

apiRouter.post('/services/:id/toggle', (req, res) => {
  const current = store.getServiceById(req.params.id);
  if (!current) {
    return res.status(404).json({ ok: false, error: 'সার্ভিস পাওয়া যায়নি।' });
  }
  const updated = store.updateService(req.params.id, { inStock: !current.inStock });
  res.json({ ok: true, service: updated });
});

apiRouter.delete('/services/:id', (req, res) => {
  const deleted = store.deleteService(req.params.id);
  if (!deleted) {
    return res.status(404).json({ ok: false, error: 'সার্ভিস পাওয়া যায়নি।' });
  }
  res.json({ ok: true });
});

// FAQ CRUD
apiRouter.get('/faqs', (req, res) => {
  res.json({ ok: true, faqs: store.listFaqs() });
});

apiRouter.post('/faqs', (req, res) => {
  if (!req.body?.question || !req.body?.answer) {
    return res.status(400).json({ ok: false, error: 'প্রশ্ন এবং উত্তর দুটোই দিতে হবে।' });
  }
  const faq = store.addFaq(req.body);
  res.status(201).json({ ok: true, faq });
});

apiRouter.delete('/faqs/:id', (req, res) => {
  const deleted = store.deleteFaq(req.params.id);
  if (!deleted) {
    return res.status(404).json({ ok: false, error: 'FAQ পাওয়া যায়নি।' });
  }
  res.json({ ok: true });
});

// Orders / Bookings
apiRouter.get('/orders', (req, res) => {
  res.json({ ok: true, orders: store.listOrders() });
});

apiRouter.patch('/orders/:id/status', (req, res) => {
  const allowed = ['confirmed', 'contacted', 'in_progress', 'completed', 'cancelled'];
  const status = String(req.body?.status || '').trim();
  if (!allowed.includes(status)) {
    return res.status(400).json({ ok: false, error: 'সঠিক স্ট্যাটাস নির্বাচন করুন।' });
  }
  const updated = store.updateOrderStatus(req.params.id, status);
  if (!updated) {
    return res.status(404).json({ ok: false, error: 'অর্ডার/বুকিং পাওয়া যায়নি।' });
  }
  res.json({ ok: true, order: updated });
});

// Settings
apiRouter.get('/settings', (req, res) => {
  res.json({ ok: true, settings: store.getSettings() });
});

apiRouter.patch('/settings', (req, res) => {
  const updated = store.updateSettings(req.body || {});
  res.json({ ok: true, settings: updated });
});

// Live Bot Tester (Works without Meta or Gemini tokens!)
apiRouter.post('/test/chat', async (req, res) => {
  const senderId = String(req.body?.senderId || 'dashboard-tester').trim();
  const message = String(req.body?.message || '').trim();
  if (!message) {
    return res.status(400).json({ ok: false, error: 'মেসেজ লিখুন।' });
  }
  const result = await handleMessengerMessage(senderId, message);
  res.json({ ok: true, ...result });
});

apiRouter.post('/test/chat/reset', (req, res) => {
  const senderId = String(req.body?.senderId || 'dashboard-tester').trim();
  store.resetConversation(senderId);
  res.json({ ok: true });
});

apiRouter.post('/test/comment', (req, res) => {
  const comment = String(req.body?.comment || '').trim();
  if (!comment) {
    return res.status(400).json({ ok: false, error: 'কমেন্ট লিখুন।' });
  }
  const decision = evaluatePostComment(comment);
  store.addLog('comment_test', `[TEST] ${decision.action}: "${comment}"`);
  res.json({ ok: true, ...decision });
});

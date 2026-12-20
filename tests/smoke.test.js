import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmpDataFile = path.join(os.tmpdir(), `uniresearchbd-smoke-${Date.now()}.json`);
process.env.DATA_FILE = tmpDataFile;
process.env.META_VERIFY_TOKEN = 'test_verify_token_123';
process.env.META_APP_SECRET = 'test_app_secret_xyz';
process.env.ADMIN_PIN = '';
process.env.GEMINI_API_KEY = '';

const { createApp } = await import('../src/server.js');
const { store } = await import('../src/store.js');

const app = createApp();
const server = app.listen(0);
await new Promise((resolve) => server.once('listening', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

function signBody(bodyStr, secret = process.env.META_APP_SECRET) {
  return 'sha256=' + crypto.createHmac('sha256', secret).update(bodyStr).digest('hex');
}

test.after(() => {
  server.close();
  if (fs.existsSync(tmpDataFile)) {
    fs.unlinkSync(tmpDataFile);
  }
});

test('1. Health endpoint returns ok and safe-mode status', async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.equal(data.page, 'UniResearch BD');
  assert.equal(data.integrations.gemini, false);
});

test('2. Meta Webhook GET verification works and rejects wrong token', async () => {
  const okRes = await fetch(
    `${baseUrl}/webhook?hub.mode=subscribe&hub.verify_token=test_verify_token_123&hub.challenge=987654`
  );
  assert.equal(okRes.status, 200);
  assert.equal(await okRes.text(), '987654');

  const badRes = await fetch(
    `${baseUrl}/webhook?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=987654`
  );
  assert.equal(badRes.status, 403);
});

test('3. Meta Webhook POST enforces X-Hub-Signature-256 and handles feed comments (reply + spam hide)', async () => {
  const payload = {
    object: 'page',
    entry: [
      {
        id: 'uniresearchbd',
        changes: [
          {
            field: 'feed',
            value: {
              item: 'comment',
              verb: 'add',
              comment_id: 'cmt_good_1',
              message: 'Fee koto? SPSS course details please',
              from: { id: 'user_1', name: 'Student' }
            }
          },
          {
            field: 'feed',
            value: {
              item: 'comment',
              verb: 'add',
              comment_id: 'cmt_spam_2',
              message: 'Fake scam page বাটপার',
              from: { id: 'user_2', name: 'Spammer' }
            }
          }
        ]
      }
    ]
  };
  const bodyStr = JSON.stringify(payload);

  // Invalid signature must be rejected
  const badRes = await fetch(`${baseUrl}/webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-hub-signature-256': 'sha256=deadbeef' },
    body: bodyStr
  });
  assert.equal(badRes.status, 401);

  // Valid signature succeeds
  const okRes = await fetch(`${baseUrl}/webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-hub-signature-256': signBody(bodyStr) },
    body: bodyStr
  });
  assert.equal(okRes.status, 200);
  const data = await okRes.json();
  assert.equal(data.processed, 2);
  assert.equal(data.results[0].type, 'comment_reply');
  assert.equal(data.results[1].type, 'comment_hide');
});

test('4. Unavailable service suggests configured Smart Alternative and accepts it', async () => {
  const res1 = await fetch(`${baseUrl}/api/test/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ senderId: 'alt-user', message: 'Journal publication lagbe' })
  });
  const d1 = await res1.json();
  assert.equal(d1.mode, 'smart_alternative');
  assert.ok(d1.suggestedAlternative, 'Expected alternative service suggestion');

  const res2 = await fetch(`${baseUrl}/api/test/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ senderId: 'alt-user', message: 'হ্যাঁ' })
  });
  const d2 = await res2.json();
  assert.equal(d2.mode, 'alternative_accepted');
});

test('5. Full Bangla/Banglish Messenger booking flow confirms order and saves to JSON store', async () => {
  const senderId = 'booking-user';

  const r1 = await fetch(`${baseUrl}/api/test/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ senderId, message: 'SPSS ডেটা অ্যানালাইসিস নেব' })
  }).then((r) => r.json());
  assert.equal(r1.mode, 'collecting_details');

  const r2 = await fetch(`${baseUrl}/api/test/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      senderId,
      message: 'নাম: রাফি আহমেদ, ফোন: ০১৭১২৩৪৫৬৭৮, বিশ্ববিদ্যালয়: ঢাকা বিশ্ববিদ্যালয় (CSE), সময়: আগামীকাল সন্ধ্যা ৭টা'
    })
  }).then((r) => r.json());

  assert.equal(r2.mode, 'order_confirmed');
  assert.ok(r2.order);
  assert.equal(r2.order.phone, '01712345678');
  assert.equal(r2.order.total, 2500);
  assert.equal(r2.notifications.sms.mode, 'safe_log');
  assert.equal(r2.notifications.telegram.mode, 'safe_log');

  // Update order status
  const stRes = await fetch(`${baseUrl}/api/orders/${r2.order.id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'completed' })
  }).then((r) => r.json());
  assert.equal(stRes.order.status, 'completed');
});

test('6. FAQ, Human Handoff, 1-Click Service Toggle, and Optional ADMIN_PIN work properly', async () => {
  // FAQ
  const faqRes = await fetch(`${baseUrl}/api/test/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ senderId: 'faq-user', message: 'ক্লাস কি অনলাইনে হয়?' })
  }).then((r) => r.json());
  assert.equal(faqRes.mode, 'faq');

  // Handoff
  const hoRes = await fetch(`${baseUrl}/api/test/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ senderId: 'ho-user', message: 'অ্যাডমিনের সাথে সরাসরি কথা বলব' })
  }).then((r) => r.json());
  assert.equal(hoRes.mode, 'handoff');
  assert.equal(hoRes.handoff, true);

  // 1-click toggle
  const before = store.getServiceById('srv-spss-data').inStock;
  const tog = await fetch(`${baseUrl}/api/services/srv-spss-data/toggle`, { method: 'POST' }).then((r) => r.json());
  assert.equal(tog.service.inStock, !before);

  // Optional ADMIN_PIN check
  process.env.ADMIN_PIN = '4321';
  const unauth = await fetch(`${baseUrl}/api/services`);
  assert.equal(unauth.status, 401);
  const auth = await fetch(`${baseUrl}/api/services`, { headers: { 'x-admin-pin': '4321' } });
  assert.equal(auth.status, 200);
  process.env.ADMIN_PIN = '';
});

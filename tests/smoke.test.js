import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';

function signBody(bodyStr, secret) {
  return 'sha256=' + crypto.createHmac('sha256', secret).update(bodyStr).digest('hex');
}

async function startTestServer(overrides = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'uniresearch-bot-test-'));
  const dataFile = path.join(tmpDir, 'store.json');
  const { app } = createApp({
    dataFile,
    geminiApiKey: '',
    fbPageAccessToken: '',
    bulkSmsApiKey: '',
    telegramBotToken: '',
    fbVerifyToken: 'test_verify_123',
    fbAppSecret: 'test_app_secret_xyz',
    adminPin: '',
    ...overrides
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    baseUrl,
    close: async () => {
      await new Promise((resolve) => server.close(resolve));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  };
}

test('1. Health endpoint & UniResearch BD Admin Dashboard load', async () => {
  const srv = await startTestServer();
  try {
    const healthRes = await fetch(`${srv.baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.equal(health.pageName, 'UniResearch BD');

    const htmlRes = await fetch(`${srv.baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /UniResearch BD/);
    assert.match(html, /লাইভ বট টেস্টার/);
  } finally {
    await srv.close();
  }
});

test('2. Facebook GET /webhook verification & POST X-Hub-Signature-256 enforcement', async () => {
  const srv = await startTestServer();
  try {
    const okGet = await fetch(
      `${srv.baseUrl}/webhook?hub.mode=subscribe&hub.verify_token=test_verify_123&hub.challenge=CHALLENGE_99`
    );
    assert.equal(okGet.status, 200);
    assert.equal(await okGet.text(), 'CHALLENGE_99');

    const badGet = await fetch(
      `${srv.baseUrl}/webhook?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=CHALLENGE_99`
    );
    assert.equal(badGet.status, 403);

    const payloadStr = JSON.stringify({ object: 'page', entry: [] });
    const badPost = await fetch(`${srv.baseUrl}/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-hub-signature-256': 'sha256=deadbeef'
      },
      body: payloadStr
    });
    assert.equal(badPost.status, 403);

    const goodPost = await fetch(`${srv.baseUrl}/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-hub-signature-256': signBody(payloadStr, 'test_app_secret_xyz')
      },
      body: payloadStr
    });
    assert.equal(goodPost.status, 200);
  } finally {
    await srv.close();
  }
});

test('3. Webhook comment auto-reply + private reply & spam auto-hide', async () => {
  const srv = await startTestServer();
  try {
    const commentPayload = JSON.stringify({
      object: 'page',
      entry: [
        {
          id: '61598208176249',
          changes: [
            {
              field: 'feed',
              value: {
                item: 'comment',
                verb: 'add',
                comment_id: 'c_good_1',
                message: 'থিসিস আর্কাইভ কীভাবে পাব? দাম কত?',
                from: { id: 'u_1', name: 'রাফি' }
              }
            },
            {
              field: 'feed',
              value: {
                item: 'comment',
                verb: 'add',
                comment_id: 'c_spam_1',
                message: 'Fake scam page! ভুয়া সার্ভিস',
                from: { id: 'u_2', name: 'স্প্যামার' }
              }
            }
          ]
        }
      ]
    });

    const res = await fetch(`${srv.baseUrl}/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-hub-signature-256': signBody(commentPayload, 'test_app_secret_xyz')
      },
      body: commentPayload
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.processed.length, 2);

    const good = data.processed.find((p) => p.type === 'comment_reply');
    assert.ok(good);
    assert.match(good.commentResult.publicReply, /রাফি/);
    assert.match(good.commentResult.privateReply, /থিসিস ও প্রজেক্ট আর্কাইভ/);

    const spam = data.processed.find((p) => p.type === 'comment_hide');
    assert.ok(spam);
    assert.equal(spam.commentResult.isSpam, true);
    assert.equal(spam.hideRes.is_hidden, true);
  } finally {
    await srv.close();
  }
});

test('4. Smart Out-of-Stock alternative suggestion & full Bangla/Banglish order confirmation', async () => {
  const srv = await startTestServer();
  try {
    const altRes = await fetch(`${srv.baseUrl}/api/admin/test/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senderId: 'cust-1', text: 'সিমিলার রিসার্চ চেক লাগবে' })
    });
    assert.equal(altRes.status, 200);
    const altData = await altRes.json();
    assert.match(altData.reply, /অ্যাভেইলেবল নেই/);
    assert.match(altData.reply, /এক্সপ্রেস রিসার্চ রিভিউ/);

    const orderRes = await fetch(`${srv.baseUrl}/api/admin/test/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        senderId: 'cust-2',
        text: 'থিসিস আর্কাইভ ২ প্যাক লাগবে। নাম: সাকিব হাসান, ফোন: ০১৭১২৩৪৫৬৭৮, বিশ্ববিদ্যালয়: ঢাকা বিশ্ববিদ্যালয় সিএসই, সময়: আজ রাত ৮টা'
      })
    });
    assert.equal(orderRes.status, 200);
    const orderData = await orderRes.json();
    assert.ok(orderData.order);
    assert.equal(orderData.order.phone, '01712345678');
    assert.equal(orderData.order.subtotal, 400); // 2 * 200
    assert.equal(orderData.order.deliveryCharge, 0);
    assert.equal(orderData.order.total, 400);
    assert.equal(orderData.notifications.length, 2);
    assert.equal(orderData.notifications[0].mode, 'safe_log');
    assert.equal(orderData.notifications[1].mode, 'safe_log');

    const statusRes = await fetch(`${srv.baseUrl}/api/admin/orders/${orderData.order.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Confirmed' })
    });
    assert.equal(statusRes.status, 200);
    const statusData = await statusRes.json();
    assert.equal(statusData.order.status, 'Confirmed');
  } finally {
    await srv.close();
  }
});

test('5. Admin CRUD, 1-click stock toggle & optional ADMIN_PIN lock', async () => {
  const srv = await startTestServer({ adminPin: '4321' });
  try {
    const unauth = await fetch(`${srv.baseUrl}/api/admin/bootstrap`);
    assert.equal(unauth.status, 401);

    const headers = { 'Content-Type': 'application/json', 'x-admin-pin': '4321' };
    const createRes = await fetch(`${srv.baseUrl}/api/admin/products`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: 'জার্নাল সাবমিশন গাইড',
        category: 'রিসার্চ আইডিয়া ও গাইড',
        price: 220,
        unit: 'প্যাক',
        inStock: true
      })
    });
    assert.equal(createRes.status, 201);
    const { product } = await createRes.json();

    const toggleRes = await fetch(`${srv.baseUrl}/api/admin/products/${product.id}/stock`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ inStock: false })
    });
    assert.equal(toggleRes.status, 200);
    const toggled = await toggleRes.json();
    assert.equal(toggled.product.inStock, false);

    const delRes = await fetch(`${srv.baseUrl}/api/admin/products/${product.id}`, {
      method: 'DELETE',
      headers
    });
    assert.equal(delRes.status, 200);
  } finally {
    await srv.close();
  }
});

import { getConfig } from '../config.js';
import { store } from '../store.js';

export async function sendCustomerSms(phone, message) {
  const cfg = getConfig();
  if (!phone) {
    return { sent: false, mode: 'skipped', reason: 'missing_phone' };
  }

  if (!cfg.bulkSmsApiKey || !cfg.bulkSmsSenderId) {
    store.addLog('sms_safe_log', `[SAFE MODE SMS] To ${phone}: ${message}`, { phone });
    return { sent: false, mode: 'safe_log', phone, message };
  }

  try {
    const params = new URLSearchParams({
      api_key: cfg.bulkSmsApiKey,
      type: 'text',
      number: phone,
      senderid: cfg.bulkSmsSenderId,
      message
    });
    const url = `${cfg.bulkSmsEndpoint}?${params.toString()}`;
    const res = await fetch(url, { method: 'GET' });
    const text = await res.text();
    store.addLog('sms_sent', `SMS sent to ${phone}`, { status: res.status, response: text.slice(0, 200) });
    return { sent: res.ok, mode: 'live', status: res.status, response: text };
  } catch (err) {
    store.addLog('sms_error', `SMS failed for ${phone}: ${err.message}`, { phone });
    return { sent: false, mode: 'error', error: err.message };
  }
}

export async function sendTelegramAlert(text, meta = {}) {
  const cfg = getConfig();
  if (!cfg.telegramBotToken || !cfg.telegramChatId) {
    store.addLog('telegram_safe_log', `[SAFE MODE TELEGRAM] ${text}`, meta);
    return { sent: false, mode: 'safe_log', text };
  }

  try {
    const url = `https://api.telegram.org/bot${cfg.telegramBotToken}/sendMessage`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: cfg.telegramChatId,
        text
      })
    });
    const body = await res.json().catch(() => ({}));
    store.addLog('telegram_sent', 'Telegram alert sent', { ok: res.ok, meta });
    return { sent: res.ok, mode: 'live', response: body };
  } catch (err) {
    store.addLog('telegram_error', `Telegram failed: ${err.message}`, meta);
    return { sent: false, mode: 'error', error: err.message };
  }
}

export async function notifyOrderConfirmed(order, settings) {
  const itemSummary = order.items.map((i) => `${i.name} x${i.qty}`).join(', ');
  const smsText =
    `${settings.pageName}: আপনার অর্ডার/বুকিং (${order.orderNumber}) কনফার্ম হয়েছে! ` +
    `সার্ভিস: ${itemSummary}। মোট: ${order.total} টাকা। যোগাযোগ: ${settings.supportPhone}`;

  const tgText =
    `🎉 নতুন কনফার্মড বুকিং/অর্ডার (${order.orderNumber})\n` +
    `পেজ: ${settings.pageName}\n` +
    `নাম: ${order.customerName}\n` +
    `মোবাইল: ${order.phone}\n` +
    `বিশ্ববিদ্যালয়/ঠিকানা: ${order.address}\n` +
    `সময়/ডেডলাইন: ${order.deliveryTime}\n` +
    `সার্ভিস: ${itemSummary}\n` +
    `মোট বিল: ${order.total} টাকা`;

  const [sms, telegram] = await Promise.all([
    sendCustomerSms(order.phone, smsText),
    sendTelegramAlert(tgText, { orderNumber: order.orderNumber })
  ]);

  return { sms, telegram };
}

export async function notifyHumanHandoff({ senderId, userMessage, customerName, phone, reason }) {
  const settings = store.getSettings();
  const tgText =
    `🚨 হিউম্যান হ্যান্ডঅফ অ্যালার্ট (${settings.pageName})\n` +
    `Sender ID: ${senderId}\n` +
    (customerName ? `নাম: ${customerName}\n` : '') +
    (phone ? `মোবাইল: ${phone}\n` : '') +
    `কারণ: ${reason || 'কাস্টমার অ্যাডমিনের সাথে কথা বলতে চান'}\n` +
    `মেসেজ: "${userMessage}"`;

  return sendTelegramAlert(tgText, { type: 'handoff', senderId });
}

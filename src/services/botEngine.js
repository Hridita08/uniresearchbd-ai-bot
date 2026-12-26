import { GoogleGenAI } from '@google/genai';
import { sendCustomerSms, sendOwnerTelegramAlert } from './notifications.js';

const BANGLA_DIGITS = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9'
};

export function normalizeDigits(text = '') {
  return String(text).replace(/[০-৯]/g, (d) => BANGLA_DIGITS[d] || d);
}

const SPAM_PATTERNS = [
  /\b(scam|fraud|fake|cheat|spam|bot|trash|worst|useless|horrible)\b/i,
  /\b(baje|faltu|vuya|bhuya|batpar|chor|thok|dhoka|protharona)\b/i,
  /(ভুয়া|বাজে|ফালতু|প্রতারণা|ধোঁকা|বাটপার|চোর|স্ক্যাম|ফেক)/i,
  /(https?:\/\/|bit\.ly|tinyurl|earn\s+money|free\s+cash|loan\s+offer|whatsapp\s*\+?\d{8,})/i
];

export function isSpamOrNegativeComment(text = '') {
  const cleaned = String(text || '').trim();
  if (!cleaned) return false;
  return SPAM_PATTERNS.some((re) => re.test(cleaned));
}

export function formatMenuText(store) {
  const settings = store.getSettings();
  const products = store.listProducts().filter((p) => p.inStock);
  if (products.length === 0) {
    return `${settings.pageName}-এ এই মুহূর্তে সব সার্ভিস/প্যাক সাময়িকভাবে বন্ধ আছে। দ্রুত আপডেট করা হবে, অনুগ্রহ করে একটু পর চেষ্টা করুন।`;
  }

  const byCat = new Map();
  for (const p of products) {
    if (!byCat.has(p.category)) byCat.set(p.category, []);
    byCat.get(p.category).push(p);
  }

  const lines = [`🎓 ${settings.pageName} — অ্যাভেইলেবল রিসার্চ সার্ভিস ও প্যাক:`];
  for (const [cat, items] of byCat.entries()) {
    lines.push(`\n📌 ${cat}:`);
    for (const item of items) {
      lines.push(`• ${item.name} — ${item.price} টাকা / ${item.unit}`);
    }
  }
  lines.push(`\n🌐 ওয়েবসাইট: ${settings.website || 'https://www.uniresearchbd.com'}`);
  lines.push(`🚚 ডেলিভারি: ${settings.deliveryArea} (চার্জ: ${settings.deliveryCharge} টাকা)`);
  lines.push(
    `\nঅর্ডার বা রিকোয়েস্ট করতে সার্ভিসের নাম এবং আপনার নাম, ১১ ডিজিটের মোবাইল নম্বর, বিশ্ববিদ্যালয়/ঠিকানা ও ডেলিভারি সময় লিখে পাঠান।`
  );
  return lines.join('\n');
}

export function evaluateComment({ store, commentId, message, senderName = 'শিক্ষার্থী' }) {
  const settings = store.getSettings();
  if (isSpamOrNegativeComment(message)) {
    return {
      commentId,
      isSpam: true,
      action: 'hide',
      reason: 'নেগেটিভ বা স্প্যাম কমেন্ট শনাক্ত হয়েছে',
      publicReply: null,
      privateReply: null
    };
  }

  const publicReply = `ধন্যবাদ ${senderName}! 🎓 ${settings.pageName}-এ কমেন্ট করার জন্য কৃতজ্ঞতা। বিস্তারিত সার্ভিস তালিকা ও তথ্য আপনার ইনবক্সে (Messenger) পাঠিয়ে দেওয়া হয়েছে — অনুগ্রহ করে চেক করুন! 😊`;
  const privateReply = `আসসালামু আলাইকুম ${senderName}! 👋\nআপনার কমেন্টের জন্য ধন্যবাদ।\n\n${formatMenuText(store)}`;

  return {
    commentId,
    isSpam: false,
    action: 'reply_and_private_reply',
    reason: 'স্বাভাবিক কমেন্ট',
    publicReply,
    privateReply
  };
}

function findMatchingProducts(text, products) {
  const normalized = normalizeDigits(text).toLowerCase();
  const matched = [];

  for (const product of products) {
    const terms = [
      product.id.toLowerCase(),
      product.name.toLowerCase(),
      ...(product.aliases || []).map((a) => a.toLowerCase())
    ].filter((t) => t.length >= 2);

    const hit = terms.find((term) => normalized.includes(term));
    if (hit) {
      const escaped = hit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const afterRe = new RegExp(`${escaped}[^0-9\\n]{0,12}(\\d{1,2})`, 'i');
      const beforeRe = new RegExp(`(\\d{1,2})[^0-9\\n]{0,12}${escaped}`, 'i');
      const mAfter = normalized.match(afterRe);
      const mBefore = normalized.match(beforeRe);
      let qty = 1;
      if (mBefore && Number(mBefore[1]) >= 1 && Number(mBefore[1]) <= 20) {
        qty = Number(mBefore[1]);
      } else if (mAfter && Number(mAfter[1]) >= 1 && Number(mAfter[1]) <= 20) {
        qty = Number(mAfter[1]);
      }
      matched.push({ product, qty });
    }
  }
  return matched;
}

function extractCustomerDetails(text, existingDraft) {
  const normalized = normalizeDigits(text);
  const draft = { ...existingDraft };

  const phoneMatch = normalized.match(/(?:\+?88)?(01[3-9]\d{8})\b/);
  if (phoneMatch) {
    draft.phone = phoneMatch[1];
  }

  const nameMatch = text.match(/(?:নাম|name|amar nam|my name(?:\s+is)?)\s*[:=\-]?\s*([^\n,;।]+)/i);
  if (nameMatch) {
    draft.customerName = nameMatch[1].trim().slice(0, 60);
  }

  const addrMatch = text.match(
    /(?:ঠিকানা|address|thikan[ae]|university|বিশ্ববিদ্যালয়|ভার্সিটি|department|বিভাগ|campus|location)\s*[:=\-]?\s*([^\n;।]+)/i
  );
  if (addrMatch) {
    draft.address = addrMatch[1].trim().slice(0, 140);
  }

  const timeMatch = text.match(
    /(?:সময়|ডেলিভারি সময়|time|delivery time|somoy|shomoy)\s*[:=\-]?\s*([^\n,;।]+)/i
  );
  if (timeMatch) {
    draft.deliveryTime = timeMatch[1].trim().slice(0, 60);
  } else if (
    /(সকাল|দুপুর|বিকাল|সন্ধ্যা|রাত|আজ|আগামীকাল|এখন|asap|morning|afternoon|evening|night|today|tomorrow|\d{1,2}\s*(?:am|pm|টা))/i.test(
      normalized
    )
  ) {
    const inlineTime = normalized.match(
      /((?:আজ|আগামীকাল|today|tomorrow)?\s*(?:সকাল|দুপুর|বিকাল|সন্ধ্যা|রাত|morning|afternoon|evening|night)?\s*\d{1,2}(?::\d{2})?\s*(?:am|pm|টা)|এখনই|এখন|asap)/i
    );
    if (inlineTime && !draft.deliveryTime) {
      draft.deliveryTime = inlineTime[1].trim();
    }
  }

  return draft;
}

function needsHumanHandoff(text = '') {
  return /(human|agent|admin|owner|supervisor|call me|talk to|অ্যাডমিন|মালিক|মানুষ|কথা বলব|কল দিন|জরুরি|সুপারভাইজার)/i.test(
    text
  );
}

function isMenuIntent(text = '') {
  return /(menu|price|list|catalog|service|dam|ki ki|koto|মেনু|দাম|তালিকা|সার্ভিস|কি আছে|কত টাকা|হাই|হ্যালো|\bhi\b|\bhello\b|assalamu)/i.test(
    text
  );
}

function buildMissingFieldsPrompt(draft, settings) {
  const missing = [];
  if (!draft.items || draft.items.length === 0) missing.push('• কোন সার্ভিস/প্যাক ও কতটি লাগবে');
  if (!draft.customerName) missing.push('• আপনার নাম');
  if (!draft.phone) missing.push('• ১১ ডিজিটের মোবাইল নম্বর (যেমন: 017XXXXXXXX)');
  if (!draft.address) missing.push('• বিশ্ববিদ্যালয় / বিভাগ / ঠিকানা');
  if (!draft.deliveryTime) missing.push('• ডেলিভারি / কনট্যাক্ট সময় (যেমন: আজ রাত ৮টা)');

  if (missing.length === 0) return null;

  let summary = '';
  if (draft.items && draft.items.length > 0) {
    const subtotal = draft.items.reduce((acc, i) => acc + i.price * i.qty, 0);
    const total = subtotal + settings.deliveryCharge;
    const itemLines = draft.items
      .map((i) => `• ${i.name} × ${i.qty} = ${i.price * i.qty} টাকা`)
      .join('\n');
    summary = `📝 আপনার নির্বাচিত তালিকা:\n${itemLines}\nসাবটোটাল: ${subtotal} টাকা + ডেলিভারি/প্রসেসিং চার্জ: ${settings.deliveryCharge} টাকা = মোট ${total} টাকা\n\n`;
  }

  return `${summary}অর্ডার কনফার্ম করতে অনুগ্রহ করে নিচের তথ্যগুলো দিন:\n${missing.join('\n')}`;
}

async function tryGeminiReply({ config, store, session, text }) {
  if (!config.geminiApiKey) return null;

  try {
    const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });
    const settings = store.getSettings();
    const products = store.listProducts();

    const systemInstruction = `You are the friendly Bangla & Banglish AI academic research & order assistant for "${settings.pageName}" (${settings.businessCategory}).
Platform overview: UniResearch BD is Bangladesh's unified academic research & knowledge discovery platform for university students, researchers, and supervisors (Thesis & Project Archive, Research Idea Bank, Digital Book Library, Published Research Papers, Similar Research Detection, Student Contribution). Website: ${settings.website || 'https://www.uniresearchbd.com'}.
Delivery area: ${settings.deliveryArea}. Delivery/processing charge: ${settings.deliveryCharge} BDT.

Available services/packages catalog (JSON):
${JSON.stringify(
  products.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    price: p.price,
    unit: p.unit,
    inStock: p.inStock,
    alternativeId: p.alternativeId
  }))
)}

Current draft order:
${JSON.stringify(session.draft)}

Rules:
1. Reply naturally in Bangla (or Banglish if the student writes Banglish).
2. Answer general questions about UniResearch BD features accurately (Thesis Archive, Idea Bank, Digital Library, Similar Research Detection, Laravel backend).
3. If a requested service/item has inStock=false, politely inform the user and suggest its alternativeId item (if inStock=true) with price.
4. To confirm an order/request, collect: items (with productId & qty), customerName, 11-digit BD mobile phone (01XXXXXXXXX), address (university/department/address), and deliveryTime.
5. If the user asks for a human/admin/supervisor, set needsHumanHandoff=true.
6. Return ONLY valid JSON matching this schema:
{
  "reply": "string in Bangla/Banglish",
  "extracted": {
    "items": [{"productId": "string", "qty": 1}],
    "customerName": "string or empty",
    "phone": "11-digit string or empty",
    "address": "string or empty",
    "deliveryTime": "string or empty"
  },
  "confirmOrder": false,
  "needsHumanHandoff": false
}`;

    const historyText = (session.history || [])
      .slice(-8)
      .map((m) => `${m.role === 'user' ? 'Student' : 'Bot'}: ${m.text}`)
      .join('\n');

    const prompt = `${historyText ? `Recent conversation:\n${historyText}\n\n` : ''}Student: ${text}`;

    const response = await ai.models.generateContent({
      model: config.geminiModel,
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json'
      }
    });

    const raw = response.text?.trim();
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (error) {
    store.appendLog('gemini', `Gemini fallback triggered: ${error.message}`);
    return null;
  }
}

export async function handleMessengerMessage({
  config,
  store,
  senderId,
  text,
  source = 'messenger',
  useAi = true
}) {
  const settings = store.getSettings();
  const products = store.listProducts();
  const session = store.getSession(senderId);
  const cleanText = String(text || '').trim();

  if (!cleanText) {
    return {
      reply: 'অনুগ্রহ করে আপনার মেসেজটি লিখুন। সার্ভিস তালিকা দেখতে "মেনু" লিখুন।',
      mode: 'fallback',
      order: null,
      handoff: false,
      notifications: []
    };
  }

  session.history.push({ role: 'user', text: cleanText, at: new Date().toISOString() });

  let mode = 'fallback';
  let reply = '';
  let handoff = false;
  let createdOrder = null;
  const notifications = [];

  const aiResult = useAi ? await tryGeminiReply({ config, store, session, text: cleanText }) : null;

  if (aiResult && typeof aiResult.reply === 'string') {
    mode = 'gemini';
    reply = aiResult.reply;
    handoff = Boolean(aiResult.needsHumanHandoff);

    const ext = aiResult.extracted || {};
    if (Array.isArray(ext.items) && ext.items.length > 0) {
      const resolvedItems = [];
      for (const item of ext.items) {
        const prod = products.find((p) => p.id === item.productId && p.inStock);
        if (prod) {
          resolvedItems.push({
            productId: prod.id,
            name: prod.name,
            price: prod.price,
            qty: Math.max(1, Number(item.qty) || 1)
          });
        }
      }
      if (resolvedItems.length > 0) {
        session.draft.items = resolvedItems;
      }
    }
    if (ext.customerName) session.draft.customerName = ext.customerName;
    if (ext.phone && /^01[3-9]\d{8}$/.test(normalizeDigits(ext.phone))) {
      session.draft.phone = normalizeDigits(ext.phone);
    }
    if (ext.address) session.draft.address = ext.address;
    if (ext.deliveryTime) session.draft.deliveryTime = ext.deliveryTime;
  } else {
    mode = 'fallback';

    if (needsHumanHandoff(cleanText)) {
      handoff = true;
      reply = `অবশ্যই! আমি আমাদের ${settings.pageName} টিম/অ্যাডমিনকে এখনই নোটিফাই করে দিয়েছি। খুব দ্রুত একজন প্রতিনিধি আপনার সাথে যোগাযোগ করবেন।`;
    } else {
      session.draft = extractCustomerDetails(cleanText, session.draft);

      const matches = findMatchingProducts(cleanText, products);
      const outOfStockNotices = [];

      if (matches.length > 0) {
        const inStockFound = [];
        for (const { product, qty } of matches) {
          if (!product.inStock) {
            const alt =
              products.find((p) => p.id === product.alternativeId && p.inStock) ||
              products.find((p) => p.category === product.category && p.id !== product.id && p.inStock);

            if (alt) {
              outOfStockNotices.push(
                `⚠️ দুঃখিত, "${product.name}" এই মুহূর্তে অ্যাভেইলেবল নেই। এর বিকল্প হিসেবে "${alt.name}" (${alt.price} টাকা / ${alt.unit}) নিতে পারেন — এটি এখন চালু আছে! নিতে চাইলে "${alt.name}" লিখে পাঠান।`
              );
            } else {
              outOfStockNotices.push(
                `⚠️ দুঃখিত, "${product.name}" এই মুহূর্তে অ্যাভেইলেবল নেই। তালিকা দেখতে "মেনু" লিখুন।`
              );
            }
          } else {
            inStockFound.push({
              productId: product.id,
              name: product.name,
              price: product.price,
              qty
            });
          }
        }

        if (inStockFound.length > 0) {
          const map = new Map((session.draft.items || []).map((i) => [i.productId, { ...i }]));
          for (const item of inStockFound) {
            map.set(item.productId, item);
          }
          session.draft.items = Array.from(map.values());
        }
      }

      if (outOfStockNotices.length > 0 && session.draft.items.length === 0) {
        reply = outOfStockNotices.join('\n\n');
      } else if (
        session.draft.items.length === 0 &&
        !session.draft.phone &&
        isMenuIntent(cleanText)
      ) {
        reply = `${settings.welcomeNote}\n\n${formatMenuText(store)}`;
      } else {
        const missingPrompt = buildMissingFieldsPrompt(session.draft, settings);
        if (missingPrompt) {
          reply = outOfStockNotices.length
            ? `${outOfStockNotices.join('\n')}\n\n${missingPrompt}`
            : missingPrompt;
        }
      }
    }
  }

  const d = session.draft;
  const hasCompleteOrder =
    !handoff &&
    Array.isArray(d.items) &&
    d.items.length > 0 &&
    Boolean(d.customerName) &&
    /^01[3-9]\d{8}$/.test(d.phone || '') &&
    Boolean(d.address) &&
    Boolean(d.deliveryTime);

  if (hasCompleteOrder) {
    const subtotal = d.items.reduce((sum, i) => sum + i.price * i.qty, 0);
    const deliveryCharge = settings.deliveryCharge;
    const total = subtotal + deliveryCharge;

    createdOrder = store.createOrder({
      senderId,
      customerName: d.customerName,
      phone: d.phone,
      address: d.address,
      deliveryTime: d.deliveryTime,
      items: d.items,
      subtotal,
      deliveryCharge,
      total,
      source
    });

    const itemSummary = d.items
      .map((i) => `• ${i.name} × ${i.qty} = ${i.price * i.qty} টাকা`)
      .join('\n');

    reply =
      `✅ আলহামদুলিল্লাহ! আপনার রিকোয়েস্ট/অর্ডার কনফার্ম হয়েছে!\n\n` +
      `🆔 অর্ডার আইডি: ${createdOrder.id}\n` +
      `👤 নাম: ${createdOrder.customerName}\n` +
      `📞 মোবাইল: ${createdOrder.phone}\n` +
      `🎓 বিশ্ববিদ্যালয়/ঠিকানা: ${createdOrder.address}\n` +
      `⏰ সময়: ${createdOrder.deliveryTime}\n\n` +
      `📚 বিবরণ:\n${itemSummary}\n` +
      `সাবটোটাল: ${subtotal} টাকা\n` +
      `ডেলিভারি/প্রসেসিং চার্জ: ${deliveryCharge} টাকা\n` +
      `💰 মোট বিল: ${total} টাকা\n\n` +
      `${settings.pageName}-এর সাথে থাকার জন্য ধন্যবাদ!`;

    const smsRes = await sendCustomerSms({
      config,
      store,
      phone: createdOrder.phone,
      message: `${settings.pageName}: Apnar order ${createdOrder.id} confirm hoyeche. Total: ${total} Tk. Time: ${createdOrder.deliveryTime}. Dhonnobad!`
    });
    const tgRes = await sendOwnerTelegramAlert({
      config,
      store,
      title: `নতুন অর্ডার (${createdOrder.id}) — ${settings.pageName}`,
      details: `নাম: ${createdOrder.customerName}\nফোন: ${createdOrder.phone}\nঠিকানা: ${createdOrder.address}\nসময়: ${createdOrder.deliveryTime}\nমোট বিল: ${total} টাকা\nআইটেম:\n${itemSummary}`
    });
    notifications.push(smsRes, tgRes);

    session.draft = {
      items: [],
      customerName: '',
      phone: '',
      address: '',
      deliveryTime: ''
    };
  }

  if (handoff) {
    session.handoffRequested = true;
    const tgRes = await sendOwnerTelegramAlert({
      config,
      store,
      title: `হিউম্যান হ্যান্ডঅফ রিকোয়েস্ট — ${settings.pageName}`,
      details: `Sender ID: ${senderId}\nমেসেজ: ${cleanText}`
    });
    notifications.push(tgRes);
  }

  if (!reply) {
    reply = `${settings.welcomeNote}\n\n${formatMenuText(store)}`;
  }

  session.history.push({ role: 'bot', text: reply, at: new Date().toISOString() });
  store.saveSession(senderId, session);

  return {
    reply,
    mode,
    order: createdOrder,
    handoff,
    draft: session.draft,
    notifications
  };
}

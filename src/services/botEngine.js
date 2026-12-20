import { store } from '../store.js';
import { generateGeminiReply } from './gemini.js';
import { notifyHumanHandoff, notifyOrderConfirmed } from './notifications.js';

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

const SPAM_OR_NEGATIVE_PATTERNS = [
  /\bscam\b/i,
  /\bfraud\b/i,
  /\bfake\b/i,
  /\bcheat\b/i,
  /\bworst\b/i,
  /\bbetting\b/i,
  /\bcasino\b/i,
  /\bspam\b/i,
  /বাটপার/,
  /প্রতারক/,
  /ফালতু/,
  /বাজে সার্ভিস/,
  /ধোঁকা/,
  /ভুয়া/,
  /https?:\/\/\S+/i
];

const HANDOFF_PATTERNS = [
  /অ্যাডমিন/,
  /এডমিন/,
  /মেন্টর/,
  /\badmin\b/i,
  /\bhuman\b/i,
  /\bagent\b/i,
  /\bmentor\b/i,
  /সরাসরি কথা/,
  /ফোন দিন/,
  /call me/i,
  /custom project/i,
  /কাস্টম প্রজেক্ট/,
  /ডিসকাউন্ট/,
  /discount/i
];

export function normalizeDigits(text = '') {
  return String(text).replace(/[০-৯]/g, (d) => BANGLA_DIGITS[d] || d);
}

export function extractBangladeshPhone(text = '') {
  const normalized = normalizeDigits(text).replace(/[\s-]/g, '');
  const match = normalized.match(/(?:\+?88)?(01[3-9]\d{8})/);
  return match ? match[1] : '';
}

export function isSpamOrNegativeComment(text = '') {
  return SPAM_OR_NEGATIVE_PATTERNS.some((re) => re.test(String(text || '')));
}

export function isHandoffIntent(text = '') {
  return HANDOFF_PATTERNS.some((re) => re.test(String(text || '')));
}

export function buildServiceMenuText(services, settings) {
  const available = services.filter((s) => s.inStock);
  const lines = available.map(
    (s, i) => `${i + 1}. ${s.banglaName} (${s.name}) — ${s.price} টাকা [${s.duration}]`
  );
  const chargeNote =
    settings.serviceCharge > 0
      ? `\n• ${settings.serviceChargeLabel}: ${settings.serviceCharge} টাকা`
      : '';

  return (
    `আসসালামু আলাইকুম! ${settings.pageName}-এর চালু সার্ভিস ও কোর্সসমূহ:\n\n` +
    (lines.length ? lines.join('\n') : 'বর্তমানে কোনো সার্ভিস চালু নেই।') +
    `${chargeNote}\n\n` +
    `যেকোনো সার্ভিস/কোর্স নিতে চাইলে তার নাম লিখুন, অথবা বিস্তারিত জানতে প্রশ্ন করুন!`
  );
}

function findMatchingServices(text, services) {
  const lower = normalizeDigits(text).toLowerCase();
  const matched = [];
  for (const srv of services) {
    const tokens = [srv.name, srv.banglaName, ...(srv.keywords || [])]
      .filter(Boolean)
      .map((t) => t.toLowerCase());
    if (tokens.some((tok) => tok.length >= 2 && lower.includes(tok))) {
      matched.push(srv);
    }
  }
  return matched;
}

function findMatchingFaq(text, faqs) {
  const lower = normalizeDigits(text).toLowerCase();
  let best = null;
  let bestScore = 0;

  for (const faq of faqs) {
    let score = 0;
    for (const kw of faq.keywords || []) {
      const k = kw.toLowerCase().trim();
      if (k && lower.includes(k)) score += 2;
    }
    const qWords = faq.question
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 4);
    for (const w of qWords) {
      if (lower.includes(w)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = faq;
    }
  }

  return bestScore >= 2 ? best : null;
}

function extractLabeledFields(text, draft) {
  const updated = { ...draft };
  const clean = String(text || '').trim();

  const phone = extractBangladeshPhone(clean);
  if (phone) {
    updated.phone = phone;
  }

  const nameMatch = clean.match(/(?:নাম|name)\s*[:ঃ-]\s*([^\n,।]+)/i);
  if (nameMatch) {
    updated.customerName = nameMatch[1].trim();
  }

  const addrMatch = clean.match(
    /(?:ঠিকানা|address|বিশ্ববিদ্যালয়|বিশ্ববিদ্যালয়|university|dept|department|ডিপার্টমেন্ট)\s*[:ঃ-]\s*([^\n,।]+)/i
  );
  if (addrMatch) {
    updated.address = addrMatch[1].trim();
  }

  const timeMatch = clean.match(
    /(?:সময়|সময়|time|deadline|ডেডলাইন|কখন|ডেলিভারি সময়|সেশন সময়)\s*[:ঃ-]\s*([^\n,।]+)/i
  );
  if (timeMatch) {
    updated.deliveryTime = timeMatch[1].trim();
  }

  return updated;
}

function extractContextualField(text, draft, lastAssistantMessage = '') {
  const updated = { ...draft };
  const clean = String(text || '').trim();
  if (!clean || clean.length > 160) return updated;

  // If the user sent comma-separated details without labels (e.g. "রাফি আহমেদ, 01712345678, ঢাকা বিশ্ববিদ্যালয়, বিকাল ৫টা")
  const parts = clean
    .split(/[,|\n]/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length >= 3 && updated.phone) {
    const remaining = parts.filter((p) => !extractBangladeshPhone(p));
    if (!updated.customerName && remaining[0]) updated.customerName = remaining[0];
    if (!updated.address && remaining[1]) updated.address = remaining[1];
    if (!updated.deliveryTime && remaining[2]) updated.deliveryTime = remaining[2];
    return updated;
  }

  // Single-step guided answer based on what the bot asked last
  const asked = lastAssistantMessage.toLowerCase();
  if (!updated.customerName && (asked.includes('আপনার নাম') || asked.includes('নাম লিখুন'))) {
    if (!extractBangladeshPhone(clean)) {
      updated.customerName = clean;
      return updated;
    }
  }
  if (!updated.address && (asked.includes('বিশ্ববিদ্যালয়') || asked.includes('ঠিকানা'))) {
    if (!extractBangladeshPhone(clean)) {
      updated.address = clean;
      return updated;
    }
  }
  if (!updated.deliveryTime && (asked.includes('সময়') || asked.includes('ডেডলাইন'))) {
    updated.deliveryTime = clean;
    return updated;
  }

  return updated;
}

function getNextMissingPrompt(draft) {
  if (!draft.customerName) {
    return 'বুকিং কনফার্ম করতে অনুগ্রহ করে আপনার **পূর্ণ নাম** লিখুন (অথবা নাম, ১১ ডিজিটের মোবাইল নম্বর, বিশ্ববিদ্যালয়/ঠিকানা ও পছন্দের সময় একসাথে লিখতে পারেন)।';
  }
  if (!draft.phone) {
    return `ধন্যবাদ ${draft.customerName}! এখন আপনার **১১ ডিজিটের মোবাইল নম্বর** (যেমন: 017XXXXXXXX) দিন।`;
  }
  if (!draft.address) {
    return 'এখন আপনার **বিশ্ববিদ্যালয় / ডিপার্টমেন্ট (বা ঠিকানা)** লিখুন।';
  }
  if (!draft.deliveryTime) {
    return 'সর্বশেষ, আপনার **পছন্দের সেশন সময় বা ডেডলাইন** লিখুন (যেমন: আগামীকাল সন্ধ্যা ৭টা / এই সপ্তাহে)।';
  }
  return '';
}

export async function handleMessengerMessage(senderId, rawText, options = {}) {
  const userMessage = String(rawText || '').trim();
  const settings = store.getSettings();
  const services = store.listServices();
  const faqs = store.listFaqs();
  const conv = store.getConversation(senderId);

  const lastAssistant = [...conv.history].reverse().find((m) => m.role === 'assistant')?.text || '';

  if (!userMessage) {
    return {
      reply: settings.welcomeGreeting,
      mode: 'empty',
      order: null,
      handoff: false,
      draft: conv.draft
    };
  }

  // Reset intent
  if (/^(reset|cancel|বাতিল|নতুন করে শুরু)/i.test(userMessage)) {
    conv.draft = { items: [], customerName: '', phone: '', address: '', deliveryTime: '', pendingAlternativeId: '' };
    conv.handoffRequested = false;
    const reply = 'ঠিক আছে, আগের খসড়া বাতিল করা হয়েছে। নতুন করে কোন সার্ভিস বা কোর্স নিয়ে জানতে চান বলুন?';
    conv.history.push({ role: 'user', text: userMessage }, { role: 'assistant', text: reply });
    store.saveConversation(senderId, conv);
    return { reply, mode: 'reset', order: null, handoff: false, draft: conv.draft };
  }

  // Human handoff intent
  if (isHandoffIntent(userMessage)) {
    conv.handoffRequested = true;
    conv.draft = extractLabeledFields(userMessage, conv.draft);
    const alert = await notifyHumanHandoff({
      senderId,
      userMessage,
      customerName: conv.draft.customerName,
      phone: conv.draft.phone,
      reason: 'কাস্টমার অ্যাডমিন/মেন্টর বা কাস্টম সহায়তা চেয়েছেন'
    });
    const reply =
      'অবশ্যই! আমি আপনার মেসেজটি আমাদের অ্যাডমিন/মেন্টর টিমের কাছে পাঠিয়ে দিয়েছি। ' +
      `খুব শীঘ্রই একজন প্রতিনিধি আপনার সাথে যোগাযোগ করবেন। জরুরি প্রয়োজনে কল করতে পারেন: ${settings.supportPhone}`;
    conv.history.push({ role: 'user', text: userMessage }, { role: 'assistant', text: reply });
    store.saveConversation(senderId, conv);
    return { reply, mode: 'handoff', order: null, handoff: true, alert, draft: conv.draft };
  }

  // Accept previously suggested alternative
  if (
    conv.draft.pendingAlternativeId &&
    /^(হ্যাঁ|হাঁ|ha|haa|yes|ok|okay|ওটাই|নেব|নিব|বিকল্প|alternative)/i.test(userMessage)
  ) {
    const alt = services.find((s) => s.id === conv.draft.pendingAlternativeId && s.inStock);
    if (alt) {
      conv.draft.items = [{ id: alt.id, name: alt.banglaName, price: alt.price, qty: 1 }];
      conv.draft.pendingAlternativeId = '';
      const nextQ = getNextMissingPrompt(conv.draft);
      const reply = `দারুণ! **${alt.banglaName}** (${alt.price} টাকা) সিলেক্ট করা হয়েছে।\n${nextQ}`;
      conv.history.push({ role: 'user', text: userMessage }, { role: 'assistant', text: reply });
      store.saveConversation(senderId, conv);
      return { reply, mode: 'alternative_accepted', order: null, handoff: false, draft: conv.draft };
    }
  }

  // Extract customer fields from message
  conv.draft = extractLabeledFields(userMessage, conv.draft);
  if (conv.draft.items.length > 0) {
    conv.draft = extractContextualField(userMessage, conv.draft, lastAssistant);
  }

  // Check if user mentioned specific services
  const matchedServices = findMatchingServices(userMessage, services);
  if (matchedServices.length > 0) {
    const unavailable = matchedServices.filter((s) => !s.inStock);
    const available = matchedServices.filter((s) => s.inStock);

    // Smart Alternative suggestion when an item is Out of Stock / Closed
    if (unavailable.length > 0 && available.length === 0) {
      const target = unavailable[0];
      const alt = target.alternativeId
        ? services.find((s) => s.id === target.alternativeId && s.inStock)
        : services.find((s) => s.category === target.category && s.inStock);

      let reply = `দুঃখিত! **${target.banglaName}**-এর বর্তমান স্লট/ব্যাচ এখন বন্ধ (Unavailable) আছে।`;
      if (alt) {
        conv.draft.pendingAlternativeId = alt.id;
        reply +=
          `\n\nতবে এর বিকল্প হিসেবে আপনি **${alt.banglaName}** (${alt.price} টাকা, ${alt.duration}) নিতে পারেন — ${alt.description}` +
          `\nআপনি কি এই বিকল্প সার্ভিসটি বুক করতে চান? ("হ্যাঁ" লিখলেই শুরু করব)`;
      } else {
        reply += '\nআমাদের অন্যান্য চালু সার্ভিস দেখতে "মেনু" লিখুন।';
      }
      conv.history.push({ role: 'user', text: userMessage }, { role: 'assistant', text: reply });
      store.saveConversation(senderId, conv);
      return {
        reply,
        mode: 'smart_alternative',
        suggestedAlternative: alt || null,
        order: null,
        handoff: false,
        draft: conv.draft
      };
    }

    if (available.length > 0) {
      for (const srv of available) {
        if (!conv.draft.items.some((i) => i.id === srv.id)) {
          conv.draft.items.push({ id: srv.id, name: srv.banglaName, price: srv.price, qty: 1 });
        }
      }
      conv.draft.pendingAlternativeId = '';
    }
  }

  // Check if booking has all required details -> Confirm & Save Order!
  if (
    conv.draft.items.length > 0 &&
    conv.draft.customerName &&
    conv.draft.phone &&
    conv.draft.address &&
    conv.draft.deliveryTime
  ) {
    const subtotal = conv.draft.items.reduce((sum, i) => sum + i.price * i.qty, 0);
    const serviceCharge = Number(settings.serviceCharge) || 0;
    const total = subtotal + serviceCharge;

    const order = store.addOrder({
      senderId,
      customerName: conv.draft.customerName,
      phone: conv.draft.phone,
      address: conv.draft.address,
      deliveryTime: conv.draft.deliveryTime,
      items: conv.draft.items,
      subtotal,
      serviceCharge,
      total
    });

    const notifications = await notifyOrderConfirmed(order, settings);

    const itemLines = order.items.map((i) => `• ${i.name} — ${i.price} টাকা`).join('\n');
    const chargeLine =
      serviceCharge > 0 ? `\n${settings.serviceChargeLabel}: ${serviceCharge} টাকা` : '';

    const reply =
      `অভিনন্দন ${order.customerName}! আপনার বুকিং/অর্ডার কনফার্ম হয়েছে ✅\n\n` +
      `বুকিং নম্বর: **${order.orderNumber}**\n` +
      `${itemLines}${chargeLine}\n` +
      `মোট বিল: **${order.total} টাকা**\n` +
      `মোবাইল: ${order.phone}\n` +
      `বিশ্ববিদ্যালয়/ঠিকানা: ${order.address}\n` +
      `সময়/ডেডলাইন: ${order.deliveryTime}\n\n` +
      `পেমেন্ট তথ্য: ${settings.paymentInfo}\n` +
      `আমাদের টিম শীঘ্রই আপনার সাথে যোগাযোগ করবে। ধন্যবাদ!`;

    conv.draft = { items: [], customerName: '', phone: '', address: '', deliveryTime: '', pendingAlternativeId: '' };
    conv.history.push({ role: 'user', text: userMessage }, { role: 'assistant', text: reply });
    store.saveConversation(senderId, conv);

    return {
      reply,
      mode: 'order_confirmed',
      order,
      notifications,
      handoff: false,
      draft: conv.draft
    };
  }

  // If user selected service(s) and is in booking flow, prompt for next missing detail
  if (conv.draft.items.length > 0) {
    // Unless they specifically asked an FAQ mid-flow
    const faq = findMatchingFaq(userMessage, faqs);
    if (faq && !extractBangladeshPhone(userMessage) && matchedServices.length === 0) {
      const nextQ = getNextMissingPrompt(conv.draft);
      const reply = `${faq.answer}\n\n(বুকিং চালিয়ে যেতে: ${nextQ})`;
      conv.history.push({ role: 'user', text: userMessage }, { role: 'assistant', text: reply });
      store.saveConversation(senderId, conv);
      return { reply, mode: 'faq_in_flow', order: null, handoff: false, draft: conv.draft };
    }

    const selectedNames = conv.draft.items.map((i) => `${i.name} (${i.price} টাকা)`).join(', ');
    const nextQ = getNextMissingPrompt(conv.draft);
    const intro = matchedServices.length > 0 ? `জি, **${selectedNames}** চালু আছে! ` : '';
    const reply = `${intro}${nextQ}`;
    conv.history.push({ role: 'user', text: userMessage }, { role: 'assistant', text: reply });
    store.saveConversation(senderId, conv);
    return { reply, mode: 'collecting_details', order: null, handoff: false, draft: conv.draft };
  }

  // Menu / Price list intent
  if (/(menu|মেনু|list|লিস্ট|service|সার্ভিস|price|দাম|ফি|fee|details|বিস্তারিত|কী কী)/i.test(userMessage)) {
    const reply = buildServiceMenuText(services, settings);
    conv.history.push({ role: 'user', text: userMessage }, { role: 'assistant', text: reply });
    store.saveConversation(senderId, conv);
    return { reply, mode: 'menu', order: null, handoff: false, draft: conv.draft };
  }

  // FAQ match
  const faq = findMatchingFaq(userMessage, faqs);
  if (faq) {
    const reply = `${faq.answer}\n\nআমাদের সার্ভিস ও কোর্স তালিকা দেখতে "মেনু" লিখুন।`;
    conv.history.push({ role: 'user', text: userMessage }, { role: 'assistant', text: reply });
    store.saveConversation(senderId, conv);
    return { reply, mode: 'faq', order: null, handoff: false, draft: conv.draft };
  }

  // Try Google Gemini AI if configured (and not disabled in options)
  if (!options.forceOffline) {
    const aiReply = await generateGeminiReply({
      settings,
      services,
      faqs,
      history: conv.history,
      draft: conv.draft,
      userMessage
    });
    if (aiReply) {
      conv.history.push({ role: 'user', text: userMessage }, { role: 'assistant', text: aiReply });
      store.saveConversation(senderId, conv);
      return { reply: aiReply, mode: 'gemini_ai', order: null, handoff: false, draft: conv.draft };
    }
  }

  // Greeting or general offline fallback
  let reply;
  if (/^(hi|hello|assalam|সালাম|হ্যালো|হাই|কেমন আছেন)/i.test(userMessage)) {
    reply = `${settings.welcomeGreeting}\n\nআমাদের সব সার্ভিস ও ফি দেখতে "মেনু" লিখুন।`;
  } else {
    reply =
      `ধন্যবাদ আপনার প্রশ্নের জন্য! ${settings.pageName}-এ আমরা রিসার্চ/থিসিস মেন্টরশিপ, SPSS/R/Python ডেটা অ্যানালাইসিস, প্লেজারিজম চেক ও রিসার্চ কোর্স দিয়ে থাকি।\n` +
      `• সব সার্ভিস ও ফি দেখতে **"মেনু"** লিখুন\n` +
      `• সরাসরি মেন্টর/অ্যাডমিনের সাথে কথা বলতে **"অ্যাডমিন"** লিখুন।`;
  }

  conv.history.push({ role: 'user', text: userMessage }, { role: 'assistant', text: reply });
  store.saveConversation(senderId, conv);
  return { reply, mode: 'offline_fallback', order: null, handoff: false, draft: conv.draft };
}

export function evaluatePostComment(commentText) {
  const settings = store.getSettings();
  const services = store.listServices();
  const clean = String(commentText || '').trim();

  if (isSpamOrNegativeComment(clean)) {
    return {
      action: 'hide',
      isNegativeOrSpam: true,
      publicReply: null,
      privateReply: null,
      reason: 'স্প্যাম বা নেগেটিভ কমেন্ট শনাক্ত হওয়ায় অটো হাইড করা হয়েছে।'
    };
  }

  const matched = findMatchingServices(clean, services);
  let privateReply = buildServiceMenuText(services, settings);

  if (matched.length > 0) {
    const target = matched[0];
    if (!target.inStock) {
      const alt = target.alternativeId
        ? services.find((s) => s.id === target.alternativeId && s.inStock)
        : null;
      privateReply =
        `আসসালামু আলাইকুম! "${target.banglaName}"-এর স্লট বর্তমানে বন্ধ আছে। ` +
        (alt
          ? `তবে এর বিকল্প হিসেবে "${alt.banglaName}" (${alt.price} টাকা) চালু আছে!\n\n`
          : '\n\n') +
        privateReply;
    } else {
      privateReply =
        `আসসালামু আলাইকুম! আপনি "${target.banglaName}" (${target.price} টাকা, ${target.duration}) সম্পর্কে জানতে চেয়েছেন।\n` +
        `${target.description}\n\nবুক করতে চাইলে এখানেই আপনার নাম ও মোবাইল নম্বর লিখুন!\n\n` +
        `--- অন্যান্য সার্ভিস ---\n` +
        privateReply;
    }
  }

  return {
    action: 'reply_and_dm',
    isNegativeOrSpam: false,
    publicReply: settings.commentReplyTemplate,
    privateReply,
    reason: 'পাবলিক রিপ্লাই ও ইনবক্সে Private Reply (মেনু) পাঠানো হয়েছে।'
  };
}

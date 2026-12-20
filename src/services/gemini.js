import { GoogleGenAI } from '@google/genai';
import { getConfig } from '../config.js';

let cachedClient = null;
let cachedKey = '';

function getGeminiClient() {
  const cfg = getConfig();
  if (!cfg.geminiApiKey) return null;
  if (!cachedClient || cachedKey !== cfg.geminiApiKey) {
    cachedClient = new GoogleGenAI({ apiKey: cfg.geminiApiKey });
    cachedKey = cfg.geminiApiKey;
  }
  return cachedClient;
}

export function buildSystemPrompt({ settings, services, faqs, draft }) {
  const serviceLines = services
    .map((s) => {
      const alt = s.alternativeId ? services.find((a) => a.id === s.alternativeId) : null;
      const status = s.inStock ? 'চালু (Available)' : 'বন্ধ/স্লট ফুল (Unavailable)';
      const altText = !s.inStock && alt ? ` | বিকল্প: ${alt.banglaName} (${alt.price} টাকা)` : '';
      return `- [${s.id}] ${s.banglaName} (${s.name}) | ক্যাটাগরি: ${s.category} | ফি: ${s.price} টাকা | সময়কাল: ${s.duration} | স্ট্যাটাস: ${status}${altText} | বিবরণ: ${s.description}`;
    })
    .join('\n');

  const faqLines = faqs.map((f) => `- প্রশ্ন: ${f.question}\n  উত্তর: ${f.answer}`).join('\n');

  return `তুমি "${settings.pageName}" (${settings.pageUrl}) ফেসবুক পেজের অফিসিয়াল বাংলা ও Banglish AI অ্যাসিস্ট্যান্ট।
ব্যবসার ধরন: ${settings.businessCategory}
সার্ভিস এলাকা: ${settings.serviceArea}
অতিরিক্ত ${settings.serviceChargeLabel}: ${settings.serviceCharge} টাকা
অফিস সময়: ${settings.officeHours}
পেমেন্ট তথ্য: ${settings.paymentInfo}
সাপোর্ট নম্বর: ${settings.supportPhone}

বর্তমান সার্ভিস ও কোর্স তালিকা:
${serviceLines}

সাধারণ প্রশ্নোত্তর (FAQ):
${faqLines}

বর্তমান কাস্টমারের খসড়া তথ্য (Draft):
${JSON.stringify(draft)}

নির্দেশনা:
1. কাস্টমার যেভাবে কথা বলবে (বাংলা বা Banglish), তুমি সহজ, ভদ্র ও প্রফেশনাল বাংলায় উত্তর দাও।
2. কোনো সার্ভিস বা কোর্স "বন্ধ/স্লট ফুল (Unavailable)" থাকলে কখনো সেটা বুক করবে না; বরং তার নির্ধারিত "বিকল্প (Alternative)" সার্ভিস সাজেস্ট করবে।
3. কেউ কোনো সার্ভিস বা কোর্স বুক/অর্ডার করতে চাইলে ধাপে ধাপে তার: (ক) নাম, (খ) ১১ ডিজিটের মোবাইল নম্বর (01XXXXXXXXX), (গ) বিশ্ববিদ্যালয়/ডিপার্টমেন্ট বা ঠিকানা, এবং (ঘ) পছন্দের সময়/ডেডলাইন সংগ্রহ করো।
4. অজানা তথ্য বা কাস্টম ডিসকাউন্ট বানিয়ে বলবে না। প্রয়োজনে ভদ্রভাবে বলো যে অ্যাডমিন/মেন্টর সরাসরি যোগাযোগ করবেন।
5. উত্তর সংক্ষিপ্ত (৩-৬ লাইনের মধ্যে) ও স্পষ্ট রাখো।`;
}

export async function generateGeminiReply({ settings, services, faqs, history, draft, userMessage }) {
  const client = getGeminiClient();
  if (!client) return null;

  const cfg = getConfig();
  const systemInstruction = buildSystemPrompt({ settings, services, faqs, draft });

  const contents = [
    ...history.slice(-10).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.text }]
    })),
    {
      role: 'user',
      parts: [{ text: userMessage }]
    }
  ];

  try {
    const response = await client.models.generateContent({
      model: cfg.geminiModel,
      contents,
      config: {
        systemInstruction,
        temperature: 0.4,
        maxOutputTokens: 350
      }
    });
    const text = response?.text?.trim();
    return text || null;
  } catch (err) {
    console.error('[Gemini Fallback]', err.message);
    return null;
  }
}

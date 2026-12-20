# UniResearch BD — বাংলা/Banglish AI চ্যাটবট ও অ্যাডমিন ড্যাশবোর্ড

**UniResearch BD** (`https://www.facebook.com/uniresearchbd`) ফেসবুক পেজের জন্য তৈরি সম্পূর্ণ বাংলা ও Banglish AI অর্ডার/বুকিং অটোমেশন বট এবং মোবাইল-ফ্রেন্ডলি ওয়েব অ্যাডমিন ড্যাশবোর্ড।

---

## মূল ফিচারসমূহ

1. **টেক স্ট্যাক:** Node.js (ESM), Express.js, Google Gemini AI (`@google/genai`), এবং আলাদা ডাটাবেস ছাড়াই লোকাল JSON স্টোরেজ (`data/store.json`)।
2. **Facebook Webhook (`GET` ও `POST /webhook` + `X-Hub-Signature-256`):**
   - পোস্টের কমেন্টে অটো পাবলিক রিপ্লাই + কাস্টমারের ইনবক্সে **Private Reply** দিয়ে সার্ভিস/কোর্স মেনু পাঠানো।
   - স্প্যাম বা নেগেটিভ কমেন্ট শনাক্ত হলে অটো হাইড।
   - Messenger ইনবক্সে বাংলা ও Banglish-এ কথা বলে নাম, ১১ ডিজিটের মোবাইল নম্বর, বিশ্ববিদ্যালয়/ঠিকানা ও পছন্দের সময়/ডেডলাইন নিয়ে মোট বিল হিসাব করে বুকিং/অর্ডার কনফার্ম ও সেভ করা।
3. **১-ক্লিকে স্টক/স্লট On-Off ও স্মার্ট বিকল্প (Alternative):**
   - কোনো সার্ভিস বা কোর্স বন্ধ (Off) করা থাকলে বট নিজেই তার নির্ধারিত বিকল্প সার্ভিস সাজেস্ট করে।
4. **অটো নোটিফিকেশন (সেফ লগ মোডসহ):**
   - অর্ডার কনফার্ম হলে কাস্টমারকে **BulkSMSBD** SMS।
   - নতুন অর্ডার বা হিউম্যান হ্যান্ডঅফ হলে মালিককে **Telegram** অ্যালার্ট।
   - API key না থাকলে অ্যাপ ক্র্যাশ না করে সেফ লগ মোডে চলে।
5. **মোবাইল-ফ্রেন্ডলি বাংলা অ্যাডমিন প্যানেল (অপশনাল `ADMIN_PIN` লকসহ ৪টি ট্যাব):**
   - **সার্ভিস ও স্টক:** ক্যাটাগরি ফিল্টার, ১-ক্লিকে On/Off, ফি ও বিকল্প এডিট, নতুন যোগ/ডিলিট।
   - **লাইভ বট টেস্টার:** Meta বা Gemini টোকেন ছাড়াই ড্যাশবোর্ড থেকে ইনবক্স চ্যাট ও কমেন্ট অটো-রিপ্লাই টেস্ট।
   - **অর্ডার ও বুকিং:** কনফার্ম হওয়া সব অর্ডার দেখা ও স্ট্যাটাস আপডেট।
   - **সেটিংস, FAQ ও Meta গাইড:** পেজের তথ্য, কাস্টম FAQ ম্যানেজার ও Meta Webhook সেটআপ গাইড।

---

## লোকালি চালানোর নিয়ম

১. প্রজেক্ট ফোল্ডারে যান ও ডিপেন্ডেন্সি ইনস্টল করুন:
```bash
npm install
```

২. `.env.example` কপি করে `.env` বানান (টেস্ট করার জন্য কোনো API key ছাড়াও চলবে):
```bash
cp .env.example .env
```

৩. সার্ভার চালু করুন:
```bash
npm start
```
এরপর ব্রাউজারে খুলুন: `http://localhost:3000`

৪. স্মোক টেস্ট রান করুন:
```bash
npm test
```

---

## Render-এ ফ্রি ডিপ্লয় ও Meta Webhook কানেক্ট

1. এই প্রজেক্টটি GitHub রিপোজিটরিতে পুশ করুন।
2. [Render](https://render.com)-এ গিয়ে **New → Blueprint** সিলেক্ট করে রিপোজিটরি কানেক্ট করুন (`render.yaml` অটো ডিটেক্ট হবে)।
3. Render-এর Environment Variables-এ `GEMINI_API_KEY`, `META_APP_SECRET`, `META_PAGE_ACCESS_TOKEN`, `META_VERIFY_TOKEN` (এবং চাইলে `ADMIN_PIN`, `BULKSMSBD_*`, `TELEGRAM_*`) বসিয়ে দিন।
4. [Meta for Developers](https://developers.facebook.com)-এ আপনার অ্যাপের **Webhooks** সেকশনে Callback URL হিসেবে দিন:
   ```
   https://<your-render-app>.onrender.com/webhook
   ```
   এবং `META_VERIFY_TOKEN` দিয়ে ভেরিফাই করুন।
5. **UniResearch BD** পেজে `messages` এবং `feed` ইভেন্ট Subscribe করলেই লাইভ অটোমেশন চালু হয়ে যাবে!

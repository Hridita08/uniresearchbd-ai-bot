import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { getConfig } from './config.js';

export function createDefaultData() {
  return {
    settings: {
      pageName: 'UniResearch BD',
      pageUrl: 'https://www.facebook.com/uniresearchbd',
      pageId: 'uniresearchbd',
      businessCategory: 'Academic Research, Thesis Support, Data Analysis & Research Courses',
      serviceArea: 'সারা বাংলাদেশ (অনলাইন লাইভ + সাপোর্ট)',
      serviceCharge: 0,
      serviceChargeLabel: 'রেজিস্ট্রেশন / প্রসেসিং ফি',
      paymentInfo: 'bKash / Nagad: 017XXXXXXXX (Send Money / Payment)',
      supportPhone: '01700000000',
      officeHours: 'প্রতিদিন সকাল ১০টা – রাত ১০টা',
      welcomeGreeting:
        'আসসালামু আলাইকুম! UniResearch BD-তে স্বাগতম। রিসার্চ পেপার, থিসিস, ডেটা অ্যানালাইসিস বা কোর্স—কোন বিষয়ে সাহায্য লাগবে বলুন?',
      commentReplyTemplate:
        'ধন্যবাদ! আপনার ইনবক্সে (Messenger) আমাদের সার্ভিস ও কোর্সের বিস্তারিত তালিকা পাঠিয়ে দেওয়া হয়েছে। অনুগ্রহ করে ইনবক্স চেক করুন।'
    },
    services: [
      {
        id: 'srv-thesis-guide',
        name: 'Thesis & Research Paper Mentorship',
        banglaName: 'থিসিস ও রিসার্চ পেপার মেন্টরশিপ',
        category: 'রিসার্চ ও থিসিস',
        price: 3500,
        duration: '৪ সপ্তাহ (১-অন-১ গাইডেন্স)',
        inStock: true,
        alternativeId: 'srv-proposal-review',
        keywords: ['thesis', 'থিসিস', 'research paper', 'রিসার্চ পেপার', 'mentorship', 'paper'],
        description: 'টপিক সিলেকশন, লিটারেচার রিভিউ, মেথডোলজি ও ড্রাফট রিভিউ সাপোর্ট।'
      },
      {
        id: 'srv-proposal-review',
        name: 'Research Proposal & Topic Clinic',
        banglaName: 'রিসার্চ প্রপোজাল ও টপিক সিলেকশন',
        category: 'রিসার্চ ও থিসিস',
        price: 1500,
        duration: '১ সপ্তাহ (২টি লাইভ সেশন)',
        inStock: true,
        alternativeId: 'srv-thesis-guide',
        keywords: ['proposal', 'প্রপোজাল', 'topic', 'টপিক'],
        description: 'ইউনিক রিসার্চ টপিক বাছাই ও অ্যাপ্রুভাল-রেডি প্রপোজাল তৈরি।'
      },
      {
        id: 'srv-spss-data',
        name: 'SPSS / R / Python Data Analysis Support',
        banglaName: 'SPSS / R / Python ডেটা অ্যানালাইসিস',
        category: 'ডেটা অ্যানালাইসিস',
        price: 2500,
        duration: '৩–৫ দিন',
        inStock: true,
        alternativeId: 'srv-data-course',
        keywords: ['spss', 'data', 'analysis', 'python', 'r', 'ডেটা', 'অ্যানালাইসিস', 'স্ট্যাটিসটিক্স'],
        description: 'সার্ভে/এক্সপেরিমেন্টাল ডেটা ক্লিনিং, স্ট্যাটিস্টিক্যাল টেস্ট, চার্ট ও রেজাল্ট ব্যাখ্যা।'
      },
      {
        id: 'srv-journal-pub',
        name: 'Journal Publication & Formatting Support',
        banglaName: 'জার্নাল পাবলিকেশন ও ফরম্যাটিং সাপোর্ট',
        category: 'পাবলিকেশন',
        price: 4000,
        duration: '৭–১০ দিন',
        inStock: false,
        alternativeId: 'srv-plagiarism',
        keywords: ['journal', 'publication', 'scopus', 'ieee', 'জার্নাল', 'পাবলিকেশন'],
        description: 'সঠিক জার্নাল সিলেকশন, ম্যানুস্ক্রিপ্ট ফরম্যাটিং, রিভিউয়ার রেসপন্স গাইড।'
      },
      {
        id: 'srv-plagiarism',
        name: 'Turnitin Plagiarism Check & Editing',
        banglaName: 'টার্নিটিন প্লেজারিজম চেক ও এডিটিং',
        category: 'পাবলিকেশন',
        price: 800,
        duration: '২৪ ঘণ্টার মধ্যে',
        inStock: true,
        alternativeId: 'srv-proposal-review',
        keywords: ['turnitin', 'plagiarism', 'প্লেজারিজম', 'টার্নিটিন', 'editing', 'proofreading'],
        description: 'অফিশিয়াল সিমিলারিটি রিপোর্ট + একাডেমিক প্যারাফ্রেজিং ও গ্রামার পলিশিং।'
      },
      {
        id: 'srv-data-course',
        name: 'Research Methodology & SPSS Live Course',
        banglaName: 'রিসার্চ মেথডোলজি ও SPSS লাইভ কোর্স',
        category: 'কোর্স ও ওয়ার্কশপ',
        price: 1800,
        duration: '৬ সপ্তাহ (১২টি লাইভ ক্লাস + সার্টিফিকেট)',
        inStock: true,
        alternativeId: 'srv-spss-data',
        keywords: ['course', 'কোর্স', 'workshop', 'ওয়ার্কশপ', 'batch', 'ব্যাচ', 'methodology'],
        description: 'জিরো থেকে রিসার্চ পেপার লেখা, রেফারেন্সিং (Mendeley/Zotero) ও SPSS হাতে-কলমে শেখা।'
      }
    ],
    faqs: [
      {
        id: 'faq-online',
        question: 'ক্লাস বা সাপোর্ট কি অনলাইনে হয়?',
        keywords: ['online', 'offline', 'অনলাইন', 'অফলাইন', 'zoom', 'meet', 'কোথায়'],
        answer: 'হ্যাঁ, আমাদের সব কোর্স ও ১-অন-১ মেন্টরশিপ সেশন Zoom / Google Meet-এ অনলাইনে হয়। প্রতিটি লাইভ ক্লাসের রেকর্ডও দেওয়া হয়।'
      },
      {
        id: 'faq-payment',
        question: 'পেমেন্ট কীভাবে করতে হবে?',
        keywords: ['payment', 'bkash', 'nagad', 'পেমেন্ট', 'বিকাশ', 'নগদ', 'কীভাবে টাকা', 'fee kivabe'],
        answer: 'আপনি bKash বা Nagad-এর মাধ্যমে সহজেই ফি পরিশোধ করতে পারবেন। বুকিং কনফার্ম হলে আমরা অফিশিয়াল পেমেন্ট নম্বর পাঠিয়ে দেব।'
      },
      {
        id: 'faq-certificate',
        question: 'কোর্স শেষে কি সার্টিফিকেট দেওয়া হয়?',
        keywords: ['certificate', 'সার্টিফিকেট', 'সনদ'],
        answer: 'হ্যাঁ, আমাদের প্রতিটি কোর্স ও ওয়ার্কশপ সফলভাবে শেষ করলে ভেরিফায়েড ডিজিটাল সার্টিফিকেট প্রদান করা হয়।'
      },
      {
        id: 'faq-beginner',
        question: 'আমি একদম নতুন, আগে কখনো রিসার্চ করিনি—আমি কি করতে পারব?',
        keywords: ['beginner', 'নতুন', 'new', 'পারব', 'শুরু', 'zero'],
        answer: 'অবশ্যই পারবেন! আমাদের কোর্স ও মেন্টরশিপ একদম বেসিক (জিরো লেভেল) থেকে সাজানো, যাতে যেকোনো ডিপার্টমেন্টের স্টুডেন্ট সহজেই শিখতে পারেন।'
      }
    ],
    orders: [],
    conversations: {},
    logs: []
  };
}

class JsonStore {
  constructor() {
    this.cache = null;
  }

  getFilePath() {
    return getConfig().dataFile;
  }

  ensureLoaded() {
    const filePath = this.getFilePath();
    if (this.cache && this.loadedPath === filePath) {
      return this.cache;
    }

    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    if (!fs.existsSync(filePath)) {
      this.cache = createDefaultData();
      this.loadedPath = filePath;
      this.save();
      return this.cache;
    }

    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    const defaults = createDefaultData();

    this.cache = {
      settings: { ...defaults.settings, ...(parsed.settings || {}) },
      services: Array.isArray(parsed.services) ? parsed.services : defaults.services,
      faqs: Array.isArray(parsed.faqs) ? parsed.faqs : defaults.faqs,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      conversations: parsed.conversations && typeof parsed.conversations === 'object' ? parsed.conversations : {},
      logs: Array.isArray(parsed.logs) ? parsed.logs : []
    };
    this.loadedPath = filePath;
    return this.cache;
  }

  save() {
    const filePath = this.getFilePath();
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.cache, null, 2), 'utf8');
    fs.renameSync(tmpPath, filePath);
  }

  resetCache() {
    this.cache = null;
    this.loadedPath = null;
  }

  getAll() {
    return this.ensureLoaded();
  }

  getSettings() {
    return this.ensureLoaded().settings;
  }

  updateSettings(patch) {
    const data = this.ensureLoaded();
    data.settings = {
      ...data.settings,
      ...patch,
      serviceCharge:
        patch.serviceCharge !== undefined ? Math.max(0, Number(patch.serviceCharge) || 0) : data.settings.serviceCharge
    };
    this.save();
    return data.settings;
  }

  listServices() {
    return this.ensureLoaded().services;
  }

  getServiceById(id) {
    return this.ensureLoaded().services.find((s) => s.id === id) || null;
  }

  addService(input) {
    const data = this.ensureLoaded();
    const id = input.id || `srv-${crypto.randomBytes(4).toString('hex')}`;
    const keywords = Array.isArray(input.keywords)
      ? input.keywords
      : String(input.keywords || '')
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean);

    const service = {
      id,
      name: String(input.name || input.banglaName || 'নতুন সার্ভিস').trim(),
      banglaName: String(input.banglaName || input.name || 'নতুন সার্ভিস').trim(),
      category: String(input.category || 'অন্যান্য').trim(),
      price: Math.max(0, Number(input.price) || 0),
      duration: String(input.duration || 'আলোচনা সাপেক্ষে').trim(),
      inStock: input.inStock !== undefined ? Boolean(input.inStock) : true,
      alternativeId: input.alternativeId ? String(input.alternativeId).trim() : '',
      keywords,
      description: String(input.description || '').trim()
    };

    data.services.push(service);
    this.save();
    return service;
  }

  updateService(id, patch) {
    const data = this.ensureLoaded();
    const idx = data.services.findIndex((s) => s.id === id);
    if (idx === -1) return null;

    const current = data.services[idx];
    const next = { ...current };

    if (patch.name !== undefined) next.name = String(patch.name).trim();
    if (patch.banglaName !== undefined) next.banglaName = String(patch.banglaName).trim();
    if (patch.category !== undefined) next.category = String(patch.category).trim();
    if (patch.price !== undefined) next.price = Math.max(0, Number(patch.price) || 0);
    if (patch.duration !== undefined) next.duration = String(patch.duration).trim();
    if (patch.inStock !== undefined) next.inStock = Boolean(patch.inStock);
    if (patch.alternativeId !== undefined) next.alternativeId = String(patch.alternativeId || '').trim();
    if (patch.description !== undefined) next.description = String(patch.description).trim();
    if (patch.keywords !== undefined) {
      next.keywords = Array.isArray(patch.keywords)
        ? patch.keywords
        : String(patch.keywords || '')
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean);
    }

    data.services[idx] = next;
    this.save();
    return next;
  }

  deleteService(id) {
    const data = this.ensureLoaded();
    const idx = data.services.findIndex((s) => s.id === id);
    if (idx === -1) return false;
    data.services.splice(idx, 1);
    for (const srv of data.services) {
      if (srv.alternativeId === id) srv.alternativeId = '';
    }
    this.save();
    return true;
  }

  listFaqs() {
    return this.ensureLoaded().faqs;
  }

  addFaq(input) {
    const data = this.ensureLoaded();
    const faq = {
      id: `faq-${crypto.randomBytes(4).toString('hex')}`,
      question: String(input.question || '').trim(),
      answer: String(input.answer || '').trim(),
      keywords: Array.isArray(input.keywords)
        ? input.keywords
        : String(input.keywords || '')
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean)
    };
    data.faqs.push(faq);
    this.save();
    return faq;
  }

  deleteFaq(id) {
    const data = this.ensureLoaded();
    const idx = data.faqs.findIndex((f) => f.id === id);
    if (idx === -1) return false;
    data.faqs.splice(idx, 1);
    this.save();
    return true;
  }

  listOrders() {
    return this.ensureLoaded().orders;
  }

  addOrder(orderInput) {
    const data = this.ensureLoaded();
    const orderNumber = `URB-${String(data.orders.length + 101).padStart(4, '0')}`;
    const order = {
      id: `ord-${crypto.randomBytes(4).toString('hex')}`,
      orderNumber,
      senderId: orderInput.senderId || 'web-tester',
      customerName: orderInput.customerName || 'অজানা কাস্টমার',
      phone: orderInput.phone || '',
      address: orderInput.address || '',
      deliveryTime: orderInput.deliveryTime || 'যত দ্রুত সম্ভব',
      items: Array.isArray(orderInput.items) ? orderInput.items : [],
      subtotal: Number(orderInput.subtotal) || 0,
      serviceCharge: Number(orderInput.serviceCharge) || 0,
      total: Number(orderInput.total) || 0,
      status: 'confirmed',
      notes: orderInput.notes || '',
      createdAt: new Date().toISOString()
    };
    data.orders.unshift(order);
    this.save();
    return order;
  }

  updateOrderStatus(id, status) {
    const data = this.ensureLoaded();
    const order = data.orders.find((o) => o.id === id);
    if (!order) return null;
    order.status = status;
    order.updatedAt = new Date().toISOString();
    this.save();
    return order;
  }

  getConversation(senderId) {
    const data = this.ensureLoaded();
    if (!data.conversations[senderId]) {
      data.conversations[senderId] = {
        senderId,
        history: [],
        draft: {
          items: [],
          customerName: '',
          phone: '',
          address: '',
          deliveryTime: ''
        },
        handoffRequested: false,
        updatedAt: new Date().toISOString()
      };
      this.save();
    }
    return data.conversations[senderId];
  }

  saveConversation(senderId, conv) {
    const data = this.ensureLoaded();
    conv.updatedAt = new Date().toISOString();
    if (conv.history.length > 24) {
      conv.history = conv.history.slice(-24);
    }
    data.conversations[senderId] = conv;
    this.save();
    return conv;
  }

  resetConversation(senderId) {
    const data = this.ensureLoaded();
    delete data.conversations[senderId];
    this.save();
  }

  addLog(type, message, meta = {}) {
    const data = this.ensureLoaded();
    data.logs.unshift({
      id: `log-${crypto.randomBytes(3).toString('hex')}`,
      type,
      message,
      meta,
      at: new Date().toISOString()
    });
    if (data.logs.length > 100) {
      data.logs = data.logs.slice(0, 100);
    }
    this.save();
  }

  listLogs() {
    return this.ensureLoaded().logs;
  }
}

export const store = new JsonStore();

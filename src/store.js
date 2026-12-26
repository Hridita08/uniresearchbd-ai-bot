import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function createDefaultData() {
  return {
    settings: {
      pageName: 'UniResearch BD',
      pageUrl: 'https://web.facebook.com/profile.php?id=61598208176249',
      pageId: '1520402364491604',
      website: 'https://www.uniresearchbd.com',
      businessCategory: 'একাডেমিক রিসার্চ, থিসিস আর্কাইভ, আইডিয়া ব্যাংক ও ডিজিটাল লাইব্রেরি',
      deliveryArea: 'সারা বাংলাদেশ (অনলাইন ডেলিভারি / ঢাকা প্রিন্ট কপি)',
      deliveryCharge: 0,
      supportHours: 'সকাল ৯টা – রাত ১১টা (অনলাইন ২৪/৭)',
      welcomeNote:
        'আসসালামু আলাইকুম! UniResearch BD-তে স্বাগতম। বাংলাদেশের বিশ্ববিদ্যালয় শিক্ষার্থীদের জন্য থিসিস আর্কাইভ, রিসার্চ আইডিয়া ব্যাংক, ডিজিটাল লাইব্রেরি ও রিসার্চ সাপোর্ট পেতে মেসেজ করুন।'
    },
    products: [
      {
        id: 'thesis-archive-access',
        name: 'থিসিস ও প্রজেক্ট আর্কাইভ অ্যাক্সেস',
        aliases: ['thesis', 'archive', 'project', 'থিসিস', 'আর্কাইভ', 'প্রজেক্ট'],
        category: 'থিসিস ও আর্কাইভ',
        price: 200,
        unit: 'প্যাক',
        inStock: true,
        alternativeId: 'paper-collection-pack',
        description: 'সরকারি, বেসরকারি ও ইঞ্জিনিয়ারিং বিশ্ববিদ্যালয়ের পূর্ববর্তী থিসিস ও প্রজেক্ট আর্কাইভ'
      },
      {
        id: 'research-idea-pack',
        name: 'রিসার্চ আইডিয়া ব্যাংক ও টপিক গাইড',
        aliases: ['idea', 'topic', 'research idea', 'আইডিয়া', 'টপিক', 'রিসার্চ আইডিয়া'],
        category: 'রিসার্চ আইডিয়া ও গাইড',
        price: 150,
        unit: 'প্যাক',
        inStock: true,
        alternativeId: 'supervisor-proposal-template',
        description: 'ডোমেইনভিত্তিক নতুন ও ইমপ্যাক্টফুল থিসিস/রিসার্চ টপিক সাজেশন'
      },
      {
        id: 'supervisor-proposal-template',
        name: 'থিসিস প্রপোজাল ও লিটারেচার রিভিউ টেমপ্লেট',
        aliases: ['proposal', 'template', 'literature', 'প্রপোজাল', 'টেমপ্লেট'],
        category: 'রিসার্চ আইডিয়া ও গাইড',
        price: 120,
        unit: 'প্যাক',
        inStock: true,
        alternativeId: 'research-idea-pack',
        description: 'সুপারভাইজার অ্যাপ্রুভাল-রেডি থিসিস প্রপোজাল ও রিভিউ গাইড'
      },
      {
        id: 'similarity-check-report',
        name: 'সিমিলার রিসার্চ ও ডুপ্লিকেশন চেক রিপোর্ট',
        aliases: ['similar', 'duplication', 'similarity', 'সিমিলার', 'ডুপ্লিকেশন', 'চেক'],
        category: 'রিসার্চ টুলস ও চেক',
        price: 100,
        unit: 'রিপোর্ট',
        inStock: false,
        alternativeId: 'plagiarism-review-express',
        description: 'আগের রিসার্চের সাথে মিল আছে কি না তা যাচাই করার রিপোর্ট'
      },
      {
        id: 'plagiarism-review-express',
        name: 'এক্সপ্রেস রিসার্চ রিভিউ ও ডুপ্লিকেশন অডিট',
        aliases: ['plagiarism', 'audit', 'express review', 'অডিট', 'রিভিউ'],
        category: 'রিসার্চ টুলস ও চেক',
        price: 120,
        unit: 'রিপোর্ট',
        inStock: true,
        alternativeId: 'similarity-check-report',
        description: 'সিমিলার রিসার্চ চেকের দ্রুত ও বিস্তারিত বিকল্প সার্ভিস'
      },
      {
        id: 'digital-book-library',
        name: 'ডিজিটাল একাডেমিক বুক লাইব্রেরি পাস',
        aliases: ['book', 'library', 'ebook', 'বই', 'লাইব্রেরি', 'ডিজিটাল বুক'],
        category: 'ডিজিটাল লাইব্রেরি ও পেপার',
        price: 180,
        unit: 'পাস',
        inStock: true,
        alternativeId: 'paper-collection-pack',
        description: 'প্রয়োজনীয় একাডেমিক বই ও স্টাডি রিসোর্স অ্যাক্সেস'
      },
      {
        id: 'paper-collection-pack',
        name: 'পাবলিশড রিসার্চ পেপার কালেকশন প্যাক',
        aliases: ['paper', 'journal', 'collection', 'পেপার', 'জার্নাল'],
        category: 'ডিজিটাল লাইব্রেরি ও পেপার',
        price: 100,
        unit: 'প্যাক',
        inStock: true,
        alternativeId: 'digital-book-library',
        description: 'বিশ্ববিদ্যালয় ও বিভাগ অনুযায়ী পাবলিশড রিসার্চ পেপার কালেকশন'
      },
      {
        id: 'thesis-formatting-latex',
        name: 'থিসিস ফরম্যাটিং ও LaTeX/Word সেটআপ',
        aliases: ['latex', 'formatting', 'word', 'ফরম্যাটিং', 'ল্যাটেক'],
        category: 'রিসার্চ টুলস ও চেক',
        price: 350,
        unit: 'সার্ভিস',
        inStock: true,
        alternativeId: 'supervisor-proposal-template',
        description: 'বিশ্ববিদ্যালয়ের গাইডলাইন অনুযায়ী সম্পূর্ণ থিসিস ফরম্যাটিং'
      },
      {
        id: 'student-publish-assist',
        name: 'স্টুডেন্ট রিসার্চ পাবলিশ ও ভেরিফিকেশন সাপোর্ট',
        aliases: ['publish', 'contribution', 'verify', 'পাবলিশ', 'সাবমিশন'],
        category: 'থিসিস ও আর্কাইভ',
        price: 250,
        unit: 'সার্ভিস',
        inStock: true,
        alternativeId: 'thesis-archive-access',
        description: 'শিক্ষার্থীদের রিসার্চ ওয়ার্ক ভেরিফাই ও UniResearch BD-তে পাবলিশ সাপোর্ট'
      },
      {
        id: 'complete-research-bundle',
        name: 'কমপ্লিট থিসিস ও রিসার্চ স্টার্টার বান্ডেল',
        aliases: ['bundle', 'starter', 'all in one', 'বান্ডেল', 'কমপ্লিট'],
        category: 'রিসার্চ আইডিয়া ও গাইড',
        price: 500,
        unit: 'বান্ডেল',
        inStock: true,
        alternativeId: 'thesis-archive-access',
        description: 'আর্কাইভ অ্যাক্সেস + আইডিয়া ব্যাংক + ডিজিটাল লাইব্রেরি + প্রপোজাল গাইড'
      }
    ],
    orders: [],
    sessions: {},
    logs: []
  };
}

export class JsonStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.ensureFile();
  }

  ensureFile() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(this.filePath)) {
      this.writeData(createDefaultData());
    }
  }

  readData() {
    this.ensureFile();
    const raw = fs.readFileSync(this.filePath, 'utf8');
    try {
      const parsed = JSON.parse(raw);
      const defaults = createDefaultData();
      return {
        settings: { ...defaults.settings, ...(parsed.settings || {}) },
        products: Array.isArray(parsed.products) ? parsed.products : defaults.products,
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        sessions: parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {},
        logs: Array.isArray(parsed.logs) ? parsed.logs : []
      };
    } catch {
      const defaults = createDefaultData();
      this.writeData(defaults);
      return defaults;
    }
  }

  writeData(data) {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.filePath, JSON.stringify(data, null, 2), 'utf8');
  }

  getSettings() {
    return this.readData().settings;
  }

  updateSettings(patch) {
    const data = this.readData();
    data.settings = {
      ...data.settings,
      ...patch,
      deliveryCharge:
        patch.deliveryCharge !== undefined
          ? Math.max(0, Number(patch.deliveryCharge) || 0)
          : data.settings.deliveryCharge
    };
    this.writeData(data);
    return data.settings;
  }

  listProducts() {
    return this.readData().products;
  }

  getProduct(id) {
    return this.readData().products.find((p) => p.id === id) || null;
  }

  createProduct(input) {
    const data = this.readData();
    const slugBase = String(input.name || 'item')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const id = input.id || `${slugBase || 'item'}-${crypto.randomBytes(2).toString('hex')}`;
    const aliases = Array.isArray(input.aliases)
      ? input.aliases
      : String(input.aliases || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const product = {
      id,
      name: String(input.name || '').trim(),
      aliases,
      category: String(input.category || 'অন্যান্য').trim(),
      price: Math.max(0, Number(input.price) || 0),
      unit: String(input.unit || 'প্যাক').trim(),
      inStock: input.inStock !== false,
      alternativeId: input.alternativeId ? String(input.alternativeId).trim() : '',
      description: String(input.description || '').trim()
    };

    data.products.push(product);
    this.writeData(data);
    return product;
  }

  updateProduct(id, patch) {
    const data = this.readData();
    const idx = data.products.findIndex((p) => p.id === id);
    if (idx === -1) return null;

    const existing = data.products[idx];
    const aliases =
      patch.aliases === undefined
        ? existing.aliases
        : Array.isArray(patch.aliases)
          ? patch.aliases
          : String(patch.aliases)
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);

    const updated = {
      ...existing,
      ...(patch.name !== undefined ? { name: String(patch.name).trim() } : {}),
      ...(patch.category !== undefined ? { category: String(patch.category).trim() } : {}),
      ...(patch.price !== undefined ? { price: Math.max(0, Number(patch.price) || 0) } : {}),
      ...(patch.unit !== undefined ? { unit: String(patch.unit).trim() } : {}),
      ...(patch.inStock !== undefined ? { inStock: Boolean(patch.inStock) } : {}),
      ...(patch.alternativeId !== undefined
        ? { alternativeId: String(patch.alternativeId || '').trim() }
        : {}),
      ...(patch.description !== undefined ? { description: String(patch.description).trim() } : {}),
      aliases
    };

    data.products[idx] = updated;
    this.writeData(data);
    return updated;
  }

  toggleProductStock(id, inStock) {
    const product = this.getProduct(id);
    if (!product) return null;
    const nextState = typeof inStock === 'boolean' ? inStock : !product.inStock;
    return this.updateProduct(id, { inStock: nextState });
  }

  deleteProduct(id) {
    const data = this.readData();
    const idx = data.products.findIndex((p) => p.id === id);
    if (idx === -1) return false;
    data.products.splice(idx, 1);
    for (const p of data.products) {
      if (p.alternativeId === id) {
        p.alternativeId = '';
      }
    }
    this.writeData(data);
    return true;
  }

  listOrders() {
    return this.readData().orders;
  }

  createOrder(orderInput) {
    const data = this.readData();
    const orderNumber = `UR-${String(data.orders.length + 1001)}`;
    const order = {
      id: orderNumber,
      senderId: orderInput.senderId || 'web-tester',
      customerName: orderInput.customerName,
      phone: orderInput.phone,
      address: orderInput.address,
      deliveryTime: orderInput.deliveryTime,
      items: orderInput.items,
      subtotal: Number(orderInput.subtotal) || 0,
      deliveryCharge: Number(orderInput.deliveryCharge) || 0,
      total: Number(orderInput.total) || 0,
      status: 'Pending',
      source: orderInput.source || 'messenger',
      createdAt: new Date().toISOString()
    };
    data.orders.unshift(order);
    this.writeData(data);
    return order;
  }

  updateOrderStatus(id, status) {
    const allowed = ['Pending', 'Confirmed', 'On the Way', 'Delivered', 'Cancelled'];
    if (!allowed.includes(status)) return null;
    const data = this.readData();
    const idx = data.orders.findIndex((o) => o.id === id);
    if (idx === -1) return null;
    data.orders[idx] = {
      ...data.orders[idx],
      status,
      updatedAt: new Date().toISOString()
    };
    this.writeData(data);
    return data.orders[idx];
  }

  getSession(senderId) {
    const data = this.readData();
    return (
      data.sessions[senderId] || {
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
      }
    );
  }

  saveSession(senderId, session) {
    const data = this.readData();
    data.sessions[senderId] = {
      ...session,
      history: (session.history || []).slice(-16),
      updatedAt: new Date().toISOString()
    };
    this.writeData(data);
    return data.sessions[senderId];
  }

  resetSession(senderId) {
    const data = this.readData();
    delete data.sessions[senderId];
    this.writeData(data);
  }

  appendLog(type, summary, meta = {}) {
    const data = this.readData();
    const entry = {
      id: crypto.randomBytes(4).toString('hex'),
      type,
      summary,
      meta,
      createdAt: new Date().toISOString()
    };
    data.logs.unshift(entry);
    data.logs = data.logs.slice(0, 50);
    this.writeData(data);
    return entry;
  }

  listLogs() {
    return this.readData().logs;
  }
}

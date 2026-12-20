const state = {
  pin: sessionStorage.getItem('uniresearch_admin_pin') || '',
  settings: {},
  services: [],
  faqs: [],
  orders: [],
  integrations: {},
  selectedCategory: 'সব',
  testerSenderId: 'dashboard-tester'
};

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.add('hidden'), 2800);
}

async function apiFetch(url, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (state.pin) {
    headers['x-admin-pin'] = state.pin;
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && data.pinRequired) {
    document.getElementById('pinOverlay').classList.remove('hidden');
    throw new Error(data.error || 'অ্যাডমিন পিন প্রয়োজন');
  }
  if (!res.ok) {
    throw new Error(data.error || 'কিছু একটা সমস্যা হয়েছে');
  }
  return data;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Tabs
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
  });
});

// Status badges
function renderStatusBadges() {
  const i = state.integrations;
  const items = [
    { label: i.gemini ? 'Gemini AI: Live' : 'Gemini AI: টেস্ট মোড', live: i.gemini },
    { label: i.metaGraph ? 'Meta: Live' : 'Meta: সেফ লগ', live: i.metaGraph },
    { label: i.bulkSms ? 'SMS: Live' : 'SMS: সেফ লগ', live: i.bulkSms },
    { label: i.telegram ? 'Telegram: Live' : 'Telegram: সেফ লগ', live: i.telegram }
  ];
  document.getElementById('statusBadges').innerHTML = items
    .map((b) => `<span class="badge ${b.live ? 'live' : ''}">${b.label}</span>`)
    .join('');
}

// Services tab
function renderServices() {
  const categories = ['সব', ...new Set(state.services.map((s) => s.category).filter(Boolean))];
  if (!categories.includes(state.selectedCategory)) state.selectedCategory = 'সব';

  document.getElementById('categoryFilters').innerHTML = categories
    .map(
      (cat) =>
        `<button class="filter-pill ${cat === state.selectedCategory ? 'active' : ''}" data-cat="${escapeHtml(
          cat
        )}">${escapeHtml(cat)}</button>`
    )
    .join('');

  document.querySelectorAll('.filter-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedCategory = btn.dataset.cat;
      renderServices();
    });
  });

  const filtered =
    state.selectedCategory === 'সব'
      ? state.services
      : state.services.filter((s) => s.category === state.selectedCategory);

  const grid = document.getElementById('servicesGrid');
  if (!filtered.length) {
    grid.innerHTML = '<div class="card muted">কোনো সার্ভিস বা কোর্স পাওয়া যায়নি।</div>';
    return;
  }

  grid.innerHTML = filtered
    .map((s) => {
      const alt = s.alternativeId ? state.services.find((a) => a.id === s.alternativeId) : null;
      return `
      <div class="card service-card ${s.inStock ? '' : 'off'}">
        <div class="service-top">
          <div>
            <span class="cat-tag">${escapeHtml(s.category)}</span>
            <h3 class="service-title">${escapeHtml(s.banglaName)}</h3>
            <div class="muted">${escapeHtml(s.name)} • ${escapeHtml(s.duration)}</div>
          </div>
          <div class="price-tag">${s.price} ৳</div>
        </div>
        <p class="muted">${escapeHtml(s.description || '')}</p>
        ${
          alt
            ? `<div class="alt-note">বিকল্প (বন্ধ থাকলে): <strong>${escapeHtml(alt.banglaName)}</strong> (${alt.price} ৳)</div>`
            : ''
        }
        <div class="card-actions">
          <button class="btn btn-sm ${s.inStock ? 'btn-success' : 'btn-warn'}" data-toggle="${s.id}">
            ${s.inStock ? '✅ চালু (On)' : '⛔ বন্ধ (Off)'}
          </button>
          <button class="btn btn-sm btn-ghost" data-edit="${s.id}">এডিট</button>
          <button class="btn btn-sm btn-ghost" data-delete="${s.id}">ডিলিট</button>
        </div>
      </div>`;
    })
    .join('');

  grid.querySelectorAll('[data-toggle]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const data = await apiFetch(`/api/services/${btn.dataset.toggle}/toggle`, { method: 'POST' });
      const idx = state.services.findIndex((s) => s.id === data.service.id);
      if (idx !== -1) state.services[idx] = data.service;
      renderServices();
      showToast(`${data.service.banglaName} — ${data.service.inStock ? 'চালু করা হয়েছে' : 'বন্ধ করা হয়েছে'}`);
    });
  });

  grid.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const srv = state.services.find((s) => s.id === btn.dataset.edit);
      if (srv) openServiceModal(srv);
    });
  });

  grid.querySelectorAll('[data-delete]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('সার্ভিসটি ডিলিট করতে চান?')) return;
      await apiFetch(`/api/services/${btn.dataset.delete}`, { method: 'DELETE' });
      state.services = state.services.filter((s) => s.id !== btn.dataset.delete);
      renderServices();
      showToast('সার্ভিস ডিলিট করা হয়েছে');
    });
  });
}

// Service Add/Edit Modal
function openServiceModal(service = null) {
  const modal = document.getElementById('serviceModal');
  const form = document.getElementById('serviceForm');
  document.getElementById('serviceModalTitle').textContent = service
    ? 'সার্ভিস/কোর্স এডিট করুন'
    : 'নতুন সার্ভিস/কোর্স যোগ করুন';

  const altSelect = document.getElementById('alternativeSelect');
  altSelect.innerHTML =
    '<option value="">-- কোনো বিকল্প নেই --</option>' +
    state.services
      .filter((s) => !service || s.id !== service.id)
      .map((s) => `<option value="${s.id}">${escapeHtml(s.banglaName)} (${s.price} ৳)</option>`)
      .join('');

  form.id.value = service?.id || '';
  form.banglaName.value = service?.banglaName || '';
  form.name.value = service?.name || '';
  form.category.value = service?.category || 'রিসার্চ ও থিসিস';
  form.price.value = service?.price ?? 1500;
  form.duration.value = service?.duration || '';
  form.alternativeId.value = service?.alternativeId || '';
  form.keywords.value = (service?.keywords || []).join(', ');
  form.description.value = service?.description || '';
  form.inStock.checked = service ? Boolean(service.inStock) : true;

  modal.classList.remove('hidden');
}

document.getElementById('openAddServiceBtn').addEventListener('click', () => openServiceModal(null));
document.getElementById('closeServiceModal').addEventListener('click', () => {
  document.getElementById('serviceModal').classList.add('hidden');
});

document.getElementById('serviceForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const payload = {
    banglaName: form.banglaName.value.trim(),
    name: form.name.value.trim() || form.banglaName.value.trim(),
    category: form.category.value.trim(),
    price: Number(form.price.value) || 0,
    duration: form.duration.value.trim(),
    alternativeId: form.alternativeId.value,
    keywords: form.keywords.value,
    description: form.description.value.trim(),
    inStock: form.inStock.checked
  };

  if (form.id.value) {
    const data = await apiFetch(`/api/services/${form.id.value}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
    const idx = state.services.findIndex((s) => s.id === data.service.id);
    if (idx !== -1) state.services[idx] = data.service;
    showToast('সার্ভিস আপডেট হয়েছে');
  } else {
    const data = await apiFetch('/api/services', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    state.services.push(data.service);
    showToast('নতুন সার্ভিস যোগ হয়েছে');
  }

  document.getElementById('serviceModal').classList.add('hidden');
  renderServices();
});

// Live Bot Tester
function appendChatBubble(role, text, meta = '') {
  const log = document.getElementById('chatLog');
  const div = document.createElement('div');
  div.className = `bubble ${role}`;
  div.textContent = text;
  if (meta) {
    const m = document.createElement('div');
    m.className = 'bubble-meta';
    m.textContent = meta;
    div.appendChild(m);
  }
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
}

async function sendTestChat(message) {
  appendChatBubble('user', message);
  const data = await apiFetch('/api/test/chat', {
    method: 'POST',
    body: JSON.stringify({ senderId: state.testerSenderId, message })
  });
  appendChatBubble('bot', data.reply, `Mode: ${data.mode}${data.handoff ? ' • Telegram Handoff' : ''}`);
  if (data.order) {
    state.orders.unshift(data.order);
    renderOrders();
    showToast(`নতুন বুকিং কনফার্ম হয়েছে (${data.order.orderNumber})!`);
  }
}

document.getElementById('chatForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = document.getElementById('chatInput');
  const msg = input.value.trim();
  if (!msg) return;
  input.value = '';
  try {
    await sendTestChat(msg);
  } catch (err) {
    showToast(err.message);
  }
});

document.querySelectorAll('[data-quick-chat]').forEach((btn) => {
  btn.addEventListener('click', () => sendTestChat(btn.dataset.quickChat));
});

document.getElementById('resetChatBtn').addEventListener('click', async () => {
  await apiFetch('/api/test/chat/reset', {
    method: 'POST',
    body: JSON.stringify({ senderId: state.testerSenderId })
  });
  document.getElementById('chatLog').innerHTML = '';
  appendChatBubble('bot', state.settings.welcomeGreeting || 'চ্যাট রিসেট হয়েছে। নতুন মেসেজ দিন!');
  showToast('টেস্ট চ্যাট রিসেট হয়েছে');
});

// Comment Tester
async function testComment(comment) {
  const data = await apiFetch('/api/test/comment', {
    method: 'POST',
    body: JSON.stringify({ comment })
  });
  const box = document.getElementById('commentResult');
  box.classList.remove('hidden', 'hidden-action');

  if (data.action === 'hide') {
    box.classList.add('hidden-action');
    box.innerHTML = `<strong>🚫 অ্যাকশন: অটো হাইড (Hide Comment)</strong>\nকারণ: ${escapeHtml(data.reason)}`;
  } else {
    box.innerHTML =
      `<strong>✅ অ্যাকশন: পাবলিক রিপ্লাই + ইনবক্স Private Reply</strong>\n\n` +
      `<strong>পাবলিক রিপ্লাই:</strong>\n${escapeHtml(data.publicReply)}\n\n` +
      `<strong>ইনবক্সে পাঠানো মেনু (Private Reply):</strong>\n${escapeHtml(data.privateReply)}`;
  }
}

document.getElementById('commentForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = document.getElementById('commentInput');
  const text = input.value.trim();
  if (!text) return;
  await testComment(text);
});

document.querySelectorAll('[data-quick-comment]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.getElementById('commentInput').value = btn.dataset.quickComment;
    testComment(btn.dataset.quickComment);
  });
});

// Orders Tab
function renderOrders() {
  document.getElementById('orderCountBadge').textContent = String(state.orders.length);
  const list = document.getElementById('ordersList');
  if (!state.orders.length) {
    list.innerHTML =
      '<div class="card muted">এখনো কোনো কনফার্ম হওয়া অর্ডার/বুকিং নেই। "লাইভ বট টেস্টার" ট্যাব থেকে একটা টেস্ট বুকিং করে দেখুন!</div>';
    return;
  }

  const statuses = [
    { value: 'confirmed', label: 'কনফার্মড' },
    { value: 'contacted', label: 'যোগাযোগ করা হয়েছে' },
    { value: 'in_progress', label: 'চলমান' },
    { value: 'completed', label: 'সম্পন্ন' },
    { value: 'cancelled', label: 'বাতিল' }
  ];

  list.innerHTML = state.orders
    .map((o) => {
      const itemsText = (o.items || []).map((i) => `${i.name} (${i.price} ৳)`).join(', ');
      const opts = statuses
        .map(
          (st) =>
            `<option value="${st.value}" ${o.status === st.value ? 'selected' : ''}>${st.label}</option>`
        )
        .join('');
      return `
      <div class="card order-card">
        <div>
          <strong>${escapeHtml(o.orderNumber)} — ${escapeHtml(o.customerName)}</strong>
          <div class="order-meta">📞 ${escapeHtml(o.phone)} • 🏫 ${escapeHtml(o.address)} • ⏰ ${escapeHtml(
        o.deliveryTime
      )}</div>
          <div>সার্ভিস: ${escapeHtml(itemsText)}</div>
          <strong>মোট বিল: ${o.total} টাকা</strong>
        </div>
        <div style="min-width: 170px;">
          <select data-order-status="${o.id}">${opts}</select>
        </div>
      </div>`;
    })
    .join('');

  list.querySelectorAll('[data-order-status]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      const data = await apiFetch(`/api/orders/${sel.dataset.orderStatus}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: sel.value })
      });
      const idx = state.orders.findIndex((o) => o.id === data.order.id);
      if (idx !== -1) state.orders[idx] = data.order;
      showToast(`${data.order.orderNumber} স্ট্যাটাস আপডেট হয়েছে`);
    });
  });
}

document.getElementById('refreshOrdersBtn').addEventListener('click', async () => {
  const data = await apiFetch('/api/orders');
  state.orders = data.orders;
  renderOrders();
  showToast('অর্ডার তালিকা রিফ্রেশ হয়েছে');
});

// Settings & FAQs
function renderSettings() {
  const s = state.settings;
  document.getElementById('headerPageName').textContent = s.pageName || 'UniResearch BD';
  const form = document.getElementById('settingsForm');
  for (const key of [
    'pageName',
    'pageUrl',
    'pageId',
    'businessCategory',
    'serviceArea',
    'serviceChargeLabel',
    'serviceCharge',
    'paymentInfo',
    'supportPhone',
    'officeHours',
    'welcomeGreeting',
    'commentReplyTemplate'
  ]) {
    if (form.elements[key]) {
      form.elements[key].value = s[key] ?? '';
    }
  }
  document.getElementById('webhookUrlDisplay').textContent = `${window.location.origin}/webhook`;
}

document.getElementById('settingsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const payload = Object.fromEntries(fd.entries());
  const data = await apiFetch('/api/settings', {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
  state.settings = data.settings;
  renderSettings();
  showToast('সেটিংস সেভ হয়েছে');
});

function renderFaqs() {
  const list = document.getElementById('faqList');
  if (!state.faqs.length) {
    list.innerHTML = '<div class="muted">কোনো FAQ যোগ করা হয়নি।</div>';
    return;
  }
  list.innerHTML = state.faqs
    .map(
      (f) => `
      <div class="faq-item">
        <div>
          <strong>${escapeHtml(f.question)}</strong>
          <div class="muted">${escapeHtml(f.answer)}</div>
        </div>
        <button class="btn btn-ghost btn-sm" data-del-faq="${f.id}">✕</button>
      </div>`
    )
    .join('');

  list.querySelectorAll('[data-del-faq]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await apiFetch(`/api/faqs/${btn.dataset.delFaq}`, { method: 'DELETE' });
      state.faqs = state.faqs.filter((f) => f.id !== btn.dataset.delFaq);
      renderFaqs();
      showToast('FAQ ডিলিট করা হয়েছে');
    });
  });
}

document.getElementById('faqForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const data = await apiFetch('/api/faqs', {
    method: 'POST',
    body: JSON.stringify(Object.fromEntries(fd.entries()))
  });
  state.faqs.push(data.faq);
  e.target.reset();
  renderFaqs();
  showToast('নতুন FAQ যোগ হয়েছে');
});

// PIN Unlock
document.getElementById('pinForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const pin = document.getElementById('pinInput').value.trim();
  state.pin = pin;
  try {
    await loadDashboard();
    sessionStorage.setItem('uniresearch_admin_pin', pin);
    document.getElementById('pinOverlay').classList.add('hidden');
    document.getElementById('pinError').classList.add('hidden');
  } catch (err) {
    const errEl = document.getElementById('pinError');
    errEl.textContent = err.message;
    errEl.classList.remove('hidden');
  }
});

async function loadDashboard() {
  const data = await apiFetch('/api/bootstrap');
  state.settings = data.settings;
  state.services = data.services;
  state.faqs = data.faqs;
  state.orders = data.orders;
  state.integrations = data.integrations;
  document.getElementById('verifyTokenDisplay').textContent = data.webhookVerifyToken || '';

  renderStatusBadges();
  renderServices();
  renderOrders();
  renderSettings();
  renderFaqs();

  const chatLog = document.getElementById('chatLog');
  if (!chatLog.children.length) {
    appendChatBubble('bot', state.settings.welcomeGreeting || 'স্বাগতম!');
  }
}

async function init() {
  try {
    const auth = await fetch('/api/auth/status', {
      headers: state.pin ? { 'x-admin-pin': state.pin } : {}
    }).then((r) => r.json());

    if (auth.pinRequired && !auth.authenticated) {
      document.getElementById('pinOverlay').classList.remove('hidden');
      return;
    }
    await loadDashboard();
  } catch (err) {
    showToast(err.message);
  }
}

init();

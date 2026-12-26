const state = {
  pin: sessionStorage.getItem('uniresearch_admin_pin') || '',
  settings: {},
  products: [],
  orders: [],
  integrations: {},
  activeCategory: 'সব',
  chatSenderId: 'dashboard-tester-1'
};

const $ = (sel) => document.querySelector(sel);

function showToast(msg) {
  const toast = $('#toast');
  toast.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.add('hidden'), 2800);
}

async function api(url, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(state.pin ? { 'x-admin-pin': state.pin } : {}),
    ...(options.headers || {})
  };
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) {
      $('#pinOverlay').classList.remove('hidden');
    }
    throw new Error(data.error || 'রিকোয়েস্ট সফল হয়নি');
  }
  return data;
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function init() {
  setupTabs();
  setupModals();
  setupTester();
  setupSettingsForm();
  setupPinForm();

  try {
    const auth = await api('/api/auth/status');
    if (auth.pinRequired && !state.pin) {
      $('#pinOverlay').classList.remove('hidden');
      return;
    }
    await loadBootstrap();
  } catch (err) {
    showToast(err.message);
  }
}

async function loadBootstrap() {
  const data = await api('/api/admin/bootstrap');
  state.settings = data.settings;
  state.products = data.products;
  state.orders = data.orders;
  state.integrations = data.integrations;

  renderHeader();
  renderProducts();
  renderOrders();
  renderSettings();
}

function renderHeader() {
  $('#headerPageName').textContent = state.settings.pageName || 'UniResearch BD';
  $('#statTotalProducts').textContent = state.products.length;
  $('#statInStock').textContent = state.products.filter((p) => p.inStock).length;
  $('#statTotalOrders').textContent = state.orders.length;
  $('#statDeliveryCharge').textContent = `${state.settings.deliveryCharge ?? 0} ৳`;
  $('#ordersCountBadge').textContent = state.orders.length;

  const i = state.integrations;
  const badges = [
    { label: i.gemini ? 'Gemini AI: Live' : 'Gemini: Fallback', live: i.gemini },
    { label: i.facebook ? 'Meta API: Live' : 'Meta: Safe Log', live: i.facebook },
    { label: i.bulkSms ? 'SMS: Live' : 'SMS: Safe Log', live: i.bulkSms },
    { label: i.telegram ? 'Telegram: Live' : 'Telegram: Safe Log', live: i.telegram }
  ];
  $('#integrationBadges').innerHTML = badges
    .map((b) => `<span class="badge ${b.live ? 'live' : ''}">${b.label}</span>`)
    .join('');

  $('#webhookUrlPreview').textContent = `${window.location.origin}/webhook`;
  $('#verifyTokenPreview').textContent = i.verifyToken || 'uniresearchbd_verify_token_2026';
}

function setupTabs() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      $(`#tab-${btn.dataset.tab}`).classList.add('active');
    });
  });
}

function setupPinForm() {
  $('#pinForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pin = $('#pinInput').value.trim();
    const errEl = $('#pinError');
    errEl.classList.add('hidden');
    try {
      await api('/api/auth/verify', {
        method: 'POST',
        body: JSON.stringify({ pin })
      });
      state.pin = pin;
      sessionStorage.setItem('uniresearch_admin_pin', pin);
      $('#pinOverlay').classList.add('hidden');
      await loadBootstrap();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  });
}

function renderProducts() {
  const categories = ['সব', ...new Set(state.products.map((p) => p.category))];
  if (!categories.includes(state.activeCategory)) state.activeCategory = 'সব';

  $('#categoryFilters').innerHTML = categories
    .map(
      (cat) =>
        `<button class="chip ${cat === state.activeCategory ? 'active' : ''}" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`
    )
    .join('');

  $('#categoryFilters')
    .querySelectorAll('.chip')
    .forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeCategory = btn.dataset.cat;
        renderProducts();
      });
    });

  const filtered =
    state.activeCategory === 'সব'
      ? state.products
      : state.products.filter((p) => p.category === state.activeCategory);

  const byId = new Map(state.products.map((p) => [p.id, p]));

  $('#productsGrid').innerHTML = filtered
    .map((p) => {
      const alt = p.alternativeId ? byId.get(p.alternativeId) : null;
      return `
      <div class="product-card ${p.inStock ? '' : 'out-of-stock'}">
        <div class="product-top">
          <div>
            <span class="product-cat">${escapeHtml(p.category)}</span>
            <h3 class="product-name">${escapeHtml(p.name)}</h3>
          </div>
          <label class="switch" title="১ ক্লিকে চালু/বন্ধ করুন">
            <input type="checkbox" class="stock-toggle" data-id="${escapeHtml(p.id)}" ${p.inStock ? 'checked' : ''} />
            <span class="slider"></span>
          </label>
        </div>
        <div class="product-price">${p.price} টাকা / ${escapeHtml(p.unit)}</div>
        ${p.description ? `<p class="muted small">${escapeHtml(p.description)}</p>` : ''}
        <div class="alt-note">
          <strong>বন্ধ থাকলে বিকল্প:</strong> ${alt ? `${escapeHtml(alt.name)} (${alt.price} ৳)` : 'সেট করা নেই'}
        </div>
        <div class="product-actions">
          <span class="small ${p.inStock ? 'muted' : 'error-text'}">${p.inStock ? '✅ চালু আছে' : '⛔ বন্ধ আছে'}</span>
          <div>
            <button class="btn btn-ghost btn-sm edit-prod-btn" data-id="${escapeHtml(p.id)}">এডিট</button>
            <button class="btn btn-danger btn-sm del-prod-btn" data-id="${escapeHtml(p.id)}">ডিলিট</button>
          </div>
        </div>
      </div>`;
    })
    .join('');

  document.querySelectorAll('.stock-toggle').forEach((el) => {
    el.addEventListener('change', async () => {
      try {
        await api(`/api/admin/products/${el.dataset.id}/stock`, {
          method: 'PATCH',
          body: JSON.stringify({ inStock: el.checked })
        });
        await loadBootstrap();
        showToast(el.checked ? 'সার্ভিস On করা হয়েছে' : 'সার্ভিস Off করা হয়েছে (বিকল্প চালু)');
      } catch (err) {
        showToast(err.message);
      }
    });
  });

  document.querySelectorAll('.edit-prod-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prod = state.products.find((p) => p.id === btn.dataset.id);
      if (prod) openProductModal(prod);
    });
  });

  document.querySelectorAll('.del-prod-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('এই সার্ভিসটি ডিলিট করতে চান?')) return;
      try {
        await api(`/api/admin/products/${btn.dataset.id}`, { method: 'DELETE' });
        await loadBootstrap();
        showToast('সার্ভিস ডিলিট করা হয়েছে');
      } catch (err) {
        showToast(err.message);
      }
    });
  });
}

function populateAlternativeSelect(excludeId = '', selectedId = '') {
  const select = $('#prodAlternative');
  select.innerHTML =
    '<option value="">-- কোনো বিকল্প নেই --</option>' +
    state.products
      .filter((p) => p.id !== excludeId)
      .map(
        (p) =>
          `<option value="${escapeHtml(p.id)}" ${p.id === selectedId ? 'selected' : ''}>${escapeHtml(p.name)} (${p.price} ৳)</option>`
      )
      .join('');
}

function openProductModal(product = null) {
  $('#productModalTitle').textContent = product ? 'সার্ভিস / প্যাক এডিট করুন' : 'নতুন সার্ভিস / প্যাক যোগ করুন';
  $('#prodId').value = product ? product.id : '';
  $('#prodName').value = product ? product.name : '';
  $('#prodCategory').value = product ? product.category : 'থিসিস ও আর্কাইভ';
  $('#prodUnit').value = product ? product.unit : 'প্যাক';
  $('#prodPrice').value = product ? product.price : '';
  $('#prodAliases').value = product ? (product.aliases || []).join(', ') : '';
  $('#prodDesc').value = product ? product.description || '' : '';
  $('#prodInStock').checked = product ? Boolean(product.inStock) : true;
  populateAlternativeSelect(product ? product.id : '', product ? product.alternativeId : '');
  $('#productModal').classList.remove('hidden');
}

function setupModals() {
  $('#openAddProductBtn').addEventListener('click', () => openProductModal(null));
  $('#closeProductModal').addEventListener('click', () => $('#productModal').classList.add('hidden'));
  $('#cancelProductModal').addEventListener('click', () => $('#productModal').classList.add('hidden'));

  $('#productForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('#prodId').value.trim();
    const payload = {
      name: $('#prodName').value.trim(),
      category: $('#prodCategory').value.trim(),
      unit: $('#prodUnit').value.trim() || 'প্যাক',
      price: Number($('#prodPrice').value) || 0,
      alternativeId: $('#prodAlternative').value,
      aliases: $('#prodAliases').value,
      description: $('#prodDesc').value.trim(),
      inStock: $('#prodInStock').checked
    };

    try {
      if (id) {
        await api(`/api/admin/products/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        showToast('সার্ভিস আপডেট হয়েছে');
      } else {
        await api('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        showToast('নতুন সার্ভিস যোগ হয়েছে');
      }
      $('#productModal').classList.add('hidden');
      await loadBootstrap();
    } catch (err) {
      showToast(err.message);
    }
  });
}

function appendChatBubble(role, text) {
  const box = $('#chatMessages');
  const div = document.createElement('div');
  div.className = `chat-bubble ${role}`;
  div.textContent = text;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

async function sendTestChat(text) {
  appendChatBubble('user', text);
  try {
    const res = await api('/api/admin/test/chat', {
      method: 'POST',
      body: JSON.stringify({ senderId: state.chatSenderId, text })
    });
    appendChatBubble('bot', res.reply);
    if (res.order) {
      await loadBootstrap();
      showToast(`নতুন অর্ডার কনফার্ম হয়েছে (${res.order.id})`);
    } else if (res.handoff) {
      showToast('অ্যাডমিন Telegram হ্যান্ডঅফ অ্যালার্ট ট্রিগার হয়েছে');
    }
  } catch (err) {
    appendChatBubble('bot', `ত্রুটি: ${err.message}`);
  }
}

function setupTester() {
  $('#chatForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = $('#chatInput');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    await sendTestChat(text);
  });

  document.querySelectorAll('.quick-chat-btn').forEach((btn) => {
    btn.addEventListener('click', () => sendTestChat(btn.dataset.msg));
  });

  $('#resetChatBtn').addEventListener('click', async () => {
    await api('/api/admin/test/chat', {
      method: 'POST',
      body: JSON.stringify({ senderId: state.chatSenderId, reset: true })
    });
    $('#chatMessages').innerHTML =
      '<div class="chat-bubble bot">চ্যাট সেশন রিসেট করা হয়েছে। নতুন করে টেস্ট শুরু করুন!</div>';
    showToast('চ্যাট রিসেট হয়েছে');
  });

  document.querySelectorAll('.quick-comment-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      $('#commentInput').value = btn.dataset.msg;
      $('#commentForm').requestSubmit();
    });
  });

  $('#commentForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const message = $('#commentInput').value.trim();
    const senderName = $('#commentSender').value.trim() || 'শিক্ষার্থী';
    if (!message) return;

    try {
      const res = await api('/api/admin/test/comment', {
        method: 'POST',
        body: JSON.stringify({ message, senderName })
      });
      const box = $('#commentResult');
      box.classList.remove('hidden', 'spam');
      if (res.isSpam) {
        box.classList.add('spam');
        box.innerHTML = `<strong>🚫 অ্যাকশন: অটো-হাইড (Spam/Negative)</strong>\nকারণ: ${escapeHtml(res.reason)}\n\nএই কমেন্টটি ফেসবুক পোস্ট থেকে অটোমেটিক হাইড করে দেওয়া হবে।`;
      } else {
        box.innerHTML =
          `<strong>✅ অ্যাকশন: পাবলিক রিপ্লাই + ইনবক্স Private Reply</strong>\n\n` +
          `<strong>📢 পাবলিক কমেন্ট রিপ্লাই:</strong>\n${escapeHtml(res.publicReply)}\n\n` +
          `<strong>📩 ইনবক্স Private Reply (মেনুসহ):</strong>\n${escapeHtml(res.privateReply)}`;
      }
    } catch (err) {
      showToast(err.message);
    }
  });
}

function renderOrders() {
  const container = $('#ordersList');
  if (!state.orders.length) {
    container.innerHTML =
      '<div class="card muted">এখনো কোনো অর্ডার আসেনি। "লাইভ বট টেস্টার" ট্যাব থেকে একটি টেস্ট অর্ডার করে দেখতে পারেন!</div>';
    return;
  }

  const statuses = ['Pending', 'Confirmed', 'On the Way', 'Delivered', 'Cancelled'];

  container.innerHTML = state.orders
    .map((o) => {
      const itemsHtml = (o.items || [])
        .map((i) => `• ${escapeHtml(i.name)} × ${i.qty} = ${i.price * i.qty} টাকা`)
        .join('<br/>');
      return `
      <div class="order-card">
        <div class="order-head">
          <div>
            <strong>${escapeHtml(o.id)}</strong>
            <span class="muted small"> • ${new Date(o.createdAt).toLocaleString('bn-BD')}</span>
          </div>
          <select class="order-status-select" data-id="${escapeHtml(o.id)}" style="width:auto">
            ${statuses
              .map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${s}</option>`)
              .join('')}
          </select>
        </div>
        <div class="order-meta">
          <div><strong>👤 নাম:</strong> ${escapeHtml(o.customerName)}</div>
          <div><strong>📞 ফোন:</strong> ${escapeHtml(o.phone)}</div>
          <div><strong>🎓 বিশ্ববিদ্যালয়/ঠিকানা:</strong> ${escapeHtml(o.address)}</div>
          <div><strong>⏰ সময়:</strong> ${escapeHtml(o.deliveryTime)}</div>
        </div>
        <div class="order-items">
          ${itemsHtml}
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:8px 0" />
          <strong>সাবটোটাল:</strong> ${o.subtotal} ৳ | <strong>ডেলিভারি/প্রসেসিং:</strong> ${o.deliveryCharge} ৳ | <strong>মোট বিল: ${o.total} টাকা</strong>
        </div>
      </div>`;
    })
    .join('');

  document.querySelectorAll('.order-status-select').forEach((sel) => {
    sel.addEventListener('change', async () => {
      try {
        await api(`/api/admin/orders/${sel.dataset.id}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: sel.value })
        });
        await loadBootstrap();
        showToast(`অর্ডার ${sel.dataset.id} স্ট্যাটাস আপডেট হয়েছে`);
      } catch (err) {
        showToast(err.message);
      }
    });
  });

  $('#refreshOrdersBtn').onclick = () => loadBootstrap().then(() => showToast('অর্ডার লিস্ট রিফ্রেশ হয়েছে'));
}

function renderSettings() {
  const s = state.settings;
  $('#setPageName').value = s.pageName || '';
  $('#setPageId').value = s.pageId || '';
  $('#setPageUrl').value = s.pageUrl || '';
  $('#setWebsite').value = s.website || '';
  $('#setBusinessCategory').value = s.businessCategory || '';
  $('#setDeliveryArea').value = s.deliveryArea || '';
  $('#setDeliveryCharge').value = s.deliveryCharge ?? 0;
  $('#setSupportHours').value = s.supportHours || '';
  $('#setWelcomeNote').value = s.welcomeNote || '';
}

function setupSettingsForm() {
  $('#settingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          pageName: $('#setPageName').value.trim(),
          pageId: $('#setPageId').value.trim(),
          pageUrl: $('#setPageUrl').value.trim(),
          website: $('#setWebsite').value.trim(),
          businessCategory: $('#setBusinessCategory').value.trim(),
          deliveryArea: $('#setDeliveryArea').value.trim(),
          deliveryCharge: Number($('#setDeliveryCharge').value) || 0,
          supportHours: $('#setSupportHours').value.trim(),
          welcomeNote: $('#setWelcomeNote').value.trim()
        })
      });
      await loadBootstrap();
      showToast('সেটিংস সেভ করা হয়েছে');
    } catch (err) {
      showToast(err.message);
    }
  });
}

init();

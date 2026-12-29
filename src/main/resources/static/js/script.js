// PrintFlow TPS — Connected Frontend (Stationery Sync Spring Boot + MySQL API)
const $ = id => document.getElementById(id);

let prefs = JSON.parse(localStorage.getItem('pf_prefs') || 'null') || {
  name: 'PrintFlow TPS',
  currency: 'Rs.',
  apiBase: ''
};
let authHeader = sessionStorage.getItem('pf_auth') || '';
let currentUser = JSON.parse(sessionStorage.getItem('pf_user') || 'null');

let activeTariffs = [];
let allTariffs = [];
let allDiscounts = [];
let orders = [];
let cart = []; // [{ tariffId, quantity }]
let lastQuote = { items: [], totalAmount: 0 };

const apiUrl = path => {
  const base = (prefs.apiBase || '').trim().replace(/\/+$/, '');
  return `${base}${path}`;
};

const cash = n => `${prefs.currency || 'Rs.'} ${Number(n || 0).toLocaleString('en-PK', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
})}`;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

const fmtDate = ts => {
  if (!ts) return '—';
  return String(ts).replace('T', ' ').slice(0, 16);
};

const isToday = ts => {
  if (!ts) return false;
  const today = new Date().toISOString().slice(0, 10);
  return String(ts).slice(0, 10) === today;
};

const tariffLabel = t => {
  if (!t) return 'Unknown service';
  return `${t.serviceType} · ${t.paperSize} · ${t.colorMode} (${cash(t.unitRate)})`;
};

const itemSummary = items => {
  if (!items || !items.length) return '0 items';
  if (items.length === 1) {
    const i = items[0];
    return `${i.serviceType || 'Tariff #' + i.tariffId} × ${i.quantity}`;
  }
  return `${items.length} items`;
};

function toast(msg) {
  $('toast').textContent = msg;
  $('toast').classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => $('toast').classList.remove('show'), 2800);
}

function pill(status) {
  const c = String(status || '').toLowerCase();
  return `<span class="pill ${c}">${esc(status)}</span>`;
}

function emptyRow(cols, msg) {
  return `<tr><td colspan="${cols}" style="text-align:center;padding:24px;color:#aaa">${esc(msg)}</td></tr>`;
}

async function apiFetch(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (authHeader) headers['Authorization'] = authHeader;
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(apiUrl(path), { ...options, headers });
  if (res.status === 401 && path !== '/api/auth/me') {
    logout('Session expired. Please sign in again.');
    throw new Error('Unauthorized');
  }
  if (!res.ok) {
    let errMsg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data.message) errMsg = data.message;
    } catch (_) {}
    throw new Error(errMsg);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

// --- AUTH ---
function updateUserUI() {
  if (!currentUser) {
    $('userName').textContent = 'Not signed in';
    $('userRole').textContent = '—';
    $('userAvatar').textContent = 'PF';
    $('headerAvatar').textContent = 'PF';
    $('welcomeHeading').textContent = 'Welcome back ✦';
    return;
  }
  const initials = currentUser.username.slice(0, 2).toUpperCase();
  $('userName').textContent = currentUser.username;
  $('userRole').textContent = currentUser.isAdmin ? 'Admin' : 'Operator';
  $('userAvatar').textContent = initials;
  $('headerAvatar').textContent = initials;
  $('welcomeHeading').textContent = `Good day, ${currentUser.username} ✦`;

  const adminOnly = currentUser.isAdmin;
  $('newTariffBtn').style.display = adminOnly ? '' : 'none';
  $('newDiscountBtn').style.display = adminOnly ? '' : 'none';
  $('adminNotice').textContent = adminOnly
    ? 'ⓘ Admin mode: you can create, edit, and deactivate tariffs and discount rules.'
    : 'ⓘ Operator mode: read-only view. Sign in as admin to edit tariffs or discount rules.';
}

async function login(username, password) {
  const token = 'Basic ' + btoa(`${username}:${password}`);
  const prevAuth = authHeader;
  authHeader = token;
  try {
    const user = await apiFetch('/api/auth/me');
    currentUser = user;
    sessionStorage.setItem('pf_auth', authHeader);
    sessionStorage.setItem('pf_user', JSON.stringify(user));
    $('loginOverlay').classList.add('hidden');
    $('loginError').hidden = true;
    updateUserUI();
    await loadAllData();
    toast(`Signed in as ${user.username}`);
  } catch (err) {
    authHeader = prevAuth;
    $('loginError').textContent = err.message || 'Invalid username or password';
    $('loginError').hidden = false;
  }
}

function logout(msg) {
  authHeader = '';
  currentUser = null;
  sessionStorage.removeItem('pf_auth');
  sessionStorage.removeItem('pf_user');
  $('loginOverlay').classList.remove('hidden');
  updateUserUI();
  if (msg) {
    $('loginError').textContent = msg;
    $('loginError').hidden = false;
  }
}

// --- DATA LOADING ---
async function loadAllData() {
  try {
    const [activeT, allT, allD, orderList] = await Promise.all([
      apiFetch('/api/tariffs'),
      apiFetch('/api/tariffs/all'),
      apiFetch('/api/discounts/all'),
      apiFetch('/api/orders?all=true')
    ]);
    activeTariffs = activeT || [];
    allTariffs = allT || [];
    allDiscounts = allD || [];
    orders = orderList || [];
    populateTariffSelects();
    renderAll();
    updateCalculator();
  } catch (err) {
    toast(err.message);
  }
}

function populateTariffSelects() {
  const opts = activeTariffs.map(t => `<option value="${t.tariffId}">${esc(tariffLabel(t))}</option>`).join('');
  $('orderTariff').innerHTML = opts || '<option value="">No active tariffs</option>';
  $('calcTariff').innerHTML = opts || '<option value="">No active tariffs</option>';
}

// --- RENDERING ---
function renderAll() {
  renderDashboard();
  renderCart();
  renderOrdersTable(orders);
  renderTariffsTable();
  renderDiscountsTable();
  renderReports();
}

function renderDashboard() {
  const todayRev = orders
    .filter(o => o.status === 'COMPLETED' && isToday(o.orderTimestamp))
    .reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
  const completedCount = orders.filter(o => o.status === 'COMPLETED').length;
  const cancelledCount = orders.filter(o => o.status === 'CANCELLED').length;

  $('statOrders').textContent = orders.length;
  $('statRevenue').textContent = cash(todayRev);
  $('statTariffs').textContent = activeTariffs.length;
  $('statCancelled').textContent = cancelledCount;

  $('recent').innerHTML = orders.slice(0, 5).map(o => `
    <tr>
      <td class="oid">#${o.orderId}</td>
      <td>${esc(itemSummary(o.items))}</td>
      <td>${esc(fmtDate(o.orderTimestamp))}</td>
      <td class="amount">${cash(o.totalAmount)}</td>
      <td>${pill(o.status)}</td>
    </tr>
  `).join('') || emptyRow(5, 'No orders recorded yet');

  const statuses = [
    { label: 'COMPLETED', count: completedCount },
    { label: 'CANCELLED', count: cancelledCount }
  ];
  $('statusSummary').innerHTML = statuses.map(s => `
    <div>
      <div class="statusline"><span>${s.label}</span><b>${s.count}</b></div>
      <div class="track"><i style="width:${orders.length ? (s.count / orders.length) * 100 : 0}%"></i></div>
    </div>
  `).join('');
}

function renderOrdersTable(list) {
  const statusFilter = $('filterStatus').value;
  const filtered = statusFilter ? list.filter(o => o.status === statusFilter) : list;
  $('ordersTable').innerHTML = filtered.map(o => `
    <tr>
      <td class="oid">#${o.orderId}</td>
      <td>${esc(itemSummary(o.items))}</td>
      <td>${esc(fmtDate(o.orderTimestamp))}</td>
      <td>${esc(o.paymentMode)}</td>
      <td class="amount">${cash(o.totalAmount)}</td>
      <td>
        ${pill(o.status)}
        <button class="link" data-view-order="${o.orderId}" style="margin-left:8px">Receipt</button>
        ${o.status === 'COMPLETED' ? `<button class="danger-btn" data-cancel-order="${o.orderId}" style="margin-left:8px">Cancel</button>` : ''}
      </td>
    </tr>
  `).join('') || emptyRow(6, 'No matching orders found');
}

function renderCart() {
  if (!cart.length) {
    $('cartBody').innerHTML = emptyRow(7, 'No items in cart yet. Add a service above.');
    $('estItemsCount').textContent = '0';
    $('estTotal').textContent = cash(0);
    $('estHint').textContent = 'Add items to calculate exact total with active discount rules.';
    return;
  }

  $('cartBody').innerHTML = lastQuote.items.map((item, idx) => `
    <tr>
      <td class="person">${esc(item.serviceType || 'Tariff #' + item.tariffId)}</td>
      <td>${esc(item.paperSize || '—')} / ${esc(item.colorMode || '—')}</td>
      <td>${item.quantity}</td>
      <td>${cash(item.unitRate)}</td>
      <td class="green">${Number(item.discountPct || 0)}%</td>
      <td class="amount">${cash(item.subtotal)}</td>
      <td><button type="button" class="danger-btn" data-remove-cart="${idx}">Remove</button></td>
    </tr>
  `).join('');

  $('estItemsCount').textContent = String(cart.length);
  $('estTotal').textContent = cash(lastQuote.totalAmount);
  $('estHint').textContent = 'Live quote verified by backend pricing service.';
}

async function refreshCartQuote() {
  if (!cart.length) {
    lastQuote = { items: [], totalAmount: 0 };
    renderCart();
    return;
  }
  try {
    lastQuote = await apiFetch('/api/price', {
      method: 'POST',
      body: JSON.stringify({ items: cart })
    });
    renderCart();
  } catch (err) {
    toast(err.message);
  }
}

async function updateCalculator() {
  const tariffId = Number($('calcTariff').value);
  const quantity = Math.max(1, Number($('calcQty').value) || 1);
  if (!tariffId) {
    $('calcTotal').textContent = cash(0);
    $('calcRate').textContent = cash(0);
    $('calcDisc').textContent = '0%';
    $('calcGross').textContent = cash(0);
    return;
  }
  try {
    const res = await apiFetch('/api/price', {
      method: 'POST',
      body: JSON.stringify({ items: [{ tariffId, quantity }] })
    });
    const item = res.items[0];
    const gross = Number(item.unitRate) * item.quantity;
    $('calcTotal').textContent = cash(res.totalAmount);
    $('calcRate').textContent = cash(item.unitRate);
    $('calcDisc').textContent = `${Number(item.discountPct || 0)}%`;
    $('calcGross').textContent = cash(gross);
  } catch (err) {
    toast(err.message);
  }
}

function renderTariffsTable() {
  const isAdmin = currentUser?.isAdmin;
  $('tariffsTable').innerHTML = allTariffs.map(t => `
    <tr>
      <td class="oid">#${t.tariffId}</td>
      <td class="person">${esc(t.serviceType)}</td>
      <td>${esc(t.paperSize)}</td>
      <td>${esc(t.colorMode)}</td>
      <td class="amount">${cash(t.unitRate)}</td>
      <td><span class="pill ${t.isActive ? 'active-pill' : 'inactive'}">${t.isActive ? 'ACTIVE' : 'INACTIVE'}</span></td>
      <td>${isAdmin ? `<button class="link" data-edit-tariff="${t.tariffId}">Edit</button>` : '—'}</td>
    </tr>
  `).join('') || emptyRow(7, 'No tariffs configured');
}

function renderDiscountsTable() {
  const isAdmin = currentUser?.isAdmin;
  $('discountsTable').innerHTML = allDiscounts.map(d => `
    <tr>
      <td class="oid">#${d.ruleId}</td>
      <td class="person">${esc(d.serviceType)}</td>
      <td>${d.minQuantity}</td>
      <td class="green amount">${Number(d.discountPct)}%</td>
      <td><span class="pill ${d.isActive ? 'active-pill' : 'inactive'}">${d.isActive ? 'ACTIVE' : 'INACTIVE'}</span></td>
      <td>${isAdmin ? `<button class="link" data-edit-discount="${d.ruleId}">Edit</button>` : '—'}</td>
    </tr>
  `).join('') || emptyRow(6, 'No discount rules configured');
}

function renderReports() {
  const completed = orders.filter(o => o.status === 'COMPLETED');
  const cancelled = orders.filter(o => o.status === 'CANCELLED');
  const totalSales = completed.reduce((s, o) => s + Number(o.totalAmount || 0), 0);

  $('repOrders').textContent = orders.length;
  $('repSales').textContent = cash(totalSales);
  $('repAverage').textContent = cash(completed.length ? totalSales / completed.length : 0);
  $('repCancelled').textContent = cancelled.length;

  const counts = {};
  completed.forEach(o => {
    (o.items || []).forEach(i => {
      const k = i.serviceType || 'Tariff #' + i.tariffId;
      counts[k] = (counts[k] || 0) + Number(i.quantity || 0);
    });
  });
  const entries = Object.entries(counts);
  const max = Math.max(1, ...entries.map(([, v]) => v));
  $('breakdown').innerHTML = entries.map(([s, n]) => `
    <div>
      <div class="statusline"><span>${esc(s)}</span><b>${n} units</b></div>
      <div class="track"><i style="width:${(n / max) * 100}%"></i></div>
    </div>
  `).join('') || '<p class="muted">No completed items yet.</p>';
}

function openReceiptModal(order) {
  $('detailTitle').textContent = `Order #${order.orderId} receipt`;
  const rows = (order.items || []).map(i => `
    <div class="detailrow">
      <small>${esc(i.serviceType || 'Tariff #' + i.tariffId)} · ${esc(i.paperSize || '—')} · ${esc(i.colorMode || '—')}</small>
      <b>${i.quantity} × ${cash(i.unitRate)} (${Number(i.discountPct || 0)}% off) = ${cash(i.subtotal)}</b>
    </div>
  `).join('');
  $('detailBody').innerHTML = `
    <div class="detailrow"><small>Date / Time</small><b>${esc(fmtDate(order.orderTimestamp))}</b></div>
    <div class="detailrow"><small>Payment / Status</small><b>${esc(order.paymentMode)} · ${esc(order.status)}</b></div>
    <hr>
    ${rows}
    <div class="total" style="margin-top:14px"><span>Total amount</span><b>${cash(order.totalAmount)}</b></div>
    ${order.status === 'COMPLETED' ? `<button class="danger-btn fullbtn" style="margin-top:14px;padding:10px" data-cancel-order="${order.orderId}">Cancel this order</button>` : ''}
  `;
  $('detail').showModal();
}

async function checkHealth() {
  try {
    const res = await fetch(apiUrl('/api/health'));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    $('healthStatus').textContent = '✓ Backend API connected';
  } catch (err) {
    $('healthStatus').textContent = '○ Backend API unreachable';
  }
}

function renderSettings() {
  $('shopName').value = prefs.name || 'PrintFlow TPS';
  $('currency').value = prefs.currency || 'Rs.';
  $('apiBaseUrl').value = prefs.apiBase || '';
  document.title = prefs.name || 'PrintFlow TPS';
}

function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === id));
  document.querySelectorAll('.nav').forEach(b => b.classList.toggle('active', b.dataset.page === id));
  $('crumb').textContent = document.querySelector(`[data-page="${id}"]`)?.textContent.trim() || id;
  $('sidebar').classList.remove('open');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// --- EVENTS ---
$('loginForm').addEventListener('submit', e => {
  e.preventDefault();
  login($('loginUser').value.trim(), $('loginPass').value);
});

$('logoutBtn').addEventListener('click', () => logout());
$('menu').onclick = () => $('sidebar').classList.toggle('open');
$('closeDetail').onclick = () => $('detail').close();
$('closeTariff').onclick = () => $('tariffDialog').close();
$('cancelTariffBtn').onclick = () => $('tariffDialog').close();
$('closeDiscount').onclick = () => $('discountDialog').close();
$('cancelDiscountBtn').onclick = () => $('discountDialog').close();

document.addEventListener('click', async e => {
  const nav = e.target.closest('[data-page]');
  if (nav) showPage(nav.dataset.page);

  const goto = e.target.closest('[data-goto]');
  if (goto) showPage(goto.dataset.goto);

  const removeCart = e.target.closest('[data-remove-cart]');
  if (removeCart) {
    cart.splice(Number(removeCart.dataset.removeCart), 1);
    await refreshCartQuote();
  }

  const viewOrder = e.target.closest('[data-view-order]');
  if (viewOrder) {
    const id = Number(viewOrder.dataset.viewOrder);
    try {
      const order = await apiFetch(`/api/orders/${id}`);
      openReceiptModal(order);
    } catch (err) {
      toast(err.message);
    }
  }

  const cancelOrder = e.target.closest('[data-cancel-order]');
  if (cancelOrder) {
    const id = Number(cancelOrder.dataset.cancelOrder);
    if (!confirm(`Cancel order #${id}? The row will be kept with status CANCELLED.`)) return;
    try {
      await apiFetch(`/api/orders/${id}/cancel`, { method: 'PUT' });
      if ($('detail').open) $('detail').close();
      await loadAllData();
      toast(`Order #${id} cancelled`);
    } catch (err) {
      toast(err.message);
    }
  }

  const editTariff = e.target.closest('[data-edit-tariff]');
  if (editTariff) {
    const t = allTariffs.find(x => x.tariffId === Number(editTariff.dataset.editTariff));
    if (!t) return;
    $('tariffDialogTitle').textContent = `Edit tariff #${t.tariffId}`;
    $('tId').value = t.tariffId;
    $('tService').value = t.serviceType;
    $('tSize').value = t.paperSize;
    $('tColor').value = t.colorMode;
    $('tRate').value = t.unitRate;
    $('tActive').checked = Boolean(t.isActive);
    $('tariffDialog').showModal();
  }

  const editDiscount = e.target.closest('[data-edit-discount]');
  if (editDiscount) {
    const d = allDiscounts.find(x => x.ruleId === Number(editDiscount.dataset.editDiscount));
    if (!d) return;
    $('discountDialogTitle').textContent = `Edit discount rule #${d.ruleId}`;
    $('dId').value = d.ruleId;
    $('dService').value = d.serviceType;
    $('dMinQty').value = d.minQuantity;
    $('dPct').value = d.discountPct;
    $('dActive').checked = Boolean(d.isActive);
    $('discountDialog').showModal();
  }
});

$('addItemBtn').onclick = async () => {
  const tariffId = Number($('orderTariff').value);
  const quantity = Math.max(1, Number($('orderQty').value) || 1);
  if (!tariffId) return toast('No active tariff selected');
  const existing = cart.find(i => i.tariffId === tariffId);
  if (existing) existing.quantity += quantity;
  else cart.push({ tariffId, quantity });
  await refreshCartQuote();
};

$('clearCartBtn').onclick = async () => {
  cart = [];
  await refreshCartQuote();
};

$('submitOrderBtn').onclick = async () => {
  if (!cart.length) return toast('Add at least one item before placing an order');
  try {
    const created = await apiFetch('/api/orders', {
      method: 'POST',
      body: JSON.stringify({ items: cart })
    });
    cart = [];
    lastQuote = { items: [], totalAmount: 0 };
    await loadAllData();
    openReceiptModal(created);
    toast(`Order #${created.orderId} saved!`);
  } catch (err) {
    toast(err.message);
  }
};

$('calcTariff').onchange = updateCalculator;
$('calcQty').oninput = updateCalculator;
$('calcToOrderBtn').onclick = async () => {
  const tariffId = Number($('calcTariff').value);
  const quantity = Math.max(1, Number($('calcQty').value) || 1);
  if (!tariffId) return;
  const existing = cart.find(i => i.tariffId === tariffId);
  if (existing) existing.quantity += quantity;
  else cart.push({ tariffId, quantity });
  await refreshCartQuote();
  showPage('new-order');
};

$('applyOrderFilter').onclick = async () => {
  const idRaw = $('orderSearch').value.trim().replace(/^#/, '');
  const dateRaw = $('orderDate').value;
  try {
    let list;
    if (idRaw) {
      const one = await apiFetch(`/api/orders/${encodeURIComponent(idRaw)}`);
      list = [one];
    } else if (dateRaw) {
      list = await apiFetch(`/api/orders?date=${encodeURIComponent(dateRaw)}`);
    } else {
      list = await apiFetch('/api/orders?all=true');
    }
    renderOrdersTable(list);
  } catch (err) {
    toast(err.message);
    renderOrdersTable([]);
  }
};

$('showAllOrders').onclick = async () => {
  $('orderSearch').value = '';
  $('orderDate').value = '';
  $('filterStatus').value = '';
  await loadAllData();
};

$('filterStatus').onchange = () => renderOrdersTable(orders);

$('globalSearch').addEventListener('keydown', e => {
  if (e.key === 'Enter' && $('globalSearch').value.trim()) {
    showPage('orders');
    $('orderSearch').value = $('globalSearch').value.trim();
    $('applyOrderFilter').click();
  }
});

$('newTariffBtn').onclick = () => {
  $('tariffDialogTitle').textContent = 'Add tariff';
  $('tariffForm').reset();
  $('tId').value = '';
  $('tActive').checked = true;
  $('tariffDialog').showModal();
};

$('tariffForm').onsubmit = async e => {
  e.preventDefault();
  const id = $('tId').value;
  const body = {
    serviceType: $('tService').value.trim().toUpperCase(),
    paperSize: $('tSize').value.trim().toUpperCase(),
    colorMode: $('tColor').value.trim().toUpperCase(),
    unitRate: Number($('tRate').value),
    isActive: $('tActive').checked
  };
  try {
    await apiFetch(id ? `/api/tariffs/${id}` : '/api/tariffs', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(body)
    });
    $('tariffDialog').close();
    await loadAllData();
    toast(id ? 'Tariff updated' : 'Tariff created');
  } catch (err) {
    toast(err.message);
  }
};

$('newDiscountBtn').onclick = () => {
  $('discountDialogTitle').textContent = 'Add discount rule';
  $('discountForm').reset();
  $('dId').value = '';
  $('dActive').checked = true;
  $('discountDialog').showModal();
};

$('discountForm').onsubmit = async e => {
  e.preventDefault();
  const id = $('dId').value;
  const body = {
    serviceType: $('dService').value.trim().toUpperCase(),
    minQuantity: Number($('dMinQty').value),
    discountPct: Number($('dPct').value),
    isActive: $('dActive').checked
  };
  try {
    await apiFetch(id ? `/api/discounts/${id}` : '/api/discounts', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(body)
    });
    $('discountDialog').close();
    await loadAllData();
    toast(id ? 'Discount rule updated' : 'Discount rule created');
  } catch (err) {
    toast(err.message);
  }
};

$('export').onclick = () => {
  const data = [
    ['Order ID', 'Timestamp', 'Payment Mode', 'Status', 'Total Amount'],
    ...orders.map(o => [o.orderId, fmtDate(o.orderTimestamp), o.paymentMode, o.status, o.totalAmount])
  ];
  const csv = data.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = 'printflow-orders-report.csv';
  a.click();
  URL.revokeObjectURL(a.href);
  toast('CSV report exported');
};

$('settingsForm').onsubmit = e => {
  e.preventDefault();
  prefs = {
    name: $('shopName').value.trim() || 'PrintFlow TPS',
    currency: $('currency').value,
    apiBase: $('apiBaseUrl').value.trim()
  };
  localStorage.setItem('pf_prefs', JSON.stringify(prefs));
  renderSettings();
  renderAll();
  updateCalculator();
  checkHealth();
  toast('Settings saved');
};

$('recheckHealth').onclick = checkHealth;

$('help').onclick = () => alert(
  'PrintFlow TPS Quick Guide\n' +
  '1. Sign in as operator (op123) or admin (admin123).\n' +
  '2. Create multi-item orders in "New Order (TPS)" — prices & bulk discounts come live from the backend.\n' +
  '3. Search, view receipts, or cancel orders in "Orders" (rows are preserved in MySQL).\n' +
  '4. Admins can add/edit tariffs & discount rules under "Tariffs & Discounts".'
);

// --- INIT ---
document.addEventListener('DOMContentLoaded', async () => {
  renderSettings();
  updateUserUI();
  checkHealth();
  if (authHeader && currentUser) {
    $('loginOverlay').classList.add('hidden');
    await loadAllData();
  }
});

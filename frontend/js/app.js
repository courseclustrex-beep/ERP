/*────────────────────────────────────
  STATE
────────────────────────────────────*/
let currentBill = newBillObj();
let heldBills = [];
let selectedPayMethod = 'cash';

let products = [
  { id:1, name:'Cotton T-Shirt',  category:'Men',   size:'L',  price:599,  stock:45, sku:'TS001' },
  { id:2, name:'Denim Jeans',     category:'Men',   size:'32', price:1299, stock:32, sku:'DJ002' },
  { id:3, name:'Summer Dress',    category:'Women', size:'M',  price:1899, stock:28, sku:'SD003' },
  { id:4, name:'Kids T-Shirt',    category:'Kids',  size:'4Y', price:399,  stock:12, sku:'KT004' },
  { id:5, name:'Formal Shirt',    category:'Men',   size:'40', price:899,  stock:20, sku:'FS005' },
  { id:6, name:'Kurti Set',       category:'Women', size:'M',  price:1499, stock:18, sku:'KS006' },
  { id:7, name:'Kids Frock',      category:'Kids',  size:'6Y', price:649,  stock:9,  sku:'KF007' },
  { id:8, name:'Chinos',          category:'Men',   size:'34', price:1099, stock:3,  sku:'CH008' },
];

let customers = [
  { id:1, name:'Rajesh Kumar',  phone:'9876543210', email:'rajesh@email.com',  tier:'Gold',    points:1250, credit:500 },
  { id:2, name:'Priya Sharma',  phone:'9876543211', email:'priya@email.com',   tier:'Silver',  points:750,  credit:200 },
  { id:3, name:'Anil Mehta',    phone:'9876543212', email:'anil@email.com',    tier:'Regular', points:200,  credit:0   },
];

let vendors = [
  { id:1, name:'Fashion Export Ltd',  contact:'Rahul Mehta', phone:'9988776655' },
  { id:2, name:'Textile House India', contact:'Nisha Roy',   phone:'9977665544' },
];

let transactions = [
  { invoice:'INV-2025-001', customer:'Rajesh Kumar', customerPhone:'9876543210', amount:1994, status:'Completed', date:'2025-02-17' },
  { invoice:'INV-2025-002', customer:'Priya Sharma', customerPhone:'9876543211', amount:2728, status:'Completed', date:'2025-02-17' },
  { invoice:'INV-2025-003', customer:'Walk-in', amount:599, status:'Completed', date:'2025-02-18' },
];
let returnRequests = [];
let purchaseOrders = [];
let poDraftLines = [];
let requisitions = [];
let vendorDocuments = [];
let vendorCommunications = [];

const STORAGE_KEY = 'elite-fashion-erp-state-v1';
const DEFAULT_SETTINGS = {
  cgstRate: 2.5,
  sgstRate: 2.5,
  storeName: 'Elite Fashion Boutique',
  storeGST: '27AABCU9603R1ZM',
  storeAddr: '123 Fashion Street, Mumbai – 400001',
  storeMobile: '+91 98765 43210',
  printPaperSize: 'receipt',
  logoDataUrl: '',
  bannerDataUrl: '',
};
let settings = { ...DEFAULT_SETTINGS };
let offlineHandlersBound = false;
const TARGET_TEST_ROWS = 100;
let editProductId = null;
let editCustomerId = null;
let editVendorId = null;
let qrScannerStream = null;
let qrScanLoopHandle = 0;
let qrScanCanvas = null;
let qrScanCtx = null;

function safeParseJSON(value) {
  try { return JSON.parse(value); } catch (_) { return null; }
}

function loadPersistedState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return;
  const state = safeParseJSON(raw);
  if (!state || typeof state !== 'object') return;

  if (Array.isArray(state.products)) products = state.products;
  if (Array.isArray(state.customers)) customers = state.customers;
  if (Array.isArray(state.vendors)) vendors = state.vendors;
  if (Array.isArray(state.transactions)) transactions = state.transactions;
  if (Array.isArray(state.returnRequests)) returnRequests = state.returnRequests;
  if (Array.isArray(state.purchaseOrders)) purchaseOrders = state.purchaseOrders;
  if (Array.isArray(state.requisitions)) requisitions = state.requisitions;
  if (Array.isArray(state.vendorDocuments)) vendorDocuments = state.vendorDocuments;
  if (Array.isArray(state.vendorCommunications)) vendorCommunications = state.vendorCommunications;
  if (Array.isArray(state.heldBills)) heldBills = state.heldBills;
  if (state.currentBill && typeof state.currentBill === 'object') currentBill = { ...newBillObj(), ...state.currentBill };
  if (typeof state.selectedPayMethod === 'string') selectedPayMethod = state.selectedPayMethod;
  if (state.settings && typeof state.settings === 'object') settings = { ...DEFAULT_SETTINGS, ...state.settings };
}

function persistState() {
  const state = {
    products,
    customers,
    vendors,
    transactions,
    returnRequests,
    purchaseOrders,
    requisitions,
    vendorDocuments,
    vendorCommunications,
    heldBills,
    currentBill,
    selectedPayMethod,
    settings,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (_) {
    // Ignore localStorage quota and serialization errors.
  }
}

function padNum(value, size = 4) {
  return String(value).padStart(size, '0');
}

function pickFrom(list, index) {
  return list[index % list.length];
}

function ensureTestDataRows(target = TARGET_TEST_ROWS) {
  const categories = ['Men', 'Women', 'Kids'];
  const sizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
  const productNames = ['Classic Tee', 'Denim Fit', 'Summer Dress', 'Linen Shirt', 'Track Pant', 'Ethnic Kurti', 'Kids Set', 'Blazer'];
  const firstNames = ['Aarav', 'Vihaan', 'Aditya', 'Anaya', 'Diya', 'Isha', 'Kabir', 'Riya', 'Rahul', 'Priya'];
  const lastNames = ['Sharma', 'Mehta', 'Patel', 'Verma', 'Kapoor', 'Nair', 'Das', 'Singh'];
  const vendorPrefixes = ['Style', 'Urban', 'Cotton', 'Heritage', 'Trend', 'Prime', 'Nova', 'Vogue'];
  const vendorSuffixes = ['Textiles', 'Exports', 'Fashions', 'Supplies', 'Apparels', 'Garments'];

  let nextProductId = Math.max(0, ...products.map(p => Number(p.id) || 0));
  for (let i = products.length + 1; i <= target; i++) {
    nextProductId += 1;
    const cat = pickFrom(categories, i);
    const price = 250 + ((i * 37) % 3000);
    const stock = 1 + ((i * 11) % 80);
    products.push({
      id: nextProductId,
      name: `${pickFrom(productNames, i)} ${padNum(i)}`,
      category: cat,
      size: pickFrom(sizes, i),
      price,
      stock,
      sku: `PRD${padNum(i, 5)}`,
    });
  }

  let nextCustomerId = Math.max(0, ...customers.map(c => Number(c.id) || 0));
  for (let i = customers.length + 1; i <= target; i++) {
    nextCustomerId += 1;
    const first = pickFrom(firstNames, i);
    const last = pickFrom(lastNames, i + 3);
    const tier = i % 5 === 0 ? 'Gold' : i % 3 === 0 ? 'Silver' : 'Regular';
    customers.push({
      id: nextCustomerId,
      name: `${first} ${last}`,
      phone: `9${String(100000000 + i).slice(-9)}`,
      email: `${first.toLowerCase()}.${last.toLowerCase()}${i}@example.com`,
      tier,
      points: (i * 17) % 5000,
      credit: (i * 13) % 1200,
    });
  }

  let nextVendorId = Math.max(0, ...vendors.map(v => Number(v.id) || 0));
  for (let i = vendors.length + 1; i <= target; i++) {
    nextVendorId += 1;
    const pfx = pickFrom(vendorPrefixes, i);
    const sfx = pickFrom(vendorSuffixes, i + 2);
    const contactFirst = pickFrom(firstNames, i + 1);
    const contactLast = pickFrom(lastNames, i + 5);
    vendors.push({
      id: nextVendorId,
      name: `${pfx} ${sfx} ${padNum(i, 3)}`,
      contact: `${contactFirst} ${contactLast}`,
      phone: `8${String(100000000 + i).slice(-9)}`,
      paymentTerms: i % 3 === 0 ? 'Net 45' : 'Net 30',
      taxId: `EIN-${padNum(i, 6)}`,
      riskLevel: i % 8 === 0 ? 'High' : i % 4 === 0 ? 'Medium' : 'Low',
    });
  }

  const statuses = ['Completed', 'Completed', 'Completed', 'Completed', 'Completed'];
  for (let i = transactions.length + 1; i <= target; i++) {
    const customer = pickFrom(customers, i - 1);
    const amount = 300 + ((i * 89) % 9500);
    const year = 2026;
    const month = padNum(((i - 1) % 12) + 1, 2);
    const day = padNum(((i - 1) % 28) + 1, 2);
    const invoice = `INV-${year}-${padNum(i, 5)}`;
    transactions.push({
      invoice,
      trackingCode: getTrackingCodeFromInvoice(invoice),
      customer: customer?.name || `Customer ${i}`,
      customerPhone: customer?.phone || `9${String(100000000 + i).slice(-9)}`,
      amount,
      status: pickFrom(statuses, i),
      date: `${year}-${month}-${day}`,
    });
  }
}

function ensureProcurementSeedData() {
  if (!requisitions.length) {
    requisitions = [
      { id: 'REQ-2026-0001', vendorId: vendors[0]?.id || '', department: 'Operations', project: 'Season Launch', items:[{ desc:'Cotton Fabric Roll', sku:'FAB001', qty:10, uom:'roll', unitPrice:1200 }] },
      { id: 'REQ-2026-0002', vendorId: vendors[1]?.id || '', department: 'Warehouse', project: 'Rack Upgrade', items:[{ desc:'Display Rack', sku:'RACK11', qty:5, uom:'pcs', unitPrice:4500 }] },
      { id: 'REQ-2026-0003', vendorId: vendors[2]?.id || vendors[0]?.id || '', department: 'Retail', project: 'Festive Stock', items:[{ desc:'Designer Kurti Set', sku:'KRT230', qty:20, uom:'pcs', unitPrice:950 }] },
    ];
  }
  if (!purchaseOrders.length) {
    const v = vendors[0];
    if (v) {
      purchaseOrders.push({
        poNumber: getNextPONumber(),
        vendorId: v.id,
        department: 'Operations',
        project: 'Initial Stock',
        template: 'standard',
        status: 'Pending Approval',
        approval: 'Manager',
        budget: 50000,
        lines: [{ desc:'Cotton T-Shirt Bulk', sku:'TS001', qty:25, uom:'pcs', unitPrice:420, receivedQty:12 }],
        subTotal: 10500,
        discountRate: 2,
        discountAmount: 210,
        taxRate: 18,
        taxAmount: 1852.2,
        grandTotal: 12142.2,
        receivedValue: 5828.26,
        invoiceAmount: 12142.2,
        createdAt: new Date().toISOString(),
      });
    }
  }
  if (!vendorDocuments.length && vendors.length) {
    vendorDocuments.push({
      vendorId: vendors[0].id,
      type: 'Contract',
      expiry: '2026-12-31',
    });
  }
}

function applySettingsToUI() {
  const sidebarStoreName = document.getElementById('sidebarStoreName');
  const sidebarStoreLine = document.getElementById('sidebarStoreLine');
  const sidebarStorePhone = document.getElementById('sidebarStorePhone');
  const dashboardStoreName = document.getElementById('dashboardStoreName');
  const dashboardStoreContact = document.getElementById('dashboardStoreContact');
  const sidebarLogoImg = document.getElementById('sidebarLogoImg');
  const sidebarLogoIcon = document.getElementById('sidebarLogoIcon');
  const dashboardBannerImg = document.getElementById('dashboardBannerImg');
  const qrStore = document.querySelector('.qr-label-store');
  const qrTag = document.querySelector('.qr-label-tag');

  if (sidebarStoreName) sidebarStoreName.textContent = settings.storeName;
  if (sidebarStoreLine) sidebarStoreLine.textContent = settings.storeAddr;
  if (sidebarStorePhone) sidebarStorePhone.textContent = settings.storeMobile || '—';
  if (dashboardStoreName) dashboardStoreName.textContent = settings.storeName;
  if (dashboardStoreContact) dashboardStoreContact.textContent = `Contact: ${settings.storeMobile || '—'}`;
  if (qrStore) qrStore.textContent = settings.storeName;
  if (qrTag) qrTag.textContent = `Ph: ${settings.storeMobile || '—'} · GST: ${settings.storeGST}`;

  if (sidebarLogoImg && sidebarLogoIcon) {
    if (settings.logoDataUrl) {
      sidebarLogoImg.src = settings.logoDataUrl;
      sidebarLogoImg.style.display = 'block';
      sidebarLogoIcon.style.display = 'none';
    } else {
      sidebarLogoImg.removeAttribute('src');
      sidebarLogoImg.style.display = 'none';
      sidebarLogoIcon.style.display = 'grid';
    }
  }

  if (dashboardBannerImg) {
    if (settings.bannerDataUrl) {
      dashboardBannerImg.src = settings.bannerDataUrl;
      dashboardBannerImg.style.display = 'block';
    } else {
      dashboardBannerImg.removeAttribute('src');
      dashboardBannerImg.style.display = 'none';
    }
  }

  const storeName = document.getElementById('storeName');
  const storeGST = document.getElementById('storeGST');
  const storeAddr = document.getElementById('storeAddr');
  const storeMobile = document.getElementById('storeMobile');
  const printPaperSize = document.getElementById('printPaperSize');
  if (storeName) storeName.value = settings.storeName;
  if (storeGST) storeGST.value = settings.storeGST;
  if (storeAddr) storeAddr.value = settings.storeAddr;
  if (storeMobile) storeMobile.value = settings.storeMobile;
  if (printPaperSize) printPaperSize.value = settings.printPaperSize || 'receipt';
}

function handleStoreAssetUpload(type, input) {
  const file = input?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    if (type === 'logo') settings.logoDataUrl = String(reader.result || '');
    if (type === 'banner') settings.bannerDataUrl = String(reader.result || '');
    applySettingsToUI();
    persistState();
    toast(`${type === 'logo' ? 'Logo' : 'Banner'} updated`, 'success');
  };
  reader.readAsDataURL(file);
}

/*────────────────────────────────────
  INIT / LOGIN
────────────────────────────────────*/
function login() {
  const u = document.getElementById('username').value;
  const p = document.getElementById('password').value;
  if (u === 'admin' && p === 'admin123') {
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('mainApp').style.display = 'block';
    init();
    toast('Welcome back, Admin!', 'success');
  } else {
    toast('Invalid credentials — use admin / admin123', 'error');
  }
}

function logout() {
  if (!confirm('Logout from EliteFashion ERP?')) return;
  document.getElementById('mainApp').style.display = 'none';
  document.getElementById('loginScreen').style.display = 'flex';
}

function init() {
  loadPersistedState();
  ensureTestDataRows();
  ensureReturnSeedData();
  ensureProcurementSeedData();
  persistState();
  applySettingsToUI();
  if (!currentBill.items.length) currentBill.gstRate = settings.cgstRate + settings.sgstRate;
  if (!currentBill.trackingCode) currentBill.trackingCode = getTrackingCodeFromInvoice(currentBill.id);
  renderProducts();
  renderInventory();
  renderCustomers();
  renderVendors();
  initPOForm();
  renderPOViews();
  renderRecentTransactions();
  renderTopProducts();
  renderReturnsTable();
  updateCustomerSelect();
  syncBillingCustomerInputs();
  const gstInput = document.getElementById('billGstRate');
  const discountInput = document.getElementById('billDiscountRate');
  if (gstInput) gstInput.value = currentBill.gstRate;
  if (discountInput) discountInput.value = currentBill.discountRate || 0;
  refreshBillTrackingDisplay();
  const printSelect = document.getElementById('printPaperSize');
  if (printSelect && !printSelect.dataset.bound) {
    printSelect.value = settings.printPaperSize || 'receipt';
    printSelect.addEventListener('change', () => {
      settings.printPaperSize = printSelect.value || 'receipt';
      persistState();
    });
    printSelect.dataset.bound = '1';
  }
  document.querySelectorAll('.pay-btn').forEach(b => b.classList.remove('active'));
  const activePay = document.querySelector(`.pay-btn.pay-${selectedPayMethod}`);
  if (activePay) activePay.classList.add('active');
  updateBillDisplay();
  syncBillBadge();
  registerOfflineSupport();
}

/*────────────────────────────────────
  SECTION NAVIGATION
────────────────────────────────────*/
const sectionMeta = {
  dashboard:  { icon:'fa-chart-pie',   title:'Dashboard' },
  billing:    { icon:'fa-receipt',     title:'Billing Counter' },
  inventory:  { icon:'fa-boxes',       title:'Inventory' },
  returns:    { icon:'fa-undo-alt',    title:'Returns & Exchange' },
  customers:  { icon:'fa-users',       title:'Customers' },
  vendors:    { icon:'fa-truck',       title:'Vendors' },
  reports:    { icon:'fa-chart-line',  title:'Reports' },
  settings:   { icon:'fa-cog',        title:'Settings' },
};

function showSection(name, el) {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  if (el) el.closest('.nav-item').classList.add('active');

  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.getElementById(name + 'Section').classList.add('active');

  const m = sectionMeta[name];
  document.getElementById('pageIcon').className = 'fas ' + m.icon;
  document.getElementById('pageTitle').textContent = m.title;
  document.getElementById('contentArea').scrollTop = 0;

  if (name === 'inventory')  renderInventory();
  if (name === 'customers')  renderCustomers();
  if (name === 'vendors')    renderVendors();
  if (name === 'returns')    renderReturnsTable();
  if (name === 'vendors')    renderPOViews();
  if (name === 'reports')    document.getElementById('reportContent').innerHTML = '<div class="empty-state"><i class="fas fa-chart-bar"></i><p>Select a report type and click Generate</p></div>';
}

/*────────────────────────────────────
  TOAST
────────────────────────────────────*/
function toast(msg, type = 'info') {
  const icons = { success:'fa-check-circle', error:'fa-times-circle', info:'fa-info-circle', warning:'fa-exclamation-triangle' };
  const wrap = document.getElementById('toastWrap');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<i class="fas ${icons[type]}"></i><span>${msg}</span>`;
  wrap.appendChild(el);
  setTimeout(() => el.style.opacity = '0', 2600);
  setTimeout(() => el.remove(), 3000);
}

/*────────────────────────────────────
  DASHBOARD
────────────────────────────────────*/
function renderRecentTransactions() {
  const tbody = document.getElementById('recentTxBody');
  tbody.innerHTML = transactions.slice(0,4).map(t => `
    <tr>
      <td><span style="font-family:var(--mono);font-size:12.5px">${t.invoice}</span></td>
      <td>${t.customer}</td>
      <td style="font-weight:600">₹${Number(t.amount).toLocaleString()}</td>
      <td><span class="badge badge-success">${t.status}</span></td>
      <td><button class="btn btn-ghost btn-sm" onclick="viewTx('${t.invoice}')"><i class="fas fa-eye"></i></button></td>
    </tr>`).join('');
}

function renderTopProducts() {
  const list = document.getElementById('topProductsList');
  const top = [...products].sort((a,b) => b.price - a.price).slice(0,4);
  const max = top[0]?.price || 1;
  list.innerHTML = top.map(p => `
    <div class="top-products-item">
      <span style="font-size:13px;font-weight:600;color:var(--ink);min-width:110px">${p.name}</span>
      <div class="tp-bar-wrap"><div class="tp-bar" style="width:${(p.price/max*100).toFixed(0)}%"></div></div>
      <span style="font-size:13px;font-weight:700;color:var(--primary)">₹${p.price}</span>
    </div>`).join('');
}

function viewTx(inv) {
  const t = transactions.find(x => x.invoice === inv);
  if (t) toast(`${t.invoice} · ${getTrackingCodeFromInvoice(t.invoice)} · ${t.customer} · ₹${t.amount}`, 'info');
}

/*────────────────────────────────────
  BILLING
────────────────────────────────────*/
function newBillObj() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  return {
    id: 'INV-' + new Date().getFullYear() + '-' + String(Date.now()).slice(-4),
    items: [],
    customer: null,
    customerName: '',
    customerPhone: '',
    billDateTime: local,
    salesPerson: 'Admin User',
    notes: '',
    paymentRef: '',
    gstRate: 5,
    discountRate: 0,
    splitPayment: null,
    trackingCode: '',
  };
}

function getTrackingCodeFromInvoice(invoice) {
  return 'RTX-' + String(invoice || '').replace(/[^a-z0-9]/gi, '').toUpperCase();
}

function getBillTrackingCode() {
  return currentBill.trackingCode || getTrackingCodeFromInvoice(currentBill.id);
}

function refreshBillTrackingDisplay() {
  const el = document.getElementById('billTrackingCodeDisplay');
  const trackingCode = getBillTrackingCode();
  if (el) el.textContent = trackingCode;
  const qrWrap = document.getElementById('billTrackingQrInline');
  if (qrWrap) {
    qrWrap.innerHTML = '';
    new QRCode(qrWrap, {
      text: JSON.stringify({ trackingCode, invoice: currentBill.id }),
      width: 78,
      height: 78,
      colorDark: '#0d1b2a',
      colorLight: '#ffffff',
      correctLevel: QRCode.CorrectLevel.M,
    });
  }
}

function renderTrackingQR(containerId, text) {
  const wrap = document.getElementById(containerId);
  if (!wrap) return;
  wrap.innerHTML = '';
  new QRCode(wrap, {
    text,
    width: 150,
    height: 150,
    colorDark: '#0d1b2a',
    colorLight: '#ffffff',
    correctLevel: QRCode.CorrectLevel.M,
  });
}

function openBillTrackingQR() {
  if (!currentBill.items.length) {
    toast('Add items to current bill first', 'warning');
    return;
  }
  const trackingCode = getBillTrackingCode();
  const qrPayload = JSON.stringify({
    trackingCode,
    invoice: currentBill.id,
    customer: currentBill.customerName || currentBill.customer?.name || 'Walk-in Customer',
  });
  renderTrackingQR('billTrackQrCode', qrPayload);
  const info = document.getElementById('billTrackQrText');
  if (info) info.textContent = `${trackingCode} · ${currentBill.id}`;
  openModal('billTrackQrModal');
}

function trackReturnByQR() {
  const input = document.getElementById('returnTrackCode');
  const raw = input?.value?.trim();
  if (!raw) { toast('Enter bill QR tracking code or invoice', 'warning'); return; }

  let search = raw;
  if (raw.startsWith('{')) {
    const parsed = safeParseJSON(raw);
    if (parsed?.trackingCode) search = parsed.trackingCode;
    else if (parsed?.invoice) search = parsed.invoice;
  }

  const normalized = String(search).replace(/\s+/g, '').toUpperCase();
  const tx = transactions.find(t => {
    const inv = String(t.invoice || '').replace(/\s+/g, '').toUpperCase();
    const code = String(t.trackingCode || getTrackingCodeFromInvoice(t.invoice)).replace(/\s+/g, '').toUpperCase();
    return normalized === inv || normalized === code;
  });

  if (!tx) { toast('No return/exchange match found for this QR code', 'error'); return; }
  const code = tx.trackingCode || getTrackingCodeFromInvoice(tx.invoice);
  let rr = returnRequests.find(r =>
    String(r.invoice || '').toUpperCase() === String(tx.invoice || '').toUpperCase() ||
    String(r.trackingCode || '').toUpperCase() === String(code || '').toUpperCase()
  );

  if (!rr) {
    rr = createReturnFromTransaction(tx, returnRequests.length + 1);
    rr.returnStatus = 'Requested';
    rr.refundStatus = 'Pending';
    rr.updatedAt = new Date().toISOString();
    rr.note = 'Auto-created from QR/Invoice tracking';
    returnRequests.unshift(rr);
  } else {
    rr.updatedAt = new Date().toISOString();
    if (rr.returnStatus === 'Requested') rr.returnStatus = 'In Review';
    else if (rr.returnStatus === 'In Review') rr.returnStatus = 'Approved';
    if (rr.returnStatus === 'Approved' && rr.refundStatus === 'Pending') rr.refundStatus = 'Processing';
  }

  persistState();
  renderReturnsTable(code);
  if (input) input.value = code;
  renderReturnTrackResult(rr);
  toast(`Matched ${tx.invoice} · ${tx.customer} · ₹${Number(tx.amount).toFixed(2)}`, 'success');
}

function getReturnStatusBadge(status) {
  const s = String(status || '').toLowerCase();
  if (s.includes('approved') || s.includes('refunded')) return 'badge-success';
  if (s.includes('rejected') || s.includes('declined')) return 'badge-danger';
  if (s.includes('pending') || s.includes('review') || s.includes('processing') || s.includes('requested')) return 'badge-warning';
  return 'badge-info';
}

function createReturnFromTransaction(tx, index = 1) {
  return {
    id: `RET-${new Date().getFullYear()}-${padNum(index, 4)}`,
    invoice: tx.invoice,
    trackingCode: tx.trackingCode || getTrackingCodeFromInvoice(tx.invoice),
    customer: tx.customer || 'Walk-in Customer',
    amount: Number(tx.amount) || 0,
    reason: 'Wrong Size',
    returnStatus: 'Requested',
    refundStatus: 'Pending',
    updatedAt: new Date().toISOString(),
    note: '',
  };
}

function ensureReturnSeedData() {
  if (returnRequests.length) return;
  const sample = transactions.slice(0, Math.min(30, transactions.length));
  const rStatus = ['Requested', 'In Review', 'Approved', 'Refunded', 'Rejected'];
  const fStatus = ['Pending', 'Processing', 'Completed', 'Completed', 'Declined'];
  returnRequests = sample.map((tx, i) => ({
    ...createReturnFromTransaction(tx, i + 1),
    reason: i % 2 ? 'Defective Item' : 'Wrong Size',
    returnStatus: rStatus[i % rStatus.length],
    refundStatus: fStatus[i % fStatus.length],
    updatedAt: new Date(Date.now() - i * 86400000).toISOString(),
  }));
}

function createReturn() {
  if (!transactions.length) { toast('No transaction available to create return', 'warning'); return; }
  const tx = transactions[0];
  const rr = createReturnFromTransaction(tx, returnRequests.length + 1);
  rr.returnStatus = 'Requested';
  rr.refundStatus = 'Pending';
  rr.note = 'Manual return created';
  returnRequests.unshift(rr);
  persistState();
  showSection('returns', null);
  renderReturnsTable(rr.trackingCode);
  renderReturnTrackResult(rr);
  toast(`Return created for ${tx.invoice}`, 'success');
}

function createExchange() {
  if (!transactions.length) { toast('No transaction available to create exchange', 'warning'); return; }
  const tx = transactions[0];
  const rr = createReturnFromTransaction(tx, returnRequests.length + 1);
  rr.reason = 'Exchange';
  rr.returnStatus = 'Approved';
  rr.refundStatus = 'Completed';
  rr.note = 'Exchange created manually';
  returnRequests.unshift(rr);
  persistState();
  showSection('returns', null);
  renderReturnsTable(rr.trackingCode);
  renderReturnTrackResult(rr);
  toast(`Exchange created for ${tx.invoice}`, 'success');
}

function renderReturnTrackResult(rr) {
  const box = document.getElementById('returnTrackResult');
  if (!box || !rr) return;
  box.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <div><strong>Return ID:</strong> ${rr.id}</div>
      <div><strong>Invoice:</strong> ${rr.invoice}</div>
      <div><strong>Customer:</strong> ${rr.customer}</div>
      <div><strong>Amount:</strong> ₹${Number(rr.amount).toFixed(2)}</div>
      <div><strong>Return Status:</strong> <span class="badge ${getReturnStatusBadge(rr.returnStatus)}">${rr.returnStatus}</span></div>
      <div><strong>Refund Status:</strong> <span class="badge ${getReturnStatusBadge(rr.refundStatus)}">${rr.refundStatus}</span></div>
    </div>`;
}

function renderReturnsTable(focusCode = '') {
  const body = document.getElementById('returnsTrackBody');
  if (!body) return;
  if (!returnRequests.length) {
    body.innerHTML = `<tr><td colspan="9" style="text-align:center;color:var(--muted)">No return records found</td></tr>`;
    return;
  }
  const focus = String(focusCode || '').toUpperCase();
  body.innerHTML = returnRequests.map((r, idx) => {
    const isFocus = focus && String(r.trackingCode || '').toUpperCase() === focus;
    return `
      <tr style="${isFocus ? 'background:#ecfeff' : ''}">
        <td><span style="font-family:var(--mono);font-size:12px">${r.id}</span></td>
        <td><span style="font-family:var(--mono);font-size:12px">${r.invoice}</span></td>
        <td><span style="font-family:var(--mono);font-size:11px">${r.trackingCode}</span></td>
        <td>${r.customer}</td>
        <td>₹${Number(r.amount).toFixed(2)}</td>
        <td>${r.reason || '—'}</td>
        <td><span class="badge ${getReturnStatusBadge(r.returnStatus)}">${r.returnStatus}</span></td>
        <td><span class="badge ${getReturnStatusBadge(r.refundStatus)}">${r.refundStatus}</span></td>
        <td><button class="btn btn-outline btn-sm" onclick="advanceReturnStatus(${idx})"><i class="fas fa-forward"></i></button></td>
      </tr>`;
  }).join('');
}

function advanceReturnStatus(index) {
  const r = returnRequests[index];
  if (!r) return;
  const flow = ['Requested', 'In Review', 'Approved', 'Refunded'];
  const at = flow.indexOf(r.returnStatus);
  if (at >= 0 && at < flow.length - 1) r.returnStatus = flow[at + 1];
  if (r.returnStatus === 'Approved') r.refundStatus = 'Processing';
  if (r.returnStatus === 'Refunded') r.refundStatus = 'Completed';
  r.updatedAt = new Date().toISOString();
  persistState();
  renderReturnsTable(r.trackingCode);
  renderReturnTrackResult(r);
}

function newBill() {
  currentBill = newBillObj();
  currentBill.gstRate = settings.cgstRate + settings.sgstRate;
  currentBill.trackingCode = getTrackingCodeFromInvoice(currentBill.id);
  document.getElementById('billNumber').textContent = currentBill.id;
  refreshBillTrackingDisplay();
  syncBillingCustomerInputs();
  const gstInput = document.getElementById('billGstRate');
  const discountInput = document.getElementById('billDiscountRate');
  if (gstInput) gstInput.value = currentBill.gstRate;
  if (discountInput) discountInput.value = currentBill.discountRate;
  updateBillDisplay();
  persistState();
  toast('New bill started', 'success');
}

function renderProducts(list = products) {
  const grid = document.getElementById('productGrid');
  if (!list.length) { grid.innerHTML = '<p style="color:var(--muted);text-align:center;padding:24px">No products found</p>'; return; }
  grid.innerHTML = list.map(p => `
    <div class="prod-card ${p.stock <= 0 ? 'oos' : ''}" onclick="addToBill(${p.id})">
      <div class="prod-card-name">${p.name}</div>
      <div class="prod-card-price">₹${p.price}</div>
      <span class="badge ${p.stock > 10 ? 'badge-success' : p.stock > 0 ? 'badge-warning' : 'badge-danger'}">
        ${p.stock > 0 ? p.stock + ' left' : 'Out'}
      </span>
    </div>`).join('');
}

function filterProducts() {
  const q = document.getElementById('productSearch').value.toLowerCase();
  renderProducts(products.filter(p => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)));
}

function addToBill(id) {
  const p = products.find(x => x.id === id);
  if (!p || p.stock <= 0) { toast('Out of stock!', 'error'); return; }
  const ex = currentBill.items.find(i => i.id === id);
  ex ? ex.qty++ : currentBill.items.push({ ...p, qty: 1 });
  updateBillDisplay();
  persistState();
  toast(`${p.name} added`, 'success');
}

function changeQty(idx, delta) {
  const item = currentBill.items[idx];
  const newQ = item.qty + delta;
  if (newQ <= 0) removeItem(idx);
  else { item.qty = newQ; updateBillDisplay(); persistState(); }
}

function removeItem(idx) {
  currentBill.items.splice(idx, 1);
  updateBillDisplay();
  persistState();
}

function calcTotals() {
  const sub = currentBill.items.reduce((s, i) => s + i.price * i.qty, 0);
  const discountRate = Number(currentBill.discountRate) || 0;
  const discountAmount = sub * discountRate / 100;
  const taxable = Math.max(0, sub - discountAmount);
  const gstRate = Number(currentBill.gstRate) || 0;
  const gstAmount = taxable * gstRate / 100;
  const cgst = gstAmount / 2;
  const sgst = gstAmount / 2;
  return { sub, discountRate, discountAmount, taxable, gstRate, cgst, sgst, grand: taxable + gstAmount };
}

function updateBillDisplay() {
  const wrap = document.getElementById('billItems');
  if (!currentBill.items.length) {
    wrap.innerHTML = '<div class="empty-state"><i class="fas fa-shopping-bag"></i><p>No items — tap a product to add</p></div>';
    ['subtotal','cgst','sgst','grandTotal'].forEach(id => document.getElementById(id).textContent = '₹0.00');
    const halfGst = (Number(currentBill.gstRate) || 0) / 2;
    const discountRate = Number(currentBill.discountRate) || 0;
    document.getElementById('discountLabel').textContent = `Discount (${discountRate.toFixed(1)}%)`;
    document.getElementById('cgstLabel').textContent = `CGST (${halfGst.toFixed(2)}%)`;
    document.getElementById('sgstLabel').textContent = `SGST (${halfGst.toFixed(2)}%)`;
    document.getElementById('discountAmount').textContent = '-₹0.00';
    return;
  }

  wrap.innerHTML = currentBill.items.map((item, i) => `
    <div class="bill-row">
      <div>
        <input class="finput" style="height:34px;padding:6px 10px;font-size:13px" value="${item.name}" oninput="updateItemField(${i},'name',this.value)">
        <div class="bill-row-price" style="margin-top:6px;color:var(--muted);font-size:12px">${item.sku}</div>
      </div>
      <div class="qty-ctrl">
        <button class="qty-btn" onclick="changeQty(${i},-1)">−</button>
        <span class="qty-num">${item.qty}</span>
        <button class="qty-btn" onclick="changeQty(${i},1)">+</button>
      </div>
      <div class="bill-total-col">
        <input class="finput" type="number" min="0" step="0.01" style="width:88px;height:34px;padding:6px 8px;text-align:right" value="${item.price}" oninput="updateItemField(${i},'price',this.value)">
      </div>
      <div class="bill-total-col">₹${(item.price * item.qty).toFixed(2)}</div>
      <button class="rm-btn" onclick="removeItem(${i})"><i class="fas fa-trash"></i></button>
    </div>`).join('');

  const { sub, discountRate, discountAmount, gstRate, cgst, sgst, grand } = calcTotals();
  const halfGst = gstRate / 2;
  document.getElementById('subtotal').textContent = '₹' + sub.toFixed(2);
  document.getElementById('discountLabel').textContent = `Discount (${discountRate.toFixed(1)}%)`;
  document.getElementById('discountAmount').textContent = '-₹' + discountAmount.toFixed(2);
  document.getElementById('cgstLabel').textContent     = `CGST (${halfGst.toFixed(2)}%)`;
  document.getElementById('sgstLabel').textContent     = `SGST (${halfGst.toFixed(2)}%)`;
  document.getElementById('cgst').textContent     = '₹' + cgst.toFixed(2);
  document.getElementById('sgst').textContent     = '₹' + sgst.toFixed(2);
  document.getElementById('grandTotal').textContent = '₹' + grand.toFixed(2);
}

function updateItemField(idx, field, value) {
  const item = currentBill.items[idx];
  if (!item) return;
  if (field === 'name') item.name = value.trim() || item.name;
  if (field === 'price') item.price = Math.max(0, parseFloat(value) || 0);
  updateBillDisplay();
  persistState();
}

function updateBillCharges() {
  const gstInput = document.getElementById('billGstRate');
  const discountInput = document.getElementById('billDiscountRate');
  currentBill.gstRate = Math.max(0, parseFloat(gstInput?.value) || 0);
  currentBill.discountRate = Math.max(0, parseFloat(discountInput?.value) || 0);
  updateBillDisplay();
  persistState();
}

function selectPay(el, method) {
  document.querySelectorAll('.pay-btn').forEach(b => b.classList.remove('active'));
  el.classList.add('active');
  selectedPayMethod = method;
  persistState();
  if (method === 'split') {
    if (!currentBill.items.length) {
      toast('Add items first!', 'warning');
      return;
    }
    completeSale();
  }
}

function holdBill() {
  if (!currentBill.items.length) { toast('Nothing to hold', 'warning'); return; }
  heldBills.push({ ...currentBill, time: new Date().toLocaleTimeString() });
  persistState();
  newBill();
  syncBillBadge();
  toast('Bill placed on hold', 'success');
}

function syncBillBadge() {
  const active = heldBills.length;
  const activeBills = document.getElementById('activeBills');
  const heldCount = document.getElementById('heldCount');
  if (activeBills) activeBills.textContent = active;
  if (heldCount) heldCount.textContent = active;
  const activeTop = document.getElementById('activeBillsTop');
  if (activeTop) activeTop.textContent = String(active);
}

function showHeldBills() {
  if (!heldBills.length) { toast('No held bills', 'info'); return; }
  toast(`${heldBills.length} bill(s) on hold`, 'info');
}

function updateCustomerSelect() {
  // Customer dropdown removed from billing UI; keep function as no-op.
}

function selectCustomer(id) {
  currentBill.customer = id ? customers.find(c => c.id == id) : null;
  currentBill.customerName = currentBill.customer?.name || '';
  currentBill.customerPhone = currentBill.customer?.phone || '';
  syncBillingCustomerInputs();
}

function updateBillingCustomerDetails() {
  const nameInput = document.getElementById('billingCustomerName');
  const phoneInput = document.getElementById('billingCustomerPhone');
  if (!nameInput || !phoneInput) return;
  currentBill.customerName = nameInput.value.trim();
  currentBill.customerPhone = phoneInput.value.trim();
  persistState();
}

function updateBillingMeta() {
  const dt = document.getElementById('billingDateTime');
  const sp = document.getElementById('billingSalesPerson');
  const notes = document.getElementById('billingNotes');
  const payRef = document.getElementById('billPaymentRef');
  currentBill.billDateTime = dt?.value || currentBill.billDateTime || '';
  currentBill.salesPerson = sp?.value?.trim() || '';
  currentBill.notes = notes?.value?.trim() || '';
  currentBill.paymentRef = payRef?.value?.trim() || '';
  persistState();
}

function syncBillingCustomerInputs() {
  const nameInput = document.getElementById('billingCustomerName');
  const phoneInput = document.getElementById('billingCustomerPhone');
  if (nameInput) nameInput.value = currentBill.customerName || '';
  if (phoneInput) phoneInput.value = currentBill.customerPhone || '';
  const dt = document.getElementById('billingDateTime');
  const sp = document.getElementById('billingSalesPerson');
  const notes = document.getElementById('billingNotes');
  const payRef = document.getElementById('billPaymentRef');
  if (dt) dt.value = currentBill.billDateTime || '';
  if (sp) sp.value = currentBill.salesPerson || '';
  if (notes) notes.value = currentBill.notes || '';
  if (payRef) payRef.value = currentBill.paymentRef || '';
}

function getBillCustomerInfo() {
  const name = currentBill.customerName || currentBill.customer?.name || 'Walk-in Customer';
  const phone = currentBill.customerPhone || currentBill.customer?.phone || '—';
  return { name, phone };
}

function completeSale() {
  if (!currentBill.items.length) { toast('Add items first!', 'error'); return; }
  updateBillCharges();
  const { grand } = calcTotals();
  const customer = getBillCustomerInfo();
  const isSplit = selectedPayMethod === 'split';
  document.getElementById('paymentContent').innerHTML = `
    <div style="text-align:center;padding:12px 0 24px">
      <div style="font-size:13px;color:var(--muted);margin-bottom:6px">${customer.name} · ${customer.phone}</div>
      <div style="font-size:13px;color:var(--muted);margin-bottom:8px">Total Amount</div>
      <div style="font-size:36px;font-weight:800;color:var(--ink);letter-spacing:-1px">₹${grand.toFixed(2)}</div>
      <div style="font-size:13px;color:var(--muted);margin-top:4px">via ${selectedPayMethod.toUpperCase()}</div>
    </div>
    ${isSplit ? `
    <div style="display:grid;gap:10px;margin:0 0 14px">
      <div class="fgrp" style="margin:0"><label>UPI Amount</label><input id="splitUpi" class="finput" type="number" min="0" step="0.01" value="0" oninput="updateSplitSummary()"></div>
      <div class="fgrp" style="margin:0"><label>Cash Amount</label><input id="splitCash" class="finput" type="number" min="0" step="0.01" value="0" oninput="updateSplitSummary()"></div>
      <div class="fgrp" style="margin:0"><label>Card Amount</label><input id="splitCard" class="finput" type="number" min="0" step="0.01" value="${grand.toFixed(2)}" oninput="updateSplitSummary()"></div>
      <div style="font-size:13px;color:var(--muted);text-align:center">Remaining: <strong id="splitRemaining" style="color:var(--danger)">₹0.00</strong></div>
    </div>` : ''}
    <button class="btn btn-success btn-lg" style="width:100%" onclick="${isSplit ? 'submitSplitPayment()' : 'confirmPayment()'}">
      <i class="fas fa-check-circle"></i> Submit
    </button>
    <button class="btn btn-outline" style="width:100%;margin-top:10px" onclick="closeModal('paymentModal')">Cancel</button>`;
  openModal('paymentModal');
  if (isSplit) updateSplitSummary();
}

function confirmPayment() {
  const { grand } = calcTotals();
  const customer = getBillCustomerInfo();
  const trackingCode = getBillTrackingCode();
  currentBill.trackingCode = trackingCode;
  transactions.unshift({
    invoice: currentBill.id,
    trackingCode,
    customer: customer.name,
    customerPhone: customer.phone,
    amount: grand,
    status: 'Completed',
    date: new Date().toLocaleDateString('en-IN'),
    salesPerson: currentBill.salesPerson || 'Admin User',
    paymentRef: currentBill.paymentRef || '',
    notes: currentBill.notes || '',
  });
  if (selectedPayMethod === 'split' && currentBill.splitPayment) {
    transactions[0].splitPayment = currentBill.splitPayment;
  }
  currentBill.items.forEach(item => {
    const p = products.find(x => x.id === item.id);
    if (p) p.stock = Math.max(0, p.stock - item.qty);
  });
  persistState();
  closeModal('paymentModal');
  toast(`Payment of ₹${grand.toFixed(2)} confirmed!`, 'success');
  printBill();
  newBill();
  renderProducts();
  renderInventory();
  renderRecentTransactions();
}

function updateSplitSummary() {
  const { grand } = calcTotals();
  const upi = Math.max(0, parseFloat(document.getElementById('splitUpi')?.value) || 0);
  const cash = Math.max(0, parseFloat(document.getElementById('splitCash')?.value) || 0);
  const card = Math.max(0, parseFloat(document.getElementById('splitCard')?.value) || 0);
  const paid = upi + cash + card;
  const remaining = grand - paid;
  const remainingEl = document.getElementById('splitRemaining');
  if (remainingEl) {
    remainingEl.textContent = `₹${remaining.toFixed(2)}`;
    remainingEl.style.color = Math.abs(remaining) < 0.01 ? 'var(--success)' : 'var(--danger)';
  }
}

function submitSplitPayment() {
  const { grand } = calcTotals();
  const upi = Math.max(0, parseFloat(document.getElementById('splitUpi')?.value) || 0);
  const cash = Math.max(0, parseFloat(document.getElementById('splitCash')?.value) || 0);
  const card = Math.max(0, parseFloat(document.getElementById('splitCard')?.value) || 0);
  const paid = upi + cash + card;
  if (Math.abs(grand - paid) > 0.01) {
    toast(`Split total must match ₹${grand.toFixed(2)}`, 'error');
    return;
  }
  currentBill.splitPayment = { upi, cash, card };
  confirmPayment();
}

/*──── PROFESSIONAL RECEIPT PRINT ────*/
function getPrintPaperSize() {
  const selected = document.getElementById('printPaperSize')?.value || settings.printPaperSize || 'receipt';
  settings.printPaperSize = selected;
  persistState();
  return selected;
}

function shareBillWhatsApp() {
  if (!currentBill.items.length) { toast('No bill items to share', 'warning'); return; }
  const { grand } = calcTotals();
  const customer = getBillCustomerInfo();
  const trackingCode = getBillTrackingCode();
  const items = currentBill.items.map(i => `- ${i.name} x${i.qty} = INR ${(i.price * i.qty).toFixed(2)}`).join('\n');
  const message = [
    `${settings.storeName}`,
    `Invoice: ${currentBill.id}`,
    `Tracking: ${trackingCode}`,
    `Customer: ${customer.name} (${customer.phone})`,
    `Cashier: ${currentBill.salesPerson || 'Admin User'}`,
    currentBill.paymentRef ? `Payment Ref: ${currentBill.paymentRef}` : '',
    '',
    'Items:',
    items,
    '',
    `Total: INR ${grand.toFixed(2)}`,
    currentBill.notes ? `Notes: ${currentBill.notes}` : '',
    'Thank you for shopping with us.',
  ].filter(Boolean).join('\n');
  window.open(`https://web.whatsapp.com/send?text=${encodeURIComponent(message)}`, '_blank');
  toast('Opened WhatsApp Web share', 'success');
}

function printBill() {
  if (!currentBill.items.length) { toast('No items to print', 'error'); return; }
  const { sub, discountRate, discountAmount, gstRate, cgst, sgst, grand } = calcTotals();
  const paperSize = getPrintPaperSize();
  const now = currentBill.billDateTime
    ? new Date(currentBill.billDateTime).toLocaleString('en-IN', { dateStyle:'medium', timeStyle:'short' })
    : new Date().toLocaleString('en-IN', { dateStyle:'medium', timeStyle:'short' });
  const customer = getBillCustomerInfo();
  const trackingCode = getBillTrackingCode();
  const qrPayload = JSON.stringify({ trackingCode, invoice: currentBill.id, customer: customer.name });
  let qrDataUrl = '';
  try {
    const tmp = document.createElement('div');
    tmp.style.position = 'fixed';
    tmp.style.left = '-9999px';
    document.body.appendChild(tmp);
    new QRCode(tmp, { text: qrPayload, width: 92, height: 92, colorDark: '#0d1b2a', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
    const canvas = tmp.querySelector('canvas');
    const img = tmp.querySelector('img');
    if (canvas) qrDataUrl = canvas.toDataURL('image/png');
    else if (img) qrDataUrl = img.src;
    tmp.remove();
  } catch (_) {}
  const paymentLabel = selectedPayMethod === 'split' && currentBill.splitPayment
    ? `SPLIT UPI:${currentBill.splitPayment.upi.toFixed(2)} CASH:${currentBill.splitPayment.cash.toFixed(2)} CARD:${currentBill.splitPayment.card.toFixed(2)}`
    : selectedPayMethod.toUpperCase();

  const receiptRows = currentBill.items.map(i => `
    <tr>
      <td style="padding:3px 6px 3px 0;font-size:10.5px;line-height:1.25">${i.name}<br><span style="color:#888;font-size:9px">${i.sku}</span></td>
      <td style="padding:3px 3px;font-size:10.5px;text-align:center">${i.qty}</td>
      <td style="padding:3px 0 3px 3px;font-size:10.5px;text-align:right">₹${i.price}</td>
      <td style="padding:3px 0;font-size:10.5px;text-align:right;font-weight:600">₹${(i.price*i.qty).toFixed(2)}</td>
    </tr>`).join('');

  const fullRows = currentBill.items.map(i => `
    <tr>
      <td style="padding:10px 8px;border:1px solid #dbe3ec">${i.name}<div style="font-size:11px;color:#6b7280">${i.sku}</div></td>
      <td style="padding:10px 8px;border:1px solid #dbe3ec;text-align:center">${i.qty}</td>
      <td style="padding:10px 8px;border:1px solid #dbe3ec;text-align:right">₹${Number(i.price).toFixed(2)}</td>
      <td style="padding:10px 8px;border:1px solid #dbe3ec;text-align:right;font-weight:700">₹${(i.price*i.qty).toFixed(2)}</td>
    </tr>`).join('');

  let html = '';
  if (paperSize === 'receipt') {
    html = `<!DOCTYPE html><html><head><title>Receipt ${currentBill.id}</title>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=DM+Sans:wght@400;500;600;700&display=swap');
      *{margin:0;padding:0;box-sizing:border-box}
      body{background:#fff;display:flex;justify-content:center;padding:8px;font-family:'DM Sans',sans-serif}
      .receipt{width:290px;background:#fff;padding:12px 12px 14px;border:1px solid #e0e0e0;border-radius:6px}
      .r-logo{text-align:center;margin-bottom:1px;font-size:16px;font-weight:800;letter-spacing:.4px;color:#0d1b2a}
      .r-tagline{text-align:center;font-size:8px;color:#888;letter-spacing:1px;text-transform:uppercase;margin-bottom:7px}
      .r-info{text-align:center;font-size:9px;color:#555;line-height:1.35;margin-bottom:7px}
      .sep-solid{border:none;border-top:1px solid #0d1b2a;margin:6px 0}
      .sep-dash{border:none;border-top:1px dashed #bbb;margin:6px 0}
      .r-meta{display:flex;justify-content:space-between;font-size:9px;color:#444;margin-bottom:2px;font-family:'DM Mono',monospace}
      .r-col-hdr{font-size:8.8px;font-weight:700;text-transform:uppercase;letter-spacing:.4px;color:#888;border-bottom:1px solid #e0e0e0;padding-bottom:3px}
      .r-col-hdr td{padding:0 3px 3px 0}
      .r-items{width:100%;border-collapse:collapse}
      .r-total-row{display:flex;justify-content:space-between;font-size:10px;color:#444;padding:2px 0;border-bottom:1px dotted #e8e8e8}
      .r-total-row:last-child{border:none}
      .r-grand{display:flex;justify-content:space-between;font-size:12px;font-weight:800;color:#0d1b2a;padding:6px 0 0;border-top:1.5px solid #0d1b2a;margin-top:3px;font-family:'DM Mono',monospace}
      .r-payment-chip{display:inline-block;background:#e8f0fe;color:#1d6ef5;padding:2px 7px;border-radius:12px;font-size:8.8px;font-weight:600;margin-top:6px}
      .r-footer{text-align:center;font-size:8px;color:#888;line-height:1.35;margin-top:3px}
      .r-barcode{font-family:'DM Mono',monospace;font-size:8px;color:#aaa;text-align:center;letter-spacing:1.5px;margin-top:3px}
      @media print{body{padding:0}@page{size:80mm auto;margin:4mm}}
    </style></head><body>
    <div class="receipt">
      <div class="r-logo">${settings.storeName.toUpperCase()}</div>
      <div class="r-tagline">Premium Retail</div>
      <div class="r-info">${settings.storeAddr}<br>Ph: ${settings.storeMobile || '—'}<br>GSTIN: ${settings.storeGST}</div>
      <hr class="sep-solid">
      <div class="r-meta"><span>Bill No</span><span>${currentBill.id}</span></div>
      <div class="r-meta"><span>Track Code</span><span>${trackingCode}</span></div>
      <div class="r-meta"><span>Date</span><span>${now}</span></div>
      <div class="r-meta"><span>Customer</span><span>${customer.name}</span></div>
      <div class="r-meta"><span>Mobile</span><span>${customer.phone}</span></div>
      <div class="r-meta"><span>Payment</span><span>${paymentLabel}</span></div>
      <div class="r-meta"><span>Cashier</span><span>${currentBill.salesPerson || 'Admin User'}</span></div>
      ${currentBill.paymentRef ? `<div class="r-meta"><span>Pay Ref</span><span>${currentBill.paymentRef}</span></div>` : ''}
      <hr class="sep-dash">
      <div style="text-align:center;padding:3px 0 2px">
        ${qrDataUrl ? `<img src="${qrDataUrl}" alt="Bill Tracking QR" width="92" height="92" style="border:1px solid #e6e6e6;border-radius:4px">` : ''}
        <div style="font-family:'DM Mono',monospace;font-size:8.5px;color:#4b5563;margin-top:2px">${trackingCode}</div>
      </div>
      <hr class="sep-dash">
      <table class="r-items">
        <thead class="r-col-hdr">
          <tr><td>Item</td><td style="text-align:center">Qty</td><td style="text-align:right">Rate</td><td style="text-align:right">Amt</td></tr>
        </thead>
        <tbody>${receiptRows}</tbody>
      </table>
      <hr class="sep-dash">
      <div class="r-total-row"><span>Subtotal</span><span>₹${sub.toFixed(2)}</span></div>
      <div class="r-total-row"><span>Discount @ ${discountRate.toFixed(1)}%</span><span>-₹${discountAmount.toFixed(2)}</span></div>
      <div class="r-total-row"><span>CGST @ ${(gstRate/2).toFixed(2)}%</span><span>₹${cgst.toFixed(2)}</span></div>
      <div class="r-total-row"><span>SGST @ ${(gstRate/2).toFixed(2)}%</span><span>₹${sgst.toFixed(2)}</span></div>
      <div class="r-grand"><span>TOTAL</span><span>₹${grand.toFixed(2)}</span></div>
      <div style="text-align:center"><span class="r-payment-chip">${paymentLabel} · PAID</span></div>
      <hr class="sep-dash" style="margin-top:8px">
      <div class="r-footer">
        Thank you for shopping at Elite Fashion!<br>
        Returns accepted within 7 days with bill<br>
        ${currentBill.notes ? `Note: ${currentBill.notes}` : ''}
      </div>
      <div class="r-barcode">|||| ${currentBill.id} ||||</div>
    </div>
    <script>window.onload=()=>{window.print();setTimeout(()=>window.close(),500)}<\/script>
    </body></html>`;
  } else {
    html = `<!DOCTYPE html><html><head><title>Invoice ${currentBill.id}</title>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
      *{margin:0;padding:0;box-sizing:border-box}
      body{font-family:'DM Sans',sans-serif;color:#0f172a;background:#fff}
      .page{padding:28px 34px}
      .hdr{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;margin-bottom:18px}
      .brand{font-size:24px;font-weight:800;letter-spacing:-.4px}
      .muted{font-size:12px;color:#64748b;line-height:1.45}
      .inv-title{font-size:26px;font-weight:800;color:#1d4ed8}
      .meta{font-size:12px;color:#334155;line-height:1.6;text-align:right}
      table{width:100%;border-collapse:collapse;margin-top:16px}
      th{background:#f8fafc;color:#475569;font-size:12px;text-transform:uppercase;letter-spacing:.4px;padding:10px 8px;border:1px solid #dbe3ec}
      .summary{margin-left:auto;margin-top:20px;max-width:320px}
      .sum-row{display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid #e2e8f0;font-size:13px}
      .sum-grand{display:flex;justify-content:space-between;padding:10px 0 0;margin-top:8px;border-top:2px solid #334155;font-size:18px;font-weight:800}
      .foot{margin-top:18px;font-size:12px;color:#475569;display:flex;justify-content:space-between;gap:16px}
      @media print{@page{size:${paperSize} portrait;margin:10mm}}
    </style></head><body>
    <div class="page">
      <div class="hdr">
        <div>
          <div class="brand">${settings.storeName}</div>
          <div class="muted">${settings.storeAddr}<br>Ph: ${settings.storeMobile || '—'}<br>GSTIN: ${settings.storeGST}</div>
        </div>
        <div>
          <div class="inv-title">TAX INVOICE</div>
          <div class="meta">Invoice: ${currentBill.id}<br>Date: ${now}<br>Tracking: ${trackingCode}<br>Payment: ${paymentLabel}<br>Cashier: ${currentBill.salesPerson || 'Admin User'}${currentBill.paymentRef ? `<br>Pay Ref: ${currentBill.paymentRef}` : ''}</div>
        </div>
      </div>
      <div class="muted"><strong style="color:#0f172a">Customer:</strong> ${customer.name} (${customer.phone})</div>
      <table>
        <thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead>
        <tbody>${fullRows}</tbody>
      </table>
      <div class="summary">
        <div class="sum-row"><span>Subtotal</span><span>₹${sub.toFixed(2)}</span></div>
        <div class="sum-row"><span>Discount (${discountRate.toFixed(1)}%)</span><span>-₹${discountAmount.toFixed(2)}</span></div>
        <div class="sum-row"><span>CGST (${(gstRate/2).toFixed(2)}%)</span><span>₹${cgst.toFixed(2)}</span></div>
        <div class="sum-row"><span>SGST (${(gstRate/2).toFixed(2)}%)</span><span>₹${sgst.toFixed(2)}</span></div>
        <div class="sum-grand"><span>Total</span><span>₹${grand.toFixed(2)}</span></div>
      </div>
      <div class="foot">
        <span>Thank you for shopping with us.${currentBill.notes ? ` Note: ${currentBill.notes}` : ''}</span>
        <span>${trackingCode}</span>
      </div>
    </div>
    <script>window.onload=()=>{window.print();setTimeout(()=>window.close(),500)}<\/script>
    </body></html>`;
  }

  const pw = window.open('', '_blank');
  pw.document.write(html);
  pw.document.close();
}

/*────────────────────────────────────
  INVENTORY
────────────────────────────────────*/
function renderInventory(list = products) {
  const tbody = document.getElementById('inventoryBody');
  tbody.innerHTML = list.map(p => {
    const status = p.stock > 10 ? ['badge-success','In Stock'] : p.stock > 0 ? ['badge-warning','Low Stock'] : ['badge-danger','Out of Stock'];
    return `<tr>
      <td><button class="btn btn-ghost btn-sm" onclick="showQRCode(${p.id})"><i class="fas fa-qrcode" style="color:var(--primary)"></i></button></td>
      <td><span style="font-family:var(--mono);font-size:12px;color:var(--muted)">${p.sku}</span></td>
      <td style="font-weight:600;color:var(--ink)">${p.name}</td>
      <td>${p.category}</td>
      <td><span class="badge badge-info">${p.size}</span></td>
      <td style="font-weight:600">${p.stock}</td>
      <td style="font-weight:700;color:var(--ink)">₹${p.price}</td>
      <td><span class="badge ${status[0]}">${status[1]}</span></td>
      <td>
        <button class="btn btn-outline btn-sm" onclick="editProduct(${p.id})"><i class="fas fa-edit"></i></button>
      </td>
    </tr>`;
  }).join('');
}

function filterInventory() {
  const q   = document.getElementById('invSearch').value.toLowerCase();
  const cat = document.getElementById('catFilter').value;
  const stk = document.getElementById('stkFilter').value;
  const res = products.filter(p => {
    const mQ = p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
    const mC = !cat || p.category === cat;
    const mS = !stk || (stk==='in'&&p.stock>10) || (stk==='low'&&p.stock>0&&p.stock<=10) || (stk==='out'&&p.stock===0);
    return mQ && mC && mS;
  });
  renderInventory(res);
}

function addProduct() {
  const name  = document.getElementById('productName').value.trim();
  const cat   = document.getElementById('productCategory').value;
  const size  = document.getElementById('productSize').value.trim() || 'One Size';
  const price = parseFloat(document.getElementById('productPrice').value) || 0;
  const stock = parseInt(document.getElementById('productStock').value)   || 0;
  if (!name) { toast('Enter a product name', 'error'); return; }
  if (editProductId) {
    const p = products.find(x => x.id === editProductId);
    if (p) {
      p.name = name;
      p.category = cat;
      p.size = size;
      p.price = price;
      p.stock = stock;
      toast('Product updated!', 'success');
    }
  } else {
    products.push({ id: Date.now(), name, category:cat, size, price, stock, sku:'PRD'+String(products.length+1).padStart(3,'0') });
    toast('Product added!', 'success');
  }
  closeModal('addProductModal');
  renderInventory();
  renderProducts();
  persistState();
  editProductId = null;
  document.getElementById('productName').value = '';
  document.getElementById('productPrice').value = '';
  document.getElementById('productStock').value = '';
}

function editProduct(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  editProductId = id;
  document.getElementById('productName').value     = p.name;
  document.getElementById('productCategory').value = p.category;
  document.getElementById('productSize').value     = p.size;
  document.getElementById('productPrice').value    = p.price;
  document.getElementById('productStock').value    = p.stock;
  openModal('addProductModal');
}

function exportInventory() { toast('Exporting inventory CSV…', 'info'); }

/*────────────────────────────────────
  QR CODE / LABEL
────────────────────────────────────*/
function showQRCode(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  const wrap = document.getElementById('qrCodeWrap');
  wrap.innerHTML = '';
  new QRCode(wrap, {
    text: JSON.stringify({ id:p.id, sku:p.sku, name:p.name, price:p.price }),
    width: 160, height: 160,
    colorDark: '#0d1b2a', colorLight: '#ffffff',
  });
  document.getElementById('qrProdName').textContent  = p.name;
  document.getElementById('qrProdPrice').textContent = '₹' + p.price;
  document.getElementById('qrProdSku').textContent   = p.sku;
  document.getElementById('qrProdSize').textContent  = 'Size: ' + p.size;
  document.getElementById('qrProdCat').textContent   = p.category;
  openModal('qrModal');
}

function parseScannedProductPayload(raw) {
  let text = String(raw || '').trim();
  if (!text) return null;
  if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) {
    text = text.slice(1, -1);
  }
  let parsed = null;
  if (text.startsWith('{')) parsed = safeParseJSON(text);
  if (!parsed && text.includes('%7B')) {
    const decoded = decodeURIComponent(text);
    parsed = safeParseJSON(decoded);
    text = decoded;
  }
  if (!parsed && text.startsWith('{\\')) {
    const unescaped = text.replace(/\\"/g, '"');
    parsed = safeParseJSON(unescaped);
    text = unescaped;
  }
  const id = parsed?.id ? Number(parsed.id) : null;
  const sku = String(parsed?.sku || text).trim();
  const name = String(parsed?.name || '').trim().toLowerCase();
  let product = null;
  if (id) product = products.find(p => Number(p.id) === id);
  if (!product && sku) product = products.find(p => String(p.sku).toLowerCase() === sku.toLowerCase());
  if (!product && name) product = products.find(p => String(p.name).toLowerCase() === name);
  return product || null;
}

function handleScannedProduct(rawText) {
  const product = parseScannedProductPayload(rawText);
  if (!product) {
    toast('Scanned QR does not match any product', 'warning');
    const status = document.getElementById('qrScannerStatus');
    if (status) status.textContent = 'No matching product found. Try another QR.';
    return;
  }
  addToBill(product.id);
  const status = document.getElementById('qrScannerStatus');
  if (status) status.textContent = `Added: ${product.name} (${product.sku})`;
  closeQrScanModal();
}

async function openQrScanModal() {
  openModal('scanQrModal');
  const status = document.getElementById('qrScannerStatus');
  if (status) status.textContent = 'Opening camera...';

  if (!navigator.mediaDevices?.getUserMedia) {
    if (status) status.textContent = 'Camera is not supported in this browser.';
    toast('Camera not supported. Use manual input.', 'warning');
    return;
  }

  try {
    qrScannerStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' },
      audio: false,
    });
    const video = document.getElementById('qrScannerVideo');
    if (!video) return;
    video.srcObject = qrScannerStream;
    await video.play();
    if (status) status.textContent = 'Scanning... point the camera at QR.';
    startQrScanLoop();
  } catch (err) {
    if (status) status.textContent = 'Cannot access camera. Use manual input below.';
    toast('Camera permission denied or unavailable', 'error');
  }
}

function closeQrScanModal() {
  stopQrScanLoop();
  if (qrScannerStream) {
    qrScannerStream.getTracks().forEach(t => t.stop());
    qrScannerStream = null;
  }
  const video = document.getElementById('qrScannerVideo');
  if (video) video.srcObject = null;
  closeModal('scanQrModal');
}

function startQrScanLoop() {
  stopQrScanLoop();
  const video = document.getElementById('qrScannerVideo');
  if (!video) return;
  const status = document.getElementById('qrScannerStatus');
  const canUseDetector = 'BarcodeDetector' in window;
  const canUseJsQr = typeof window.jsQR === 'function';
  let detector = null;
  if (canUseDetector) {
    try {
      detector = new BarcodeDetector({ formats: ['qr_code'] });
    } catch (_) {
      detector = null;
    }
  }

  const tick = async () => {
    if (!video.srcObject) return;
    if (detector && video.readyState >= 2) {
      try {
        const codes = await detector.detect(video);
        if (codes?.length) {
          const val = codes[0].rawValue || '';
          if (val) {
            handleScannedProduct(val);
            return;
          }
        }
      } catch (_) {
        if (status) status.textContent = 'Scanning in progress...';
      }
    } else if (canUseJsQr && video.readyState >= 2) {
      try {
        const w = video.videoWidth;
        const h = video.videoHeight;
        if (w && h) {
          if (!qrScanCanvas) {
            qrScanCanvas = document.createElement('canvas');
            qrScanCtx = qrScanCanvas.getContext('2d', { willReadFrequently: true });
          }
          qrScanCanvas.width = w;
          qrScanCanvas.height = h;
          qrScanCtx.drawImage(video, 0, 0, w, h);
          const img = qrScanCtx.getImageData(0, 0, w, h);
          const res = window.jsQR(img.data, w, h);
          if (res?.data) {
            handleScannedProduct(res.data);
            return;
          }
        }
      } catch (_) {
        if (status) status.textContent = 'Scanning in progress...';
      }
    } else if (status) {
      status.textContent = 'Auto scan not supported here. Use manual input.';
    }
    qrScanLoopHandle = window.requestAnimationFrame(tick);
  };
  qrScanLoopHandle = window.requestAnimationFrame(tick);
}

function stopQrScanLoop() {
  if (qrScanLoopHandle) {
    window.cancelAnimationFrame(qrScanLoopHandle);
    qrScanLoopHandle = 0;
  }
}

function scanQrManualInput() {
  const raw = document.getElementById('qrManualInput')?.value?.trim();
  if (!raw) { toast('Enter QR text to match product', 'warning'); return; }
  handleScannedProduct(raw);
}

function printLabel() {
  const name  = document.getElementById('qrProdName').textContent;
  const price = document.getElementById('qrProdPrice').textContent;
  const sku   = document.getElementById('qrProdSku').textContent;
  const size  = document.getElementById('qrProdSize').textContent;

  // Get QR image from canvas/img
  const qrCanvas = document.querySelector('#qrCodeWrap canvas');
  const qrImg    = document.querySelector('#qrCodeWrap img');
  let qrSrc = '';
  if (qrCanvas) qrSrc = qrCanvas.toDataURL();
  else if (qrImg) qrSrc = qrImg.src;

  const html = `<!DOCTYPE html><html><head><title>Label · ${sku}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;600;700;800&family=DM+Mono&display=swap');
    *{margin:0;padding:0;box-sizing:border-box}
    body{display:flex;justify-content:center;align-items:center;min-height:100vh;background:#f5f5f5;font-family:'DM Sans',sans-serif;padding:20px}
    .label{width:260px;background:#fff;border-radius:14px;padding:22px 18px 20px;border:1.5px solid #dde3ec;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.1)}
    .brand{font-size:13px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#0d1b2a;margin-bottom:2px}
    .brand-sub{font-size:8.5px;color:#999;letter-spacing:1px;text-transform:uppercase;margin-bottom:14px}
    .sep1{border:none;border-top:1.5px solid #0d1b2a;margin:12px 0}
    .sep2{border:none;border-top:1px dashed #d0d8e4;margin:10px 0}
    .qr-wrap{background:#f8fafc;border:1.5px solid #dde3ec;border-radius:10px;padding:12px;display:inline-block;margin:0 auto}
    .prod-name{font-size:16px;font-weight:700;color:#0d1b2a;margin-bottom:4px;letter-spacing:-.2px}
    .prod-price{font-size:28px;font-weight:900;color:#1d6ef5;letter-spacing:-1px;margin:6px 0}
    .chips{display:flex;justify-content:center;gap:8px;margin-top:8px;flex-wrap:wrap}
    .chip{background:#f1f5f9;border:1px solid #dde3ec;border-radius:5px;padding:3px 9px;font-size:10.5px;font-weight:600;color:#445566;font-family:'DM Mono',monospace}
    .footer{font-size:8.5px;color:#bbb;margin-top:12px;letter-spacing:.5px}
    @media print{body{background:#fff;padding:0}@page{size:80mm 100mm;margin:0}}
  </style></head><body>
  <div class="label">
    <div class="brand">Elite Fashion</div>
    <div class="brand-sub">Mumbai · Premium Retail</div>
    <hr class="sep1">
    <div class="qr-wrap">${qrSrc ? `<img src="${qrSrc}" width="140" height="140" alt="QR">` : ''}</div>
    <hr class="sep2">
    <div class="prod-name">${name}</div>
    <div class="prod-price">${price}</div>
    <div class="chips">
      <div class="chip">${sku}</div>
      <div class="chip">${size}</div>
    </div>
    <div class="footer">GST: ${settings.storeGST} · Ph: ${settings.storeMobile || '—'}</div>
  </div>
  <script>window.onload=()=>{window.print();setTimeout(()=>window.close(),500)}<\/script>
  </body></html>`;

  const pw = window.open('', '_blank');
  pw.document.write(html);
  pw.document.close();
}

/*────────────────────────────────────
  CUSTOMERS
────────────────────────────────────*/
function renderCustomers(list = customers) {
  const tbody = document.getElementById('customerBody');
  const tierBadge = { Gold:'badge-gold', Silver:'badge-info', Regular:'badge-success' };
  tbody.innerHTML = list.map(c => `
    <tr>
      <td style="font-weight:600;color:var(--ink)">${c.name}</td>
      <td style="font-family:var(--mono);font-size:12.5px">${c.phone}</td>
      <td style="font-size:12.5px;color:var(--muted)">${c.email || '—'}</td>
      <td><span class="badge ${tierBadge[c.tier] || 'badge-info'}">${c.tier}</span></td>
      <td style="font-weight:600">${c.points.toLocaleString()}</td>
      <td style="font-weight:600;color:var(--success)">₹${c.credit}</td>
      <td><button class="btn btn-outline btn-sm" onclick="editCustomer(${c.id})"><i class="fas fa-edit"></i></button></td>
    </tr>`).join('');

  document.getElementById('totalCustomers').textContent = customers.length;
  document.getElementById('loyaltyCount').textContent   = customers.filter(c => c.tier !== 'Regular').length;
  document.getElementById('totalCredit').textContent    = '₹' + customers.reduce((s,c) => s+c.credit, 0);
}

function searchCustomers() {
  const q = document.getElementById('custSearch').value.toLowerCase();
  renderCustomers(customers.filter(c => c.name.toLowerCase().includes(q) || c.phone.includes(q)));
}

function addCustomer() {
  const name  = document.getElementById('customerName').value.trim();
  const phone = document.getElementById('customerPhone').value.trim();
  const email = document.getElementById('customerEmail').value.trim();
  if (!name || !phone) { toast('Name and phone required', 'error'); return; }
  if (editCustomerId) {
    const c = customers.find(x => x.id === editCustomerId);
    if (c) {
      c.name = name;
      c.phone = phone;
      c.email = email;
      toast('Customer updated!', 'success');
    }
  } else {
    customers.push({ id: Date.now(), name, phone, email, tier:'Regular', points:0, credit:0 });
    toast('Customer added!', 'success');
  }
  closeModal('addCustomerModal');
  renderCustomers();
  updateCustomerSelect();
  persistState();
  editCustomerId = null;
  document.getElementById('customerName').value = '';
  document.getElementById('customerPhone').value = '';
  document.getElementById('customerEmail').value = '';
}

function editCustomer(id) {
  const c = customers.find(x => x.id === id);
  if (!c) return;
  editCustomerId = id;
  document.getElementById('customerName').value = c.name || '';
  document.getElementById('customerPhone').value = c.phone || '';
  document.getElementById('customerEmail').value = c.email || '';
  openModal('addCustomerModal');
}

/*────────────────────────────────────
  VENDORS
────────────────────────────────────*/
function renderVendors() {
  const tbody = document.getElementById('vendorBody');
  tbody.innerHTML = vendors.map(v => `
    <tr>
      <td style="font-weight:600;color:var(--ink)">${v.name}</td>
      <td>${v.contact || '—'}</td>
      <td style="font-family:var(--mono);font-size:12.5px">${v.phone}</td>
      <td>${v.paymentTerms || 'Net 30'}</td>
      <td style="font-family:var(--mono);font-size:12px">${v.taxId || '—'}</td>
      <td><span class="badge ${v.riskLevel === 'High' ? 'badge-danger' : v.riskLevel === 'Medium' ? 'badge-warning' : 'badge-success'}">${v.riskLevel || 'Low'}</span></td>
      <td><button class="btn btn-outline btn-sm" onclick="editVendor(${v.id})"><i class="fas fa-edit"></i></button></td>
    </tr>`).join('');
}

function addVendor() {
  const name    = document.getElementById('vendorName').value.trim();
  const contact = document.getElementById('vendorContact').value.trim();
  const phone   = document.getElementById('vendorPhone').value.trim();
  if (!name) { toast('Vendor name required', 'error'); return; }
  if (editVendorId) {
    const v = vendors.find(x => x.id === editVendorId);
    if (v) {
      v.name = name;
      v.contact = contact;
      v.phone = phone;
      v.paymentTerms = v.paymentTerms || 'Net 30';
      v.taxId = v.taxId || `EIN-${padNum(v.id, 6)}`;
      v.riskLevel = v.riskLevel || 'Low';
      toast('Vendor updated!', 'success');
    }
  } else {
    vendors.push({
      id: Date.now(),
      name,
      contact,
      phone,
      paymentTerms: 'Net 30',
      taxId: `EIN-${padNum(vendors.length + 1, 6)}`,
      riskLevel: 'Low',
    });
    toast('Vendor added!', 'success');
  }
  closeModal('addVendorModal');
  renderVendors();
  initPOForm();
  renderPOViews();
  persistState();
  editVendorId = null;
  document.getElementById('vendorName').value = '';
  document.getElementById('vendorContact').value = '';
  document.getElementById('vendorPhone').value = '';
}

function editVendor(id) {
  const v = vendors.find(x => x.id === id);
  if (!v) return;
  editVendorId = id;
  document.getElementById('vendorName').value = v.name || '';
  document.getElementById('vendorContact').value = v.contact || '';
  document.getElementById('vendorPhone').value = v.phone || '';
  openModal('addVendorModal');
}

/*────────────────────────────────────
  REPORTS
────────────────────────────────────*/
function generateReport() {
  const type = document.getElementById('reportType').value;
  const el = document.getElementById('reportContent');
  if (type === 'sales') {
    el.innerHTML = `
      <h3 style="margin-bottom:16px;color:var(--ink)">Sales Report</h3>
      <div class="tbl-wrap"><table>
        <thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>Mobile</th><th>Amount</th><th>Status</th></tr></thead>
        <tbody>${transactions.map(t=>`<tr>
          <td style="font-family:var(--mono);font-size:12.5px">${t.invoice}</td>
          <td>${t.date}</td><td>${t.customer}</td><td>${t.customerPhone || '—'}</td>
          <td style="font-weight:700">₹${Number(t.amount).toFixed(2)}</td>
          <td><span class="badge badge-success">${t.status}</span></td>
        </tr>`).join('')}</tbody>
      </table></div>
      <div style="margin-top:18px;padding:16px;background:var(--success-l);border-radius:var(--r-md);border:1px solid #a7f3d0">
        <strong>Total Revenue: ₹${transactions.reduce((s,t)=>s+Number(t.amount),0).toFixed(2)}</strong>
      </div>`;
  } else {
    const totalVal = products.reduce((s,p)=>s+p.price*p.stock,0);
    el.innerHTML = `
      <h3 style="margin-bottom:16px;color:var(--ink)">Inventory Report</h3>
      <div class="tbl-wrap"><table>
        <thead><tr><th>SKU</th><th>Product</th><th>Category</th><th>Stock</th><th>Unit Price</th><th>Value</th></tr></thead>
        <tbody>${products.map(p=>`<tr>
          <td style="font-family:var(--mono);font-size:12px">${p.sku}</td>
          <td style="font-weight:600">${p.name}</td><td>${p.category}</td>
          <td style="font-weight:600">${p.stock}</td>
          <td>₹${p.price}</td>
          <td style="font-weight:700;color:var(--primary)">₹${(p.price*p.stock).toLocaleString()}</td>
        </tr>`).join('')}</tbody>
      </table></div>
      <div style="margin-top:18px;padding:16px;background:var(--primary-l);border-radius:var(--r-md);border:1px solid #bfdbfe">
        <strong>Total Inventory Value: ₹${totalVal.toLocaleString()}</strong>
      </div>`;
  }
}

function exportReport() { toast('Exporting report…', 'info'); }

/*────────────────────────────────────
  SETTINGS
────────────────────────────────────*/
function saveSettings() {
  settings.storeName  = document.getElementById('storeName').value.trim();
  settings.storeGST   = document.getElementById('storeGST').value.trim();
  settings.storeAddr  = document.getElementById('storeAddr').value.trim();
  settings.storeMobile = document.getElementById('storeMobile').value.trim();
  applySettingsToUI();
  persistState();
  toast('Settings saved!', 'success');
}

/*────────────────────────────────────
  MODAL HELPERS
────────────────────────────────────*/
function openModal(id)  { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

function openAddProductModal() {
  editProductId = null;
  document.getElementById('productName').value = '';
  document.getElementById('productCategory').value = 'Men';
  document.getElementById('productSize').value = '';
  document.getElementById('productPrice').value = '';
  document.getElementById('productStock').value = '';
  openModal('addProductModal');
}

function openAddCustomerModal() {
  editCustomerId = null;
  document.getElementById('customerName').value = '';
  document.getElementById('customerPhone').value = '';
  document.getElementById('customerEmail').value = '';
  openModal('addCustomerModal');
}

function openAddVendorModal() {
  editVendorId = null;
  document.getElementById('vendorName').value = '';
  document.getElementById('vendorContact').value = '';
  document.getElementById('vendorPhone').value = '';
  openModal('addVendorModal');
}

function getNextPONumber() {
  const year = new Date().getFullYear();
  const seq = purchaseOrders.length + 1;
  return `PO-${year}-${padNum(seq, 4)}`;
}

function initPOForm() {
  const poNumber = document.getElementById('poNumber');
  if (!poNumber) return;
  poDraftLines = [];
  poNumber.value = getNextPONumber();
  const poVendor = document.getElementById('poVendor');
  const docVendor = document.getElementById('docVendor');
  const reqSel = document.getElementById('requisitionSelect');
  const vendorOptions = vendors.map(v => `<option value="${v.id}">${v.name}</option>`).join('');
  if (poVendor) poVendor.innerHTML = vendorOptions;
  if (docVendor) docVendor.innerHTML = vendorOptions;
  if (reqSel) reqSel.innerHTML = requisitions.map(r => `<option value="${r.id}">${r.id} · ${r.department}</option>`).join('');
  const poStatus = document.getElementById('poStatus');
  if (poStatus) poStatus.value = 'Draft';
  const poSubTotal = document.getElementById('poSubTotal');
  const poTaxAmount = document.getElementById('poTaxAmount');
  const poGrandTotal = document.getElementById('poGrandTotal');
  if (poSubTotal) poSubTotal.value = '0.00';
  if (poTaxAmount) poTaxAmount.value = '0.00';
  if (poGrandTotal) poGrandTotal.value = '0.00';
  renderPOLines();
}

function renderPOLines() {
  const body = document.getElementById('poLineBody');
  if (!body) return;
  if (!poDraftLines.length) {
    body.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--muted)">No line items added</td></tr>`;
    return;
  }
  body.innerHTML = poDraftLines.map((l, i) => `
    <tr>
      <td>${l.desc}</td>
      <td><span style="font-family:var(--mono);font-size:12px">${l.sku}</span></td>
      <td>${l.qty}</td>
      <td>${l.uom}</td>
      <td>₹${Number(l.unitPrice).toFixed(2)}</td>
      <td style="font-weight:700">₹${(l.qty * l.unitPrice).toFixed(2)}</td>
      <td><button class="btn btn-ghost btn-sm" onclick="removePOLine(${i})"><i class="fas fa-trash"></i></button></td>
    </tr>`).join('');
}

function addPOLine() {
  const desc = document.getElementById('poItemDesc')?.value?.trim();
  const sku = document.getElementById('poItemSku')?.value?.trim();
  const qty = Math.max(1, parseFloat(document.getElementById('poItemQty')?.value) || 1);
  const uom = document.getElementById('poItemUom')?.value?.trim() || 'pcs';
  const unitPrice = Math.max(0, parseFloat(document.getElementById('poItemPrice')?.value) || 0);
  if (!desc || !sku) { toast('Enter item description and SKU', 'warning'); return; }
  poDraftLines.push({ desc, sku, qty, uom, unitPrice, receivedQty: 0 });
  document.getElementById('poItemDesc').value = '';
  document.getElementById('poItemSku').value = '';
  document.getElementById('poItemQty').value = '1';
  document.getElementById('poItemPrice').value = '0';
  renderPOLines();
  updatePOTotals();
}

function removePOLine(index) {
  poDraftLines.splice(index, 1);
  renderPOLines();
  updatePOTotals();
}

function calcPOTotals(lines = poDraftLines) {
  const subTotal = lines.reduce((s, l) => s + (Number(l.qty) * Number(l.unitPrice)), 0);
  const discountRate = Math.max(0, Number(document.getElementById('poDiscountRate')?.value) || 0);
  const discountAmount = subTotal * discountRate / 100;
  const taxable = Math.max(0, subTotal - discountAmount);
  const taxRate = Math.max(0, Number(document.getElementById('poTaxRate')?.value) || 0);
  const taxAmount = taxable * taxRate / 100;
  const grandTotal = taxable + taxAmount;
  return { subTotal, discountRate, discountAmount, taxRate, taxAmount, grandTotal };
}

function updatePOTotals() {
  const t = calcPOTotals();
  const sub = document.getElementById('poSubTotal');
  const tax = document.getElementById('poTaxAmount');
  const grand = document.getElementById('poGrandTotal');
  if (sub) sub.value = t.subTotal.toFixed(2);
  if (tax) tax.value = t.taxAmount.toFixed(2);
  if (grand) grand.value = t.grandTotal.toFixed(2);
  checkPOBudget(t.grandTotal);
}

function checkPOBudget(total = null) {
  const budget = Math.max(0, Number(document.getElementById('poBudget')?.value) || 0);
  const t = total ?? (Number(document.getElementById('poGrandTotal')?.value) || 0);
  if (budget > 0 && t > budget) toast(`Budget alert: PO exceeds budget by ₹${(t - budget).toFixed(2)}`, 'warning');
}

function getApprovalLevel(amount) {
  if (amount >= 200000) return 'Manager + Finance + Director';
  if (amount >= 100000) return 'Manager + Finance';
  if (amount >= 50000) return 'Manager';
  return 'Auto Approved';
}

function routePOApproval() {
  const total = Number(document.getElementById('poGrandTotal')?.value) || 0;
  const level = getApprovalLevel(total);
  const status = document.getElementById('poStatus');
  if (status) status.value = 'Pending Approval';
  toast(`Approval routed to: ${level}`, 'info');
}

function convertRequisitionToPO() {
  const reqId = document.getElementById('requisitionSelect')?.value;
  const req = requisitions.find(r => r.id === reqId);
  if (!req) { toast('Select a requisition', 'warning'); return; }
  poDraftLines = (req.items || []).map(i => ({ ...i, receivedQty: 0 }));
  const poVendor = document.getElementById('poVendor');
  const poDepartment = document.getElementById('poDepartment');
  const poProject = document.getElementById('poProject');
  if (poVendor) poVendor.value = req.vendorId || poVendor.value;
  if (poDepartment) poDepartment.value = req.department || 'Operations';
  if (poProject) poProject.value = req.project || '';
  renderPOLines();
  updatePOTotals();
  toast(`${req.id} converted to PO draft`, 'success');
}

function savePO() {
  if (!poDraftLines.length) { toast('Add at least one PO line item', 'error'); return; }
  const poNumber = document.getElementById('poNumber')?.value || getNextPONumber();
  const vendorId = Number(document.getElementById('poVendor')?.value) || vendors[0]?.id;
  const department = document.getElementById('poDepartment')?.value || 'Operations';
  const project = document.getElementById('poProject')?.value || '';
  const template = document.getElementById('poTemplate')?.value || 'standard';
  const budget = Math.max(0, Number(document.getElementById('poBudget')?.value) || 0);
  const status = document.getElementById('poStatus')?.value || 'Draft';
  const totals = calcPOTotals(poDraftLines);
  const approval = getApprovalLevel(totals.grandTotal);
  const po = {
    poNumber,
    vendorId,
    department,
    project,
    template,
    status,
    approval,
    budget,
    lines: poDraftLines.map(l => ({ ...l, receivedQty: Number(l.receivedQty) || 0 })),
    ...totals,
    receivedValue: 0,
    invoiceAmount: Number((totals.grandTotal * 1.0).toFixed(2)),
    createdAt: new Date().toISOString(),
  };
  purchaseOrders.unshift(po);
  persistState();
  renderPOViews();
  initPOForm();
  toast(`PO ${po.poNumber} saved`, 'success');
}

function updatePOStatus(index, status) {
  const po = purchaseOrders[index];
  if (!po) return;
  po.status = status;
  persistState();
  renderPOViews();
}

function receivePO(index) {
  const po = purchaseOrders[index];
  if (!po) return;
  let totalReceivedValue = 0;
  po.lines.forEach((l, li) => {
    const remain = Math.max(0, Number(l.qty) - Number(l.receivedQty || 0));
    if (remain <= 0) return;
    const got = prompt(`Receive qty for ${l.sku} (remaining ${remain})`, String(remain));
    if (got === null) return;
    const add = Math.min(remain, Math.max(0, Number(got) || 0));
    l.receivedQty = Number(l.receivedQty || 0) + add;
    totalReceivedValue += add * Number(l.unitPrice);
  });
  po.receivedValue = Number((po.lines.reduce((s, l) => s + (Number(l.receivedQty || 0) * Number(l.unitPrice)), 0)).toFixed(2));
  const fullyReceived = po.lines.every(l => Number(l.receivedQty || 0) >= Number(l.qty));
  po.status = fullyReceived ? 'Fulfilled' : 'Partially Received';
  persistState();
  renderPOViews();
  toast(fullyReceived ? `${po.poNumber} fulfilled` : `${po.poNumber} partially received`, 'success');
}

function renderPOTable() {
  const body = document.getElementById('poTableBody');
  if (!body) return;
  if (!purchaseOrders.length) {
    body.innerHTML = `<tr><td colspan="9" style="text-align:center;color:var(--muted)">No purchase orders found</td></tr>`;
    return;
  }
  body.innerHTML = purchaseOrders.map((po, i) => {
    const vendor = vendors.find(v => v.id === po.vendorId);
    const budgetFlag = po.budget > 0 && po.grandTotal > po.budget;
    return `
      <tr>
        <td><span style="font-family:var(--mono);font-size:12px">${po.poNumber}</span></td>
        <td>${vendor?.name || '—'}</td>
        <td>${po.department || '—'}</td>
        <td style="font-weight:700">₹${Number(po.grandTotal).toFixed(2)}</td>
        <td>${po.approval || '—'}</td>
        <td>
          <select class="fselect" style="min-width:160px" onchange="updatePOStatus(${i}, this.value)">
            <option ${po.status==='Draft'?'selected':''}>Draft</option>
            <option ${po.status==='Pending Approval'?'selected':''}>Pending Approval</option>
            <option ${po.status==='Sent'?'selected':''}>Sent</option>
            <option ${po.status==='Partially Received'?'selected':''}>Partially Received</option>
            <option ${po.status==='Fulfilled'?'selected':''}>Fulfilled</option>
          </select>
        </td>
        <td><span class="badge ${budgetFlag ? 'badge-danger' : 'badge-success'}">${budgetFlag ? 'Exceeded' : 'Within'}</span></td>
        <td>₹${Number(po.receivedValue || 0).toFixed(2)}</td>
        <td><button class="btn btn-outline btn-sm" onclick="receivePO(${i})"><i class="fas fa-dolly"></i></button></td>
      </tr>`;
  }).join('');
}

function renderMatchTable() {
  const body = document.getElementById('matchTableBody');
  if (!body) return;
  if (!purchaseOrders.length) {
    body.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--muted)">No matching records</td></tr>`;
    return;
  }
  body.innerHTML = purchaseOrders.map(po => {
    const diffInvoice = Math.abs(Number(po.grandTotal) - Number(po.invoiceAmount || 0));
    const diffReceive = Math.abs(Number(po.grandTotal) - Number(po.receivedValue || 0));
    const matched = diffInvoice < 0.01 && (po.status === 'Fulfilled' ? diffReceive < 0.01 : true);
    return `
      <tr>
        <td><span style="font-family:var(--mono);font-size:12px">${po.poNumber}</span></td>
        <td>₹${Number(po.grandTotal).toFixed(2)}</td>
        <td>₹${Number(po.invoiceAmount || 0).toFixed(2)}</td>
        <td>₹${Number(po.receivedValue || 0).toFixed(2)}</td>
        <td><span class="badge ${matched ? 'badge-success' : 'badge-warning'}">${matched ? 'Matched' : 'Variance'}</span></td>
      </tr>`;
  }).join('');
}

function addVendorDocument() {
  const vendorId = Number(document.getElementById('docVendor')?.value);
  const type = document.getElementById('docType')?.value;
  const expiry = document.getElementById('docExpiry')?.value;
  if (!vendorId || !type || !expiry) { toast('Vendor, document and expiry required', 'warning'); return; }
  vendorDocuments.unshift({ vendorId, type, expiry });
  persistState();
  renderVendorDocuments();
  toast('Vendor document saved', 'success');
}

function renderVendorDocuments() {
  const body = document.getElementById('vendorDocBody');
  if (!body) return;
  if (!vendorDocuments.length) {
    body.innerHTML = `<tr><td colspan="4" style="text-align:center;color:var(--muted)">No documents added</td></tr>`;
    return;
  }
  const now = new Date();
  body.innerHTML = vendorDocuments.map(d => {
    const vendor = vendors.find(v => v.id === d.vendorId);
    const exp = new Date(d.expiry);
    const diffDays = Math.floor((exp - now) / 86400000);
    const alert = diffDays < 0 ? 'Expired' : diffDays <= 30 ? 'Expiring Soon' : 'Valid';
    const cls = alert === 'Expired' ? 'badge-danger' : alert === 'Expiring Soon' ? 'badge-warning' : 'badge-success';
    return `
      <tr>
        <td>${vendor?.name || '—'}</td>
        <td>${d.type}</td>
        <td>${d.expiry}</td>
        <td><span class="badge ${cls}">${alert}</span></td>
      </tr>`;
  }).join('');
}

function renderVendorScorecards() {
  const body = document.getElementById('vendorScoreBody');
  if (!body) return;
  body.innerHTML = vendors.map((v, i) => {
    const leadTime = 2 + (i % 12);
    const defect = ((i % 7) * 0.8 + 0.5).toFixed(1) + '%';
    const priceAcc = (92 + (i % 8)).toFixed(0) + '%';
    const risk = v.riskLevel || (i % 8 === 0 ? 'High' : i % 4 === 0 ? 'Medium' : 'Low');
    const cls = risk === 'High' ? 'badge-danger' : risk === 'Medium' ? 'badge-warning' : 'badge-success';
    return `
      <tr>
        <td>${v.name}</td>
        <td>${leadTime}</td>
        <td>${defect}</td>
        <td>${priceAcc}</td>
        <td><span class="badge ${cls}">${risk}</span></td>
        <td><button class="btn btn-outline btn-sm" onclick="openVendorPortal(${v.id})"><i class="fas fa-external-link-alt"></i> Portal</button></td>
      </tr>`;
  }).join('');
}

function openVendorPortal(vendorId) {
  const v = vendors.find(x => x.id === vendorId);
  toast(`Portal opened for ${v?.name || 'Vendor'} (demo)`, 'info');
}

function addVendorCommunication() {
  const msg = document.getElementById('vendorCommMsg')?.value?.trim();
  if (!msg) { toast('Enter communication note', 'warning'); return; }
  const vendorId = Number(document.getElementById('poVendor')?.value) || vendors[0]?.id;
  vendorCommunications.unshift({
    time: new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
    vendorId,
    message: msg,
  });
  document.getElementById('vendorCommMsg').value = '';
  persistState();
  renderVendorCommunication();
}

function renderVendorCommunication() {
  const body = document.getElementById('vendorCommBody');
  if (!body) return;
  if (!vendorCommunications.length) {
    body.innerHTML = `<tr><td colspan="3" style="text-align:center;color:var(--muted)">No communication logs</td></tr>`;
    return;
  }
  body.innerHTML = vendorCommunications.map(c => {
    const vendor = vendors.find(v => v.id === c.vendorId);
    return `
      <tr>
        <td>${c.time}</td>
        <td>${vendor?.name || '—'}</td>
        <td>${c.message}</td>
      </tr>`;
  }).join('');
}

function renderPOViews() {
  renderPOTable();
  renderMatchTable();
  renderVendorDocuments();
  renderVendorScorecards();
  renderVendorCommunication();
}

// close modal on backdrop click
document.querySelectorAll('.modal').forEach(m => {
  m.addEventListener('click', e => { if (e.target === m) m.classList.remove('open'); });
});

function registerOfflineSupport() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  if (offlineHandlersBound) return;
  offlineHandlersBound = true;

  window.addEventListener('offline', () => {
    toast('Offline mode enabled. Using local data.', 'warning');
  });

  window.addEventListener('online', () => {
    toast('Internet restored. Refreshing data…', 'success');
    setTimeout(() => window.location.reload(), 700);
  });
}

/*────────────────────────────────────
  MISC HELPERS
────────────────────────────────────*/
function showNotifications() {
  const low = products.filter(p => p.stock <= 5);
  toast(low.length ? `${low.length} product(s) running low on stock` : 'All stock levels are healthy ✓', low.length ? 'warning' : 'success');
}

function refreshSection() {
  renderInventory(); renderCustomers(); renderVendors(); renderRecentTransactions();
  toast('Data refreshed', 'success');
}

// keyboard shortcut
document.addEventListener('keydown', e => {
  if (e.ctrlKey && e.key === 'n') { e.preventDefault(); newBill(); }
});

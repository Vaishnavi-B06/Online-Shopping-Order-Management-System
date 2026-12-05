/* ===================== Cartwell front-end script =====================
   One file for all pages. Each page has <body data-page="..."> and the
   matching function in `pages` below runs when the page loads.
   All data comes from the backend API (which talks to MySQL).        */

// If the page is opened from the backend (port 5000) use a relative URL, otherwise point to localhost:5000
const API = location.port === '5000' ? '/api' : 'http://localhost:5000/api';

/* ---------- small helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
// esc() makes database text safe to show in HTML (prevents XSS)
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = d => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const badge = s => `<span class="badge status-${esc(String(s || 'none').toLowerCase())}">${esc(s || '-')}</span>`;
const loader = el => { el.innerHTML = '<div class="loader"></div>'; };
const emptyBox = (icon, text) => `<div class="empty"><i class="fa-solid ${icon}"></i>${esc(text)}</div>`;
const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

/* ---------- login state (token from the backend is kept in localStorage; data stays in MySQL) ---------- */
const auth = {
  get token() { return localStorage.getItem('cw_token'); },
  get user() { try { return JSON.parse(localStorage.getItem('cw_user')); } catch { return null; } },
  save(t, u) { localStorage.setItem('cw_token', t); localStorage.setItem('cw_user', JSON.stringify(u)); },
  clear() { localStorage.removeItem('cw_token'); localStorage.removeItem('cw_user'); }
};

/* ---------- API calls with fetch() ---------- */
async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (auth.token) headers.Authorization = 'Bearer ' + auth.token;
  let res;
  try { res = await fetch(API + path, { method, headers, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw new Error('Cannot reach the server. Is the backend running? (run "npm start" in the backend folder)'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && auth.token) { auth.clear(); }
    throw new Error(data.error || 'Request failed.');
  }
  return data;
}

/* ---------- toast notifications ---------- */
function toast(msg, type = 'success') {
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  t.innerHTML = `<i class="fa-solid ${type === 'error' ? 'fa-circle-exclamation' : 'fa-circle-check'}"></i><span>${esc(msg)}</span>`;
  $('#toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), 3200);
  setTimeout(() => t.remove(), 3700);
}

/* ---------- shopping cart (temporary, in localStorage) ---------- */
const cart = {
  get items() { try { return JSON.parse(localStorage.getItem('cw_cart')) || []; } catch { return []; } },
  save(items) { localStorage.setItem('cw_cart', JSON.stringify(items)); updateCartBadge(); },
  count() { return this.items.reduce((s, i) => s + i.qty, 0); },
  total() { return this.items.reduce((s, i) => s + i.qty * i.price, 0); },
  clear() { this.save([]); },
  add(p) {
    const items = this.items;
    const found = items.find(i => i.product_id === p.product_id);
    const inCart = found ? found.qty : 0;
    if (inCart + 1 > p.stock_quantity) return toast(`Only ${p.stock_quantity} in stock.`, 'error');
    if (found) { found.qty++; found.stock = p.stock_quantity; found.price = p.price; }
    else items.push({ product_id: p.product_id, product_name: p.product_name, category_name: p.category_name, price: p.price, stock: p.stock_quantity, qty: 1 });
    this.save(items);
    toast(`${p.product_name} added to cart`);
  }
};
function updateCartBadge() { const b = $('#cartBadge'); if (b) { b.textContent = cart.count(); b.hidden = cart.count() === 0; } }

/* ---------- product images ----------
   The Product table has no image column, so we match each product name to a
   curated local or product-specific photo, with a clean SVG card fallback. */
const PRODUCT_IMAGE_RULES = [
  [/\b(earbud|earbuds|airpod|airpods|in-ear)\b/, 'https://images.unsplash.com/photo-1636093973933-dcdc3a3dffbe?auto=format&fit=crop&w=640&q=80'],
  [/\b(headphone|headphones|earphone|earphones|headset)\b/, 'images/wireless-headphones.jpg'],
  [/\b(smartwatch|smart watch|watch|watches)\b/, 'images/smart-watch.jpg'],
  [/\b(hoodie|hoodies|sweatshirt|pullover)\b/, 'https://images.unsplash.com/photo-1620799140188-3b2a02fd9a77?auto=format&fit=crop&w=640&q=80'],
  [/\b(t-?shirt|tee|shirt|top)\b/, 'images/classic-tshirt.jpg'],
  [/\b(parfum|perfume|fragrance|cologne)\b/, 'https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=640&q=80'],
  [/\b(lipstick|lip\s*gloss|lip\s*balm)\b/, 'https://images.unsplash.com/photo-1585386959984-a4155222f0e4?auto=format&fit=crop&w=640&q=80'],
  [/\b(makeup|cosmetic|cosmetics|palette|brush)\b/, 'https://images.unsplash.com/photo-1512437136892-3d200c4645b9?auto=format&fit=crop&w=640&q=80'],
  [/\b(skin\s*care|skincare|serum|cleanser|moisturizer|lotion|cream|beauty)\b/, 'images/skin-care-kit.jpg'],
  [/\b(lamp|lamps|desk light|night\s*light)\b/, 'images/table-lamp.jpg'],
  [/\b(candle|candles|soy candle)\b/, 'https://images.unsplash.com/photo-1574266742257-41460b7992ee?auto=format&fit=crop&w=640&q=80'],
  [/\b(pillow|pillows|cushion|cushions)\b/, 'https://images.unsplash.com/photo-1557866034-802126dba015?auto=format&fit=crop&w=640&q=80'],
  [/\b(running shoes?|shoes?|sneakers?|trainers?|footwear)\b/, 'images/running-shoes.jpg'],
  [/\b(sunglass|sunglasses|shades|eyewear)\b/, 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=640&q=80'],
  [/\b(wallet|wallets|cardholder)\b/, 'https://images.unsplash.com/photo-1612023395494-1c4050b68647?auto=format&fit=crop&w=640&q=80'],
  [/\b(backpack|rucksack|laptop bag)\b/, 'https://images.unsplash.com/photo-1523469202498-5aca1ea1184b?auto=format&fit=crop&w=640&q=80'],
  [/\b(handbag|purse|tote|clutch|sling bag|satchel|bag)\b/, 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=640&q=80'],
  [/\b(speaker|speakers|soundbar)\b/, 'https://images.unsplash.com/photo-1565209559029-9e4094301949?auto=format&fit=crop&w=640&q=80'],
  [/\b(jacket|denim|coat)\b/, 'https://images.unsplash.com/photo-1485811661309-ab85183a729c?auto=format&fit=crop&w=640&q=80'],
  [/\b(mug|mugs|coffee cup|cup|cups)\b/, 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=640&q=80'],
  [/\b(yoga\s*mat|exercise mat|yoga)\b/, 'https://images.unsplash.com/photo-1548966268-b978ed7b2e83?auto=format&fit=crop&w=640&q=80'],
  [/\b(notebook|notebooks|journal|diary|planner|pens?|pencil|stationery)\b/, 'https://images.unsplash.com/photo-1632372903381-25a4872db53c?auto=format&fit=crop&w=640&q=80']
];

function imgFallback(p) {
  const palette = ['#d3e6d8', '#d9e6f6', '#f6dfda', '#f6ecc9'];
  const bg = palette[Math.abs(Number(p.product_id) || 0) % palette.length];
  const title = String(p.product_name || 'Product').slice(0, 26);
  const cat = String(p.category_name || 'Cartwell').slice(0, 22);
  const svgEsc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360">`
    + `<rect width="480" height="360" fill="${bg}"/>`
    + `<circle cx="240" cy="142" r="48" fill="#ffffff" fill-opacity="0.72"/>`
    + `<path d="M222 132h36l-4 28h-28l-4-28zm8-4a10 10 0 0 1 20 0" fill="none" stroke="#1b2540" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`
    + `<text x="240" y="232" text-anchor="middle" font-family="Georgia,serif" font-size="24" font-weight="600" fill="#1b2540">${svgEsc(title)}</text>`
    + `<text x="240" y="262" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#46506b">${svgEsc(cat)}</text>`
    + `</svg>`;
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}

function imgFor(p) {
  const name = String(p.product_name || '').toLowerCase();
  const desc = String(p.description || '').toLowerCase();
  for (const [pattern, url] of PRODUCT_IMAGE_RULES) {
    if (pattern.test(name)) return url;
  }
  for (const [pattern, url] of PRODUCT_IMAGE_RULES) {
    if (pattern.test(desc)) return url;
  }
  return imgFallback(p);
}

window._imgFallback = img => {
  img.onerror = null;
  img.src = imgFallback({
    product_id: img.dataset.pid,
    product_name: img.dataset.pname || img.alt,
    category_name: img.dataset.pcat
  });
};

const imgTag = p => `<img loading="lazy" src="${imgFor(p)}" alt="${esc(p.product_name)}" data-pid="${esc(p.product_id)}" data-pname="${esc(p.product_name)}" data-pcat="${esc(p.category_name || '')}" onerror="_imgFallback(this)">`;

/* ---------- header / footer / guards ---------- */
function renderLayout() {
  const u = auth.user, page = document.body.dataset.page;
  const link = (href, text, key) => `<a href="${href}" class="${page === key ? 'active' : ''}">${text}</a>`;
  let links = link('index.html', 'Home', 'index') + link('products.html', 'Products', 'products');
  if (u && u.role === 'admin') links += link('admin.html', 'Admin', 'admin') + link('customers.html', 'Customers', 'customers');
  if (u && u.role === 'customer') links += link('orders.html', 'My orders', 'orders');
  if (!u || u.role === 'customer') links += `<a class="cart-link ${page === 'cart' ? 'active' : ''}" href="cart.html" aria-label="Cart"><i class="fa-solid fa-bag-shopping"></i> Cart<span class="badge-count" id="cartBadge" hidden>0</span></a>`;
  links += u ? `<button id="logoutBtn">Log out (${esc(u.name.split(' ')[0])})</button>`
             : link('login.html', 'Log in', 'login') + `<a class="btn sm" href="register.html">Sign up</a>`;
  $('#site-header').innerHTML = `<header class="site-header"><div class="wrap nav">
    <a class="brand" href="index.html"><i class="fa-solid fa-bag-shopping"></i>Cartwell</a>
    <button class="icon-btn burger" id="burger" aria-label="Menu"><i class="fa-solid fa-bars"></i></button>
    <nav class="nav-links" id="navLinks">${links}</nav></div></header>`;
  $('#site-footer').innerHTML = `<footer class="site-footer"><div class="wrap">
    <div class="cols"><div><h3>Cartwell</h3><p class="small">Online Shopping and Order Management System. A B.Tech IT DBMS project built with Node.js, Express and MySQL.</p></div>
    <div><h3>Shop</h3><a href="products.html">All products</a><a href="cart.html">Cart</a><a href="orders.html">My orders</a></div>
    <div><h3>Account</h3><a href="login.html">Log in</a><a href="register.html">Register</a></div></div>
    <div class="copy">College project. Payments are simulated. No real transactions happen.</div></div></footer>`;
  $('#burger').onclick = () => $('#navLinks').classList.toggle('open');
  const lo = $('#logoutBtn');
  if (lo) lo.onclick = () => { auth.clear(); location.href = 'index.html'; };
  updateCartBadge();
}

// Redirect to login if the user is not logged in with the right role. Returns true when allowed.
function requireLogin(role) {
  const u = auth.user;
  if (!u || !auth.token) { location.href = 'login.html?next=' + encodeURIComponent(location.pathname.split('/').pop()); return false; }
  if (role && u.role !== role) {
    document.querySelector('main').innerHTML = `<div class="wrap">${emptyBox('fa-lock', role === 'admin' ? 'This page is for the admin only.' : 'This page is for customers.')}</div>`;
    return false;
  }
  return true;
}

function revealOnScroll() {
  if (!('IntersectionObserver' in window)) return $$('.reveal').forEach(e => e.classList.add('show'));
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('show'); io.unobserve(e.target); } }), { threshold: .1 });
  $$('.reveal').forEach(e => io.observe(e));
}

// Counts a number up from 0 (used on dashboard cards)
function animateCount(el, target, isMoney) {
  const start = performance.now(), dur = 900;
  const step = now => {
    const p = Math.min((now - start) / dur, 1), v = target * (1 - Math.pow(1 - p, 3));
    el.textContent = isMoney ? money(v) : Math.round(v).toLocaleString('en-IN');
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ---------- modal + form helpers ---------- */
function closeModal() { $$('.modal').forEach(m => m.remove()); }
function openModal(title, html, onSubmit) {
  closeModal();
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<div class="modal-box" role="dialog" aria-label="${esc(title)}"><div class="modal-head"><h3>${esc(title)}</h3>
    <button class="icon-btn" data-close aria-label="Close"><i class="fa-solid fa-xmark"></i></button></div>
    <form class="modal-body">${html}<p class="form-msg" role="alert"></p>
    ${onSubmit ? '<div class="row end"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn">Save</button></div>' : ''}</form></div>`;
  document.body.appendChild(m);
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) closeModal(); });
  if (onSubmit) $('form', m).addEventListener('submit', async e => {
    e.preventDefault();
    const msg = $('.form-msg', m); msg.textContent = '';
    try { await onSubmit(Object.fromEntries(new FormData(e.target))); closeModal(); }
    catch (err) { msg.textContent = err.message; }
  });
  return m;
}

// Wires up a normal page form: validation message, disabled button while saving, error display
function handleForm(form, action) {
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const msg = $('.form-msg', form), btn = $('button:not([type=button])', form);
    msg.textContent = ''; msg.classList.remove('ok');
    if (!form.checkValidity()) { form.reportValidity(); return; }
    btn.disabled = true;
    try { await action(Object.fromEntries(new FormData(form)), msg); }
    catch (err) { msg.textContent = err.message; }
    btn.disabled = false;
  });
}

/* ---------- shared renderers ---------- */
const productCache = {};
function productCard(p) {
  productCache[p.product_id] = p;
  const out = p.stock_quantity <= 0, low = p.stock_quantity > 0 && p.stock_quantity < 10;
  return `<article class="card product"><div class="img">${imgTag(p)}</div><div class="body">
    <span class="tag">${esc(p.category_name || 'Uncategorised')}</span><h3>${esc(p.product_name)}</h3>
    <p class="muted small">${esc(p.description || '')}</p>
    <div class="row between"><strong>${money(p.price)}</strong><span class="stock ${out ? 'out' : low ? 'low' : ''}">${out ? 'Out of stock' : p.stock_quantity + ' in stock'}</span></div>
    <button class="btn block" data-add="${p.product_id}" ${out ? 'disabled' : ''}><i class="fa-solid fa-cart-plus"></i> Add to cart</button></div></article>`;
}
document.addEventListener('click', e => {           // one listener handles every "Add to cart" button
  const b = e.target.closest('[data-add]');
  if (b) { const u = auth.user; if (u && u.role === 'admin') return toast('Admins cannot shop. Use a customer account.', 'error'); cart.add(productCache[b.dataset.add]); }
});

function orderDetailHTML(o) {
  const pay = (o.payments || []).map(p => `${esc(p.payment_method)} - ${badge(p.payment_status)} - ${money(p.amount)}`).join('<br>') || 'No payment record';
  return `<p class="small muted">Order #${o.order_id} placed on ${fmtDate(o.order_date)}${o.customer_name ? ' by ' + esc(o.customer_name) : ''}</p>
    <p>${badge(o.order_status)}</p>
    <ul class="order-items">${o.items.map(i => `<li><span>${esc(i.product_name)} x ${i.quantity}</span><span>${money(i.unit_price * i.quantity)}</span></li>`).join('')}
    <li><strong>Total</strong><strong>${money(o.total_amount)}</strong></li></ul>
    <p class="small"><strong>Payment:</strong><br>${pay}</p>`;
}

/* ===================== PAGE LOGIC ===================== */
const pages = {

  /* ---- Home ---- */
  async index() {
    const [cats, prods] = await Promise.all([api('/categories'), api('/products')]);
    $('#cats').innerHTML = cats.length ? cats.map(c => `<a class="card cat-card" href="products.html?category=${c.category_id}">
      <h3>${esc(c.category_name)}</h3><p class="small muted">${esc(c.description || '')}</p><span class="small">${c.product_count} products</span></a>`).join('')
      : emptyBox('fa-tags', 'No categories yet. The admin can add some.');
    const featured = prods.filter(p => p.stock_quantity > 0).slice(0, 4);
    $('#featured').innerHTML = featured.length ? featured.map(productCard).join('') : emptyBox('fa-box-open', 'No products yet.');
    $$('#heroArt .blob').forEach((b, i) => { if (featured[i]) b.innerHTML = imgTag(featured[i], 520, 480); });
  },

  /* ---- Products: search, filter, sort ---- */
  async products() {
    const params = new URLSearchParams(location.search);
    const sel = $('#categoryFilter');
    const cats = await api('/categories');
    cats.forEach(c => sel.insertAdjacentHTML('beforeend', `<option value="${c.category_id}">${esc(c.category_name)}</option>`));
    sel.value = params.get('category') || ''; $('#search').value = params.get('search') || '';
    const load = async () => {
      loader($('#productGrid'));
      const q = new URLSearchParams({ search: $('#search').value.trim(), category: sel.value, sort: $('#sortBy').value });
      try {
        const list = await api('/products?' + q);
        $('#resultCount').textContent = `${list.length} product${list.length === 1 ? '' : 's'} found`;
        $('#productGrid').innerHTML = list.length ? list.map(productCard).join('') : emptyBox('fa-magnifying-glass', 'No products match your search.');
      } catch (e) { $('#productGrid').innerHTML = emptyBox('fa-circle-exclamation', e.message); }
    };
    $('#search').addEventListener('input', debounce(load));
    sel.onchange = $('#sortBy').onchange = load;
    load();
  },

  /* ---- Register ---- */
  register() {
    handleForm($('#registerForm'), async (data, msg) => {
      await api('/customers', { method: 'POST', body: data });
      msg.classList.add('ok'); msg.textContent = 'Account created. Taking you to log in...';
      toast('Registration successful');
      setTimeout(() => (location.href = 'login.html'), 1200);
    });
  },

  /* ---- Login ---- */
  login() {
    handleForm($('#loginForm'), async data => {
      const r = await api('/auth/login', { method: 'POST', body: data });
      auth.save(r.token, r.user);
      const next = new URLSearchParams(location.search).get('next');
      location.href = next || (r.user.role === 'admin' ? 'admin.html' : 'products.html');
    });
  },

  /* ---- Cart ---- */
  async cart() {
    const box = $('#cartLayout');
    if (cart.items.length) {          // refresh prices and stock from MySQL
      try {
        const fresh = Object.fromEntries((await api('/products')).map(p => [p.product_id, p]));
        cart.save(cart.items.filter(i => fresh[i.product_id] && fresh[i.product_id].stock_quantity > 0).map(i => {
          const f = fresh[i.product_id];
          return { ...i, price: f.price, stock: f.stock_quantity, qty: Math.min(i.qty, f.stock_quantity) };
        }));
      } catch { /* show the saved cart if the server is down */ }
    }
    const draw = () => {
      const items = cart.items;
      if (!items.length) { box.style.display = 'block'; box.innerHTML = emptyBox('fa-bag-shopping', 'Your cart is empty.') + '<p style="text-align:center"><a class="btn" href="products.html">Browse products</a></p>'; return; }
      box.style.display = '';
      box.innerHTML = `<div class="card panel">${items.map(i => `<div class="cart-item">
        ${imgTag(i, 160, 160)}
        <div><h3>${esc(i.product_name)}</h3><p class="muted small">${money(i.price)} each</p>
          <div class="qty"><button data-dec="${i.product_id}" aria-label="Decrease">-</button><span>${i.qty}</span><button data-inc="${i.product_id}" aria-label="Increase">+</button></div></div>
        <div style="text-align:right"><strong>${money(i.price * i.qty)}</strong><br><button class="icon-btn" data-remove="${i.product_id}" aria-label="Remove ${esc(i.product_name)}"><i class="fa-solid fa-trash"></i></button></div></div>`).join('')}</div>
        <aside class="card summary"><h3>Order summary</h3>
        <div class="line"><span>Items</span><span>${cart.count()}</span></div><div class="line"><span>Subtotal</span><span>${money(cart.total())}</span></div>
        <div class="line"><span>Delivery</span><span>Free</span></div><div class="line total"><span>Total</span><span>${money(cart.total())}</span></div>
        <a class="btn block" href="checkout.html">Proceed to checkout</a></aside>`;
    };
    box.addEventListener('click', e => {
      const items = cart.items, t = e.target.closest('button'); if (!t) return;
      const id = Number(t.dataset.inc || t.dataset.dec || t.dataset.remove), item = items.find(i => i.product_id === id);
      if (!item) return;
      if (t.dataset.inc) { if (item.qty >= item.stock) return toast(`Only ${item.stock} in stock.`, 'error'); item.qty++; }
      if (t.dataset.dec) item.qty = Math.max(1, item.qty - 1);
      cart.save(t.dataset.remove ? items.filter(i => i.product_id !== id) : items);
      draw();
    });
    draw();
  },

  /* ---- Checkout ---- */
  async checkout() {
    if (!requireLogin('customer')) return;
    const box = $('#checkoutLayout');
    if (!cart.items.length) { box.style.display = 'block'; box.innerHTML = emptyBox('fa-bag-shopping', 'Your cart is empty.') + '<p style="text-align:center"><a class="btn" href="products.html">Browse products</a></p>'; return; }
    let addresses = await api(`/customers/${auth.user.id}/addresses`);
    const draw = () => {
      box.innerHTML = `<div class="card panel"><form id="checkoutForm" novalidate>
        <h3>Delivery address</h3>
        ${addresses.map((a, i) => `<label class="option"><input type="radio" name="address_id" value="${a.address_id}" ${i === 0 ? 'checked' : ''}><span>${esc(a.street)}<br><span class="muted small">${esc(a.city)}, ${esc(a.state)} - ${esc(a.pincode)}</span></span></label>`).join('')}
        <button type="button" class="btn ghost sm" id="newAddr"><i class="fa-solid fa-plus"></i> Add another address</button>
        <h3 style="margin-top:26px">Payment method <span class="muted small">(simulated)</span></h3>
        ${['Card', 'UPI', 'Cash on Delivery'].map((m, i) => `<label class="option"><input type="radio" name="payment_method" value="${m}" ${i === 0 ? 'checked' : ''}><span>${m}</span></label>`).join('')}
        <p class="form-msg" role="alert"></p></form></div>
        <aside class="card summary"><h3>Order summary</h3>
        ${cart.items.map(i => `<div class="line small"><span>${esc(i.product_name)} x ${i.qty}</span><span>${money(i.price * i.qty)}</span></div>`).join('')}
        <div class="line total"><span>Total</span><span>${money(cart.total())}</span></div>
        <button class="btn block" id="placeOrder" ${addresses.length ? '' : 'disabled'}>Confirm order</button></aside>`;
      $('#newAddr').onclick = () => openModal('New address', `<div class="form-grid">
        <div class="full"><label>Street address</label><input name="street" required></div><div><label>City</label><input name="city" required></div>
        <div><label>State</label><input name="state" required></div><div><label>Pincode</label><input name="pincode" maxlength="6" required></div></div>`,
        async d => { await api(`/customers/${auth.user.id}/addresses`, { method: 'POST', body: d }); addresses = await api(`/customers/${auth.user.id}/addresses`); toast('Address saved'); draw(); });
      $('#placeOrder').onclick = async () => {
        const f = new FormData($('#checkoutForm')), msg = $('.form-msg'), btn = $('#placeOrder');
        btn.disabled = true; msg.textContent = '';
        try {
          const r = await api('/orders', { method: 'POST', body: {
            address_id: Number(f.get('address_id')), payment_method: f.get('payment_method'),
            items: cart.items.map(i => ({ product_id: i.product_id, quantity: i.qty })) } });
          cart.clear(); toast(`Order #${r.order_id} placed`);
          box.style.display = 'block';
          box.innerHTML = `<div class="empty"><i class="fa-solid fa-circle-check" style="color:var(--ok)"></i><h2>Thank you. Order #${r.order_id} is placed.</h2><p>Total ${money(r.total_amount)}. Payment status: ${esc(r.payment_status)}.</p><a class="btn" href="orders.html">View my orders</a></div>`;
        } catch (err) { msg.textContent = err.message; btn.disabled = false; }
      };
    };
    draw();
  },

  /* ---- My Orders ---- */
  async orders() {
    if (!requireLogin('customer')) return;
    const box = $('#orderList');
    const draw = async () => {
      const orders = await api('/orders');
      box.innerHTML = orders.length ? orders.map(o => `<article class="card order-card">
        <div class="row between"><div><h3>Order #${o.order_id}</h3><span class="muted small">${fmtDate(o.order_date)}</span></div>
        <div class="row">${badge(o.order_status)} ${o.payment_status ? 'Payment: ' + badge(o.payment_status) : ''}<strong>${money(o.total_amount)}</strong></div></div>
        <ul class="order-items">${o.items.map(i => `<li><span>${esc(i.product_name)} x ${i.quantity}</span><span>${money(i.unit_price * i.quantity)}</span></li>`).join('')}</ul>
        ${o.order_status === 'Pending' ? `<button class="btn ghost sm" style="margin-top:14px" data-cancel="${o.order_id}">Cancel order</button>` : ''}</article>`).join('')
        : emptyBox('fa-receipt', 'You have not placed any orders yet.') + '<p style="text-align:center"><a class="btn" href="products.html">Start shopping</a></p>';
    };
    box.addEventListener('click', async e => {
      const b = e.target.closest('[data-cancel]'); if (!b || !confirm('Cancel this order?')) return;
      try { await api('/orders/' + b.dataset.cancel, { method: 'PUT', body: { order_status: 'Cancelled' } }); toast('Order cancelled'); draw(); }
      catch (err) { toast(err.message, 'error'); }
    });
    await draw();
  },

  /* ---- Customer management (admin) ---- */
  async customers() {
    if (!requireLogin('admin')) return;
    const box = $('#customerTable');
    const load = async () => {
      const list = await api('/customers?search=' + encodeURIComponent($('#search').value.trim()));
      box.innerHTML = list.length ? `<table><thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Phone</th><th>Joined</th><th>Orders</th><th></th></tr></thead><tbody>
        ${list.map(c => `<tr><td>${c.customer_id}</td><td>${esc(c.customer_name)}</td><td>${esc(c.email)}</td><td>${esc(c.phone || '-')}</td><td>${fmtDate(c.created_at)}</td><td>${c.order_count}</td>
        <td class="row"><button class="btn ghost sm" data-view="${c.customer_id}">View</button><button class="btn danger sm" data-del="${c.customer_id}">Delete</button></td></tr>`).join('')}</tbody></table>`
        : emptyBox('fa-users', 'No customers found.');
    };
    $('#search').addEventListener('input', debounce(load));
    box.addEventListener('click', async e => {
      const v = e.target.closest('[data-view]'), d = e.target.closest('[data-del]');
      try {
        if (v) {
          const c = await api('/customers/' + v.dataset.view);
          openModal(c.customer_name, `<p class="small muted">${esc(c.email)} | ${esc(c.phone || 'no phone')} | joined ${fmtDate(c.created_at)}</p>
            <h3>Addresses</h3>${c.addresses.map(a => `<p class="small">${esc(a.street)}, ${esc(a.city)}, ${esc(a.state)} - ${esc(a.pincode)}</p>`).join('') || '<p class="small muted">None</p>'}
            <h3>Orders</h3>${c.orders.map(o => `<p class="small">#${o.order_id} - ${fmtDate(o.order_date)} - ${badge(o.order_status)} - ${money(o.total_amount)}</p>`).join('') || '<p class="small muted">No orders yet</p>'}`);
        }
        if (d && confirm('Delete this customer? This cannot be undone.')) { await api('/customers/' + d.dataset.del, { method: 'DELETE' }); toast('Customer deleted'); load(); }
      } catch (err) { toast(err.message, 'error'); }
    });
    await load();
  },

  /* ---- Admin: dashboard, products, categories, orders ---- */
  async admin() {
    if (!requireLogin('admin')) return;
    const loaded = {};
    let categories = [];
    const tabs = {
      async dashboard() {
        const s = await api('/dashboard/stats');
        $('#tab-dashboard').innerHTML = `<div class="stats">
          <div class="card stat"><span class="muted small">Total customers</span><div class="num" data-n="${s.totalCustomers}">0</div></div>
          <div class="card stat"><span class="muted small">Total products</span><div class="num" data-n="${s.totalProducts}">0</div><span class="small">${s.lowStockProducts} low on stock</span></div>
          <div class="card stat"><span class="muted small">Total orders</span><div class="num" data-n="${s.totalOrders}">0</div></div>
          <div class="card stat"><span class="muted small">Revenue (excl. cancelled)</span><div class="num" data-n="${s.totalRevenue}" data-money="1">0</div></div></div>
          <div class="two-col"><div class="card panel"><h3>Recent orders</h3><div class="table-wrap"><table><thead><tr><th>#</th><th>Customer</th><th>Date</th><th>Status</th><th>Total</th></tr></thead><tbody>
          ${s.recentOrders.map(o => `<tr><td>${o.order_id}</td><td>${esc(o.customer_name)}</td><td>${fmtDate(o.order_date)}</td><td>${badge(o.order_status)}</td><td>${money(o.total_amount)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">No orders yet</td></tr>'}</tbody></table></div></div>
          <div class="grid"><div class="card panel"><h3>Order status summary</h3>${s.statusSummary.map(r => `<div class="row between" style="margin:8px 0">${badge(r.order_status)}<span>${r.count} orders | ${money(r.amount)}</span></div>`).join('') || '<p class="muted small">No orders yet</p>'}</div>
          <div class="card panel"><h3>Inventory (lowest stock)</h3>${s.inventory.map(p => `<div class="row between small" style="margin:8px 0"><span>${esc(p.product_name)}</span><strong class="stock ${p.stock_quantity < 10 ? 'low' : ''}">${p.stock_quantity}</strong></div>`).join('') || '<p class="muted small">No products yet</p>'}</div></div></div>`;
        $$('#tab-dashboard [data-n]').forEach(el => animateCount(el, Number(el.dataset.n), !!el.dataset.money));
      },

      async products() {
        categories = await api('/categories');
        const draw = async () => {
          const list = await api('/products?search=' + encodeURIComponent($('#pSearch').value.trim()));
          productsData = Object.fromEntries(list.map(p => [p.product_id, p]));
          $('#productTable').innerHTML = list.length ? `<table><thead><tr><th>ID</th><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th></th></tr></thead><tbody>
            ${list.map(p => `<tr><td>${p.product_id}</td><td>${esc(p.product_name)}</td><td>${esc(p.category_name || '-')}</td><td>${money(p.price)}</td>
            <td><input class="stock-input" type="number" min="0" value="${p.stock_quantity}" data-stock="${p.product_id}" aria-label="Stock for ${esc(p.product_name)}"></td>
            <td class="row"><button class="btn ghost sm" data-edit="${p.product_id}">Edit</button><button class="btn danger sm" data-del="${p.product_id}">Delete</button></td></tr>`).join('')}</tbody></table>` : emptyBox('fa-box-open', 'No products found.');
        };
        let productsData = {};
        const form = (p = {}) => `<div class="form-grid"><div class="full"><label>Product name</label><input name="product_name" required value="${esc(p.product_name || '')}"></div>
          <div><label>Category</label><select name="category_id"><option value="">None</option>${categories.map(c => `<option value="${c.category_id}" ${c.category_id === p.category_id ? 'selected' : ''}>${esc(c.category_name)}</option>`).join('')}</select></div>
          <div><label>Price (₹)</label><input name="price" type="number" min="0" step="0.01" required value="${p.price ?? ''}"></div>
          <div><label>Stock quantity</label><input name="stock_quantity" type="number" min="0" step="1" value="${p.stock_quantity ?? 0}"></div>
          <div class="full"><label>Description</label><input name="description" maxlength="255" value="${esc(p.description || '')}"></div></div>`;
        $('#pSearch').addEventListener('input', debounce(draw));
        $('#addProduct').onclick = () => openModal('Add product', form(), async d => { await api('/products', { method: 'POST', body: d }); toast('Product added'); draw(); });
        $('#productTable').addEventListener('click', async e => {
          const ed = e.target.closest('[data-edit]'), del = e.target.closest('[data-del]');
          if (ed) { const p = productsData[ed.dataset.edit]; openModal('Edit product', form(p), async d => { await api('/products/' + p.product_id, { method: 'PUT', body: d }); toast('Product updated'); draw(); }); }
          if (del && confirm('Delete this product?')) { try { await api('/products/' + del.dataset.del, { method: 'DELETE' }); toast('Product deleted'); draw(); } catch (err) { toast(err.message, 'error'); } }
        });
        $('#productTable').addEventListener('change', async e => {   // quick stock update
          const i = e.target.closest('[data-stock]'); if (!i) return;
          const p = productsData[i.dataset.stock];
          try { await api('/products/' + p.product_id, { method: 'PUT', body: { ...p, stock_quantity: i.value } }); p.stock_quantity = Number(i.value); toast('Stock updated'); }
          catch (err) { toast(err.message, 'error'); i.value = p.stock_quantity; }
        });
        await draw();
      },

      async categories() {
        const draw = async () => {
          categories = await api('/categories');
          $('#categoryTable').innerHTML = categories.length ? `<table><thead><tr><th>ID</th><th>Name</th><th>Description</th><th>Products</th><th></th></tr></thead><tbody>
            ${categories.map(c => `<tr><td>${c.category_id}</td><td>${esc(c.category_name)}</td><td>${esc(c.description || '')}</td><td>${c.product_count}</td>
            <td class="row"><button class="btn ghost sm" data-edit="${c.category_id}">Edit</button><button class="btn danger sm" data-del="${c.category_id}">Delete</button></td></tr>`).join('')}</tbody></table>` : emptyBox('fa-tags', 'No categories yet.');
        };
        const form = (c = {}) => `<label>Category name</label><input name="category_name" required value="${esc(c.category_name || '')}"><label style="margin-top:12px">Description</label><input name="description" maxlength="255" value="${esc(c.description || '')}">`;
        $('#addCategory').onclick = () => openModal('Add category', form(), async d => { await api('/categories', { method: 'POST', body: d }); toast('Category added'); draw(); });
        $('#categoryTable').addEventListener('click', async e => {
          const ed = e.target.closest('[data-edit]'), del = e.target.closest('[data-del]');
          if (ed) { const c = categories.find(x => x.category_id === Number(ed.dataset.edit)); openModal('Edit category', form(c), async d => { await api('/categories/' + c.category_id, { method: 'PUT', body: d }); toast('Category updated'); draw(); }); }
          if (del && confirm('Delete this category?')) { try { await api('/categories/' + del.dataset.del, { method: 'DELETE' }); toast('Category deleted'); draw(); } catch (err) { toast(err.message, 'error'); } }
        });
        await draw();
      },

      async orders() {
        const draw = async () => {
          const q = new URLSearchParams({ search: $('#oSearch').value.trim(), status: $('#oStatus').value });
          const list = await api('/orders?' + q);
          $('#orderTable').innerHTML = list.length ? `<table><thead><tr><th>#</th><th>Customer</th><th>Date</th><th>Total</th><th>Payment</th><th>Status</th><th></th></tr></thead><tbody>
            ${list.map(o => `<tr><td>${o.order_id}</td><td>${esc(o.customer_name)}</td><td>${fmtDate(o.order_date)}</td><td>${money(o.total_amount)}</td><td>${badge(o.payment_status)}</td>
            <td><select data-status="${o.order_id}" aria-label="Status of order ${o.order_id}">${['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map(s => `<option ${s === o.order_status ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
            <td><button class="btn ghost sm" data-view="${o.order_id}">Details</button></td></tr>`).join('')}</tbody></table>` : emptyBox('fa-receipt', 'No orders found.');
        };
        $('#oSearch').addEventListener('input', debounce(draw)); $('#oStatus').onchange = draw;
        $('#orderTable').addEventListener('change', async e => {
          const s = e.target.closest('[data-status]'); if (!s) return;
          try { await api('/orders/' + s.dataset.status, { method: 'PUT', body: { order_status: s.value } }); toast(`Order #${s.dataset.status} is now ${s.value}`); }
          catch (err) { toast(err.message, 'error'); }
          draw();
        });
        $('#orderTable').addEventListener('click', async e => {
          const v = e.target.closest('[data-view]'); if (!v) return;
          try { openModal('Order details', orderDetailHTML(await api('/orders/' + v.dataset.view))); } catch (err) { toast(err.message, 'error'); }
        });
        await draw();
      }
    };

    const show = async name => {
      $$('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
      $$('main section[id^=tab-]').forEach(s => (s.hidden = s.id !== 'tab-' + name));
      if (!loaded[name]) { loaded[name] = true; try { await tabs[name](); } catch (e) { loaded[name] = false; toast(e.message, 'error'); } }
    };
    $('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) show(b.dataset.tab); });
    show('dashboard');
  }
};

/* ---------- start ---------- */
document.addEventListener('DOMContentLoaded', async () => {
  renderLayout();
  revealOnScroll();
  const run = pages[document.body.dataset.page];
  if (!run) return;
  try { await run(); }
  catch (err) {
    const target = $('main .wrap:last-child') || $('main');
    if (!$('.empty', target)) target.insertAdjacentHTML('beforeend', emptyBox('fa-circle-exclamation', err.message));
    toast(err.message, 'error');
  }
});

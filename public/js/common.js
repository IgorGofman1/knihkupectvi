// Общий код для всех страниц:
//   - API (запросы к бэкенду)
//   - Cart (корзина в localStorage)
//   - UI-помощники (экранирование, цены, карточка книги)
//   - шапка, подвал и GDPR/cookies плашка
'use strict';

/* ================= API ================= */
const API = {
  async request(url, options = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    let data = null;
    try { data = await res.json(); } catch (e) { /* пустой ответ */ }
    if (!res.ok) {
      const err = new Error((data && data.message) || 'Chyba při komunikaci se serverem.');
      err.status = res.status;
      err.errors = data && data.errors;
      throw err;
    }
    return data;
  },
  getBooks(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request('/api/books' + (qs ? '?' + qs : ''));
  },
  getCategories() { return this.request('/api/books/categories'); },
  getBook(slug) { return this.request('/api/books/' + encodeURIComponent(slug)); },
  previewCart(items) {
    return this.request('/api/cart/preview', { method: 'POST', body: JSON.stringify({ items }) });
  },
  createOrder(customer, items) {
    return this.request('/api/orders', { method: 'POST', body: JSON.stringify({ customer, items }) });
  },
};

/* ================= Košík (localStorage) =================
   Храним только ID книги и количество. Цены и названия
   всегда берём с сервера, чтобы их нельзя было подделать. */
const Cart = {
  KEY: 'knihkupectvi_cart',
  MAX_QTY: 99,

  get() {
    try {
      const data = JSON.parse(localStorage.getItem(this.KEY));
      return Array.isArray(data) ? data.filter((i) => i && i.bookId && i.quantity > 0) : [];
    } catch (e) {
      return [];
    }
  },
  save(items) {
    localStorage.setItem(this.KEY, JSON.stringify(items));
    document.dispatchEvent(new CustomEvent('cart:change'));
  },
  add(bookId, quantity = 1) {
    const items = this.get();
    const found = items.find((i) => i.bookId === bookId);
    if (found) found.quantity = Math.min(found.quantity + quantity, this.MAX_QTY);
    else items.push({ bookId, quantity: Math.min(quantity, this.MAX_QTY) });
    this.save(items);
  },
  setQuantity(bookId, quantity) {
    const q = Math.max(1, Math.min(parseInt(quantity, 10) || 1, this.MAX_QTY));
    this.save(this.get().map((i) => (i.bookId === bookId ? { ...i, quantity: q } : i)));
  },
  remove(bookId) {
    this.save(this.get().filter((i) => i.bookId !== bookId));
  },
  clear() { this.save([]); },
  count() { return this.get().reduce((sum, i) => sum + i.quantity, 0); },
};

/* Web záměrně nepoužívá ikony ani emoji – jen text, typografii a skutečné obálky knih. */

/* ================= UI pomocníci ================= */
// Экранирование текста перед вставкой в HTML (защита от XSS)
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

const priceFormatter = new Intl.NumberFormat('cs-CZ', { style: 'currency', currency: 'CZK', maximumFractionDigits: 0 });
function formatPrice(n) { return priceFormatter.format(n); }

function bookUrl(book) { return 'kniha.html?slug=' + encodeURIComponent(book.slug); }

// Каждой книге стабильно (по названию) достаётся свой вариант дизайна обложки
const COVER_VARIANTS = ['frame', 'circle', 'band', 'stripes', 'arch'];
function hashString(s) {
  let h = 0;
  for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

// Адрес картинки обложки нужного размера.
//  - Open Library: -M (180 px) для карточек, -L (большая) для детальной страницы
//  - Unsplash: обрезка 2:3 нужной ширины
function coverSrc(url, width) {
  if (/^https:\/\/covers\.openlibrary\.org\//.test(url)) {
    return url.replace(/-[SML]\.jpg$/, width > 200 ? '-L.jpg' : '-M.jpg');
  }
  if (/^https:\/\/images\.unsplash\.com\//.test(url)) {
    return `${url.split('?')[0]}?auto=format&fit=crop&crop=entropy&w=${width}&h=${Math.round(width * 1.5)}&q=70`;
  }
  return url;
}

// Настоящая обложка издания (на ней уже есть название) или фото, на которое мы пишем название сами
function isRealCover(url) {
  return !/^https:\/\/images\.unsplash\.com\//.test(url || '');
}

// Обложка книги:
//  - coverUrl с настоящей обложкой → показываем картинку как есть;
//  - фото (Unsplash) → фото + название и автор поверх;
//  - нет картинки или она не загрузилась → дизайнерская CSS-обложка.
function coverHTML(book, extraClass = '') {
  const color = /^#[0-9a-f]{3,8}$/i.test(book.coverColor || '') ? book.coverColor : '#5b3a29';
  const h = hashString(book.slug || book.title || '');
  const variant = COVER_VARIANTS[h % COVER_VARIANTS.length];
  const label = `Obálka knihy ${book.title}${book.author ? ', ' + book.author : ''}`;
  const big = extraClass.includes('cover-lg');
  const w = big ? 600 : 180;
  const kind = book.coverUrl ? (isRealCover(book.coverUrl) ? 'cover--real' : 'cover--photo') : '';
  const photo = book.coverUrl
    ? `<img src="${esc(coverSrc(book.coverUrl, w))}" srcset="${esc(coverSrc(book.coverUrl, w * 2))} 2x" alt=""
         loading="lazy" width="${w}" height="${w * 1.5}"
         onerror="this.parentNode.classList.remove('cover--photo','cover--real');this.remove()">`
    : '';
  return `
    <div class="cover cover--${variant} ${kind} ${extraClass}" style="--cover:${color}" role="img" aria-label="${esc(label)}">
      ${photo}
      <span class="cover-title">${esc(book.title)}</span>
      <span class="cover-author">${esc(book.author)}</span>
    </div>`;
}

function priceHTML(book) {
  const onSale = book.oldPrice && book.oldPrice > book.price;
  return `<span class="price">${formatPrice(book.price)}${onSale ? `<span class="price-old"><span class="sr-only">původně </span>${formatPrice(book.oldPrice)}</span>` : ''}</span>`;
}

// Карточка книги для сетки. rank — номер в рейтинге популярности (необязательно)
function bookCardHTML(book, rank) {
  const onSale = book.oldPrice && book.oldPrice > book.price;
  let badge = '';
  if (rank) badge = `<span class="badge badge-rank" aria-label="${rank}. místo">${String(rank).padStart(2, '0')}</span>`;
  else if (onSale) badge = `<span class="badge">Akce −${Math.round((1 - book.price / book.oldPrice) * 100)} %</span>`;

  return `
    <article class="card">
      ${badge}
      <a class="card-link" href="${bookUrl(book)}">
        <div class="cover-wrap">${coverHTML(book)}</div>
        ${book.category ? `<p class="card-genre">${esc(book.category)}</p>` : ''}
        <h3>${esc(book.title)}</h3>
        <p class="author">${esc(book.author)}</p>
      </a>
      <div class="price-row">
        ${priceHTML(book)}
        <button class="btn btn-small" data-add="${esc(book._id)}" ${book.stock > 0 ? '' : 'disabled'}
          aria-label="${book.stock > 0 ? 'Vložit do košíku: ' + esc(book.title) : 'Vyprodáno: ' + esc(book.title)}">${book.stock > 0 ? 'Do košíku' : 'Vyprodáno'}</button>
      </div>
    </article>`;
}

// Кнопки "Do košíku" в сетке (делегирование события)
function bindAddButtons(container) {
  container.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-add]');
    if (!btn) return;
    Cart.add(btn.dataset.add, 1);
    animateAddToCart(btn);
    showToast('Kniha byla přidána do košíku');
  });
}

const prefersReducedMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

// Анимация добавления в корзину: кнопка на секунду становится "Přidáno",
// а точка "летит" от кнопки к иконке корзины в шапке.
function animateAddToCart(button) {
  if (!button) return;
  if (!button.dataset.label) button.dataset.label = button.textContent;
  button.classList.add('is-added');
  button.textContent = 'Přidáno';
  clearTimeout(button._addedTimer);
  button._addedTimer = setTimeout(() => {
    button.classList.remove('is-added');
    button.textContent = button.dataset.label;
  }, 1400);

  const target = document.querySelector('.cart-btn');
  if (!target || prefersReducedMotion() || !document.body.animate) return;
  const from = button.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const dot = document.createElement('span');
  dot.className = 'fly-dot';
  dot.style.left = from.left + from.width / 2 + 'px';
  dot.style.top = from.top + from.height / 2 + 'px';
  document.body.appendChild(dot);
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  dot.animate([
    { transform: 'translate(0,0) scale(1)', opacity: 1 },
    { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 80}px) scale(1.2)`, opacity: 1, offset: 0.5 },
    { transform: `translate(${dx}px, ${dy}px) scale(.4)`, opacity: .3 },
  ], { duration: 750, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = () => dot.remove();
}

let toastTimer;
function showToast(text) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

/* ================= Tmavý / světlý režim ================= */
const THEME_KEY = 'knihkupectvi_theme';
function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* nevadí */ }
  document.querySelectorAll('.theme-toggle').forEach((btn) => {
    btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    btn.textContent = theme === 'dark' ? 'Světlý režim' : 'Tmavý režim';
  });
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#15120f' : '#f5efe4');
}

/* ================= Hlavička a patička ================= */
function renderLayout() {
  const page = location.pathname.split('/').pop() || 'index.html';
  const link = (href, text) =>
    `<a href="/${href}" class="${page === href ? 'active' : ''}" ${page === href ? 'aria-current="page"' : ''}>${text}</a>`;

  const header = document.getElementById('site-header');
  if (header) {
    header.className = 'site-header';
    header.innerHTML = `
      <div class="topbar">Doprava zdarma nad 1&nbsp;000&nbsp;Kč<span>·</span><span class="tb-extra">Expedice do 2 pracovních dnů</span></div>
      <div class="container header-inner">
        <a class="logo" href="/index.html" aria-label="Knihkupectví U Lampy – hlavní stránka">
          <span class="logo-text"><span class="logo-small">Knihkupectví</span><span class="logo-big">U Lampy</span></span>
        </a>
        <nav class="nav" id="main-nav" aria-label="Hlavní navigace">
          ${link('index.html', 'Domů')}
          ${link('katalog.html', 'Katalog')}
          ${link('katalog.html?sale=1', 'Akce')}
          ${link('o-nas.html', 'O nás')}
          <button type="button" class="text-btn theme-toggle nav-theme" aria-pressed="false">Tmavý režim</button>
        </nav>
        <div class="header-actions">
          <button type="button" class="text-btn theme-toggle header-theme" id="theme-toggle" aria-pressed="false">Tmavý režim</button>
          <a href="/kosik.html" class="cart-btn ${page === 'kosik.html' ? 'active' : ''}" aria-label="Košík">
            <span class="cart-label">Košík</span>
            <span class="cart-badge" id="cart-count" aria-label="počet kusů">0</span>
          </a>
          <button type="button" class="text-btn menu-toggle" aria-expanded="false" aria-controls="main-nav">Menu</button>
        </div>
      </div>`;

    // Přepínač motivu
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    setTheme(current);
    header.querySelectorAll('.theme-toggle').forEach((btn) => btn.addEventListener('click', () => {
      setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    }));

    // Mobilní menu
    const toggle = header.querySelector('.menu-toggle');
    const closeMenu = () => {
      header.classList.remove('menu-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.textContent = 'Menu';
    };
    toggle.addEventListener('click', () => {
      const open = header.classList.toggle('menu-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.textContent = open ? 'Zavřít' : 'Menu';
    });
    header.querySelectorAll('.nav a').forEach((a) => a.addEventListener('click', closeMenu));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  }

  const footer = document.getElementById('site-footer');
  if (footer) {
    footer.className = 'site-footer';
    footer.innerHTML = `
      <div class="container footer-grid">
        <div class="footer-brand">
          <a class="logo" href="/index.html" aria-label="Knihkupectví U Lampy – hlavní stránka">
              <span class="logo-text"><span class="logo-small">Knihkupectví</span><span class="logo-big">U Lampy</span></span>
          </a>
          <p>Malé internetové knihkupectví pro ty, kdo rádi čtou při lampě. Studentský projekt – nejedná se o skutečný obchod.</p>
        </div>
        <div>
          <h3>Obchod</h3>
          <ul>
            <li><a href="/katalog.html">Katalog knih</a></li>
            <li><a href="/katalog.html?sale=1">Akční nabídka</a></li>
            <li><a href="/kosik.html">Košík</a></li>
          </ul>
        </div>
        <div>
          <h3>Informace</h3>
          <ul>
            <li><a href="/o-nas.html">O nás</a></li>
            <li><a href="/o-nas.html#gdpr">Ochrana osobních údajů</a></li>
            <li><button type="button" class="link-plain" id="cookie-settings">Nastavení cookies</button></li>
          </ul>
        </div>
        <div>
          <h3>Nákup</h3>
          <ul>
            <li>Doprava 79 Kč</li>
            <li>Nad 1 000 Kč zdarma</li>
            <li>Platba na dobírku</li>
          </ul>
        </div>
      </div>
      <div class="container footer-bottom">
        <span>© ${new Date().getFullYear()} Knihkupectví U Lampy</span>
        <span>Školní projekt · Node.js, Express a MongoDB</span>
      </div>`;
    document.getElementById('cookie-settings').addEventListener('click', showCookieBar);
  }

  updateCartBadge();
  document.addEventListener('cart:change', () => {
    updateCartBadge();
    const badge = document.getElementById('cart-count');
    if (badge && !prefersReducedMotion()) {
      badge.classList.remove('bump');
      void badge.offsetWidth; // restart animace
      badge.classList.add('bump');
    }
  });
  // если корзину изменили в другой вкладке
  window.addEventListener('storage', (e) => { if (e.key === Cart.KEY) updateCartBadge(); });
}

function updateCartBadge() {
  const el = document.getElementById('cart-count');
  if (el) el.textContent = Cart.count();
}

/* ================= Plynulé odhalování sekcí při scrollu ================= */
function initReveal() {
  const items = document.querySelectorAll('[data-reveal]');
  if (!('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  items.forEach((el) => io.observe(el));
}

/* ================= GDPR / Cookies ================= */
const CONSENT_KEY = 'knihkupectvi_consent';

function getConsent() {
  try { return JSON.parse(localStorage.getItem(CONSENT_KEY)); } catch (e) { return null; }
}

function showCookieBar() {
  if (document.querySelector('.cookie-bar')) return;
  const bar = document.createElement('div');
  bar.className = 'cookie-bar';
  bar.setAttribute('role', 'dialog');
  bar.setAttribute('aria-labelledby', 'cookie-title');
  bar.innerHTML = `
    <p>
      <strong id="cookie-title">Cookies a osobní údaje</strong>
      Používáme jen <b>nezbytné úložiště prohlížeče</b> – pro obsah košíku,
      zvolený vzhled (světlý/tmavý) a uložení této volby. Údaje z objednávky zpracováváme pouze pro její vyřízení.
      Více v sekci <a href="/o-nas.html#gdpr">Ochrana osobních údajů</a>.
    </p>
    <div class="actions">
      <button type="button" class="btn btn-ghost btn-small" data-consent="necessary">Jen nezbytné</button>
      <button type="button" class="btn btn-small" data-consent="all">Rozumím</button>
    </div>`;
  bar.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-consent]');
    if (!btn) return;
    localStorage.setItem(CONSENT_KEY, JSON.stringify({ level: btn.dataset.consent, date: new Date().toISOString() }));
    bar.remove();
  });
  document.body.appendChild(bar);
  bar.querySelector('[data-consent="all"]').focus({ preventScroll: true });
}

document.addEventListener('DOMContentLoaded', () => {
  renderLayout();
  initReveal();
  if (!getConsent()) showCookieBar(); // показываем только при первом визите
});

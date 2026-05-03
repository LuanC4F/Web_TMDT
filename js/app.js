/* =========================================
   KhoBau Digital — Premium Digital Subscriptions
   ========================================= */

const ICONS = {
  cart: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 002 1.61h9.72a2 2 0 002-1.61L23 6H6"/></svg>`,
  search: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
  close: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  check: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
  eye: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
  arrowRight: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`,
  clock: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  zap: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
  mail: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22 6 12 13 2 6"/></svg>`,
  shield: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
};

/* --- State --- */
let products = [];
let cart = [];
let activeFilter = 'all';
let searchQuery = '';

/* --- DOM Helpers --- */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

/* --- API Helper (Session-based, no JWT) --- */
function getStoredUser() {
  try {
    const data = localStorage.getItem('khobau_user');
    return data ? JSON.parse(data) : null;
  } catch (_) { return null; }
}

async function apiFetch(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };

  // Direct PHP call — works on ALL shared hosts (no mod_rewrite needed)
  const route = path.startsWith('/') ? path.substring(1) : path;
  // Separate route from extra query params (e.g. "chat/messages?after=5")
  const [routePart, queryPart] = route.split('?');
  let url = `/api/index.php?route=${routePart}`;
  if (queryPart) url += `&${queryPart}`;
  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'same-origin',
  });
  const data = await res.json();

  // Session expired — clear local state
  if (res.status === 401) {
    localStorage.removeItem('khobau_user');
    updateAuthUI();
  }

  if (!res.ok) throw { status: res.status, ...data };
  return data;
}

/* --- Format Currency (VND) --- */
const formatPrice = (amount) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);

/* =========================================
   INIT
   ========================================= */
document.addEventListener('DOMContentLoaded', async () => {
  // Auto-redirect: if logged-in admin visits storefront, send to /admin
  const currentUser = getStoredUser();
  if (currentUser && currentUser.role === 'admin' && !window.location.pathname.startsWith('/admin')) {
    window.location.href = '/admin';
    return;
  }

  await loadProducts();
  setupEventListeners();
  setupIntersectionObserver();
  initAuth();
  await loadCartFromAPI();

  // Language toggle
  const langBtn = document.querySelector('#lang-toggle');
  if (langBtn) {
    langBtn.textContent = t('lang.switch');
    langBtn.addEventListener('click', toggleLanguage);
  }
});

/* =========================================
   LOAD PRODUCTS FROM API
   ========================================= */
async function loadProducts() {
  try {
    const data = await apiFetch('/products');
    products = data.products;
    renderProducts();
  } catch (err) {
    console.error('Failed to load products:', err);
    const grid = $('#product-grid');
    if (grid) {
      grid.innerHTML = `<div class="no-results"><p>${t('products.loadFailed')}</p><span>${t('products.loadFailedHint')}</span></div>`;
    }
  }
}

/* =========================================
   RENDER PRODUCTS
   ========================================= */
function renderProducts() {
  const grid = $('#product-grid');
  const filtered = products.filter((p) => {
    const matchCategory = activeFilter === 'all' || p.category === activeFilter;
    const matchSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCategory && matchSearch;
  });

  // Group products by image — same image = variants of same product
  const grouped = [];
  const seen = new Set();
  filtered.forEach((p) => {
    if (seen.has(p.image)) return;
    seen.add(p.image);
    const variants = filtered.filter((v) => v.image === p.image);
    variants.sort((a, b) => a.price - b.price);
    grouped.push({ representative: variants[0], variants });
  });

  grid.innerHTML = grouped.length
    ? grouped.map((g) => createProductCard(g.representative, g.variants)).join('')
    : `<div class="no-results">
         <p>${t('products.noResults')}</p>
         <span>${t('products.noResultsHint')}</span>
       </div>`;

  requestAnimationFrame(() => {
    grid.querySelectorAll('.product-card').forEach((card, i) => {
      setTimeout(() => card.classList.add('visible'), i * 80);
    });
  });
}

function createProductCard(product, variants) {
  const hasVariants = variants && variants.length > 1;
  const priceDisplay = hasVariants
    ? `${t('products.from')} ${formatPrice(product.price)}`
    : formatPrice(product.price);
  const variantBadge = hasVariants
    ? `<span class="product-variant-badge">${variants.length} ${t('products.options')}</span>`
    : '';

  // Calculate total stock across all variants
  const totalStock = variants
    ? variants.reduce((sum, v) => sum + (v.stock || 0), 0)
    : (product.stock || 0);
  const isSoldOut = totalStock <= 0;

  const soldOutOverlay = isSoldOut
    ? `<div class="product-sold-out-overlay"><span>${t('products.soldOut')}</span></div>`
    : '';

  const stockBadge = isSoldOut
    ? `<span class="product-stock-badge sold-out">${t('products.soldOut')}</span>`
    : `<span class="product-stock-badge in-stock">${totalStock} ${t('products.remaining')}</span>`;

  return `
    <article class="product-card ${isSoldOut ? 'is-sold-out' : ''}" data-id="${product.id}" id="product-${product.id}">
      <div class="product-image">
        <img src="${product.image}" alt="${product.name}" loading="lazy" />
        ${variantBadge}
        ${soldOutOverlay}
        <div class="product-actions">
          <button class="btn-add-cart" data-id="${product.id}" ${isSoldOut ? 'disabled' : ''} aria-label="Add ${product.name} to cart">
            ${ICONS.cart} ${isSoldOut ? t('products.soldOut') : t('products.addToCart')}
          </button>
          <button class="btn-quick-view" data-id="${product.id}" aria-label="View details for ${product.name}">
            ${ICONS.eye}
          </button>
        </div>
      </div>
      <div class="product-info">
        <span class="product-category">${product.category}</span>
        <h3 class="product-name">${product.name}</h3>
        <span class="product-subtitle">${product.subtitle}</span>
        <div class="product-price-row">
          <p class="product-price">${priceDisplay}</p>
          ${stockBadge}
        </div>
      </div>
    </article>`;
}

/* =========================================
   CART (API-backed)
   ========================================= */
async function loadCartFromAPI() {
  const user = getStoredUser();
  if (!user) {
    cart = [];
    updateCartUI();
    return;
  }

  try {
    const data = await apiFetch('/cart');
    cart = data.items || [];
    updateCartUI();
  } catch (err) {
    console.error('Failed to load cart:', err);
    cart = [];
    updateCartUI();
  }
}

async function addToCart(productId) {
  const user = getStoredUser();
  if (!user) {
    showToast(t('toast.signInToAdd'));
    setTimeout(openAuthModal, 400);
    return;
  }

  try {
    await apiFetch('/cart/items', {
      method: 'POST',
      body: JSON.stringify({ product_id: productId, quantity: 1 }),
    });

    const product = products.find((p) => p.id === productId);
    showToast(`${product?.name || 'Item'} ${t('toast.addedToCart')}`);
    await loadCartFromAPI();
  } catch (err) {
    showToast(err.error || t('toast.addFailed'));
  }
}

async function removeFromCart(itemId) {
  try {
    await apiFetch(`/cart/items/${itemId}`, { method: 'DELETE' });
    await loadCartFromAPI();
  } catch (err) {
    showToast(err.error || t('toast.removeFailed'));
  }
}

async function updateQuantity(itemId, newQty) {
  if (newQty < 1) {
    await removeFromCart(itemId);
    return;
  }

  try {
    await apiFetch(`/cart/items/${itemId}`, {
      method: 'PUT',
      body: JSON.stringify({ quantity: newQty }),
    });
    await loadCartFromAPI();
  } catch (err) {
    showToast(err.error || t('toast.updateFailed'));
  }
}

function updateCartUI() {
  renderCartItems();
  updateCartBadge();
  updateCartTotal();
}

function renderCartItems() {
  const container = $('#cart-items');

  if (cart.length === 0) {
    container.innerHTML = `
      <div class="cart-empty">
        ${ICONS.cart}
        <p>${t('cart.empty')}</p>
        <span>${t('cart.emptyHint')}</span>
      </div>`;
    return;
  }

  container.innerHTML = cart.map((item) => `
    <div class="cart-item" data-id="${item.id}">
      <div class="cart-item-image">
        <img src="${item.image}" alt="${item.name}" />
      </div>
      <div class="cart-item-details">
        <span class="cart-item-name">${item.name}</span>
        <span class="cart-item-price">${formatPrice(item.price)}</span>
        <div class="cart-item-controls">
          <button class="qty-btn" data-id="${item.id}" data-qty="${item.quantity - 1}" aria-label="Decrease quantity">−</button>
          <span class="cart-item-qty">${item.quantity}</span>
          <button class="qty-btn" data-id="${item.id}" data-qty="${item.quantity + 1}" aria-label="Increase quantity">+</button>
        </div>
      </div>
      <button class="cart-item-remove" data-id="${item.id}" aria-label="Remove ${item.name}">${t('cart.remove')}</button>
    </div>`
  ).join('');
}

function updateCartBadge() {
  const badge = $('#cart-badge');
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  badge.textContent = totalItems;
  badge.classList.toggle('visible', totalItems > 0);
}

function updateCartTotal() {
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  $('#cart-subtotal-amount').textContent = `${itemCount} ${itemCount !== 1 ? t('cart.items') : t('cart.item')}`;
  $('#cart-total-amount').textContent = formatPrice(subtotal);
  $('#checkout-btn').disabled = cart.length === 0;
}

/* =========================================
   CART SIDEBAR
   ========================================= */
function openCart() {
  $('#cart-overlay').classList.add('open');
  $('#cart-sidebar').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeCart() {
  $('#cart-overlay').classList.remove('open');
  $('#cart-sidebar').classList.remove('open');
  document.body.style.overflow = '';
}

/* =========================================
   PRODUCT MODAL
   ========================================= */
function openModal(productId) {
  const product = products.find((p) => p.id === productId);
  if (!product) return;

  // Find variants: other active products sharing the same image
  const variants = products.filter((p) => p.image === product.image);
  const hasVariants = variants.length > 1;

  // Sort variants by price ascending
  if (hasVariants) variants.sort((a, b) => a.price - b.price);

  // Track selected variant
  let selected = product;

  function renderModalContent() {
    const variantsHtml = hasVariants ? `
      <div class="modal-variants">
        <h4 class="modal-variants-title">${ICONS.clock} ${t('modal.selectDuration')}</h4>
        <div class="modal-variants-list">
          ${variants.map((v) => `
            <button class="modal-variant-btn ${v.id === selected.id ? 'active' : ''} ${(v.stock || 0) <= 0 ? 'variant-sold-out' : ''}"
                    data-variant-id="${v.id}">
              <span class="variant-name">${v.duration}</span>
              <span class="variant-price">${formatPrice(v.price)}</span>
              <span class="variant-stock">${(v.stock || 0) > 0 ? `${v.stock} ${t('products.remaining')}` : t('products.soldOut')}</span>
            </button>
          `).join('')}
        </div>
      </div>` : '';

    const selectedStock = selected.stock || 0;
    const isOutOfStock = selectedStock <= 0;

    const stockHtml = isOutOfStock
      ? `<span class="modal-stock-badge sold-out">${t('products.soldOut')}</span>`
      : `<span class="modal-stock-badge in-stock">${selectedStock} ${t('products.remaining')}</span>`;

    const modal = $('#product-modal');
    modal.innerHTML = `
      <button class="modal-close" id="modal-close-btn" aria-label="Close modal">${ICONS.close}</button>
      <div class="modal-image">
        <img src="${selected.image}" alt="${selected.name}" />
      </div>
      <div class="modal-content">
        <span class="modal-category">${selected.category}</span>
        <h2 class="modal-name">${selected.name}</h2>
        <span class="modal-subtitle">${selected.subtitle}</span>
        <div class="modal-price-row">
          <p class="modal-price" id="modal-active-price">${formatPrice(selected.price)}</p>
          ${stockHtml}
        </div>
        ${variantsHtml}
        <p class="modal-description">${selected.description}</p>
        <div class="modal-extras">
          <h4 class="modal-details-title">${t('modal.serviceInfo')}</h4>
          <div class="modal-detail">${ICONS.mail}<span>${t('modal.delivery')}: ${selected.delivery}</span></div>
          <div class="modal-detail">${ICONS.zap}<span>${t('modal.activation')}: ${selected.activation}</span></div>
          <div class="modal-detail">${ICONS.clock}<span>${t('modal.duration')}: ${selected.duration}</span></div>
          <div class="modal-detail">${ICONS.shield}<span>${selected.support}</span></div>
        </div>
        <div class="modal-actions">
          <button class="modal-add-cart ${isOutOfStock ? 'is-disabled' : ''}" data-id="${selected.id}" ${isOutOfStock ? 'disabled' : ''}>
            ${ICONS.cart} ${isOutOfStock ? t('products.soldOut') : t('products.addToCart')}
          </button>
        </div>
      </div>`;

    // Bind close
    $('#modal-close-btn').addEventListener('click', closeModal);

    // Bind add-to-cart (uses current selected)
    modal.querySelector('.modal-add-cart').addEventListener('click', () => {
      addToCart(selected.id);
      closeModal();
      setTimeout(openCart, 300);
    });

    // Bind variant buttons with smooth price animation
    if (hasVariants) {
      modal.querySelectorAll('.modal-variant-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const vid = Number(btn.dataset.variantId);
          const v = variants.find((x) => x.id === vid);
          if (v && v.id !== selected.id) {
            selected = v;

            // Animate price change
            const priceEl = $('#modal-active-price');
            priceEl.classList.add('updating');

            setTimeout(() => {
              priceEl.textContent = formatPrice(selected.price);
              priceEl.classList.remove('updating');
            }, 200);

            // Update active state on buttons
            modal.querySelectorAll('.modal-variant-btn').forEach((b) => {
              b.classList.toggle('active', Number(b.dataset.variantId) === selected.id);
            });

            // Update details
            modal.querySelector('.modal-name').textContent = selected.name;
            modal.querySelector('.modal-subtitle').textContent = selected.subtitle;

            const descEl = modal.querySelector('.modal-description');
            if (descEl) descEl.textContent = selected.description;

            // Update service info
            const details = modal.querySelectorAll('.modal-detail span');
            if (details.length >= 4) {
              details[0].textContent = `${t('modal.delivery')}: ${selected.delivery}`;
              details[1].textContent = `${t('modal.activation')}: ${selected.activation}`;
              details[2].textContent = `${t('modal.duration')}: ${selected.duration}`;
              details[3].textContent = selected.support;
            }

            // Update add-to-cart button's data-id and stock state
            const cartBtn = modal.querySelector('.modal-add-cart');
            cartBtn.dataset.id = selected.id;
            const newStock = selected.stock || 0;
            const nowSoldOut = newStock <= 0;
            cartBtn.disabled = nowSoldOut;
            cartBtn.classList.toggle('is-disabled', nowSoldOut);
            cartBtn.innerHTML = `${ICONS.cart} ${nowSoldOut ? t('products.soldOut') : t('products.addToCart')}`;

            // Update stock badge
            const stockBadge = modal.querySelector('.modal-stock-badge');
            if (stockBadge) {
              stockBadge.className = `modal-stock-badge ${nowSoldOut ? 'sold-out' : 'in-stock'}`;
              stockBadge.textContent = nowSoldOut ? t('products.soldOut') : `${newStock} ${t('products.remaining')}`;
            }
          }
        });
      });
    }
  }

  renderModalContent();

  const overlay = $('#modal-overlay');
  overlay.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  $('#modal-overlay').classList.remove('open');
  if (!$('#cart-sidebar').classList.contains('open')) {
    document.body.style.overflow = '';
  }
}

/* =========================================
   SEARCH
   ========================================= */
function toggleSearch() {
  const bar = $('#search-bar');
  const isOpen = bar.classList.contains('open');

  if (isOpen) {
    bar.classList.remove('open');
    searchQuery = '';
    $('#search-input').value = '';
    renderProducts();
  } else {
    bar.classList.add('open');
    setTimeout(() => $('#search-input').focus(), 300);
  }
}

/* =========================================
   TOAST
   ========================================= */
let toastTimer = null;

function showToast(message) {
  const toast = $('#toast');
  toast.innerHTML = `${ICONS.check} ${message}`;

  clearTimeout(toastTimer);
  toast.classList.add('show');

  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 2500);
}

/* =========================================
   INTERSECTION OBSERVER
   ========================================= */
function setupIntersectionObserver() {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1, rootMargin: '0px 0px -50px 0px' }
  );

  document.querySelectorAll('.product-card').forEach((card) => observer.observe(card));
}

/* =========================================
   EVENT LISTENERS
   ========================================= */
function setupEventListeners() {
  // Cart toggle
  $('#cart-toggle').addEventListener('click', openCart);
  $('#cart-overlay').addEventListener('click', closeCart);
  $('#cart-close-btn').addEventListener('click', closeCart);

  // Search
  $('#search-toggle').addEventListener('click', toggleSearch);
  $('#search-input').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderProducts();
    const section = $('#products');
    if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeCart();
      closeModal();
      closeAuthModal();
      if ($('#search-bar').classList.contains('open')) toggleSearch();
    }
  });

  // Modal overlay close
  $('#modal-overlay').addEventListener('click', (e) => {
    if (e.target === $('#modal-overlay')) closeModal();
  });

  // Category filters
  $$('.filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.category;
      $$('.filter-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderProducts();
    });
  });

  // Product grid delegation
  $('#product-grid').addEventListener('click', (e) => {
    const addBtn = e.target.closest('.btn-add-cart');
    const viewBtn = e.target.closest('.btn-quick-view');
    const card = e.target.closest('.product-card');

    if (addBtn) {
      e.stopPropagation();
      addToCart(Number(addBtn.dataset.id));
      return;
    }
    if (viewBtn) {
      e.stopPropagation();
      openModal(Number(viewBtn.dataset.id));
      return;
    }
    if (card) {
      openModal(Number(card.dataset.id));
    }
  });

  // Cart items delegation
  $('#cart-items').addEventListener('click', (e) => {
    const qtyBtn = e.target.closest('.qty-btn');
    const removeBtn = e.target.closest('.cart-item-remove');

    if (qtyBtn) {
      updateQuantity(Number(qtyBtn.dataset.id), Number(qtyBtn.dataset.qty));
    }
    if (removeBtn) {
      removeFromCart(Number(removeBtn.dataset.id));
    }
  });

  // Checkout button — redirect to checkout page
  $('#checkout-btn').addEventListener('click', () => {
    if (cart.length === 0) return;
    if (!getStoredUser()) {
      showToast(t('toast.signInToOrder'));
      setTimeout(openAuthModal, 400);
      return;
    }
    window.location.href = '/checkout.html';
  });

  // Mobile menu
  const mobileToggle = $('#mobile-menu-toggle');
  if (mobileToggle) {
    mobileToggle.addEventListener('click', () => {
      const nav = $('#nav-links');
      nav.classList.toggle('mobile-open');
    });
  }

  // Header scroll effect
  window.addEventListener('scroll', () => {
    const header = $('#site-header');
    const scrollY = window.scrollY;
    header.style.background = scrollY > 100 ? 'rgba(9, 9, 11, 0.95)' : 'rgba(9, 9, 11, 0.85)';
  }, { passive: true });

  // Nav category links
  $$('.nav-links a').forEach((link) => {
    link.addEventListener('click', (e) => {
      const category = link.dataset.category;
      if (category) {
        e.preventDefault();
        activeFilter = category;
        $$('.filter-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.category === category);
        });
        renderProducts();
        $('#products').scrollIntoView({ behavior: 'smooth' });
      }
    });
  });
}

/* =========================================
   AUTHENTICATION (Session-based PHP)
   ========================================= */
function updateAuthUI() {
  const user = getStoredUser();
  const authToggle = $('#auth-toggle');
  const userMenu = $('#user-menu');

  if (user) {
    authToggle.style.display = 'none';
    userMenu.style.display = 'flex';
    $('#user-email').textContent = user.email;
    $('#user-avatar').textContent = (user.display_name || user.email).charAt(0).toUpperCase();
  } else {
    authToggle.style.display = '';
    userMenu.style.display = 'none';
  }
}

function openAuthModal() {
  $('#auth-overlay').classList.add('open');
  document.body.style.overflow = 'hidden';
  $('#login-tab').style.display = '';
  $('#register-tab').style.display = 'none';
  $('#login-error').textContent = '';
  $('#otp-send-error').textContent = '';
  $('#register-error').textContent = '';
  // Reset to step 1
  $('#register-step1').style.display = '';
  $('#register-step2').style.display = 'none';
}

function closeAuthModal() {
  const overlay = $('#auth-overlay');
  if (!overlay) return;
  overlay.classList.remove('open');
  if (!$('#cart-sidebar').classList.contains('open')) {
    document.body.style.overflow = '';
  }
}

function logout() {
  // Call PHP to destroy session, then clear local state
  fetch('/api/index.php?route=auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
  localStorage.removeItem('khobau_user');
  cart = [];
  updateCartUI();
  updateAuthUI();
  $('#user-dropdown').classList.remove('open');
  showToast(t('auth.signOut') + '!');
}

function initAuth() {
  updateAuthUI();

  $('#auth-toggle').addEventListener('click', openAuthModal);
  $('#auth-close-btn').addEventListener('click', closeAuthModal);
  $('#auth-overlay').addEventListener('click', (e) => {
    if (e.target === $('#auth-overlay')) closeAuthModal();
  });

  // Tab switching
  $('#show-register').addEventListener('click', (e) => {
    e.preventDefault();
    $('#login-tab').style.display = 'none';
    $('#register-tab').style.display = '';
    $('#register-error').textContent = '';
  });
  $('#show-login').addEventListener('click', (e) => {
    e.preventDefault();
    $('#register-tab').style.display = 'none';
    $('#login-tab').style.display = '';
    $('#login-error').textContent = '';
  });

  // Login form
  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#login-email').value.trim();
    const password = $('#login-password').value;
    $('#login-error').textContent = '';

    try {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      localStorage.setItem('khobau_user', JSON.stringify(data.user));

      // Admin → redirect to dashboard
      if (data.user.role === 'admin') {
        window.location.href = '/admin';
        return;
      }

      updateAuthUI();
      closeAuthModal();
      showToast(`Welcome back, ${data.user.display_name || data.user.email}`);
      $('#login-form').reset();
      await loadCartFromAPI();
    } catch (err) {
      $('#login-error').textContent = err.error || t('toast.loginFailed');
    }
  });

  // Register Step 1: Send OTP
  let otpEmail = '';
  let otpCountdownTimer = null;

  $('#register-step1').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#register-email').value.trim();
    const btn = $('#otp-send-btn');
    $('#otp-send-error').textContent = '';

    if (!email) return;
    btn.disabled = true;
    btn.textContent = '...';

    try {
      await apiFetch('/otp/send', {
        method: 'POST',
        body: JSON.stringify({ email, type: 'register' }),
      });
      otpEmail = email;
      $('#register-step1').style.display = 'none';
      $('#register-step2').style.display = '';
      $('#otp-email-display').textContent = email;
      $('#register-otp').focus();
      startOtpCountdown();
    } catch (err) {
      $('#otp-send-error').textContent = err.error || t('auth.otpSendFailed');
    }
    btn.disabled = false;
    btn.textContent = t('auth.sendOtp');
  });

  // Register Step 2: Verify OTP + Create Account
  $('#register-step2').addEventListener('submit', async (e) => {
    e.preventDefault();
    const otp      = $('#register-otp').value.trim();
    const password = $('#register-password').value;
    const confirm  = $('#register-confirm').value;
    $('#register-error').textContent = '';

    if (password !== confirm) {
      $('#register-error').textContent = t('toast.passwordMismatch');
      return;
    }

    try {
      // Step A: verify OTP
      await apiFetch('/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ email: otpEmail, code: otp, type: 'register' }),
      });

      // Step B: create account
      const data = await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email: otpEmail, password }),
      });

      localStorage.setItem('khobau_user', JSON.stringify(data.user));
      updateAuthUI();
      closeAuthModal();
      showToast(`${t('toast.accountCreated')} ${data.user.email}`);
      resetRegisterForm();
    } catch (err) {
      $('#register-error').textContent = err.error || t('toast.registerFailed');
    }
  });

  // Resend OTP
  $('#otp-resend-btn').addEventListener('click', async (e) => {
    e.preventDefault();
    if (!otpEmail) return;
    try {
      await apiFetch('/otp/send', {
        method: 'POST',
        body: JSON.stringify({ email: otpEmail, type: 'register' }),
      });
      showToast(t('auth.otpResent'));
      startOtpCountdown();
    } catch (err) {
      $('#register-error').textContent = err.error || t('auth.otpSendFailed');
    }
  });

  function startOtpCountdown() {
    let sec = 60;
    const el = $('#otp-countdown');
    const btn = $('#otp-resend-btn');
    btn.style.pointerEvents = 'none';
    btn.style.opacity = '0.4';
    if (otpCountdownTimer) clearInterval(otpCountdownTimer);
    otpCountdownTimer = setInterval(() => {
      sec--;
      el.textContent = `(${sec}s)`;
      if (sec <= 0) {
        clearInterval(otpCountdownTimer);
        el.textContent = '';
        btn.style.pointerEvents = '';
        btn.style.opacity = '';
      }
    }, 1000);
  }

  function resetRegisterForm() {
    $('#register-step1').style.display = '';
    $('#register-step2').style.display = 'none';
    $('#register-email').value = '';
    $('#register-otp').value = '';
    $('#register-password').value = '';
    $('#register-confirm').value = '';
    $('#register-error').textContent = '';
    $('#otp-send-error').textContent = '';
    otpEmail = '';
    if (otpCountdownTimer) clearInterval(otpCountdownTimer);
  }

  // User dropdown
  $('#user-avatar-btn').addEventListener('click', () => {
    $('#user-dropdown').classList.toggle('open');
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.user-menu')) {
      $('#user-dropdown').classList.remove('open');
    }
  });

  // Logout
  $('#logout-btn').addEventListener('click', logout);

  // ── Chat Widget Init ──
  initChatWidget();
}

/* =========================================
   CHAT WIDGET
   ========================================= */
function initChatWidget() {
  const fab = $('#chat-fab');
  const win = $('#chat-window');
  const badge = $('#chat-fab-badge');
  const msgArea = $('#chat-messages');
  const emptyState = $('#chat-empty');
  const inputBar = $('#chat-input-bar');
  const loginPrompt = $('#chat-login-prompt');
  const input = $('#chat-input');
  let chatOpen = false;
  let lastMsgId = 0;
  let pollTimer = null;
  let unreadTimer = null;
  let pollInterval = 3000;

  function isChatLoggedIn() {
    return !!getStoredUser();
  }

  // Toggle chat window
  fab.addEventListener('click', () => {
    chatOpen = !chatOpen;
    win.classList.toggle('open', chatOpen);
    if (chatOpen) {
      onChatOpen();
    } else {
      stopPolling();
    }
  });

  $('#chat-close').addEventListener('click', () => {
    chatOpen = false;
    win.classList.remove('open');
    stopPolling();
  });

  // Login button inside chat
  $('#chat-login-btn').addEventListener('click', () => {
    chatOpen = false;
    win.classList.remove('open');
    openAuthModal();
  });

  function onChatOpen() {
    if (!isChatLoggedIn()) {
      inputBar.style.display = 'none';
      loginPrompt.style.display = '';
      emptyState.style.display = '';
      return;
    }
    inputBar.style.display = '';
    loginPrompt.style.display = 'none';
    loadMessages(true);
    startPolling();
  }

  // ── Messaging ──

  function escChat(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }

  function formatChatTime(dateStr) {
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = now - d;
    const mins = Math.floor(diffMs / 60000);

    if (mins < 1) return t('chat.justNow');
    if (mins < 60) return `${mins} ${t('chat.minutesAgo')}`;

    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  function getDayLabel(dateStr) {
    const d = new Date(dateStr);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const msgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diff = (today - msgDay) / 86400000;

    if (diff === 0) return t('chat.today');
    if (diff === 1) return t('chat.yesterday');
    return d.toLocaleDateString();
  }

  function renderBubble(msg) {
    const cls = msg.sender_type === 'user' ? 'user' : 'admin';
    return `<div class="chat-bubble ${cls}" data-msg-id="${msg.id}">
      ${escChat(msg.content)}
      <div class="chat-bubble-time">${formatChatTime(msg.created_at)}</div>
    </div>`;
  }

  async function loadMessages(fullLoad) {
    try {
      const afterId = fullLoad ? 0 : lastMsgId;
      const data = await apiFetch(`/chat/messages?after=${afterId}`);
      const msgs = data.messages || [];

      if (msgs.length === 0 && fullLoad) {
        emptyState.style.display = '';
        return;
      }

      if (msgs.length > 0) {
        emptyState.style.display = 'none';
        pollInterval = 2000;

        if (fullLoad) {
          // Full reload — render everything fresh
          let html = '';
          let lastDay = '';
          msgs.forEach((m) => {
            const day = getDayLabel(m.created_at);
            if (day !== lastDay) {
              html += `<div class="chat-day-sep">${day}</div>`;
              lastDay = day;
            }
            html += renderBubble(m);
          });
          msgArea.innerHTML = html;
        } else {
          // Incremental — only add messages not already displayed
          msgs.forEach((m) => {
            // Skip if already rendered
            if (msgArea.querySelector(`[data-msg-id="${m.id}"]`)) return;
            // Remove any temp bubble for this content (optimistic UI cleanup)
            const temps = msgArea.querySelectorAll('[data-msg-id^="temp-"]');
            temps.forEach((t) => t.remove());
            msgArea.insertAdjacentHTML('beforeend', renderBubble(m));
          });
        }

        lastMsgId = msgs[msgs.length - 1].id;
        scrollToBottom();
        updateBadge(0);
      } else {
        pollInterval = Math.min(pollInterval + 1000, 10000);
      }
    } catch (e) {
      // Silently fail polling
    }
  }

  let isSending = false;
  async function sendMessage() {
    const text = input.value.trim();
    if (!text || !isChatLoggedIn() || isSending) return;

    isSending = true;
    input.value = '';
    input.style.height = 'auto';

    // Optimistic UI — add temp bubble
    emptyState.style.display = 'none';
    const tempId = 'temp-' + Date.now();
    msgArea.insertAdjacentHTML('beforeend',
      `<div class="chat-bubble user sending" data-msg-id="${tempId}">
        ${escChat(text)}
        <div class="chat-bubble-time">${t('chat.justNow')}</div>
      </div>`
    );
    scrollToBottom();

    try {
      const data = await apiFetch('/chat/send', {
        method: 'POST',
        body: JSON.stringify({ content: text }),
      });
      // Replace temp bubble with real ID
      const temp = msgArea.querySelector(`[data-msg-id="${tempId}"]`);
      if (temp) {
        temp.classList.remove('sending');
        temp.dataset.msgId = data.message.id;
      }
      lastMsgId = Math.max(lastMsgId, data.message.id);
    } catch (e) {
      // Response may have failed but message likely sent
      // Keep temp bubble — next poll will replace it
      const temp = msgArea.querySelector(`[data-msg-id="${tempId}"]`);
      if (temp) temp.classList.remove('sending');
    }
    isSending = false;
    pollInterval = 2000;
  }

  // Send form
  inputBar.addEventListener('submit', (e) => {
    e.preventDefault();
    sendMessage();
  });

  // Enter = send, Shift+Enter = newline
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  // Auto-grow textarea
  input.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 80) + 'px';
  });

  function scrollToBottom() {
    requestAnimationFrame(() => {
      msgArea.scrollTop = msgArea.scrollHeight;
    });
  }

  // ── Polling ──

  function startPolling() {
    stopPolling();
    pollTimer = setInterval(() => loadMessages(false), pollInterval);
  }

  function stopPolling() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  }

  // Badge polling (when chat closed)
  function startUnreadPoll() {
    stopUnreadPoll();
    unreadTimer = setInterval(async () => {
      if (chatOpen || !isChatLoggedIn()) return;
      try {
        const data = await apiFetch('/chat/unread');
        updateBadge(data.unread || 0);
      } catch (e) { /* ignore */ }
    }, 30000);
  }

  function stopUnreadPoll() {
    if (unreadTimer) { clearInterval(unreadTimer); unreadTimer = null; }
  }

  function updateBadge(count) {
    if (count > 0) {
      badge.textContent = count > 9 ? '9+' : count;
      badge.classList.add('visible');
    } else {
      badge.classList.remove('visible');
    }
  }

  // Page visibility
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopPolling();
    } else if (chatOpen && isChatLoggedIn()) {
      loadMessages(false);
      startPolling();
    }
  });

  // Start unread badge polling
  if (isChatLoggedIn()) {
    startUnreadPoll();
  }
}

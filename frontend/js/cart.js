/**
 * LUXE Shop — Cart Drawer Module
 * js/cart.js
 */

import { cart, wishlist }          from './store.js';
import { formatINR, showToast, $, addCls, removeCls } from './utils.js';

let _productsMap = {}; // { productId: productObject } — populated by shop.js
let _isOpen      = false;

export function setProductsMap(map) { _productsMap = map; }

/* ── Open / Close ────────────────────────────────────────────────────── */
export function openCart() {
  _isOpen = true;
  addCls($('.cart-drawer'), 'open');
  addCls($('.cart-shade'),  'open');
  document.body.classList.add('locked');
  renderCart();
}

export function closeCart() {
  _isOpen = false;
  removeCls($('.cart-drawer'), 'open');
  removeCls($('.cart-shade'),  'open');
  document.body.classList.remove('locked');
}

export function toggleCart() {
  _isOpen ? closeCart() : openCart();
}

/* ── Render ──────────────────────────────────────────────────────────── */
export function renderCart() {
  const body   = document.getElementById('cart-body');
  const footer = document.getElementById('cart-footer');
  if (!body || !footer) return;

  updateCartBadge();

  if (!cart.items.length) {
    body.innerHTML = `
      <div class="cart-empty">
        <div class="cart-empty__icon">🛍</div>
        <p>Your cart is empty</p>
        <button class="btn-gold" style="margin-top:14px;padding:12px 28px"
          onclick="import('./cart.js').then(m=>m.closeCart())">
          Start Shopping
        </button>
      </div>`;
    footer.style.display = 'none';
    return;
  }

  body.innerHTML = cart.items.map((ci) => {
    const p = _productsMap[ci.id];
    if (!p) return '';
    return `
      <div class="cart-item">
        <div class="cart-item__image">
          <img src="${p.thumbnailUrl}" alt="${p.name}"
               onerror="this.style.display='none'">
        </div>
        <div class="cart-item__info">
          <div class="cart-item__name">${p.name}</div>
          <div class="cart-item__brand">${p.brand}${ci.size ? ` · ${ci.size}` : ''}</div>
          <div class="cart-item__row">
            <div class="cart-item__qty">
              <button class="cart-item__qty-btn"
                onclick="window.__cart.changeQty('${p._id}', -1)">−</button>
              <span class="cart-item__qty-val">${ci.qty}</span>
              <button class="cart-item__qty-btn"
                onclick="window.__cart.changeQty('${p._id}', 1)">+</button>
            </div>
            <div style="display:flex;align-items:center">
              <span class="cart-item__price">${formatINR(p.price * ci.qty)}</span>
              <button class="cart-item__remove"
                onclick="window.__cart.remove('${p._id}')">✕</button>
            </div>
          </div>
        </div>
      </div>`;
  }).join('');

  // Summary
  const { subtotal, tax, shippingFee, total } = cart.totals(_productsMap);
  document.getElementById('sum-subtotal').textContent = formatINR(subtotal);
  document.getElementById('sum-tax').textContent      = formatINR(tax);
  document.getElementById('sum-ship').textContent     = shippingFee === 0 ? 'Free' : formatINR(shippingFee);
  document.getElementById('sum-total').textContent    = formatINR(total);
  footer.style.display = 'block';
}

export function updateCartBadge() {
  const el = document.getElementById('cart-badge');
  if (el) el.textContent = cart.count;
}

/* ── Actions (exposed globally for inline onclick) ─────────────────── */
window.__cart = {
  changeQty(id, delta) {
    cart.updateQty(id, delta);
    renderCart();
  },
  remove(id) {
    const p = _productsMap[id];
    cart.remove(id);
    renderCart();
    if (p) showToast(`${p.name} removed from cart`);
  },
  close() { closeCart(); },
};

/* ── Add to cart (called from product cards) ─────────────────────────── */
export function addToCart(productId, qty = 1, size = null) {
  const p = _productsMap[productId];
  cart.add(productId, qty, size);
  renderCart();
  if (p) showToast(`${p.name} added to cart`, '✦');
}

/* ── Init ────────────────────────────────────────────────────────────── */
export function initCart() {
  // Cart button
  document.getElementById('cart-btn')?.addEventListener('click', toggleCart);

  // Shade click to close
  document.querySelector('.cart-shade')?.addEventListener('click', closeCart);

  // Continue shopping
  document.getElementById('continue-shopping')?.addEventListener('click', closeCart);

  updateCartBadge();
}

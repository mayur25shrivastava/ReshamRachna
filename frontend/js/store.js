/**
 * LUXE Shop — Client-Side State Store
 * Manages cart, wishlist, and auth state with localStorage persistence.
 * js/store.js
 */

import { TAX_RATE, FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from './utils.js';

/* ════════════════════════════════════════════════════════════════════════
   CART
   ════════════════════════════════════════════════════════════════════════ */
const CART_KEY = 'luxe_cart';

function loadCart() {
  try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; }
  catch { return []; }
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
}

let _cart = loadCart();

export const cart = {
  get items() { return _cart; },

  add(productId, qty = 1, size = null) {
    const existing = _cart.find((i) => i.id === productId);
    if (existing) {
      existing.qty += qty;
    } else {
      _cart.push({ id: productId, qty, size });
    }
    saveCart(_cart);
  },

  remove(productId) {
    _cart = _cart.filter((i) => i.id !== productId);
    saveCart(_cart);
  },

  updateQty(productId, delta) {
    const item = _cart.find((i) => i.id === productId);
    if (!item) return;
    item.qty = Math.max(0, item.qty + delta);
    if (item.qty === 0) this.remove(productId);
    else saveCart(_cart);
  },

  updateSize(productId, size) {
    const item = _cart.find((i) => i.id === productId);
    if (item) { item.size = size; saveCart(_cart); }
  },

  clear() {
    _cart = [];
    saveCart(_cart);
  },

  get count() {
    return _cart.reduce((sum, i) => sum + i.qty, 0);
  },

  /** Compute totals given a products lookup map { _id → product } */
  totals(productsMap) {
    const subtotal = _cart.reduce((sum, ci) => {
      const p = productsMap[ci.id];
      return sum + (p ? p.price * ci.qty : 0);
    }, 0);
    const tax         = Math.round(subtotal * TAX_RATE);
    const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
    return { subtotal, tax, shippingFee, total: subtotal + tax + shippingFee };
  },

  /** Build the order items payload for the API */
  toOrderItems() {
    return _cart.map((i) => ({ productId: i.id, qty: i.qty, size: i.size }));
  },
};

/* ════════════════════════════════════════════════════════════════════════
   WISHLIST
   ════════════════════════════════════════════════════════════════════════ */
const WISH_KEY = 'luxe_wish';

function loadWish() {
  try { return JSON.parse(localStorage.getItem(WISH_KEY)) || []; }
  catch { return []; }
}

let _wish = loadWish();

export const wishlist = {
  get ids()            { return _wish; },
  has(productId)       { return _wish.includes(productId); },

  toggle(productId) {
    const idx = _wish.indexOf(productId);
    if (idx > -1) _wish.splice(idx, 1);
    else          _wish.push(productId);
    localStorage.setItem(WISH_KEY, JSON.stringify(_wish));
    return idx === -1 ? 'added' : 'removed';
  },

  get count() { return _wish.length; },
};

/* ════════════════════════════════════════════════════════════════════════
   AUTH / USER
   ════════════════════════════════════════════════════════════════════════ */
const USER_KEY = 'luxe_user';

function loadUser() {
  try { return JSON.parse(localStorage.getItem(USER_KEY)); }
  catch { return null; }
}

let _user = loadUser();

export const auth = {
  get user()  { return _user; },
  get isAuth(){ return !!_user; },
  get isAdmin(){ return _user?.role === 'admin'; },

  set(user, token) {
    _user = user;
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    if (token) localStorage.setItem('luxe_token', token);
  },

  clear() {
    _user = null;
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem('luxe_token');
  },
};

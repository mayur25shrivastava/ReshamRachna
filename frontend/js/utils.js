/**
 * ReshamRachna — Utility Functions
 */

export const TAX_RATE                = 0.05;
export const FREE_SHIPPING_THRESHOLD = 0;
export const SHIPPING_FEE            = 0;
export const BRAND_NAME              = 'ReshamRachna';

export const HERO_EMOJIS = ['🥻', '👗', '👘', '💍', '🧣', '👜', '✨'];

export const TICKER_ITEMS = [
  'Free Shipping on All Orders',
  'Handwoven with Love & Heritage',
  '100% Authentic Indian Ethnic Wear',
  '30-Day Easy Returns',
  'Secure Razorpay Payment',
  'Cash on Delivery Available',
  'New Arrivals Every Week',
  'Straight from the Weaver\'s Loom',
];

/* Note: CATEGORIES are now dynamic — fetched from API in shop.js */

export const formatINR = (n) => '₹' + Number(n).toLocaleString('en-IN');
export const starsHTML = (rating, total = 5) => {
  const full = Math.round(rating || 0);
  return '★'.repeat(full) + `<span class="off">${'★'.repeat(total - full)}</span>`;
};

export const $         = (sel, ctx = document) => ctx.querySelector(sel);
export const $$        = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
export const show      = (el) => { if (el) el.style.display = ''; };
export const hide      = (el) => { if (el) el.style.display = 'none'; };
export const addCls    = (el, ...c) => el?.classList.add(...c);
export const removeCls = (el, ...c) => el?.classList.remove(...c);
export const toggleCls = (el, cls, force) => el?.classList.toggle(cls, force);

let _toastTimer;
export function showToast(message, icon = '✦') {
  const toast = document.getElementById('toast');
  const iconEl = document.getElementById('toast-icon');
  const msgEl  = document.getElementById('toast-message');
  if (!toast) return;
  clearTimeout(_toastTimer);
  iconEl.textContent = icon;
  msgEl.textContent  = message;
  addCls(toast, 'show');
  _toastTimer = setTimeout(() => removeCls(toast, 'show'), 2800);
}

const _obs = new IntersectionObserver(
  (entries) => entries.forEach(e => { if (e.isIntersecting) addCls(e.target, 'visible'); }),
  { threshold: 0.08 }
);
export const observeReveal = (el) => _obs.observe(el);

export function debounce(fn, delay = 300) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), delay); };
}
export const scrollTo = (sel) => document.querySelector(sel)?.scrollIntoView({ behavior: 'smooth' });
export function validateField(inputId, errorId, validator, message) {
  const input = document.getElementById(inputId), error = document.getElementById(errorId);
  if (!input || !error) return true;
  const valid = validator(input.value);
  toggleCls(input, 'is-error', !valid);
  toggleCls(error, 'visible',  !valid);
  if (!valid && message) error.textContent = message;
  return valid;
}
export function validateAll(rules) { return rules.map(([i,e,fn,msg]) => validateField(i,e,fn,msg)).every(Boolean); }
export function animateCounter(el, target, suffix = '', duration = 1400) {
  if (!el) return;
  let start = null;
  const step = (ts) => {
    if (!start) start = ts;
    const p = Math.min((ts - start) / duration, 1);
    el.textContent = Math.floor(p * target) + suffix;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/**
 * LUXE Shop — Auth Modal Module
 * js/auth.js
 */

import * as API from './api.js';
import { auth } from './store.js';
import { $, addCls, removeCls, showToast } from './utils.js';

/* ── Open / Close ────────────────────────────────────────────────────── */
export function openAuthModal(tab = 'login') {
  switchTab(tab);
  addCls($('.modal-backdrop.auth-backdrop'), 'open');
  addCls($('.auth-modal'),                  'open');
  document.body.classList.add('locked');
}

export function closeAuthModal() {
  removeCls($('.modal-backdrop.auth-backdrop'), 'open');
  removeCls($('.auth-modal'),                  'open');
  document.body.classList.remove('locked');
  clearMessage();
}

function switchTab(tab) {
  document.querySelectorAll('.auth-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  document.querySelectorAll('.auth-form').forEach((form) => {
    form.classList.toggle('active', form.id === `form-${tab}`);
  });
  clearMessage();
}

function showMessage(text, type) {
  const el = document.getElementById('auth-message');
  if (!el) return;
  el.textContent = text;
  el.className   = `auth-message visible ${type}`;
}

function clearMessage() {
  const el = document.getElementById('auth-message');
  if (el) { el.textContent = ''; el.className = 'auth-message'; }
}

/* ── Login ───────────────────────────────────────────────────────────── */
async function doLogin() {
  const email    = document.getElementById('l-email')?.value.trim();
  const password = document.getElementById('l-pass')?.value;
  if (!email || !password) { showMessage('All fields required', 'error'); return; }

  const data = await API.login({ email, password });
  if (data.success) {
    auth.set(data.user, data.token);
    if (data.requiresVerification) {
      showMessage('Sending verification code to your email…', 'success');
      await fetch('/api/auth/resend-verification', {
        method: 'POST', headers: { 'Authorization': `Bearer ${data.token}` },
      }).catch(() => {});
      setTimeout(showVerifyForm, 800);
    } else {
      showMessage(`Welcome back, ${data.user.name}!`, 'success');
      updateAuthUI();
      setTimeout(closeAuthModal, 900);
    }
  } else {
    showMessage(data.message, 'error');
  }
}

/* ── Register ────────────────────────────────────────────────────────── */
async function doRegister() {
  const name     = document.getElementById('r-name')?.value.trim();
  const email    = document.getElementById('r-email')?.value.trim();
  const password = document.getElementById('r-pass')?.value;
  if (!name || !email || !password) { showMessage('All fields required', 'error'); return; }

  const data = await API.register({ name, email, password });
  if (data.success) {
    auth.set(data.user, data.token);
    if (data.requiresVerification) {
      showVerifyForm();
    } else {
      showMessage(`Account created! Welcome, ${data.user.name}`, 'success');
      updateAuthUI();
      setTimeout(closeAuthModal, 900);
    }
  } else {
    showMessage(data.message, 'error');
  }
}

/* ── Logout ──────────────────────────────────────────────────────────── */
async function doLogout() {
  await API.logout();
  auth.clear();
  updateAuthUI();
  closeAuthModal();
  showToast('Signed out successfully');
}




/* ── My Orders ───────────────────────────────────────────────────────── */
async function viewMyOrders() {
  closeAuthModal();
  const data = await API.fetchMyOrders();
  if (!data.success) { showToast('Could not load orders', '⚠️'); return; }

  const grid = document.getElementById('product-grid');
  document.getElementById('shop-title').innerHTML = 'My <em>Orders</em>';
  document.getElementById('result-count').textContent = `${data.orders.length} orders`;

  if (!data.orders.length) {
    grid.innerHTML = `<div class="no-results"><div class="no-results__icon">📦</div><h3 class="no-results__title">No orders yet</h3></div>`;
    return;
  }

  grid.innerHTML = data.orders.map((o) => `
    <div class="product-card reveal visible"
         style="background:var(--surface-2);padding:20px;border:1px solid rgba(201,169,110,.08)">
      <div style="font-size:9px;letter-spacing:.2em;text-transform:uppercase;color:var(--gold);margin-bottom:8px">
        ${o.orderId}
      </div>
      <div style="font-family:var(--font-display);font-size:18px;margin-bottom:6px">
        ${o.items.length} item${o.items.length !== 1 ? 's' : ''}
      </div>
      <div style="font-size:20px;color:var(--gold);font-family:var(--font-display)">
        ₹${o.total.toLocaleString('en-IN')}
      </div>
      <div style="font-size:10px;color:var(--muted);margin-top:8px;letter-spacing:.15em;text-transform:uppercase">
        ${o.status}
      </div>
      <div style="font-size:10px;color:var(--muted);margin-top:4px">
        ${new Date(o.createdAt).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' })}
      </div>
    </div>
  `).join('');

  document.getElementById('shop-section')?.scrollIntoView({ behavior: 'smooth' });
}

/* ── Update UI based on auth state ──────────────────────────────────── */

/* ── Show verification form ── */
function showVerifyForm() {
  document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
  document.getElementById('form-verify')?.classList.add('active');
  document.querySelectorAll('.auth-tabs').forEach(t => t.style.display = 'none');
  setTimeout(() => document.getElementById('vc-code')?.focus(), 100);
}

/* ── Verify email ── */
async function doVerifyEmail() {
  const code = document.getElementById('vc-code')?.value.trim();
  const btn  = document.getElementById('btn-verify');
  if (!code || code.length !== 6) { showMessage('Enter the 6-digit code', 'error'); return; }
  btn.disabled = true; btn.querySelector('span').textContent = 'Verifying…';
  const res = await fetch('/api/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('luxe_token')}` },
    body: JSON.stringify({ code }),
  }).then(r => r.json()).catch(() => ({ success: false }));
  btn.disabled = false; btn.querySelector('span').textContent = 'Verify Email →';
  if (res.success) {
    try { const u = JSON.parse(localStorage.getItem('luxe_user')||'{}'); u.isVerified=true; localStorage.setItem('luxe_user',JSON.stringify(u)); } catch(_){}
    showMessage('Email verified! Welcome.', 'success');
    updateAuthUI();
    setTimeout(closeAuthModal, 1200);
  } else {
    showMessage(res.message || 'Invalid code', 'error');
  }
}

/* ── Resend verification ── */
async function doResendVerification() {
  const btn = document.getElementById('btn-resend');
  if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
  const res = await fetch('/api/auth/resend-verification', {
    method: 'POST', headers: { 'Authorization': `Bearer ${localStorage.getItem('luxe_token')}` },
  }).then(r => r.json()).catch(() => ({ success: false }));
  if (btn) { btn.disabled = false; btn.textContent = "Didn't receive it? Resend code"; }
  showMessage(res.success ? 'New code sent! Check your email.' : 'Could not send', res.success ? 'success' : 'error');
}

export function updateAuthUI() {
  const btn     = document.getElementById('account-btn');
  const nameEl  = document.getElementById('user-display-name');
  const emailEl = document.getElementById('user-display-email');

  if (auth.isAuth) {
    if (btn) btn.title = auth.user.name;
    if (nameEl)  nameEl.textContent  = auth.user.name;
    if (emailEl) emailEl.textContent = auth.user.email;



    // Update auth modal avatar initials
    const authAvatar = document.getElementById('auth-user-avatar');
    if (authAvatar) {
      const initials = auth.user.name
        ? auth.user.name.split(' ').map(w => w[0]).join('').slice(0,2).toUpperCase()
        : auth.user.email[0].toUpperCase();
      authAvatar.textContent = initials;
    }

    // Show user form, hide login/register tabs
    document.getElementById('form-user')?.classList.add('active');
    document.getElementById('form-login')?.classList.remove('active');
    document.getElementById('form-register')?.classList.remove('active');
  } else {
    document.getElementById('form-user')?.classList.remove('active');

  }

  // Update nav avatar / sign-in button
  if (window.__updateNavAvatar) {
    window.__updateNavAvatar(auth.isAuth ? auth.user : null);
  }
}

/* ── Init ────────────────────────────────────────────────────────────── */
export function initAuth() {
  // Account button
  document.getElementById('account-btn')?.addEventListener('click', () => {
    if (auth.isAuth) openAuthModal('user');
    else             openAuthModal('login');
  });

  // Backdrop close
  document.querySelector('.auth-backdrop')?.addEventListener('click', closeAuthModal);

  // Tabs
  document.querySelectorAll('.auth-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Form actions
  document.getElementById('btn-login')?.addEventListener('click', doLogin);
  document.getElementById('btn-register')?.addEventListener('click', doRegister);
  document.getElementById('btn-logout')?.addEventListener('click', doLogout);
  document.getElementById('btn-verify')?.addEventListener('click', doVerifyEmail);
  document.getElementById('btn-resend')?.addEventListener('click', doResendVerification);

  // Enter key on inputs
  ['l-email', 'l-pass'].forEach((id) => {
    document.getElementById(id)?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') doLogin();
    });
  });

  updateAuthUI();
}

/* expose for inline onclick handlers */
window.__auth = {
  closeModal:  closeAuthModal,
  openModal:   openAuthModal,
  isLoggedIn:  () => auth.isAuth,
  getUser:     () => auth.user,
};

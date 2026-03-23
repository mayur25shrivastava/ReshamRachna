/**
 * ReshamRachna — Checkout with Razorpay + COD + Invoice Download
 */
import * as API from './api.js';
import { cart }  from './store.js';
import { formatINR, validateAll, $, addCls, removeCls, showToast, TAX_RATE, FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from './utils.js';

let _productsMap  = {};
let _currentStep  = 1;
let _payMethod    = 'razorpay';
let _shippingData = null;
let _lastOrder    = null;   // stores completed order for invoice

export function setProductsMap(map) { _productsMap = map; }

export function openCheckout() {
  if (!cart.items.length) { showToast('Your cart is empty', '⚠️'); return; }
  _currentStep = 1;
  showPage(1); updateStepUI(1);
  addCls($('.payment-overlay'), 'open');
  document.body.classList.add('locked');
}

export function closeCheckout() {
  removeCls($('.payment-overlay'), 'open');
  document.body.classList.remove('locked');
}

function showPage(step) {
  document.querySelectorAll('.pay-page').forEach(p =>
    p.classList.toggle('active', p.dataset.step === String(step))
  );
}

function updateStepUI(activeStep) {
  [1,2,3].forEach(i => {
    const dot  = document.getElementById(`step-dot-${i}`);
    const name = document.getElementById(`step-name-${i}`);
    if (!dot || !name) return;
    dot.classList.remove('done','active'); name.classList.remove('active');
    if (i < activeStep)        { dot.classList.add('done');   dot.textContent='✓'; }
    else if (i === activeStep) { dot.classList.add('active'); dot.textContent=i; name.classList.add('active'); }
    else                       { dot.textContent=i; }
  });
}

export function goToStep(step) {
  if (step > _currentStep && !validateCurrentStep()) return;
  if (step === 3) buildReviewPage();
  _currentStep = step; showPage(step); updateStepUI(step);
}

function validateCurrentStep() {
  if (_currentStep === 1) {
    return validateAll([
      ['d-firstname','err-firstname', v => v.trim().length > 1,  'First name is required'],
      ['d-lastname', 'err-lastname',  v => v.trim().length > 1,  'Last name is required'],
      ['d-email',    'err-email',     v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Enter a valid email address'],
      ['d-phone',    'err-phone',     v => v.replace(/\D/g,'').length >= 10, 'Enter a 10-digit phone number'],
      ['d-pin',      'err-pin',       v => /^\d{6}$/.test(v),    'Enter a valid 6-digit PIN code'],
      ['d-address',  'err-address',   v => v.trim().length > 3,  'Enter your full address'],
      ['d-city',     'err-city',      v => v.trim().length > 1,  'City is required'],
      ['d-state',    'err-state',     v => v !== '',             'Please select your state'],
    ]);
  }
  return true;
}

function getShippingData() {
  return {
    fullName: `${document.getElementById('d-firstname').value.trim()} ${document.getElementById('d-lastname').value.trim()}`,
    phone:    document.getElementById('d-phone').value.trim(),
    line1:    document.getElementById('d-address').value.trim(),
    city:     document.getElementById('d-city').value.trim(),
    state:    document.getElementById('d-state').value.trim(),
    pin:      document.getElementById('d-pin').value.trim(),
    email:    document.getElementById('d-email').value.trim(),
  };
}

function selectPayMethod(method) {
  _payMethod = method;
  document.querySelectorAll('.pay-method').forEach(el =>
    el.classList.toggle('active', el.dataset.method === method)
  );
  const rzpEl = document.getElementById('razorpay-info');
  const codEl = document.getElementById('cod-info');
  if (rzpEl) rzpEl.style.display = method === 'razorpay' ? 'block' : 'none';
  if (codEl) codEl.style.display = method === 'cod'      ? 'block' : 'none';
}

function buildReviewPage() {
  const { subtotal, tax, shippingFee, total } = cart.totals(_productsMap);
  document.getElementById('review-items').innerHTML = cart.items.map(ci => {
    const p = _productsMap[ci.id]; if (!p) return '';
    return `<div class="review-line">
      <div class="review-line__left">
        <img class="review-line__emoji" src="${p.thumbnailUrl}" alt="" onerror="this.style.display='none'">
        <div><div class="review-line__name">${p.name} ×${ci.qty}</div><div class="review-line__brand">${p.brand}</div></div>
      </div>
      <div class="review-line__price">${formatINR(p.price * ci.qty)}</div>
    </div>`;
  }).join('');

  document.getElementById('review-subtotal').textContent = formatINR(subtotal);
  document.getElementById('review-tax').textContent      = formatINR(tax);
  document.getElementById('review-ship').textContent     = shippingFee === 0 ? 'Free' : formatINR(shippingFee);
  document.getElementById('review-total').textContent    = formatINR(total);

  const s = getShippingData();
  document.getElementById('review-address').innerHTML =
    `${s.fullName}<br>${s.line1}<br>${s.city}, ${s.state} – ${s.pin}<br>${s.phone}`;

  const pmEl = document.getElementById('review-pay-method');
  if (pmEl) pmEl.textContent = _payMethod === 'cod' ? '💵 Cash on Delivery' : '💳 Online Payment (Razorpay)';
}

async function placeOrder() {
  const btn = document.getElementById('place-order-btn');
  btn.disabled = true;
  _shippingData = getShippingData();

  const { subtotal, tax, shippingFee, total } = cart.totals(_productsMap);

  const orderItems = cart.items.map(ci => ({
    productId: ci.id,
    name:    _productsMap[ci.id]?.name || '',
    brand:   _productsMap[ci.id]?.brand || '',
    price:   _productsMap[ci.id]?.price || 0,
    qty:     ci.qty,
    size:    ci.size || '',
    thumbnailUrl: _productsMap[ci.id]?.thumbnailUrl || '',
  }));

  if (_payMethod === 'cod') {
    try {
      const data = await API.placeCODOrder({
        items: orderItems, shipping: _shippingData,
        subtotal, tax, shippingFee, total, paymentMethod: 'cod',
      });
      if (data.success) {
        _lastOrder = { id: data.order.orderId, items: orderItems, shipping: _shippingData, subtotal, tax, shippingFee, total, paymentMethod: 'Cash on Delivery', date: new Date() };
        showSuccess(data.order.orderId, total);
      } else {
        showToast(data.message || 'Order failed', '❌');
      }
    } catch { showToast('Network error. Please try again.', '❌'); }
    btn.disabled = false;
    return;
  }

  // Razorpay
  try {
    const cartItems = cart.items.map(ci => ({ productId: ci.id, qty: ci.qty, size: ci.size || null }));
    const rzpData = await API.createRazorpayOrder(cartItems);
    if (!rzpData.success) {
      if (rzpData.staleCart && rzpData.removedItems?.length) {
        // Surgically remove only the stale IDs — cart.remove() saves to localStorage automatically
        rzpData.removedItems.forEach(staleId => cart.remove(staleId));
        showToast(rzpData.message, '🛒');
        btn.disabled = false;
        goToStep(1); // send back to delivery step so user sees updated cart
        return;
      }
      showToast(rzpData.message || 'Payment init failed', '❌');
      btn.disabled = false;
      return;
    }

    if (!window.Razorpay) { showToast('Payment gateway not loaded. Please refresh and try again.', '❌'); btn.disabled = false; return; }

    const rzp = new window.Razorpay({
      key:         rzpData.keyId,
      amount:      rzpData.amount,
      currency:    'INR',
      order_id:    rzpData.orderId,
      name:        'ReshamRachna',
      description: 'Ethnic Wear Order',
      prefill: { name: _shippingData.fullName, email: _shippingData.email, contact: _shippingData.phone },
      theme: { color: '#D4A853' },
      handler: async (response) => {
        // Restore body scroll immediately after Razorpay closes (fixes black screen on mobile)
        document.body.style.overflow = '';
        document.body.style.position = '';
        document.body.classList.add('locked'); // re-add for our checkout modal

        const verifyData = await API.verifyRazorpayPayment({
          razorpay_order_id:   response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature:  response.razorpay_signature,
          items: cartItems, shipping: _shippingData,
          subtotal, tax, shippingFee, total,
        });
        if (verifyData.success) {
          _lastOrder = { id: verifyData.order.orderId, items: orderItems, shipping: _shippingData, subtotal, tax, shippingFee, total, paymentMethod: 'Online (Razorpay)', paymentId: response.razorpay_payment_id, date: new Date() };
          showSuccess(verifyData.order.orderId, total);
        } else {
          showToast('Payment verification failed', '❌');
        }
        btn.disabled = false;
      },
      modal: {
        ondismiss: () => {
          // Restore scroll when user dismisses Razorpay without paying
          document.body.style.overflow = '';
          document.body.style.position = '';
          document.body.classList.add('locked');
          btn.disabled = false;
        }
      },
    });
    rzp.open();
  } catch {
    showToast('Payment error. Please try again.', '❌');
    btn.disabled = false;
  }
}

function showSuccess(orderId, total) {
  cart.clear();
  const badge = document.getElementById('cart-badge');
  if (badge) badge.textContent = '0';
  document.getElementById('order-id-display').textContent    = `Order ID: ${orderId}`;
  document.getElementById('order-total-display').textContent = `Total Paid: ${formatINR(total)}`;
  document.querySelectorAll('.pay-page').forEach(p => p.classList.remove('active'));
  document.getElementById('pay-success').classList.add('active');
  updateStepUI(4);

  // Invoice download is manual — user taps the button
  // Auto-download removed: causes black screen/crash on mobile
}

function finishOrder() {
  closeCheckout(); _currentStep = 1;
  document.querySelectorAll('.pay-page').forEach(p => p.classList.remove('active'));
  document.querySelector('.pay-page[data-step="1"]')?.classList.add('active');
  updateStepUI(1);
}

/* ════════════════════════════════════════════════════════════════════════
   INVOICE DOWNLOAD — pure client-side HTML → print
   ════════════════════════════════════════════════════════════════════════ */
export function downloadInvoice() {
  if (!_lastOrder) { showToast('No order found', '⚠️'); return; }
  const o = _lastOrder;
  const dateStr = o.date.toLocaleDateString('en-IN', { day:'numeric', month:'long', year:'numeric' });
  const shortId = String(o.id).slice(-8).toUpperCase();

  const itemRows = o.items.map(i => `
    <tr>
      <td style="padding:10px 14px;border-bottom:1px solid #eee;font-size:13px">${i.name}</td>
      <td style="padding:10px 14px;border-bottom:1px solid #eee;font-size:13px;color:#666">${i.brand}</td>
      <td style="padding:10px 14px;border-bottom:1px solid #eee;font-size:13px;text-align:center">${i.qty}</td>
      <td style="padding:10px 14px;border-bottom:1px solid #eee;font-size:13px;text-align:right">${formatINR(i.price)}</td>
      <td style="padding:10px 14px;border-bottom:1px solid #eee;font-size:13px;text-align:right;font-weight:600">${formatINR(i.price * i.qty)}</td>
    </tr>`).join('');

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Invoice – ReshamRachna</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Georgia',serif;color:#1a1510;background:#fff;padding:40px}
  .logo{font-size:26px;font-weight:700;letter-spacing:.08em;color:#B8862A}
  .logo-sub{font-size:8px;letter-spacing:.5em;text-transform:uppercase;color:#8A7A60;margin-top:2px}
  .header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #B8862A;padding-bottom:22px;margin-bottom:28px}
  .inv-label{font-size:11px;letter-spacing:.3em;text-transform:uppercase;color:#8A7A60;margin-bottom:5px}
  .inv-num{font-size:22px;font-weight:700;color:#1a1510}
  .inv-date{font-size:12px;color:#8A7A60;margin-top:3px}
  .address-section{display:flex;gap:48px;margin-bottom:28px}
  .address-block{flex:1}
  .address-label{font-size:9px;letter-spacing:.3em;text-transform:uppercase;color:#B8862A;margin-bottom:8px;font-weight:600}
  .address-text{font-size:13px;line-height:1.8;color:#4A4030}
  table{width:100%;border-collapse:collapse;margin-bottom:24px}
  thead th{background:#FAF8F4;padding:10px 14px;text-align:left;font-size:9.5px;letter-spacing:.2em;text-transform:uppercase;color:#B8862A;font-weight:600}
  thead th:nth-child(3){text-align:center}
  thead th:nth-child(4),thead th:nth-child(5){text-align:right}
  .totals{width:320px;margin-left:auto}
  .totals-row{display:flex;justify-content:space-between;padding:7px 0;font-size:13px;color:#4A4030;border-bottom:1px solid #eee}
  .totals-row.total{font-size:16px;font-weight:700;color:#1a1510;border-bottom:none;padding-top:12px}
  .totals-row.total span:last-child{color:#B8862A;font-size:20px}
  .footer-note{margin-top:32px;padding-top:18px;border-top:1px solid #eee;font-size:11px;color:#8A7A60;text-align:center;line-height:1.8}
  .paid-badge{display:inline-block;background:#e8f5ee;color:#2E7D4F;border:1px solid #b7dfc9;padding:4px 14px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;font-weight:600;margin-top:6px}
  @media print{body{padding:20px}.no-print{display:none}}
</style>
</head>
<body>
  <!-- Print button (hidden in print) -->
  <div class="no-print" style="margin-bottom:20px;display:flex;gap:10px">
    <button onclick="window.print()" style="padding:10px 24px;background:#B8862A;color:#fff;border:none;font-size:12px;letter-spacing:.14em;text-transform:uppercase;cursor:pointer;font-family:Georgia,serif">Print / Save PDF</button>
    <button onclick="window.close()" style="padding:10px 18px;background:transparent;color:#8A7A60;border:1px solid #ddd;font-size:12px;cursor:pointer;font-family:Georgia,serif">Close</button>
  </div>

  <div class="header">
    <div>
      <div class="logo">ReshamRachna</div>
      <div class="logo-sub">Ethnic Wear</div>
      <div style="font-size:11px;color:#8A7A60;margin-top:8px">sejalsharma5559@gmail.com</div>
      <div style="font-size:11px;color:#8A7A60">@reshamrachna</div>
    </div>
    <div style="text-align:right">
      <div class="inv-label">Tax Invoice</div>
      <div class="inv-num">#${shortId}</div>
      <div class="inv-date">${dateStr}</div>
      <div class="paid-badge">✓ Paid</div>
    </div>
  </div>

  <div class="address-section">
    <div class="address-block">
      <div class="address-label">Billed To</div>
      <div class="address-text">
        <strong>${o.shipping.fullName}</strong><br>
        ${o.shipping.line1}<br>
        ${o.shipping.city}, ${o.shipping.state} – ${o.shipping.pin}<br>
        ${o.shipping.phone}<br>
        ${o.shipping.email}
      </div>
    </div>
    <div class="address-block">
      <div class="address-label">Payment Method</div>
      <div class="address-text">
        ${o.paymentMethod}
        ${o.paymentId ? `<br><span style="font-size:11px;color:#8A7A60">Ref: ${o.paymentId}</span>` : ''}
      </div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Product</th>
        <th>Brand</th>
        <th style="text-align:center">Qty</th>
        <th style="text-align:right">Unit Price</th>
        <th style="text-align:right">Total</th>
      </tr>
    </thead>
    <tbody>${itemRows}</tbody>
  </table>

  <div class="totals">
    <div class="totals-row"><span>Subtotal</span><span>${formatINR(o.subtotal)}</span></div>
    <div class="totals-row"><span>GST (5%)</span><span>${formatINR(o.tax)}</span></div>
    <div class="totals-row"><span>Shipping</span><span>${o.shippingFee === 0 ? 'Free' : formatINR(o.shippingFee)}</span></div>
    <div class="totals-row total"><span>Total Paid</span><span>${formatINR(o.total)}</span></div>
  </div>

  <div class="footer-note">
    Thank you for shopping with ReshamRachna! 🙏<br>
    For returns or queries, email sejalsharma5559@gmail.com<br>
    This is a computer-generated invoice and does not require a signature.
  </div>
</body>
</html>`;

  // Use anchor download instead of window.open — works on mobile
  const blob = new Blob([html], { type: 'text/html' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `ReshamRachna_Invoice_${String(o.id).slice(-8).toUpperCase()}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function initCheckout() {
  document.getElementById('close-payment')?.addEventListener('click', closeCheckout);
  document.querySelectorAll('.pay-method').forEach(btn =>
    btn.addEventListener('click', () => selectPayMethod(btn.dataset.method))
  );
  document.getElementById('btn-to-payment')?.addEventListener('click', () => goToStep(2));
  document.getElementById('btn-to-review')?.addEventListener('click',  () => goToStep(3));
  document.getElementById('btn-back-to-delivery')?.addEventListener('click', () => goToStep(1));
  document.getElementById('btn-back-to-payment')?.addEventListener('click',  () => goToStep(2));
  document.getElementById('place-order-btn')?.addEventListener('click', placeOrder);
  document.getElementById('btn-finish-order')?.addEventListener('click', finishOrder);
  document.getElementById('btn-download-invoice')?.addEventListener('click', downloadInvoice);
  selectPayMethod('razorpay');
}
